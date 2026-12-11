const path = require("path");
const ROOT = path.join(__dirname, "..");
const { JSDOM, VirtualConsole } = require("jsdom"); const fs = require("fs");
const errs = []; const vc = new VirtualConsole(); vc.on("jsdomError", e => errs.push(e.message.split("\n")[0]));
const dom = new JSDOM(fs.readFileSync(path.join(ROOT, "dist", "index.html"), "utf8"), { runScripts: "dangerously", pretendToBeVisual: true, url: "https://example.org/", virtualConsole: vc });
const d = dom.window.document, $ = id => d.getElementById("c41t-" + id);
const show = l => console.log(l.padEnd(18), "| switch aria-checked:", $("unit").getAttribute("aria-checked"), "| header:", $("headSub").textContent, "| clock temp:", $("stepTemp").textContent, "| saved:", JSON.parse(dom.window.localStorage.getItem("c41TimerV3") || "{}").unit);
show("start");
$("unit").click(); show("tap switch");
$("unit").click(); show("tap again");
$("unitC").click(); show("tap °C label");
$("unitF").click(); show("tap °F label");
console.log("errors:", errs.length ? errs : "none");
const failures = [];
// Real conversions, not just the unit sign: FPP's 106°F is 41°C, Kodak's
// 37–39°C is 99–102°F, and Rollei's ±0.3°C tolerance is ±0.5°F (a difference,
// so no +32 offset).
const setSel = (id, v) => { $(id).value = v; $(id).dispatchEvent(new dom.window.Event("change")); };
$("unitC").click();
if ($("unit").getAttribute("aria-checked") !== "true") failures.push("switch not on °C");
if (!$("headSub").textContent.includes("41°C")) failures.push("106°F did not show as 41°C");
$("unitF").click(); setSel("kit", "kodak");
if (!$("headSub").textContent.includes("99–102°F")) failures.push("37–39°C did not show as 99–102°F");
setSel("kit", "rollei");
if (!$("kitInfo").textContent.includes("100°F ±0.5°F")) failures.push("38°C ±0.3°C did not show as 100°F ±0.5°F");
$("unitC").click();
if (!$("kitInfo").textContent.includes("38°C ±0.3°C")) failures.push("Rollei's own °C values not shown exactly");
setSel("kit", "fpp");
if (JSON.parse(dom.window.localStorage.getItem("c41TimerV3")).unit !== "C") failures.push("°C not saved");
$("unitF").click();
if ($("unit").getAttribute("aria-checked") !== "false" || !$("headSub").textContent.includes("°F")) failures.push("°F not applied");
if (errs.length) failures.push("script errors");
function finish(failures) {
  if (failures.length) { console.log("FAILED:", failures.join("; ")); process.exitCode = 1; }
  else console.log("PASS");
}
finish(failures);
