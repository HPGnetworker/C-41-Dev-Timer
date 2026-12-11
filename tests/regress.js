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
      // fake audio: record each tone's starting frequency
      w.AudioContext = function () { return { state: "running", currentTime: 0, destination: {}, resume: async () => {},
        createOscillator() { const o = { type: "", frequency: { setValueAtTime(f) { o.f = f; }, exponentialRampToValueAtTime() {} }, connect: g => g, start() { sounds.push([Math.round((now - t0) / 1000), o.f]); }, stop() {} }; return o; },
        createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: x => x }; } }; };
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
  click("mainBtn"); t0 = now; sounds.length = 0;
  for (let s = 1; s <= 35; s++) { now = t0 + s * 1000; await sleep(120); }
  const kind = f => f === 2400 ? "tick" : f === 420 ? "knock" : f === 880 ? "tone" : String(f);
  const pattern = sounds.map(([t, f]) => t + ":" + kind(f)).filter((x, i, a) => a.indexOf(x) === i).join(" ");
  expect("developer sound pattern", pattern, "1:knock 2:knock 3:knock 4:knock 5:knock 6:knock 7:knock 8:knock 9:knock 25:tick 26:tick 27:tick 28:tick 29:tick 30:tone 31:knock 32:knock 33:knock 34:knock");
  click("resetBtn");
  // clear saved settings button
  set("prevRolls", "12"); click("clearSaved");
  expect("Clear saved settings resets rolls", $("prevRolls").value, "0");
  // links are safe
  const a = d.querySelector("#c41t-sourceNote a");
  expect("source link opens safely", a.getAttribute("rel") + " / " + a.getAttribute("target"), "noopener noreferrer / _blank");
  checks.forEach(([l, r]) => console.log(r === "ok" ? "  ok  " : "  !!  ", l, r === "ok" ? "" : r));
  console.log("errors:", errs.length ? errs : "none");
  console.log(checks.every(c => c[1] === "ok") && !errs.length ? "ALL PASSED" : "SOMETHING FAILED");
  w.close();
})();
