const path = require("path");
// pathToFileURL builds a correct file address on every system (file:///C:/... on Windows).
const { pathToFileURL } = require("url");
const ROOT = path.join(__dirname, "..");
// Records, for every sound the timer schedules, how far ahead of audio.currentTime it
// was scheduled. Sounds are scheduled seconds ahead (a whole step at once), so each
// one should be exactly 0.05 s (the lead) past its intended moment: a whole number
// of seconds, plus 0.22, 0.3 or 0.6 s for the later beeps of a double or triple beep.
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
  await page.goto(pathToFileURL(path.join(ROOT, "dist", "index.html")).href, { waitUntil: "load" });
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
  const firsts = s.filter(x => x.ahead < 0.1);
  console.log("immediate sounds:", firsts.length, "| ahead min", Math.min(...firsts.map(x => x.ahead)).toFixed(4), "max", Math.max(...firsts.map(x => x.ahead)).toFixed(4));
  // Every sound, near or far: its time past the lead must be a whole second plus a known beep offset.
  const offsets = [0, 0.22, 0.3, 0.6];
  // Distance is measured around the second, so 1.9999999 (a rounding artifact) counts as 2.0.
  const near = (r, o) => { const d = Math.abs(r - o) % 1; return Math.min(d, 1 - d) < 0.005; };
  const off = s.filter(x => !offsets.some(o => near(x.ahead - 0.05, o)));
  console.log("sounds checked:", s.length, "| off the 0.05 s lead:", off.length, off.map(x => fr(x.freq) + "@" + x.ahead.toFixed(4)).join(" "));
  console.log("engine state at each start:", [...new Set(s.map(x => x.state))].join(","));
  console.log("policy/page problems:", problems.length ? problems : "none");
  await browser.close();
  // Every sound meant to play immediately must be scheduled about 0.05 s ahead.
  const bad = firsts.filter(x => Math.abs(x.ahead - 0.05) > 0.005);
  if (!firsts.length || bad.length || off.length || problems.length) { console.log("FAILED: sounds not scheduled 0.05 s ahead"); process.exitCode = 1; }
  else console.log("PASS");
})().catch(e => { console.error("FAILED", e.message); process.exit(1); });
