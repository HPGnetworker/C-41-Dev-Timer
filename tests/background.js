// Real-browser test of the throttling fix. Runs a 1-minute developer step in Chrome,
// hides the tab, and stops the page's own timers completely for 50 seconds. That is
// harsher than any real browser throttling (which slows timers rather than stopping
// them), and it's needed because headless Chrome doesn't slow hidden tabs on its own.
// Checks that:
//   1. the page's timers really were stopped (so the test means something)
//   2. every cue for the step was handed to the audio clock when the step started,
//      at the right second, so none of them depend on page timers
//   3. the audio clock kept running at full speed meanwhile
//   4. no cue was created late
//   5. once timers run again, the screen catches up and the step finishes
const path = require("path");
const ROOT = path.join(__dirname, "..");
const { pathToFileURL } = require("url");
const puppeteer = require("puppeteer-core");
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", headless: true,
    args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
  const page = await browser.newPage();
  const problems = []; page.on("pageerror", e => problems.push(e.message));
  // Record every sound the page schedules (added by the test browser, not the page).
  await page.evaluateOnNewDocument(() => {
    window.__starts = [];
    // Page timers can be stopped on command: while __stall is true, every timer
    // callback is skipped, as if the browser never ran it.
    window.__stall = false; window.__skipped = 0;
    const si = window.setInterval;
    window.setInterval = function (fn, ms, ...rest) { return si.call(window, function () { if (window.__stall) { window.__skipped++; return; } return fn.apply(this, arguments); }, ms, ...rest); };
    const setV = AudioParam.prototype.setValueAtTime;
    AudioParam.prototype.setValueAtTime = function (v, t) { if (this.__first === undefined) this.__first = v; return setV.apply(this, arguments); };
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      window.__ctx = this.context;
      window.__starts.push({ when, freq: this.frequency.__first, createdAt: performance.now() });
      return start.apply(this, arguments);
    };
  });
  await page.goto(pathToFileURL(path.join(ROOT, "dist", "index.html")).href, { waitUntil: "load" });
  // FPP kit, pre-wash left out, developer set to 1:00 so the test is quick.
  await page.select("#c41t-kit", "fpp");
  await page.click("#c41t-on-prewash");
  await page.evaluate(() => {
    const m = document.getElementById("c41t-m-dev"), s = document.getElementById("c41t-s-dev");
    m.value = "1"; s.value = "0"; s.dispatchEvent(new Event("change"));
  });
  await page.click("#c41t-mainBtn");                       // start the developer
  const t0 = await page.evaluate(() => ({ audio: window.__ctx.currentTime, wall: performance.now(), n: window.__starts.length }));

  // Hide the timer's tab by bringing another tab to the front.
  await sleep(2000);
  const other = await browser.newPage(); await other.bringToFront();
  const hidden = await page.evaluate(() => { window.__stall = true; return document.visibilityState; });
  const clockBefore = await page.evaluate(() => document.getElementById("c41t-digits").textContent);
  await sleep(50000);                                       // timers dead through the 0:30 agitation and the 0:50 pour-out
  const during = await page.evaluate(() => ({ skipped: window.__skipped, clock: document.getElementById("c41t-digits").textContent,
    audio: window.__ctx.currentTime, wall: performance.now(), state: window.__ctx.state }));
  await page.evaluate(() => { window.__stall = false; });
  await page.bringToFront();
  await sleep(10000);                                       // back on screen for the end of the step
  const end = await page.evaluate(() => ({ starts: window.__starts, wall: performance.now(), name: document.getElementById("c41t-stepName").textContent }));
  await browser.close();

  const kind = f => f === 2400 ? "tick" : f === 420 ? "knock" : f === 880 ? "tone" : f === 660 ? "drain" : f === 1046 ? "end" : String(f);
  // Cues for this step (anything created since just before Start was pressed).
  const stepStarts = end.starts.filter(s => s.createdAt >= t0.wall - 2000);
  // The second of the step each cue belongs to. t0.audio was read just after the
  // step was scheduled (start = that moment + the 0.05 s lead), so allow a little slack.
  const sec = s => Math.floor(s.when - t0.audio + 0.02);
  const cues = [...new Set(stepStarts.map(s => sec(s) + ":" + kind(s.freq)))].join(" ");
  const want = "0:tone 1:knock 2:knock 3:knock 4:knock 5:knock 6:knock 7:knock 8:knock 9:knock 25:tick 26:tick 27:tick 28:tick 29:tick 30:tone 31:knock 32:knock 33:knock 34:knock 50:drain 60:end";
  const createdLate = stepStarts.filter(s => s.createdAt > t0.wall + 1000).length;
  const audioRate = (during.audio - t0.audio) / ((during.wall - t0.wall) / 1000);
  console.log("tab:", hidden, "| page timer runs skipped:", during.skipped, "| on-screen clock frozen at", clockBefore, "->", during.clock);
  console.log("audio clock speed meanwhile:", audioRate.toFixed(3), "× real time | sound engine:", during.state);
  console.log("cues scheduled for the step:", cues);
  console.log("cues created after the step started:", createdLate, "| step after the run:", end.name);
  const failures = [];
  if (hidden !== "hidden") failures.push("tab was not hidden");
  if (during.skipped < 400 || during.clock !== clockBefore) failures.push("page timers were not stopped, so this test proves nothing");
  if (end.name !== "Rinse") failures.push("step did not finish once timers resumed");
  if (cues !== want) failures.push("cue schedule wrong");
  if (createdLate) failures.push("cues were created late");
  if (Math.abs(audioRate - 1) > 0.02 || during.state !== "running") failures.push("audio clock slowed while hidden");
  if (problems.length) failures.push("page errors: " + problems.join(", "));
  if (failures.length) { console.log("FAILED:", failures.join("; ")); process.exitCode = 1; } else console.log("PASS");
})().catch(e => { console.error("FAILED", e.message); process.exit(1); });
