const path = require("path");
const ROOT = path.join(__dirname, "..");
const { JSDOM } = require("jsdom"); const fs = require("fs");
const snippet = fs.readFileSync(path.join(ROOT, "dist", "squarespace-code-block.html"), "utf8");
const site = `<!DOCTYPE html><html><head><style>body{background:white}</style></head><body>
<script>window.jQuery = window.$ = function (sel) { return "site jQuery result"; };</script>
<p id="site-text">My Squarespace page</p><div id="status">site status</div>
${snippet}
<script>window.siteSays = $("p");</script>
</body></html>`;
const dom = new JSDOM(site, { runScripts: "dangerously", pretendToBeVisual: true, url: "https://example.org/" });
const w = dom.window, d = w.document, errs = []; w.addEventListener("error", e => errs.push(e.message));
console.log("Site's $('p') after the timer:", w.siteSays);
console.log("Site's own #status untouched:", d.getElementById("status").textContent);
console.log("Timer drew its steps:", d.querySelectorAll("#c41t-steps li").length, "| timer globals leaked:", ["state","KITS","steps","audio","tick"].filter(k => k in w));
console.log("Body background still white:", w.getComputedStyle(d.body).backgroundColor);
console.log("Errors:", errs.length ? errs : "none");
const failures = [];
if (w.siteSays !== "site jQuery result") failures.push("site's $ was replaced");
if (d.getElementById("status").textContent !== "site status") failures.push("site element changed");
if (!d.querySelectorAll("#c41t-steps li").length) failures.push("timer didn't draw");
if (["state","KITS","steps","audio","tick"].some(k => k in w)) failures.push("timer names leaked");
if (w.getComputedStyle(d.body).backgroundColor !== "rgb(255, 255, 255)") failures.push("site background changed");
if (errs.length) failures.push("script errors");
function finish(failures) {
  if (failures.length) { console.log("FAILED:", failures.join("; ")); process.exitCode = 1; }
  else console.log("PASS");
}
finish(failures);
