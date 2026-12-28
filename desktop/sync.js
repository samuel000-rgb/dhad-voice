// Builds ui/: the voice engine from the Premiere plugin + the desktop app (desktop2/).
const fs = require("fs"), path = require("path");
const SRC = process.argv[2] || "/home/claude/work/plugin", OUT = path.join(__dirname, "ui");
const pkg = require("./package.json");
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const copy = (a, b) => { const s = fs.statSync(a); if (s.isDirectory()) { fs.mkdirSync(b, { recursive: true }); for (const n of fs.readdirSync(a)) copy(path.join(a, n), path.join(b, n)); } else fs.copyFileSync(a, b); };
for (const n of ["main.js", "features.js", "player.html", "presets.default.json", "Dhad_Caption_Style.prtextstyle", "icons", "fonts"]) copy(path.join(SRC, n), path.join(OUT, n));
copy(path.join(__dirname, "desktop", "desktop-shim.js"), path.join(OUT, "desktop-shim.js"));
for (const n of ["index.html", "app.css", "app.js"]) copy(path.join(__dirname, "desktop2", n), path.join(OUT, n));
const patch = (file, pairs) => { let s = fs.readFileSync(path.join(OUT, file), "utf8"); for (const [a, b] of pairs) { if (!s.includes(a)) throw new Error(file + ": missing «" + a.slice(0, 60) + "»"); s = s.replace(a, b); } fs.writeFileSync(path.join(OUT, file), s); };
patch("main.js", [['init().catch((e) => status("خطأ في التشغيل: " + (e.message || e), "err"));', "/* desktop: the plugin UI is not started; app.js drives the engine */"]]);
patch("player.html", [["<script>\n", "<script>\nif (!window.uxpHost && window.parent !== window) window.uxpHost = { postMessage: function (m) { window.parent.postMessage(m, \"*\"); } };\n"]]);
// built-in ambience: only the sounds whose file is present
const AMB = path.join(__dirname, "ambience");
const amb = JSON.parse(fs.readFileSync(path.join(AMB, "index.json"), "utf8")).filter((a) => fs.existsSync(path.join(AMB, a.file)));
fs.mkdirSync(path.join(OUT, "ambience"), { recursive: true });
amb.forEach((a) => fs.copyFileSync(path.join(AMB, a.file), path.join(OUT, "ambience", a.file)));
fs.writeFileSync(path.join(OUT, "ambience", "index.json"), JSON.stringify(amb));
fs.writeFileSync(path.join(OUT, "manifest.json"), JSON.stringify({ name: "Dhad Voice", version: pkg.version }, null, 2));
console.log("ui built from", SRC, "→ v" + pkg.version);
