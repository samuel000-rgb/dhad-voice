// The packaged exe must refuse to run as plain Node, or with changed program files:  node locks.test.js "dist/win-unpacked"
const { spawn, spawnSync } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
const EXE = "Dhad Voice.exe", src = path.resolve(process.argv[2]);
const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "dhad-locks-")), "app");
fs.cpSync(src, dir, { recursive: true });
const data = (n) => "--user-data-dir=" + path.join(dir, "..", n);
const bad = [];

// 1. ELECTRON_RUN_AS_NODE and NODE_OPTIONS are ignored
const mark = path.join(dir, "..", "ran.txt"), js = path.join(dir, "..", "evil.js");
fs.writeFileSync(js, "require('fs').appendFileSync(" + JSON.stringify(mark) + ", 'x')");
spawnSync(path.join(dir, EXE), [js, data("a")], { env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" }, timeout: 8000 });
if (fs.existsSync(mark)) bad.push("runs as Node");
spawnSync(path.join(dir, EXE), [data("b")], { env: { ...process.env, NODE_OPTIONS: "--require " + JSON.stringify(js) }, timeout: 8000 });
if (fs.existsSync(mark)) bad.push("accepts NODE_OPTIONS");

// 2. one changed byte in the program files stops it from opening
const asar = path.join(dir, "resources", "app.asar"), b = fs.readFileSync(asar), at = b.indexOf("Dhad Voice for Windows — Electron main process");
if (at < 0) bad.push("marker not found");
b[at] ^= 1; fs.writeFileSync(asar, b);
const app = spawn(path.join(dir, EXE), ["--remote-debugging-port=9334", data("c")], { stdio: "ignore" });
let closed = false; app.on("exit", () => (closed = true));
(async () => {
  let opened = false;
  for (let i = 0; i < 30 && !closed && !opened; i++) {
    await new Promise((r) => setTimeout(r, 500));
    try { opened = (await (await fetch("http://127.0.0.1:9334/json")).json()).some((t) => t.url.startsWith("app://")); } catch (e) {}
  }
  app.kill();
  if (opened) bad.push("opens with changed files");
  console.log(bad.length ? "FAIL " + bad.join(", ") : "PASS locks hold (changed copy " + (closed ? "closed itself" : "never opened") + ")");
  process.exit(bad.length ? 1 : 0);
})();
