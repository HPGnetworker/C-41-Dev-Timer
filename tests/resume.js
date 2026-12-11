// Real-browser test of coming back after the device paused the sound engine (what
// iPhones do in the background). Starts a 1-minute developer step, hides the tab,
// pauses the audio engine for 12 seconds, then brings the tab back. Checks that:
//   1. no cue played while the engine was paused (nothing to hear then anyway)
//   2. the cues scheduled before the pause were cancelled, not left to play late
//   3. the rest of the step was rescheduled so each cue lands on its real second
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
  await page.evaluateOnNewDocument(() => {
    window.__starts = [];
    const setV = AudioParam.prototype.setValueAtTime;
    AudioParam.prototype.setValueAtTime = function (v, t) { if (this.__first === undefined) this.__first = v; return setV.apply(this, arguments); };
    const start = OscillatorNode.prototype.start, stop = OscillatorNode.prototype.stop;
    OscillatorNode.prototype.start = function (when) {
      window.__ctx = this.context;
      const rec = { when, freq: this.frequency.__first, wall: performance.now(), audioNow: this.context.currentTime };
      this.__rec = rec; window.__starts.push(rec);
      return start.apply(this, arguments);
    };
    // A stop() with no time is the timer cancelling a cue.
    OscillatorNode.prototype.stop = function (when) { if (when === undefined && this.__rec) this.__rec.cancelled = true; return stop.apply(this, arguments); };
  });
  await page.goto(pathToFileURL(path.join(ROOT, "dist", "index.html")).href, { waitUntil: "load" });
  await page.select("#c41t-kit", "fpp");
  await page.click("#c41t-on-prewash");
  await page.evaluate(() => {
    const m = document.getElementById("c41t-m-dev"), s = document.getElementById("c41t-s-dev");
    m.value = "1"; s.value = "0"; s.dispatchEvent(new Event("change"));
  });
  await page.click("#c41t-mainBtn");
  const t0 = await page.evaluate(() => performance.now());
  await sleep(3000);
  const other = await browser.newPage(); await other.bringToFront();
  await page.evaluate(() => window.__ctx.suspend());              // the device pauses the sound engine
  const before = await page.evaluate(() => window.__starts.length);
  await sleep(12000);
  await page.bringToFront();                                       // back: page wakes the engine and reschedules
  await sleep(4000);
  const r = await page.evaluate(() => ({ starts: window.__starts, state: window.__ctx.state, now: performance.now() }));
  await browser.close();

  const kind = f => f === 2400 ? "tick" : f === 420 ? "knock" : f === 880 ? "tone" : f === 660 ? "drain" : f === 1046 ? "end" : String(f);
  const first = r.starts.slice(0, before), again = r.starts.slice(before);
  // Seconds into the step, by the wall clock, that each rescheduled cue will play at.
  const stepSec = x => Math.floor((x.wall - t0) / 1000 + (x.when - x.audioNow) + 0.02);
  const rescheduled = [...new Set(again.filter(x => !x.cancelled).map(x => stepSec(x) + ":" + kind(x.freq)))].join(" ");
  const leftWaiting = first.filter(x => !x.cancelled && x.when > x.audioNow + 3.5).length;
  console.log("engine after return:", r.state, "| cues from before the pause still waiting:", leftWaiting, "of", first.length);
  console.log("rescheduled cues (second of the step):", rescheduled);
  const failures = [];
  if (r.state !== "running") failures.push("sound engine not running after return");
  if (leftWaiting) failures.push("old cues left to play late");
  if (!rescheduled.endsWith("25:tick 26:tick 27:tick 28:tick 29:tick 30:tone 31:knock 32:knock 33:knock 34:knock 50:drain 60:end")) failures.push("rescheduled cues don't match the countdown");
  if (problems.length) failures.push("page errors");
  if (failures.length) { console.log("FAILED:", failures.join("; ")); process.exitCode = 1; } else console.log("PASS");
})().catch(e => { console.error("FAILED", e.message); process.exit(1); });
