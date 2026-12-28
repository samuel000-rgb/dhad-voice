/* Dhad Voice for Windows — Electron main process.
 * Serves the UI from app://dhad/ (same origin for the hidden player iframe), and gives the
 * renderer a small, explicit API for files, dialogs, secure key storage, clipboard and HTTPS. */
const { app, BrowserWindow, protocol, net, ipcMain, dialog, shell, safeStorage, clipboard, session, Menu } = require("electron");
const path = require("path");
const fs = require("fs");
const fsp = fs.promises;
const { pathToFileURL } = require("url");
const http = require("http");
const { execFile, spawn } = require("child_process");
const os = require("os");
const crypto = require("crypto");

const UI_DIR = path.join(__dirname, "..", "ui");
app.setAppUserModelId("com.dhadvoice.desktop");
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");
protocol.registerSchemesAsPrivileged([{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);

if (!app.requestSingleInstanceLock()) { app.quit(); }

let win = null;
const ALLOWED = new Set();

/* ---------------- what the UI may touch ----------------
 * The renderer only handles media, text and preset files. Anything else (programs, scripts, the encrypted
 * key store) is refused, unless the user picked that exact file in a Windows dialog. */
const ORIGIN = "app://dhad/";
const FILE_EXT = new Set("wav mp3 m4a aac ogg flac mp4 mov m4v webm mkv avi txt srt vtt md json png jpg jpeg prtextstyle".split(" "));
const PICKED = new Set();
const pick = (p) => { if (p) PICKED.add(path.normalize(p)); return p; };
function safePath(p) {
  if (typeof p !== "string" || p.includes("\0") || !path.isAbsolute(p) || /^[\\/]{2}[.?]/.test(p)) throw new Error("blocked path");
  const n = path.normalize(p);
  if (/^secure\.json/i.test(path.basename(n))) throw new Error("blocked path");
  return n;
}
function safeFile(p) {
  const n = safePath(p);
  if (!PICKED.has(n) && !FILE_EXT.has(path.extname(n).slice(1).toLowerCase())) throw new Error("blocked file type");
  return n;
}
/* pages run only their own scripts and talk only to the app itself; Gemini calls go through http.request below */
function csp(html) {
  const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => " 'sha256-" + crypto.createHash("sha256").update(m[1].replace(/\r\n?/g, "\n")).digest("base64") + "'").join("");
  return "default-src 'none'; script-src 'self'" + hashes + "; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; frame-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'; object-src 'none'";
}

function createWindow() {
  win = new BrowserWindow({
    width: 1240, height: 860, minWidth: 980, minHeight: 640,
    title: "ضاد — Dhad Voice", backgroundColor: "#232323", show: false,
    icon: path.join(__dirname, "..", "build", "icon.png"),
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true, webviewTag: false, spellcheck: false },
  });
  win.once("ready-to-show", () => win.show());
  win.loadURL("app://dhad/index.html");
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if (!url.startsWith(ORIGIN)) { e.preventDefault(); if (/^https:/.test(url)) shell.openExternal(url); } });
}

app.on("web-contents-created", (e, wc) => wc.on("will-attach-webview", (ev) => ev.preventDefault()));
app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  protocol.handle("app", (req) => {
    const u = new URL(req.url);
    if (u.pathname === "/__local") {
      const p = u.searchParams.get("p") || "";
      if (!ALLOWED.has(path.normalize(p))) return new Response("forbidden", { status: 403 });
      return net.fetch(pathToFileURL(p).toString(), { headers: req.headers });
    }
    let rel = decodeURIComponent(u.pathname).replace(/^\/+/, "");
    if (!rel) rel = "index.html";
    const file = path.normalize(path.join(UI_DIR, rel));
    if (!file.startsWith(UI_DIR + path.sep)) return new Response("forbidden", { status: 403 });
    if (/\.html$/i.test(file)) {
      return fsp.readFile(file, "utf8").then((t) => new Response(t, { headers: { "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": csp(t), "X-Content-Type-Options": "nosniff" } }), () => new Response("not found", { status: 404 }));
    }
    return net.fetch(pathToFileURL(file).toString());
  });
  const allow = new Set(["media", "microphone", "clipboard-read", "clipboard-sanitized-write", "fullscreen"]);
  // microphone yes, camera no; and only for the app's own page
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb, d) => cb(allow.has(perm) && String((d && d.requestingUrl) || "").startsWith(ORIGIN) && !((d && d.mediaTypes) || []).includes("video")));
  session.defaultSession.setPermissionCheckHandler((wc, perm, origin, d) => allow.has(perm) && String(origin || "").startsWith("app://dhad") && !(d && d.mediaType === "video"));
  session.defaultSession.webRequest.onBeforeRequest({ urls: ["http://*/*", "https://*/*", "ws://*/*", "wss://*/*"] }, (d, cb) => cb({ cancel: true }));
  createWindow();
});
app.on("window-all-closed", () => app.quit());

