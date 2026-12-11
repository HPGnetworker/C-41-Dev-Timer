const path = require("path");
const ROOT = path.join(__dirname, "..");
const { JSDOM, VirtualConsole } = require("jsdom"); const fs = require("fs");
const errs = []; const vc = new VirtualConsole(); vc.on("jsdomError", e => errs.push(e.message.split("\n")[0]));
const dom = new JSDOM(fs.readFileSync(path.join(ROOT, "dist", "index.html"), "utf8"), { runScripts: "dangerously", pretendToBeVisual: true, url: "https://example.org/", virtualConsole: vc });
const w = dom.window, d = w.document, $ = id => d.getElementById("c41t-" + id);
const set = (id, v) => { const e = $(id); e.value = v; e.dispatchEvent(new w.Event("change")); };
const temps = () => [...d.querySelectorAll("#c41t-steps li")].map(li => li.querySelector(".t").childNodes[0].textContent.trim() + " " + li.querySelector(".t .sub").textContent.replace("· ", "")).join(" | ");
for (const k of ["fpp", "cinestill", "kodak", "rollei", "tetenal", "bellini", "flic"]) {
  set("kit", k);
  for (const u of ["F", "C"]) {
    set("unit", u);
    console.log(`${k} ${u}: header "${$("headSub").textContent}"\n   steps: ${temps()}\n   info: ${$("kitInfo").textContent.slice(0, 140)}\n   first-step note: ${$("stepNote").textContent}  | push hint: ${$("pushHint").textContent}`);
  }
}
const leftover = d.querySelector(".c41t main").textContent.match(/\{d?[\d.\-]+[FC]\}/g);
console.log("untranslated tags left on page:", leftover || "none", "| errors:", errs.length ? errs : "none");
const failures = [];
if (leftover) failures.push("temperature tags left on page");
if (errs.length) failures.push("script errors");
function finish(failures) {
  if (failures.length) { console.log("FAILED:", failures.join("; ")); process.exitCode = 1; }
  else console.log("PASS");
}
finish(failures);
