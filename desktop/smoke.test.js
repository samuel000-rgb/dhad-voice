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
  const o = JSON.parse(res.result.value); console.log(o);
  const good = o.tour && o.pages.length === 8 && !o.pages.some((p) => /BROKEN/.test(p)) && o.trash === true && o.gone && o.missing === false && !o.errors.length && o.version.includes(require("./package.json").version);
  finish(good ? 0 : 1, good ? "PASS the packaged app starts and every page opens" : "FAIL");
})().catch((e) => finish(1, "FAIL " + e));