/* ---------------- IPC API ---------------- */
const ours = (e) => !!e.senderFrame && !e.senderFrame.parent && e.senderFrame.url.startsWith(ORIGIN);
const h = (name, fn) => ipcMain.handle(name, async (e, ...a) => { if (!ours(e)) throw new Error("blocked sender"); return fn(...a); });
h("paths", () => ({
  ui: UI_DIR, documents: app.getPath("documents"), userData: app.getPath("userData"),
  temp: path.join(app.getPath("temp"), "DhadVoice"), sep: path.sep, version: app.getVersion(),
  platform: process.platform, electron: process.versions.electron,
}));
h("fs.read", async (p) => new Uint8Array(await fsp.readFile(safeFile(p))));
h("fs.readText", async (p) => fsp.readFile(safeFile(p), "utf8"));
h("fs.write", async (p, data, isText) => { p = safeFile(p); await fsp.mkdir(path.dirname(p), { recursive: true }); await fsp.writeFile(p, isText ? data : Buffer.from(data)); return true; });
h("fs.mkdir", async (p) => { await fsp.mkdir(safePath(p), { recursive: true }); return true; });
h("fs.stat", async (p) => { try { const s = await fsp.stat(p); return { isDir: s.isDirectory(), size: s.size, mtimeMs: s.mtimeMs }; } catch (e) { return null; } });
h("fs.remove", async (p) => { await fsp.rm(safeFile(p), { force: true }); return true; });   // single files only, never a folder
h("dialog.open", async (o) => {
  const r = await dialog.showOpenDialog(win, { properties: [o && o.directory ? "openDirectory" : "openFile", "createDirectory"], filters: o && o.filters, defaultPath: o && o.defaultPath });
  return r.canceled ? null : pick(r.filePaths[0]);
});
h("dialog.save", async (o) => { const r = await dialog.showSaveDialog(win, { defaultPath: o && o.defaultPath, filters: o && o.filters }); return r.canceled ? null : pick(r.filePath); });
h("shell.openExternal", async (u) => { if (/^https:\/\//.test(u)) await shell.openExternal(u); return true; });
/* folders only: opening a file would run it */
h("shell.openPath", async (p) => { p = safePath(p); if (!(await fsp.stat(p)).isDirectory()) throw new Error("not a folder"); return shell.openPath(p); });
/* the user's own output files go to the Recycle Bin, never deleted for good. false = the file was already gone */
h("shell.trash", async (p) => {
  p = safeFile(p);
  const s = await fsp.stat(p).catch((e) => { if (e.code === "ENOENT") return null; throw e; });
  if (!s) return false;
  if (!s.isFile()) throw new Error("not a file");
  await shell.trashItem(p); return true;
});
h("shell.showItemInFolder", async (p) => { shell.showItemInFolder(safePath(p)); return true; });
h("clipboard.read", () => clipboard.readText());
h("clipboard.write", (t) => { clipboard.writeText(String(t || "")); return true; });

/* API key: encrypted with the OS keychain (DPAPI on Windows) */
const SECURE = () => path.join(app.getPath("userData"), "secure.json");
async function secureAll() { try { return JSON.parse(await fsp.readFile(SECURE(), "utf8")); } catch (e) { return {}; } }
h("secure.get", async (k) => {
  const all = await secureAll(); const v = all[k]; if (!v) return null;
  try { return v.enc ? safeStorage.decryptString(Buffer.from(v.data, "base64")) : v.data; } catch (e) { return null; }
});
h("secure.set", async (k, val) => {
  const all = await secureAll();
  if (val == null || val === "") delete all[k];
  else if (safeStorage.isEncryptionAvailable()) all[k] = { enc: true, data: safeStorage.encryptString(String(val)).toString("base64") };
  else all[k] = { enc: false, data: String(val) };
  await fsp.mkdir(path.dirname(SECURE()), { recursive: true });
  await fsp.writeFile(SECURE(), JSON.stringify(all));
  return true;
});

/* HTTPS to Gemini from the main process (no browser CORS rules, only Google's API host) */
h("http.request", async (url, opts) => {
  if (!/^https:\/\/generativelanguage\.googleapis\.com\//.test(url)) throw new Error("blocked host");
  const r = await fetch(url, { redirect: "error", method: (opts && opts.method) || "GET", headers: (opts && opts.headers) || {}, body: opts && opts.body });
  return { status: r.status, ok: r.ok, text: await r.text() };
});

/* ---------------- files the UI may stream via app://dhad/__local ---------------- */
h("fs.allow", (p) => { ALLOWED.add(safeFile(p)); return true; });
/* unique file name in a folder: "name.ext", "name (2).ext", ... */
h("fs.unique", async (dir, base, ext) => {
  dir = safePath(dir);
  await fsp.mkdir(dir, { recursive: true });
  for (let i = 1; i < 10000; i++) {
    const name = base + (i > 1 ? " (" + i + ")" : "") + ext;
    try { await fsp.access(path.join(dir, name)); } catch (e) { return path.join(dir, name); }
  }
  return path.join(dir, base + " " + Date.now() + ext);
});
h("fs.copy", async (a, b) => { a = safeFile(a); b = safeFile(b); await fsp.mkdir(path.dirname(b), { recursive: true }); await fsp.copyFile(a, b); return true; });

/* ---------------- drag a file out of the app into any editor ---------------- */
const { nativeImage } = require("electron");
ipcMain.on("drag.start", (e, p) => {
  try {
    if (!ours(e)) return;
    p = safeFile(p);
    const icon = nativeImage.createFromPath(path.join(__dirname, "..", "build", "icon.png")).resize({ width: 48, height: 48 });
    e.sender.startDrag({ file: p, icon });
  } catch (err) {}
});

/* ---------------- which editors are running ---------------- */
const PROCS = { premiere: /Adobe Premiere Pro\.exe/i, aftereffects: /AfterFX\.exe/i, resolve: /Resolve\.exe/i, capcut: /CapCut\.exe/i };
function running() {
  return new Promise((res) => {
    if (process.platform !== "win32") return res({});
    execFile("tasklist", ["/FO", "CSV", "/NH"], { windowsHide: true, maxBuffer: 8 * 1024 * 1024 }, (err, out) => {
      const o = {}; Object.keys(PROCS).forEach((k) => { o[k] = !err && PROCS[k].test(out || ""); }); res(o);
    });
  });
}
h("apps.running", async () => Object.assign(await running(), { premiereBridge: Date.now() - bridge.lastPoll < 4000 }));

/* ---------------- Premiere: local queue that the Dhad panel (v2.10+) polls ---------------- */
const bridge = { jobs: [], done: {}, waiting: new Set(), lastPoll: 0, seq: 0 };
const server = http.createServer((req, res) => {
  // for the Premiere panel only: a web page in a browser always sends one of these headers, or a different Host
  if (!/^(127\.0\.0\.1|localhost):47321$/.test(req.headers.host || "") || /^https?:/i.test(req.headers.origin || "") || req.headers["sec-fetch-site"] || req.headers["sec-fetch-mode"]) { res.writeHead(403); return res.end(); }
  const u = new URL(req.url, "http://127.0.0.1");
  const send = (code, obj) => { res.writeHead(code, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }); res.end(JSON.stringify(obj)); };
  if (u.pathname === "/next") { bridge.lastPoll = Date.now(); return send(200, { job: bridge.jobs.shift() || null }); }
  if (u.pathname === "/done" && req.method === "POST") {
    let b = ""; req.on("data", (c) => { b += c; if (b.length > 65536) req.destroy(); }); req.on("end", () => { try { const j = JSON.parse(b); if (bridge.waiting.has(j.id)) bridge.done[j.id] = j; } catch (e) {} send(200, { ok: true }); });
    return;
  }
  if (u.pathname === "/hello") return send(200, { app: "Dhad Voice", version: app.getVersion() });
  send(404, {});
});
server.on("error", () => {});
server.listen(47321, "127.0.0.1");
h("premiere.send", async (job) => {
  safeFile(job.path);
  const id = "j" + (++bridge.seq);
  bridge.waiting.add(id);
  try { return await placed(id, job); } finally { bridge.waiting.delete(id); }
});
async function placed(id, job) {
  bridge.jobs.push(Object.assign({ id }, job));
  for (let i = 0; i < 60; i++) {               // wait up to 30 s for the panel to place it
    await new Promise((r) => setTimeout(r, 500));
    if (bridge.done[id]) { const d = bridge.done[id]; delete bridge.done[id]; return d; }
  }
  bridge.jobs = bridge.jobs.filter((j) => j.id !== id);
  return { ok: false, timeout: true, msg: "" };
}

/* ---------------- After Effects: run a small script in the open After Effects ---------------- */
function findAfterFX() {
  const roots = [process.env["ProgramFiles"] || "C:\\Program Files", process.env["ProgramW6432"] || ""].filter(Boolean);
  let best = null;
  for (const r of roots) {
    const adobe = path.join(r, "Adobe");
    let dirs = []; try { dirs = fs.readdirSync(adobe).filter((d) => /^Adobe After Effects/i.test(d)); } catch (e) {}
    for (const d of dirs) { const exe = path.join(adobe, d, "Support Files", "AfterFX.exe"); if (fs.existsSync(exe) && (!best || d > best.d)) best = { d, exe }; }
  }
  return best && best.exe;
}
h("ae.send", async (filePath, mode) => {
  filePath = safeFile(filePath);
  const exe = findAfterFX();
  if (!exe) return { ok: false, msg: "لم يُعثر على After Effects على هذا الجهاز." };
  const js = "(function(){app.beginUndoGroup('Dhad Voice');try{var f=new File(" + JSON.stringify(filePath.replace(/\\/g, "/")) + ");" +
    "var bin=null;for(var i=1;i<=app.project.numItems;i++){var it=app.project.item(i);if(it instanceof FolderItem&&it.name=='Dhad Voice'){bin=it;break;}}" +
    "if(!bin)bin=app.project.items.addFolder('Dhad Voice');var item=app.project.importFile(new ImportOptions(f));item.parentFolder=bin;" +
    (mode === "import" ? "" : "var c=app.project.activeItem;if(c&&c instanceof CompItem){var L=c.layers.add(item);L.startTime=c.time;}else{alert('Dhad Voice: افتح كومبوزيشن أولًا، الملف اتعمله Import في فولدر Dhad Voice.');}") +
    "}catch(e){alert('Dhad Voice: '+e.toString());}app.endUndoGroup();})();";
  const tmp = path.join(await fsp.mkdtemp(path.join(os.tmpdir(), "dhad_ae_")), "add.jsx");   // unguessable folder: After Effects runs this file
  await fsp.writeFile(tmp, "\ufeff" + js, "utf8");
  return new Promise((res) => {
    try {
      const p = spawn(exe, ["-r", tmp], { detached: true, stdio: "ignore", windowsHide: true });
      p.on("error", (e) => res({ ok: false, msg: "تعذّر تشغيل After Effects: " + e.message }));
      p.unref(); setTimeout(() => res({ ok: true }), 1500);
    } catch (e) { res({ ok: false, msg: e.message }); }
  });
});

/* ---------------- DaVinci Resolve: queue + a script in Resolve's Workspace ▸ Scripts menu ---------------- */
const RESOLVE_QUEUE = () => path.join(app.getPath("userData"), "resolve_queue.txt");
function resolveScriptsDir() { return path.join(process.env.APPDATA || app.getPath("appData"), "Blackmagic Design", "DaVinci Resolve", "Support", "Fusion", "Scripts", "Utility"); }
const RESOLVE_LUA = (queue) => `-- Dhad Voice: adds the files queued by «ضاد لويندوز» to the open project
local q = ${JSON.stringify(queue)}
local f = io.open(q, "r")
if not f then print("Dhad Voice: nothing queued") return end
local lines = {}
for l in f:lines() do if #l > 0 then table.insert(lines, l) end end
f:close()
local resolve = Resolve()
local proj = resolve:GetProjectManager():GetCurrentProject()
if not proj then print("Dhad Voice: open a project first") return end
local mp = proj:GetMediaPool()
local root = mp:GetRootFolder()
local bin = nil
for _, b in pairs(root:GetSubFolderList()) do if b:GetName() == "Dhad Voice" then bin = b end end
if not bin then bin = mp:AddSubFolder(root, "Dhad Voice") end
if bin then mp:SetCurrentFolder(bin) end
for _, l in ipairs(lines) do
  local mode, p = l:match("^(%w+)|(.+)$")
  if p then
    local items = mp:ImportMedia({ p })
    if items and mode == "append" and proj:GetCurrentTimeline() then mp:AppendToTimeline(items) end
  end
end
local w = io.open(q, "w") if w then w:close() end
print("Dhad Voice: added " .. #lines .. " file(s)")
`;
h("resolve.install", async () => {
  const dir = resolveScriptsDir();
  await fsp.mkdir(dir, { recursive: true });
  await fsp.writeFile(path.join(dir, "Dhad Voice - Add queued files.lua"), RESOLVE_LUA(RESOLVE_QUEUE().replace(/\\/g, "/")), "utf8");
  return { ok: true, dir };
});
h("resolve.send", async (filePath, mode) => {
  filePath = safeFile(filePath);
  const dir = resolveScriptsDir(), script = path.join(dir, "Dhad Voice - Add queued files.lua");
  if (!fs.existsSync(script)) { await fsp.mkdir(dir, { recursive: true }); await fsp.writeFile(script, RESOLVE_LUA(RESOLVE_QUEUE().replace(/\\/g, "/")), "utf8"); }
  await fsp.appendFile(RESOLVE_QUEUE(), (mode === "import" ? "import" : "append") + "|" + filePath.replace(/\\/g, "/") + "\n", "utf8");
  // Resolve Studio accepts external scripts through fuscript; the free version runs it from Workspace ▸ Scripts
  const fus = path.join(process.env["ProgramFiles"] || "C:\\Program Files", "Blackmagic Design", "DaVinci Resolve", "fuscript.exe");
  if (fs.existsSync(fus)) { try { spawn(fus, ["-l", "lua", script], { detached: true, stdio: "ignore", windowsHide: true }).unref(); } catch (e) {} }
  await new Promise((r) => setTimeout(r, 2500));
  let left = ""; try { left = await fsp.readFile(RESOLVE_QUEUE(), "utf8"); } catch (e) {}
  return { ok: true, auto: !left.trim() };
});

/* ---------------- CapCut (and any app): put the file on the clipboard, paste with Ctrl+V ---------------- */
h("clipboard.file", async (p) => new Promise((res) => {
  const filePath = safeFile(p);
  if (process.platform !== "win32") { clipboard.writeText(filePath); return res({ ok: true }); }
  // the name travels as data in an environment variable, so quotes in it can never become part of the command
  execFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", "Set-Clipboard -LiteralPath $env:DHAD_FILE"], { windowsHide: true, env: Object.assign({}, process.env, { DHAD_FILE: filePath }) }, (err) => res({ ok: !err, msg: err ? err.message : "" }));
}));
h("app.launch", async (which) => {
  const map = { capcut: [path.join(process.env.LOCALAPPDATA || "", "CapCut", "Apps", "CapCut.exe")] };
  for (const exe of map[which] || []) { if (fs.existsSync(exe)) { spawn(exe, [], { detached: true, stdio: "ignore" }).unref(); return true; } }
  return false;
});
