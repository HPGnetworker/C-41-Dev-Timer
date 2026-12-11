// Collects every English string the timer can show, so each language file can be
// checked for completeness. Writes strings.json (a sorted list).
const fs = require("fs");
const path = require("path");
const SRC = path.join(__dirname, "..", "src");
const src = fs.readFileSync(path.join(SRC, "timer.src.html"), "utf8");
const out = new Set();
// 1. Fixed labels marked data-i18n in the page.
for (const m of src.matchAll(/<([a-z0-9]+)[^>]*\sdata-i18n[^>]*>([^<]+)</g)) out.add(m[2].trim());
// 2. Text passed to t(), tn(), tr() in the script.
const lit = '"((?:[^"\\\\]|\\\\.)*)"';
for (const m of src.matchAll(new RegExp('\\b(?:t|tr|translate)\\(' + lit, 'g'))) out.add(JSON.parse('"' + m[1] + '"'));
for (const m of src.matchAll(new RegExp('\\btn\\([^,]+,\\s*' + lit + ',\\s*' + lit, 'g'))) { out.add(JSON.parse('"' + m[1] + '"')); out.add(JSON.parse('"' + m[2] + '"')); }
// 3. Kit data: evaluate the KITS block on its own and pull out every text field.
const a = src.indexOf("const A30"), b = src.indexOf("/* ---------- languages");
const KITS = new Function(src.slice(a, b) + "; return { KITS, REMJET };")();
const fields = ["name", "short", "info", "sub", "note", "after", "temp", "pushNote"];
const walk = (o) => { if (!o || typeof o !== "object") return;
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === "string" && (fields.includes(k) || k === "link" || k === "text") && v.trim()) out.add(v);
    else if (k === "note" && typeof v === "string") out.add(v);
    else walk(v);
  } };
walk(KITS.KITS); walk(KITS.REMJET);
// Left out on purpose: product and brand names (they stay as printed on the box),
// strings that are only temperatures or punctuation (nothing to translate), and
// the "English text" example in a code comment.
const KEEP_AS_IS = new Set(["Bellini", "CineStill Cs41", "FPP", "Flic Film", "Kodak", "Rollei", "Tetenal",
  "Bellini C-41 Kit", "CineStill Cs41 2-Bath Kit", "Film Photography Project (FPP) Color Negative Kit",
  "Flic Film C-41 Kit", "Kodak C-41 Film Processing Kit", "Rollei Colorchem C-41 Kit", "Tetenal Colortec C-41 Kit",
  "English text", "."]);
const hasWords = (x) => /[A-Za-z]{2,}/.test(x.replace(/\{\{\w+\}\}/g, "").replace(/\{d?[\d.\-]+[FC]\}/g, ""));
const list = [...out].filter(x => x && !KEEP_AS_IS.has(x) && hasWords(x)).sort();
fs.writeFileSync(path.join(SRC, "strings.json"), JSON.stringify(list, null, 1));
console.log(list.length + " strings");
