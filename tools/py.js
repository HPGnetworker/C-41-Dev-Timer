// Runs a Python script with whichever Python command this computer has:
// "py" on Windows (the standard launcher), otherwise "python3", then "python".
// Lets the npm scripts work on Windows, Mac and Linux alike.
const { spawnSync } = require("child_process");
const args = process.argv.slice(2);
const candidates = process.platform === "win32" ? ["py", "python", "python3"] : ["python3", "python"];
for (const cmd of candidates) {
  const r = spawnSync(cmd, args, { stdio: "inherit" });
  if (r.error && r.error.code === "ENOENT") continue;   // command not installed, try the next
  process.exit(r.status === null ? 1 : r.status);
}
console.error("Python 3 was not found. Install it from python.org, then try again.");
process.exit(1);
