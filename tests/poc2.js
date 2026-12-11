const path = require("path");
const ROOT = path.join(__dirname, "..");
const { JSDOM, VirtualConsole } = require("jsdom"); const fs = require("fs");
const html = fs.readFileSync(process.argv[2] || path.join(ROOT, "dist", "index.html"), "utf8");
const failures = [];
function finish(failures) {
  if (failures.length) { console.log("FAILED:", failures.join("; ")); process.exitCode = 1; }
  else console.log("PASS");
}
// expectNotice: whether the "settings were reset" notice should appear
function trial(label, saved, expectNotice = true) {
  const errs = []; const vc = new VirtualConsole(); vc.on("jsdomError", e => errs.push(e.message.split("\n")[0]));
  const dom = new JSDOM(html, { runScripts: "dangerously", pretendToBeVisual: true, url: "https://example.org/", virtualConsole: vc,
    beforeParse(w) { w.localStorage.setItem("c41TimerV3", saved); } });
  const d = dom.window.document;
  const injected = d.querySelectorAll("[onfocus], img[onerror]").length;
  const drawn = d.querySelectorAll("#steps li, #c41t-steps li").length;
  const notice = d.getElementById("c41t-loadNotice");
  if (injected || !drawn || errs.length || (notice && !notice.hidden) !== expectNotice) failures.push(label);
  console.log(label.padEnd(20), "| injected:", injected, "| timer works:", drawn > 0, "| reset notice:", notice ? !notice.hidden : "n/a", "| errors:", errs[0] ? errs[0].slice(0, 60) : "none");
}
trial("bad 'fills' value", JSON.stringify({ kit: "fpp", edits: { fpp: [{ id: "rinse1", dur: 0, on: true, fills: '3" autofocus onfocus="window.__pwned=true' }] } }));
trial("bad 'rolls' value", JSON.stringify({ kit: "fpp", rolls: "<img src=x onerror=alert(1)>" }));
trial("bad 'pct' value", JSON.stringify({ kit: "fpp", pct: "abc" }));
trial("corrupted JSON", "{not json");
trial("good settings", JSON.stringify({ kit: "cinestill", rolls: 6, tank: 2, vol: 1000, pct: null, edits: {} }), false);
finish(failures);
