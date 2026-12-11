const path = require("path");
// pathToFileURL builds a correct file address on every system (file:///C:/... on Windows).
const { pathToFileURL } = require("url");
const ROOT = path.join(__dirname, "..");
const puppeteer = require("puppeteer-core");
const failures = [];
function finish(failures) {
  if (failures.length) { console.log("FAILED:", failures.join("; ")); process.exitCode = 1; }
  else console.log("PASS");
}
(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
  for (const f of ["index.html", "squarespace-code-block.html"]) {
    const page = await browser.newPage();
    const problems = [], requests = [];
    page.on("console", m => { if (/Content.Security|Refused|error/i.test(m.text())) problems.push(m.text().slice(0, 140)); });
    page.on("pageerror", e => problems.push("page error: " + e.message));
    page.on("request", r => { if (!r.url().startsWith("file:") && !r.url().startsWith("data:")) requests.push(r.url()); });
    await page.goto(pathToFileURL(path.join(ROOT, "dist", f)).href, { waitUntil: "load" });
    await new Promise(r => setTimeout(r, 500));
    const info = await page.evaluate(async () => {
      await document.fonts.ready;
      const steps = document.querySelectorAll("#c41t-steps li").length;
      document.getElementById("c41t-mainBtn").click();
      return { steps, barlow: document.fonts.check('600 20px "Barlow Condensed"') && [...document.fonts].some(x => x.family.includes("Barlow") && x.status === "loaded"),
               digits: document.getElementById("c41t-digits").textContent, status: document.getElementById("c41t-status").textContent };
    });
    await page.screenshot({ path: path.join(require("os").tmpdir(), f.replace(".html", ".png")), fullPage: false });
    console.log(f, JSON.stringify(info));
    console.log("  outside requests:", requests.length ? requests : "none");
    console.log("  policy/console problems:", problems.length ? problems : "none");
    if (info.steps !== 7 || requests.length || problems.length || (f === "index.html" && !info.barlow)) failures.push(f);
  }
  await browser.close();
  finish(failures);
})().catch(e => { console.error("FAILED", e.message); process.exit(1); });
