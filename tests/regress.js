const path = require("path");
const ROOT = path.join(__dirname, "..");
const { JSDOM, VirtualConsole } = require("jsdom"); const fs = require("fs");
const file = process.argv[2] || path.join(ROOT, "dist", "index.html");
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const errs = []; const vc = new VirtualConsole(); vc.on("jsdomError", e => errs.push(e.message.split("\n")[0]));
  let now = 1e12; const sounds = []; let t0 = now;
  const dom = new JSDOM(fs.readFileSync(file, "utf8"), { runScripts: "dangerously", pretendToBeVisual: true, url: "https://example.org/", virtualConsole: vc,
    beforeParse(w) {
      w.Date.now = () => now;
      // Fake sound engine. Its clock follows the fake time, like a real one. Each tone
      // is recorded with the second of the step it is scheduled for (relative to t0),
      // and tones that get cancelled before they play are marked so they're left out.
      w.AudioContext = function () { return { state: "running", get currentTime() { return (now - 1e12) / 1000; }, destination: {}, resume: async () => {},
        createOscillator() { const o = { type: "", frequency: { setValueAtTime(f) { if (o.f === undefined) o.f = f; }, exponentialRampToValueAtTime() {} }, connect: g => g,
          start(when) { o.rec = [Math.floor(when - 0.05 - (t0 - 1e12) / 1000 + 1e-6), o.f, (now - 1e12) / 1000]; sounds.push(o.rec); },
          stop(when) { if (when === undefined && o.rec && o.rec[0] + (t0 - 1e12) / 1000 > (now - 1e12) / 1000) o.rec.cancelled = true; } }; return o; },
        createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: x => x, disconnect() {} }; } }; };
      w.speechSynthesis = { cancel() {}, speak() {} }; w.SpeechSynthesisUtterance = function (t) { this.t = t; };
    } });
  const w = dom.window, d = w.document, $ = id => d.getElementById("c41t-" + id);
  const set = (id, v) => { const e = $(id); e.value = v; e.dispatchEvent(new w.Event(e.tagName === "SELECT" ? "change" : "input")); };
  const big = () => $("devBig").textContent;
  const checks = [];
  const expect = (label, got, want) => checks.push([label, got === want ? "ok" : `FAIL (got ${got}, want ${want})`]);
  set("kit", "fpp"); set("vol", "1000"); set("tankRolls", "2");
  set("prevRolls", "0"); expect("FPP fresh", big(), "3:00");
  set("prevRolls", "8"); expect("FPP 8 rolls", big(), "3:29");
  set("push", "1"); expect("FPP 8 rolls push+1", big(), "5:25"); set("push", "0");
  set("kit", "cinestill"); set("prevRolls", "6"); expect("CineStill 6 rolls", big(), "3:55");
  set("push", "2"); expect("CineStill 6 push+2", big(), "6:52"); set("push", "0");
  set("kit", "kodak"); set("prevRolls", "0"); set("push", "1"); expect("Kodak push+1", big(), "3:45"); set("push", "0");
  set("kit", "tetenal"); set("prevRolls", "8"); expect("Tetenal 8 rolls", big(), "3:45");
  expect("Tetenal 8 rolls blix", $("otherAdj").textContent.slice(0, 26), "Blix for this run: 10:00 (");
  set("kit", "bellini"); set("prevRolls", "5"); expect("Bellini 5 rolls", big(), "3:30");
  set("kit", "fpp"); set("prevRolls", "0");
  const names = [...d.querySelectorAll("#c41t-steps li .t")].map(t => t.childNodes[0].textContent.trim()).join(" > ");
  expect("FPP steps", names, "Pre-wash > Developer > Rinse > Bleach > Rinse > Fixer > Final rinse");
  // run: pre-wash soak (60 s timer), then two fills, then developer for 35 s
  const click = id => $(id).click();
  click("mainBtn"); t0 = now;
  expect("Pre-wash starts as a 1:00 soak", $("digits").textContent, "1:00");
  now += 61000; await sleep(250);
  expect("then fill 2 of 3", $("digits").textContent, "2/3");
  click("mainBtn"); click("mainBtn");
  expect("then developer is next", $("stepName").textContent, "Developer");
  sounds.length = 0; t0 = now; click("mainBtn");
  const scheduledAtStart = sounds.length;
  for (let s = 1; s <= 35; s++) { now = t0 + s * 1000; await sleep(120); }
  const kind = f => f === 2400 ? "tick" : f === 420 ? "knock" : f === 880 ? "tone" : f === 660 ? "drain" : f === 1046 ? "end" : String(f);
  const live = () => sounds.filter(x => !x.cancelled);
  const pat = (from, to) => live().filter(([t]) => t >= from && t <= to).map(([t, f]) => t + ":" + kind(f)).filter((x, i, a) => a.indexOf(x) === i).join(" ");
  expect("developer sound pattern", pat(0, 34), "0:tone 1:knock 2:knock 3:knock 4:knock 5:knock 6:knock 7:knock 8:knock 9:knock 25:tick 26:tick 27:tick 28:tick 29:tick 30:tone 31:knock 32:knock 33:knock 34:knock");
  // Throttling: the whole step's cues must be on the audio clock the moment it starts,
  // not created later by page timers. 3:00 developer: drain at 2:50, end at 3:00.
  expect("whole step scheduled at start", scheduledAtStart > 40 && sounds.slice(0, scheduledAtStart).some(([t, f]) => t === 180 && f === 1046), true);
  expect("pour-out and end cues", pat(170, 180), "170:drain 180:end");
  expect("no extra sounds created while the step runs", sounds.length, scheduledAtStart);
  // Pause cancels what's waiting; resume schedules the rest from where it stopped.
  click("mainBtn");   // pause at 0:35
  expect("pause cancels waiting cues", live().filter(([t]) => t > 35).length, 0);
  now += 60000; await sleep(150);   // paused for a minute
  t0 += 60000; click("mainBtn");     // resume: the step's second 35 is now
  expect("resume reschedules from 0:35", pat(36, 70), "55:tick 56:tick 57:tick 58:tick 59:tick 60:tone 61:knock 62:knock 63:knock 64:knock");
  expect("resume keeps the end at 3:00", pat(180, 180), "180:end");
  click("resetBtn");
  // clear saved settings button
  set("prevRolls", "12"); click("clearSaved");
  expect("Clear saved settings resets rolls", $("prevRolls").value, "0");
  // links are safe
  const a = d.querySelector("#c41t-sourceNote a");
  expect("source link opens safely", a.getAttribute("rel") + " / " + a.getAttribute("target"), "noopener noreferrer / _blank");
  checks.forEach(([l, r]) => console.log(r === "ok" ? "  ok  " : "  !!  ", l, r === "ok" ? "" : r));
  console.log("errors:", errs.length ? errs : "none");
  const passed = checks.every(c => c[1] === "ok") && !errs.length;
  console.log(passed ? "ALL PASSED" : "SOMETHING FAILED");
  if (!passed) process.exitCode = 1;
  w.close();
})();
