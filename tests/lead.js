const path = require("path");
const ROOT = path.join(__dirname, "..");
// Records, for every oscillator the timer starts, (scheduled start time - audio.currentTime
// at the moment start() is called). A sound meant to play "now" should show ~0.050 s;
// the second and third beeps of a pattern add their own offsets (0.22, 0.3, 0.6 s).
const puppeteer = require("puppeteer-core");
(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", headless: true,
    args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
  const page = await browser.newPage();
  const problems = []; page.on("pageerror", e => problems.push(e.message));
  page.on("console", m => { if (/Refused|Content Security/i.test(m.text())) problems.push(m.text().slice(0, 120)); });
  // Measuring hook, added by the test browser itself (not by the page, so the page's
  // security policy still applies to everything the page does).
  await page.evaluateOnNewDocument(() => {
    window.__starts = [];
    const setV = AudioParam.prototype.setValueAtTime;
    AudioParam.prototype.setValueAtTime = function (v, t) { if (this.__first === undefined) this.__first = v; return setV.apply(this, arguments); };
    const orig = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      window.__starts.push({ ahead: when - this.context.currentTime, state: this.context.state, freq: this.frequency.__first });
      return orig.apply(this, arguments);
    };
  });
  await page.goto("file://" + path.join(ROOT, "dist", "index.html"), { waitUntil: "load" });
  // 1) The sample button: 5 ticks, the double-beep tone, 4 knocks, one per second
  await page.click("#c41t-testSound");
  await new Promise(r => setTimeout(r, 10800));
  // 2) Start a run (start-of-step tone), then let the clock run so agitation sounds fire
  await page.click("#c41t-mainBtn");
  await new Promise(r => setTimeout(r, 1500));
  const s = await page.evaluate(() => window.__starts);
  const fr = f => f >= 2000 ? "tick" : f < 500 ? "knock" : f === 880 ? "tone" : f === 660 ? "drain" : f > 1000 ? "end" : String(f);
  const rows = s.map(x => `${fr(x.freq)}:${x.ahead.toFixed(3)}`);
  console.log("sounds recorded:", s.length);
  console.log(rows.join("  "));
  const firsts = s.filter((x, i) => x.ahead < 0.1);
  console.log("immediate sounds:", firsts.length, "| ahead min", Math.min(...firsts.map(x => x.ahead)).toFixed(4), "max", Math.max(...firsts.map(x => x.ahead)).toFixed(4));
  console.log("engine state at each start:", [...new Set(s.map(x => x.state))].join(","));
  console.log("policy/page problems:", problems.length ? problems : "none");
  await browser.close();
})();
