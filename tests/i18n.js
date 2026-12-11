const path = require("path");
const ROOT = path.join(__dirname, "..");
// For each language: switch to it, visit every kit (C-41 and ECN-2), run through
// a full process, and collect all visible text. Then report any English sentence
// still showing, any unfilled {{slot}}, any script errors, and what was spoken.
const { JSDOM, VirtualConsole } = require("jsdom"); const fs = require("fs");
const strings = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "strings.json"), "utf8"));
// English sentences long enough that seeing one means a translation is missing
const englishProbe = strings.filter(s => s.length > 14 && !/^[\d{]/.test(s)).map(s => s.replace(/\{\{\w+\}\}.*$/, "").replace(/\{d?[\d.\-]+[FC]\}.*$/, "").trim()).filter(s => s.length > 12);
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function runLang(lang, voices) {
  const errs = []; const vc = new VirtualConsole(); vc.on("jsdomError", e => errs.push(e.message.split("\n")[0]));
  let now = 1e12; const spoken = [];
  const dom = new JSDOM(fs.readFileSync(path.join(ROOT, "dist", "index.html"), "utf8"), { runScripts: "dangerously", pretendToBeVisual: true, url: "https://example.org/", virtualConsole: vc,
    beforeParse(w) {
      w.Date.now = () => now;
      w.AudioContext = function () { return { state: "running", currentTime: 0, destination: {}, resume: async () => {}, createOscillator() { return { type: "", frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: g => g, start() {}, stop() {} }; }, createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: x => x }; } }; };
      const listeners = [];
      w.speechSynthesis = { getVoices: () => voices, cancel() {}, speak(u) { spoken.push({ text: u.text, lang: u.lang, voice: u.voice && u.voice.name }); }, addEventListener(t, f) { listeners.push(f); } };
      w.SpeechSynthesisUtterance = function (t) { this.text = t; };
    } });
  const w = dom.window, d = w.document, $ = id => d.getElementById("c41t-" + id);
  const set = (id, v) => { const e = $(id); e.value = v; e.dispatchEvent(new w.Event("change")); };
  const seen = new Set();
  const grab = () => { const main = d.querySelector(".c41t main"); seen.add(main.textContent);
    d.querySelectorAll(".c41t [aria-label]").forEach(n => seen.add(n.getAttribute("aria-label"))); };
  set("lang", lang);
  for (const kit of ["fpp", "cinestill", "kodak", "rollei", "tetenal", "bellini", "flic"]) {
    set("kit", kit);
    for (const film of ["c41", "ecn2"]) { set("filmType", film); grab(); }
    set("filmType", "c41");
    // reuse + push + past-capacity states
    const e = $("prevRolls"); e.value = "30"; e.dispatchEvent(new w.Event("input")); grab();
    if (!$("push").disabled) { set("push", "1"); grab(); set("push", "0"); }
    e.value = "0"; e.dispatchEvent(new w.Event("input"));
  }
  // full run of the FPP process: soak, fills, timed steps, between, done
  set("kit", "fpp");
  $("mainBtn").click(); grab();
  for (let step = 0; step < 12; step++) {
    if ($("mainBtn").textContent && /2|3|4|5|6/.test($("digits").textContent) && $("digits").textContent.includes("/")) { $("mainBtn").click(); grab(); continue; }
    now += 400000; await sleep(150); grab();
    $("mainBtn").click(); grab();
  }
  $("skipBtn").click(); grab(); $("resetBtn").click(); grab();
  const text = [...seen].join("\n");
  const englishLeft = lang === "en" ? [] : englishProbe.filter(p => text.includes(p));
  const slots = text.match(/\{\{\w+\}\}|\{d?[\d.\-]+[FC]\}/g) || [];
  const voiceHint = !$("voiceHint").hidden;
  w.close();
  return { englishLeft, slots, errs, spoken, voiceHint };
}
(async () => {
  const allVoices = ["en-US", "de-DE", "fr-FR", "es-ES", "it-IT", "pt-BR", "ja-JP", "ko-KR", "zh-CN"].map(l => ({ name: "Voice " + l, lang: l }));
  for (const lang of ["en", "de", "fr", "es", "it", "pt", "ja", "ko", "zh"]) {
    const r = await runLang(lang, allVoices);
    console.log(`${lang}: English left ${r.englishLeft.length}${r.englishLeft.length ? " " + JSON.stringify(r.englishLeft.slice(0, 4)) : ""} | unfilled tags ${r.slots.length} | errors ${r.errs.length ? r.errs[0] : 0} | spoken ${r.spoken.length} in ${[...new Set(r.spoken.map(s => s.lang))].join(",")} via ${[...new Set(r.spoken.map(s => s.voice))].join(",")}`);
    if (lang === "ja") console.log("   sample speech:", r.spoken.slice(0, 3).map(s => s.text).join(" / "));
  }
  // device with only an English voice, timer set to Korean: should stay silent and say so
  const r = await runLang("ko", [{ name: "Voice en-US", lang: "en-US" }]);
  console.log(`ko on an English-only device: spoken ${r.spoken.length}, hint shown ${r.voiceHint}`);
  // device reporting voices with underscores (some Android builds): pt_BR
  const r2 = await runLang("pt", [{ name: "Android pt", lang: "pt_BR" }]);
  console.log(`pt with "pt_BR" voice: spoken ${r2.spoken.length} via ${[...new Set(r2.spoken.map(s => s.voice))]}`);
})();
