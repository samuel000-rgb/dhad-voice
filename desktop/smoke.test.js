// Starts the packaged Windows app and walks through its pages:  node smoke.test.js "dist/win-unpacked/Dhad Voice.exe"
const { spawn } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
const PORT = 9333, data = fs.mkdtempSync(path.join(os.tmpdir(), "dhad-smoke-"));
const app = spawn(path.resolve(process.argv[2]), ["--remote-debugging-port=" + PORT, "--user-data-dir=" + data], { stdio: "inherit" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const finish = (code, msg) => { console.log(msg); app.kill(); process.exit(code); };
setTimeout(() => finish(1, "FAIL timed out"), 60000);

const CHECK = `(async () => {
  const q = (s) => document.querySelector(s), all = (s) => [...document.querySelectorAll(s)], wait = (ms) => new Promise((r) => setTimeout(r, ms)), out = {}, errors = [];
  addEventListener("error", (e) => errors.push(e.message)); addEventListener("unhandledrejection", (e) => errors.push(String(e.reason)));
  for (let i = 0; i < 60 && !q("#tour"); i++) await wait(250);
  out.version = q("#ver").textContent; out.tour = !!q("#tour");
  q("#tour .tskip").click(); await wait(300);
  out.pages = [];
  for (const n of all(".nav")) { n.click(); await wait(150); const p = q(".page:not(.hidden)"); out.pages.push(n.dataset.id + (p && p.id === "pg-" + n.dataset.id && p.querySelector(".help") ? "" : " BROKEN")); }
  const host = window.dhadHost, dir = (await host.paths()).temp, f = dir + "\\\\smoke.txt";
  await host.fs.write(f, "x", true); out.trash = await host.shell.trash(f); out.gone = (await host.fs.stat(f)) === null; out.missing = await host.shell.trash(f);
  const refused = async (fn) => { try { await fn(); return false; } catch (e) { return /blocked|not a folder/.test(e.message); } };
  const P = await host.paths(), wav = P.temp + "\\\\it\u2019s 'x'; $(1).wav";
  const v = document.createElement("audio"), bytes = new Uint8Array(44 + 3200); new DataView(bytes.buffer).setUint32(0, 0x52494646); 
  const d = new DataView(bytes.buffer), s = (o, t) => [...t].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
  s(0, "RIFF"); d.setUint32(4, 36 + 3200, true); s(8, "WAVEfmt "); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 16000, true); d.setUint32(28, 32000, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); s(36, "data"); d.setUint32(40, 3200, true);
  await host.fs.write(wav, bytes, false); await host.files.allow(wav);
  out.plays = await new Promise((r) => { v.oncanplaythrough = () => r(true); v.onerror = () => r(false); v.src = "app://dhad/__local?p=" + encodeURIComponent(wav); });
  out.wavBack = (await host.fs.read(wav)).length;
  await host.secure.set("smoke", "abc"); out.secret = await host.secure.get("smoke"); await host.secure.set("smoke", "");
  const fr = document.createElement("iframe"); out.player = await new Promise((r) => { addEventListener("message", (e) => { if (e.source === fr.contentWindow) r(true); }); setTimeout(() => r(false), 5000); fr.src = "player.html"; document.body.appendChild(fr); }); fr.remove();
  out.locks = {
    readKeyStore: await refused(() => host.fs.read(P.userData + "\\\\secure.json")),
    streamKeyStore: await refused(() => host.files.allow(P.userData + "\\\\secure.json")),
    writeProgram: await refused(() => host.fs.write(P.temp + "\\\\a.exe", "x", true)),
    copyToScript: await refused(() => host.files.copy(wav, P.temp + "\\\\a.bat")),
    openFile: await refused(() => host.shell.openPath(wav)),
    removeFolder: await refused(() => host.fs.remove(P.temp)),
    otherHost: await refused(() => host.http.request("https://example.com/")),
    network: await fetch("https://example.com/", { mode: "no-cors" }).then(() => false, () => true),
    inlineScript: await (async () => { const x = document.createElement("script"); x.textContent = "window.__inline = 1"; document.body.appendChild(x); return !window.__inline; })(),
    camera: await navigator.mediaDevices.getUserMedia({ video: true }).then(() => false, () => true),
  };
  await host.fs.remove(wav); out.removed = (await host.fs.stat(wav)) === null;
  out.errors = errors; return JSON.stringify(out);
})()`;

(async () => {
  let page;
  for (let i = 0; i < 80 && !page; i++) { await sleep(500); try { page = (await (await fetch("http://127.0.0.1:" + PORT + "/json")).json()).find((t) => t.type === "page" && t.url.startsWith("app://")); } catch (e) {} }
  if (!page) finish(1, "FAIL the window did not open");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  const res = await new Promise((r) => { ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id === 1) r(d.result); }; ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression: CHECK, awaitPromise: true, returnByValue: true } })); });
  if (res.exceptionDetails) finish(1, "FAIL " + JSON.stringify(res.exceptionDetails));
  const o = JSON.parse(res.result.value);
  // the Premiere channel answers the panel, not web pages
  const get = (headers) => new Promise((r) => require("http").get({ host: "127.0.0.1", port: 47321, path: "/hello", headers }, (x) => { x.resume(); r(x.statusCode); }).on("error", () => r(0)));
  o.bridge = [await get({}), await get({ Origin: "https://example.com" }), await get({ "Sec-Fetch-Site": "cross-site" }), await get({ Host: "example.com:47321" })];
  console.log(o);
  const good = o.tour && o.pages.length === 8 && !o.pages.some((p) => /BROKEN/.test(p)) && o.trash === true && o.gone && o.missing === false && !o.errors.length && o.plays && o.wavBack === 3244 && o.secret === "abc" && o.player && o.removed && Object.values(o.locks).every(Boolean) && o.bridge.join() === "200,403,403,403" && o.version.includes(require("./package.json").version);
  finish(good ? 0 : 1, good ? "PASS the packaged app starts and every page opens" : "FAIL");
})().catch((e) => finish(1, "FAIL " + e));
