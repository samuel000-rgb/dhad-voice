/* Dhad Voice for Windows — application UI.
 * The voice engine (Gemini TTS, cleanup, dialects, captions renderer, MOV writer) comes from the
 * Premiere plugin's main.js / features.js, loaded before this file; this file is only the desktop app. */
(function () {
  "use strict";
  const H = window.dhadHost;
  const $ = (id) => document.getElementById(id);
  const qs = (root, s) => root.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  let PATHS = null;

  /* ------------------------------------------------------------------ icons */
  const IC = {
    voice: '<path d="M2 10v3"/><path d="M6 6v11"/><path d="M10 3v18"/><path d="M14 8v7"/><path d="M18 5v13"/><path d="M22 10v3"/>',
    dialog: '<path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z"/><path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1"/>',
    transcribe: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
    captions: '<rect width="18" height="14" x="3" y="5" rx="2"/><path d="M7 15h4M15 15h2M7 11h2M13 11h4"/>',
    tools: '<path d="m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72Z"/><path d="m14 7 3 3"/><path d="M5 6v4"/><path d="M19 14v4"/><path d="M10 2v2"/><path d="M7 8H3"/><path d="M21 16h-4"/><path d="M11 3H9"/>',
    library: '<path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"/>',
    settings: '<line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/>',
    mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/>',
    folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    paste: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    sparkles: '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    wave: '<path d="M2 10v3"/><path d="M6 6v11"/><path d="M10 3v18"/><path d="M14 8v7"/><path d="M18 5v13"/><path d="M22 10v3"/>',
    street: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>',
    car: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9L18 10l-2.7-3.4A2 2 0 0 0 13.700 6H6.500a2 2 0 0 0-1.800 1.100L3 10.500A4 4 0 0 0 2 13v3c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
    food: '<path d="M3 2v7c0 1.100.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.100.9 2 2 2h3Zm0 0v7"/>',
    shop: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    tool: '<path d="M14.700 6.300a1 1 0 0 0 0 1.400l1.600 1.600a1 1 0 0 0 1.400 0l3.770-3.770a6 6 0 0 1-7.940 7.940l-6.910 6.910a2.120 2.120 0 0 1-3-3l6.910-6.910a6 6 0 0 1 7.940-7.940l-3.760 3.760z"/>',
    wind: '<path d="M17.700 7.700a2.500 2.500 0 1 1 1.800 4.300H2"/><path d="M9.600 4.600A2 2 0 1 1 11 8H2"/><path d="M12.600 19.400A2 2 0 1 0 14 16H2"/>',
    waves: '<path d="M2 6c.6.5 1.200 1 2.500 1C7 7 7 5 9.500 5c2.600 0 2.400 2 5 2 2.500 0 2.500-2 5-2 1.300 0 1.900.5 2.500 1"/><path d="M2 12c.6.5 1.200 1 2.500 1 2.500 0 2.500-2 5-2 2.600 0 2.400 2 5 2 2.500 0 2.500-2 5-2 1.300 0 1.900.5 2.500 1"/><path d="M2 18c.6.5 1.200 1 2.500 1 2.500 0 2.500-2 5-2 2.600 0 2.400 2 5 2 2.500 0 2.500-2 5-2 1.300 0 1.900.5 2.500 1"/>',
    rain: '<path d="M4 14.900A7 7 0 1 1 15.710 8h1.790a4.500 4.500 0 0 1 2.500 8.240"/><path d="M16 14v6"/><path d="M8 14v6"/><path d="M12 16v6"/>',
    tree: '<path d="m17 14 3 3.300a1 1 0 0 1-.7 1.700H4.700a1 1 0 0 1-.7-1.700L7 14h-.3a1 1 0 0 1-.7-1.700L9 9h-.2A1 1 0 0 1 8 7.300L12 3l4 4.300a1 1 0 0 1-.8 1.700H15l3 3.300a1 1 0 0 1-.7 1.700H17Z"/><path d="M12 22v-3"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    train: '<rect width="16" height="16" x="4" y="3" rx="2"/><path d="M4 11h16"/><path d="M12 3v8"/><path d="m8 19-2 3"/><path d="m18 22-2-3"/><path d="M8 15h.01"/><path d="M16 15h.01"/>',
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r="1"/>',
    langs: '<path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/>',
    grip: '<circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>',
    key: '<path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/>',
    ext: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    stop: '<rect width="12" height="12" x="6" y="6" rx="2"/>',
    redo: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    film: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18"/><path d="M3 7.5h4"/><path d="M3 12h18"/><path d="M3 16.5h4"/><path d="M17 3v18"/><path d="M17 7.5h4"/><path d="M17 16.5h4"/>',
    text: '<polyline points="4 7 4 4 20 4 20 7"/><line x1="9" x2="15" y1="20" y2="20"/><line x1="12" x2="12" y1="4" y2="20"/>',
    save: '<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/><path d="M7 3v4a1 1 0 0 0 1 1h7"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
  };
  const ic = (n, cls) => '<svg class="i ' + (cls || "") + '" viewBox="0 0 24 24">' + (IC[n] || "") + "</svg>";
  const PLAY = '<svg class="i fill" viewBox="0 0 24 24"><polygon points="7 4 20 12 7 20"/></svg>';
  const PAUSE = '<svg class="i fill" viewBox="0 0 24 24"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';

  /* ------------------------------------------------------------------ small helpers */
  function el(html) { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; }
  function toast(msg, ms) { const t = $("toast"); t.textContent = msg; t.classList.remove("hidden"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add("hidden"), ms || 3200); }
  const fmtTime = (s) => { s = Math.max(0, s || 0); const m = Math.floor(s / 60), x = Math.floor(s % 60); return m + ":" + (x < 10 ? "0" : "") + x; };
  const when = (ts) => { const d = new Date(ts); const z = (n) => (n < 10 ? "0" : "") + n; let h = d.getHours(); const ap = h >= 12 ? "م" : "ص"; h = h % 12 || 12; return d.getDate() + "/" + (d.getMonth() + 1) + " • " + h + ":" + z(d.getMinutes()) + " " + ap; };
  const baseName = (p) => String(p || "").split(/[\\/]/).pop();
  const dirName = (p) => String(p || "").replace(/[\\/][^\\/]*$/, "");
  const localUrl = (p) => "app://dhad/__local?p=" + encodeURIComponent(p);
  async function allow(p) { if (/^ambience\//.test(p)) return p; try { await H.files.allow(p); } catch (e) {} return localUrl(p); }

  /* file names from the first words of the text: "أهلا بيكم في ضاد.wav", then "(2)", "(3)"… */
  function nameFromText(text, fallback) {
    const clean = String(text || "").replace(/[\u064B-\u0652\u0670\u0640]/g, "").replace(/\[[^\]]*\]|<[^>]*>/g, " ")
      .replace(/^[^:\n]{1,30}:\s*/gm, "").replace(/[<>:"\/\\|?*\u0000-\u001f]/g, " ").replace(/[.,،؛;!؟?…«»"'()\[\]{}]/g, " ");
    const words = clean.split(/\s+/).filter(Boolean).slice(0, 4);
    let n = words.join(" ").slice(0, 48).trim();
    return n || fallback || "ضاد";
  }
  const SUB = { voice: "أصوات", dialog: "حوارات", transcript: "تفريغ", caption: "كابشن", tool: "أدوات", recording: "تسجيلات", mix: "أجواء" };
  async function baseDir() {
    const c = LS.get("dhad.saveDir", "");
    if (c) return c;
    return PATHS.documents + PATHS.sep + "ضاد_VO";
  }
  async function kindDir(kind) { return (await baseDir()) + PATHS.sep + (SUB[kind] || "أخرى"); }
  /** Where to write a new output: the kind's folder with a unique name, or a Save dialog when the user asked for that. */
  async function outPath(kind, base, ext, forceAsk) {
    const dir = await kindDir(kind);
    if (forceAsk || LS.get("dhad.askSave", "0") === "1") {
      const p = await H.dialog.save({ defaultPath: dir + PATHS.sep + base + ext, filters: [{ name: ext.slice(1).toUpperCase(), extensions: [ext.slice(1)] }] });
      if (!p) throw new Error("أُلغي الحفظ.");
      return p;
    }
    return await H.files.unique(dir, base, ext);
  }
  async function writeOut(p, data) {
    if (typeof data === "string") await H.fs.write(p, data, true);
    else await H.fs.write(p, data instanceof Uint8Array ? data : new Uint8Array(data), false);
    return p;
  }
  function wavFrom(pcm, rate, ch) { return new Uint8Array(pcmToWav(pcm, rate, ch || 1, 16)); }
  function makeWav16(int16, rate) {
    const n = int16.length, buf = new ArrayBuffer(44 + n * 2), dv = new DataView(buf);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    w(0, "RIFF"); dv.setUint32(4, 36 + n * 2, true); w(8, "WAVE"); w(12, "fmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, rate, true); dv.setUint32(28, rate * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); w(36, "data"); dv.setUint32(40, n * 2, true);
    new Int16Array(buf, 44).set(int16);
    return new Uint8Array(buf);
  }

  /* ------------------------------------------------------------------ records */
  const REC = "dhad.records";
  const recs = () => { try { return JSON.parse(LS.get(REC, "[]")); } catch (e) { return []; } };
  function addRec(r) { const a = recs(); r.id = "r" + Date.now() + Math.random().toString(36).slice(2, 6); r.ts = Date.now(); a.unshift(r); LS.set(REC, JSON.stringify(a.slice(0, 400))); refreshRecs(); return r; }
  function delRec(id) { LS.set(REC, JSON.stringify(recs().filter((r) => r.id !== id))); refreshRecs(); }
  const KIND = { voice: "صوت", dialog: "حوار", transcript: "تفريغ", caption: "كابشن", tool: "أداة", recording: "تسجيل", mix: "أجواء" };
  const isAudio = (p) => /\.(wav|mp3|m4a|aac|ogg|flac)$/i.test(p || "");
  const isMedia = (p) => /\.(wav|mp3|m4a|aac|ogg|flac|mov|mp4|m4v|webm|mkv|avi)$/i.test(p || "");
  const lastAudio = () => recs().find((r) => (r.kind === "voice" || r.kind === "dialog" || (r.kind === "tool" && isAudio(r.path))) && r.path);

  /* ------------------------------------------------------------------ status per page */
  let CUR = null;
  function statusBox(page) { return qs($("pg-" + page), ".status-slot"); }
  function setStatus(page, msg, kind) {
    const box = statusBox(page); if (!box) return;
    box.innerHTML = "";
    if (!msg) return;
    const s = el('<div class="status ' + (kind || "") + '"></div>');
    if (kind === "busy") s.appendChild(el('<span class="spin"></span>'));
    s.appendChild(el("<span></span>")).textContent = msg;
    if (kind === "err" && /\(402\)/.test(msg)) {
      const b = el('<button class="btn sm act">' + ic("ext") + "شحن الرصيد</button>");
      b.onclick = () => H.shell.openExternal(BILLING_URL); s.appendChild(b);
    }
    if (kind === "err" && /مفتاح/.test(msg)) {
      const b = el('<button class="btn sm act">' + ic("key") + "الإعدادات</button>");
      b.onclick = () => go("settings"); s.appendChild(b);
    }
    box.appendChild(s);
  }
  // the engine (plugin code) reports progress through status(); route it to the page that started the job
  window.status = function (msg, kind) { if (CUR) setStatus(CUR, msg, kind); };
  try { status = window.status; } catch (e) {}
  /* activity mark beside each section in the sidebar: spinner while working, ✓ when done, ! on error */
  const ACT = {};
  function navMark(page) {
    const n = document.querySelector('.nav[data-id="' + page + '"]'); if (!n) return;
    let m = n.querySelector(".navst"); if (!m) { m = el('<span class="navst"></span>'); n.appendChild(m); }
    const a = ACT[page] || {};
    m.className = "navst" + (a.busy > 0 ? " busy" : a.state === "ok" ? " ok" : a.state === "err" ? " err" : "");
    m.innerHTML = a.busy > 0 ? "" : a.state === "ok" ? ic("check") : a.state === "err" ? "!" : "";
    m.title = a.busy > 0 ? "جارٍ العمل…" : a.state === "ok" ? "اكتمل" : a.state === "err" ? "حدث خطأ" : "";
  }
  function actStart(page) { const a = ACT[page] = ACT[page] || { busy: 0 }; a.busy++; a.state = ""; navMark(page); }
  function actEnd(page, state) {
    const a = ACT[page] = ACT[page] || { busy: 0 }; a.busy = Math.max(0, a.busy - 1); a.state = state; navMark(page);
    if (!$("pg-" + page).classList.contains("hidden") && document.hasFocus()) setTimeout(() => { if (!(ACT[page].busy > 0) && ACT[page].state === state) { ACT[page].state = ""; navMark(page); } }, 4000);
  }
  async function run(page, btn, fn) {
    if (btn && btn.classList.contains("busy")) return;
    CUR = page;
    if (btn) btn.classList.add("busy");
    actStart(page);
    let state = "ok";
    try { await fn(); }
    catch (e) { state = "err"; setStatus(page, (e && e.message) || String(e), "err"); }
    finally { if (btn) btn.classList.remove("busy"); actEnd(page, state); }
  }
  async function needKey() {
    const k = await getKey();
    if (!k) throw new Error("يلزم مفتاح Gemini API أولًا — أضِفه من الإعدادات.");
    return k;
  }

  /* ------------------------------------------------------------------ components */
  function seg(host, items, value, onChange, cls) {
    host.className = "seg " + (cls || "");
    host.innerHTML = "";
    items.forEach((it) => {
      const d = el("<div>" + (it.icon ? ic(it.icon) : "") + (it.label ? "<span>" + esc(it.label) + "</span>" : "") + "</div>");
      if (it.title) d.title = it.title;
      if (it.id === value) d.classList.add("sel");
      d.onclick = () => { host.querySelectorAll(":scope > div").forEach((x) => x.classList.remove("sel")); d.classList.add("sel"); onChange(it.id); };
      host.appendChild(d);
    });
  }
  /* Gemini voice picker with its own mark (an original four-point sparkle, not Google's logo) */
  const GEM = '<svg class="i gem" viewBox="0 0 24 24"><path fill="url(#gemg)" stroke="none" d="M12 2c.6 5.4 4.6 9.4 10 10-5.4.6-9.4 4.6-10 10-.6-5.4-4.6-9.4-10-10 5.4-.6 9.4-4.6 10-10Z"/></svg>';
  function geminiVoiceDD(gender, autoName, value, onChange) {
    const groups = () => {
      const g = voiceGroups(gender, autoName);
      g.forEach((grp) => grp.items.forEach((it) => { it.icon = GEM; if (it.id) it.actions = voiceActions; }));
      return g;
    };
    return { groups, value, showSub: false, icon: GEM, onChange };
  }
  /* each voice in the menu: listen to it, and mark it as a favourite (favourites are listed first) */
  const favVoices = () => { try { const a = JSON.parse(LS.get("dhad.favVoices", "[]")); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const VPREV = { want: "", busy: {} };
  const VPREV_TEXT = "أهلًا وسهلًا! هذا هو صوتي، وأتمنى أن يعجبك.";
  function voiceActions(row, it, refresh) {
    const play = el('<button class="vact vplay" title="تشغيل عينة من الصوت" aria-label="تشغيل عينة من صوت ' + esc(it.label) + '"></button>');
    const live = PL.ui && PL.ui.voice === it.id;
    play.innerHTML = VPREV.busy[it.id] ? '<span class="spin"></span>' : (live && !PL.a.paused ? PAUSE : PLAY);
    if (live) PL.ui.btn = play;
    play.onclick = (e) => { e.stopPropagation(); previewVoice(it.id, refresh); };
    const on = favVoices().indexOf(it.id) >= 0;
    const fav = el('<button class="vact vfav' + (on ? " on" : "") + '" aria-pressed="' + on + '" title="' + (on ? "إزالة من المفضلة" : "إضافة إلى المفضلة") + '">' + ic("heart") + "</button>");
    fav.onclick = (e) => { e.stopPropagation(); LS.set("dhad.favVoices", JSON.stringify(on ? favVoices().filter((v) => v !== it.id) : favVoices().concat(it.id))); refresh(); };
    row.appendChild(play); row.appendChild(fav);
  }
  /** The first listen generates one short sentence with the user's key; the file is kept, so later listens are free. */
  async function previewVoice(voice, refresh) {
    if (PL.ui && PL.ui.voice === voice) { if (PL.a.paused) PL.a.play(); else PL.a.pause(); return; }
    VPREV.want = voice;
    if (VPREV.busy[voice]) return;
    const p = PATHS.userData + PATHS.sep + "عينات الأصوات" + PATHS.sep + voice + ".wav";
    try {
      let have = false; try { have = !!(await H.fs.stat(p)); } catch (e) {}
      if (!have) {
        const key = await needKey();
        VPREV.busy[voice] = 1; refresh();
        const r = await tts({ voice, temperature: 0.7, style: "", shortStyle: "", rawText: true }, VPREV_TEXT, key);
        let c = r.pcm; try { c = cleanAudio(r.pcm, r.rate, 60); } catch (e) {}
        await writeOut(p, wavFrom(c, r.rate, 1));
      }
      delete VPREV.busy[voice];
      if (VPREV.want === voice && OPEN_DD) await togglePlayPath(p, { btn: el("<span></span>"), voice });   // the menu may have been closed meanwhile
    } catch (e) { toast(e.message || String(e), 6000); }
    finally { delete VPREV.busy[voice]; refresh(); }
  }
  /* copy (selection or everything) and paste at the caret — never replaces the whole text */
  function insertAtCaret(ta, text) {
    const s0 = ta.selectionStart == null ? ta.value.length : ta.selectionStart, e0 = ta.selectionEnd == null ? s0 : ta.selectionEnd;
    ta.focus(); ta.setRangeText(text, s0, e0, "end");
    ta.dispatchEvent(new Event("input"));
  }
  function textButtons(ta, copyBtn, pasteBtn, after) {
    let sel = [0, 0];
    const keep = () => { sel = [ta.selectionStart, ta.selectionEnd]; };
    ["keyup", "mouseup", "select", "input", "blur"].forEach((ev) => ta.addEventListener(ev, keep));
    copyBtn.onclick = async () => {
      const t = sel[1] > sel[0] ? ta.value.slice(sel[0], sel[1]) : ta.value;
      if (!t) return toast("لا يوجد نص للنسخ.");
      await H.clipboard.write(t); toast(sel[1] > sel[0] ? "✓ تم نسخ الجزء المحدد" : "✓ تم نسخ النص كله");
    };
    pasteBtn.onclick = async () => {
      const t = await H.clipboard.read(); if (!t) return toast("الحافظة فارغة.");
      ta.setSelectionRange(sel[0], sel[1]); insertAtCaret(ta, t); keep(); after && after();
    };
  }
  /* ------------------------------------------------------------------ explanations: a box on top of every page + the welcome tour.
     Settings has one switch for all of them. Dismissing twice in a row offers to turn them off. */
  const HELP = {
    voice: ["اكتب النص، واختر اللهجة وطابع الأداء، وستحصل على تعليق صوتي جاهز للمونتاج.", "نصيحة: من قائمة «صوت Gemini» استمع إلى كل صوت، وأضف ما يعجبك إلى المفضلة."],
    dialog: ["اكتب مشهدًا بين شخصين أو ثلاثة، ولكل متحدث صوته ولهجته، وستحصل على الحوار كاملًا في ملف صوتي واحد.", "مثال: إعلان بين زبون وبائع، أو بودكاست قصير بين مذيعين."],
    transcribe: ["حوّل أي تسجيل أو فيديو إلى نص مكتوب، أو إلى ملف ترجمة SRT متزامن مع الكلام.", "مثال: تفريغ لقاء أو بودكاست، أو ترجمة فيديو قبل نشره."],
    captions: ["أنشئ كابشن متحركًا بستايل جاهز وضعه فوق الفيديو في أي برنامج مونتاج، دون كتابة أو ضبط توقيت. ويمكنك ترجمته إلى أي لغة.", "مثال: كابشن طولي لريلز إنستجرام، أو ترجمة إنجليزية لإعلان عربي."],
    ambience: ["اختر صوت المكان، مثل شارع أو مطعم أو شاطئ، وضعه خلف التعليق الصوتي بالمستوى الذي يناسبك.", "مثال: إعلان مطعم خلفه أصوات زبائن وأطباق. ويمكنك إضافة تسجيلاتك الخاصة إلى المكتبة."],
    library: ["هنا كل الملفات التي أنشأتها في البرنامج، مع مكان حفظ كل ملف.", "نصيحة: اسحب أي ملف من هنا إلى برنامج المونتاج مباشرة."],
    settings: ["من هنا تضيف مفتاح Gemini الخاص بك، وتحدد مجلد الحفظ، وتربط ضاد ببرامج المونتاج.", "المفتاح يُحفظ مشفّرًا على جهازك فقط."],
  };
  const HELP_SHOW = {};   // pages that draw their own box (the tools page has one per tool)
  const helpOn = () => LS.get("dhad.helpOff", "0") !== "1";
  function setHelp(on) {
    LS.set("dhad.helpOff", on ? "0" : "1"); LS.set("dhad.helpSkips", "0");
    if (!on) document.querySelectorAll(".help").forEach((b) => b.remove());
    setHelpSwitch();
  }
  function setHelpSwitch() { const b = $("sHelp"); if (b) { b.classList.toggle("on", helpOn()); b.setAttribute("aria-checked", String(helpOn())); } }
  function helpBox(host, text, example) {
    if (!host) return;
    host.innerHTML = "";
    if (!helpOn()) return;
    const b = el('<div class="help"><span class="hi">i</span><div class="ht"><b></b><span></span></div><button class="btn sm ghost">إخفاء</button></div>');
    qs(b, "b").textContent = text; qs(b, ".ht span").textContent = example || "";
    qs(b, "button").onclick = () => { host.innerHTML = ""; helpDismissed(); };
    host.appendChild(b);
  }
  function showHelp(id) { if (HELP_SHOW[id]) HELP_SHOW[id](); else if (HELP[id]) helpBox($("h-" + id), HELP[id][0], HELP[id][1]); }
  /** Called for every hidden box and every skipped tour; the count goes back to 0 when an explanation is left on screen. */
  function helpDismissed() {
    const n = (parseInt(LS.get("dhad.helpSkips", "0"), 10) || 0) + 1;
    LS.set("dhad.helpSkips", String(n));
    if (n < 2) return;
    LS.set("dhad.helpSkips", "0"); LS.set("dhad.tour", "1");
    const m = el('<div class="modal"><div class="mbox ask" role="dialog" aria-modal="true" aria-label="إيقاف الشروحات"><b>هل تريد إيقاف الشروحات؟</b><p>لن تظهر الشروحات في أي صفحة بعد ذلك. ويمكنك تشغيلها مرة أخرى في أي وقت من «الإعدادات».</p><div class="row"><span class="sp"></span><button class="btn keep">الإبقاء عليها</button><button class="btn primary off">إيقاف الشروحات</button></div></div></div>');
    const close = () => { document.removeEventListener("keydown", esc2); m.remove(); };
    const esc2 = (e) => { if (e.key === "Escape") close(); };
    qs(m, ".keep").onclick = close;
    qs(m, ".off").onclick = () => { close(); setHelp(false); toast("✓ أُوقفت الشروحات. يمكنك تشغيلها من «الإعدادات»."); };
    document.addEventListener("keydown", esc2);
    document.body.appendChild(m); qs(m, ".keep").focus();
  }

  /* welcome tour: highlights each section in the sidebar while its page is open behind it */
  const TOUR = [
    { t: "أهلًا بك في ضاد", d: "جولة سريعة تعرّفك على أقسام البرنامج وما يفعله كل قسم. لن تستغرق أكثر من دقيقة." },
    { page: "settings", at: "#keyState", t: "ابدأ بمفتاحك المجاني", d: "يعمل ضاد بمفتاح Gemini الخاص بك. أنشئه مجانًا من Google AI Studio، ثم الصقه في الإعدادات. ويُحفظ على جهازك فقط." },
    { page: "voice", t: "توليد الصوت", d: "اكتب النص، واختر اللهجة والسن وطابع الأداء، وستحصل على تعليق صوتي جاهز." },
    { page: "dialog", t: "حوار", d: "حوار بين شخصين أو ثلاثة في ملف واحد، ويمكن أن يتكلم كل متحدث بلهجة مختلفة." },
    { page: "transcribe", t: "تفريغ الصوت", d: "حوّل أي تسجيل أو فيديو إلى نص، أو إلى ملف ترجمة SRT بتوقيت الكلام." },
    { page: "captions", t: "الكابشن", d: "كابشن متحرك بستايل جاهز، بخلفية شفافة أو كروما خضراء، لأي برنامج مونتاج." },
    { page: "tools", t: "أدوات النص والصوت", d: "حوّل النص من لهجة إلى أخرى، أو ترجمه، أو غيّر صوت تسجيل، أو علّم البرنامج نطق اسم علامتك التجارية." },
    { page: "ambience", t: "مكتبة الأجواء", d: "أصوات أماكن مثل الشارع والمطعم والشاطئ، تدمجها خلف الكلام بضغطة واحدة." },
    { page: "library", t: "المكتبة", d: "كل ملفاتك في مكان واحد. اسحب أي ملف إلى برنامج المونتاج، أو استخدم زر «إرسال إلى»." },
    { page: "settings", t: "الإعدادات", d: "من هنا تغيّر مجلد الحفظ، وتربط برامج المونتاج، وتشغّل الشروحات أو توقفها، وتعيد هذه الجولة." },
  ];
  let TOURING = false;
  /** auto = opened by itself on first launch: only then does skipping count, and it is offered once more next time. */
  function startTour(auto) {
    if (TOURING) return;
    TOURING = true; closeDD();
    const back = LS.get("dhad.page", "voice"); let k = 0;
    const w = el('<div id="tour"><div class="tring"></div><div class="tcard" role="dialog" aria-modal="true" aria-live="polite"><div class="tstep"></div><h4></h4><p></p><div class="row"><button class="btn sm ghost tskip">تخطي الجولة</button><span class="sp"></span><button class="btn sm tprev">السابق</button><button class="btn sm primary tnext"></button></div></div></div>');
    const ring = qs(w, ".tring"), card = qs(w, ".tcard");
    const place = () => {
      const s = TOUR[k], t = s.page && qs(document, s.at || '.nav[data-id="' + s.page + '"]');
      w.classList.toggle("center", !t);
      if (!t) { ring.style.cssText = "left:50%;top:50%;width:0;height:0"; card.style.left = card.style.top = ""; return; }
      const r = t.getBoundingClientRect(), cw = card.offsetWidth, ch = card.offsetHeight;
      ring.style.cssText = "left:" + (r.left - 5) + "px;top:" + (r.top - 5) + "px;width:" + (r.width + 10) + "px;height:" + (r.height + 10) + "px";
      card.style.left = Math.max(12, r.left - cw - 22) + "px";
      card.style.top = Math.max(12, Math.min(window.innerHeight - ch - 12, r.top + r.height / 2 - ch / 2)) + "px";
    };
    const show = () => {
      const s = TOUR[k];
      if (s.page) go(s.page);
      qs(w, ".tstep").textContent = (k + 1) + " من " + TOUR.length;
      qs(w, "h4").textContent = s.t; qs(w, "p").textContent = s.d; card.setAttribute("aria-label", s.t);
      qs(w, ".tprev").classList.toggle("hidden", !k);
      qs(w, ".tskip").classList.toggle("hidden", k === TOUR.length - 1);
      qs(w, ".tnext").textContent = !k ? "ابدأ الجولة" : k === TOUR.length - 1 ? "ابدأ الاستخدام" : "التالي";
      place(); qs(w, ".tnext").focus();
    };
    const end = async (skipped) => {
      window.removeEventListener("resize", place); document.removeEventListener("keydown", keys, true); w.remove();
      const key = await getKey();
      go(!skipped && !key ? "settings" : back);
      TOURING = false;
      if (!skipped) { LS.set("dhad.tour", "1"); LS.set("dhad.helpSkips", "0"); } else if (auto) helpDismissed();
    };
    const next = () => { if (k === TOUR.length - 1) end(false); else { k++; show(); } }, prev = () => { if (k) { k--; show(); } };
    const keys = (e) => {
      if (e.key === "Escape") { e.preventDefault(); end(true); }
      else if (e.key === "ArrowLeft") next();
      else if (e.key === "ArrowRight") prev();
      else if (e.key === "Tab") {   // keep the focus inside the card
        const b = [...card.querySelectorAll("button:not(.hidden)")], i = b.indexOf(document.activeElement);
        e.preventDefault(); b[(i + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus();
      }
    };
    qs(w, ".tskip").onclick = () => end(true); qs(w, ".tprev").onclick = prev; qs(w, ".tnext").onclick = next;
    window.addEventListener("resize", place); document.addEventListener("keydown", keys, true);
    document.body.appendChild(w); show();
  }
  /* languages for transcription, captions and translation */
  const LANGS = [
    { id: "ar", label: "العربية", en: "Arabic", top: 1 }, { id: "en", label: "English", en: "English", top: 1 }, { id: "fr", label: "Français", en: "French", top: 1 },
    { id: "es", label: "Español", en: "Spanish", top: 1 }, { id: "tr", label: "Türkçe", en: "Turkish", top: 1 },
    { id: "de", label: "Deutsch", en: "German" }, { id: "it", label: "Italiano", en: "Italian" }, { id: "pt", label: "Português", en: "Portuguese" }, { id: "ru", label: "Русский", en: "Russian" },
    { id: "fa", label: "فارسی", en: "Persian" }, { id: "ur", label: "اردو", en: "Urdu" }, { id: "hi", label: "हिन्दी", en: "Hindi" }, { id: "id", label: "Bahasa Indonesia", en: "Indonesian" },
    { id: "ms", label: "Bahasa Melayu", en: "Malay" }, { id: "zh", label: "中文", en: "Chinese (Simplified)" }, { id: "ja", label: "日本語", en: "Japanese" }, { id: "ko", label: "한국어", en: "Korean" },
    { id: "nl", label: "Nederlands", en: "Dutch" }, { id: "pl", label: "Polski", en: "Polish" }, { id: "sw", label: "Kiswahili", en: "Swahili" }, { id: "bn", label: "বাংলা", en: "Bengali" }, { id: "el", label: "Ελληνικά", en: "Greek" },
  ];
  const RTL_LANGS = ["ar", "fa", "ur", "he"];
  const langName = (id) => (LANGS.find((l) => l.id === id) || { en: id }).en;
  function langGroups(withAuto, extra) {
    const g = [];
    if (withAuto) g.push({ title: "", items: [{ id: "auto", label: "تلقائي", sub: "يكتشف اللغة وحده" }] });
    if (extra) g.push({ title: "", items: extra });
    g.push({ title: "الأكثر استخدامًا", items: LANGS.filter((l) => l.top).map((l) => ({ id: l.id, label: l.label, find: l.en })) });
    g.push({ title: "كل اللغات", items: LANGS.filter((l) => !l.top).map((l) => ({ id: l.id, label: l.label, find: l.en })) });
    return g;
  }
  async function translateCuesTo(cues, lang) {
    setStatus(CUR, "جارٍ ترجمة الكابشن إلى " + (LANGS.find((l) => l.id === lang) || {}).label + "…", "busy");
    const out = await textModel("You translate subtitle lines into short, natural " + langName(lang) + " subtitle lines. Translate each line on its own, keep the same number of lines and the same order. Return JSON: {\"lines\": [ ... ]}.",
      [{ text: JSON.stringify(cues.map((q) => q.t)) }], { json: true, temperature: 0.2, timeout: 60000, maxTokens: 8192 });
    let j = null; try { j = JSON.parse(out); } catch (e) { const m = /\{[\s\S]*\}/.exec(out); if (m) try { j = JSON.parse(m[0]); } catch (x) {} }
    const lines = j && Array.isArray(j.lines) ? j.lines : null;
    if (!lines || lines.length !== cues.length) throw new Error("عادت الترجمة بعدد أسطر مختلف. أعد المحاولة.");
    return cues.map((q, i) => Object.assign({}, q, { t: String(lines[i]).trim() }));
  }
  let OPEN_DD = null;
  document.addEventListener("mousedown", (e) => { if (OPEN_DD && !OPEN_DD.contains(e.target)) closeDD(); if (!$("pop").contains(e.target) && !e.target.closest("[data-send]")) $("pop").classList.add("hidden"); });
  function closeDD() { if (OPEN_DD) { OPEN_DD.classList.remove("open"); const m = qs(OPEN_DD, ".selmenu"); if (m) m.classList.add("hidden"); OPEN_DD = null; VPREV.want = ""; if (PL.ui && PL.ui.voice) stopPlayer(); } }
  /** Dropdown with groups and optional search. groups: [{title, items:[{id,label,sub,find}]}] */
  function dd(host, o) {
    host.className = "dd";
    const groups = () => (typeof o.groups === "function" ? o.groups() : o.groups);
    const all = []; groups().forEach((g) => g.items.forEach((it) => all.push(it)));
    const cur = all.find((x) => x.id === o.value) || all[0] || { label: "—" };
    host.innerHTML = '<div class="selhead">' + (cur.icon || o.icon || "") + '<span class="v">' + esc(cur.label) + '</span><span class="s">' + esc(o.showSub === false ? "" : (cur.sub || "")) + '</span><span class="sp"></span>' + ic("down") + '</div><div class="selmenu hidden"></div>';
    const menu = qs(host, ".selmenu");
    const fill = (q) => {
      const list = menu.querySelector(".ddlist") || menu.appendChild(el('<div class="ddlist"></div>'));
      list.innerHTML = "";
      q = (q || "").trim().toLowerCase();
      groups().forEach((g) => {
        const items = g.items.filter((it) => !q || (it.label + " " + (it.sub || "") + " " + (it.find || "")).toLowerCase().indexOf(q) >= 0);
        if (!items.length) return;
        if (g.title) list.appendChild(el('<div class="selgrp">' + esc(g.title) + "</div>"));
        items.forEach((it) => {
          const r = el('<div class="selit' + (it.id === o.value ? " on" : "") + '">' + (it.icon || "") + '<span>' + esc(it.label) + '</span><span class="sp"></span><span class="s">' + esc(it.sub || "") + "</span></div>");
          r.onclick = () => { closeDD(); o.value = it.id; o.onChange(it.id); dd(host, o); };
          if (it.actions) it.actions(r, it, () => { const y = menu.scrollTop; fill(q); menu.scrollTop = y; });
          list.appendChild(r);
        });
      });
      if (!list.children.length) list.appendChild(el('<div class="empty">لا توجد نتائج</div>'));
    };
    if (o.search) { const s = el('<input class="in" placeholder="' + esc(o.search) + '">'); s.oninput = () => fill(s.value); menu.appendChild(s); }
    fill("");
    qs(host, ".selhead").onclick = () => {
      const was = OPEN_DD === host; closeDD(); if (was) return;
      OPEN_DD = host; host.classList.add("open"); menu.classList.remove("hidden");
      const s = qs(menu, "input"); if (s) { s.value = ""; fill(""); s.focus(); }
    };
  }
  function dropzone(host, o) {
    host.className = "drop";
    host.innerHTML = '<div class="ic">' + ic(o.icon || "folder") + "</div><b>" + esc(o.title || "اختر ملفًا") + "</b><span>" + esc(o.sub || "يدعم ملفات الصوت والفيديو") + '</span><div class="alt">أو اسحب الملف وأفلته هنا</div>';
    host.onclick = async () => { const p = await H.dialog.open({ filters: [{ name: "Media", extensions: o.ext || MEDIA_EXT }, { name: "All", extensions: ["*"] }] }); if (p) o.onFile(p); };
    host.ondragover = (e) => { e.preventDefault(); host.classList.add("over"); };
    host.ondragleave = () => host.classList.remove("over");
    host.ondrop = (e) => { e.preventDefault(); host.classList.remove("over"); const f = e.dataTransfer.files && e.dataTransfer.files[0]; if (f && f.path) o.onFile(f.path); else toast("اسحب الملف من مستكشف الملفات."); };
  }

  /* ------------------------------------------------------------------ player (one <audio> for the whole app) */
  const PL = { a: $("aud"), ui: null, path: "" };
  function bindPlayer(ui) {
    ui.bar && (ui.bar.onclick = (e) => {
      if (PL.ui !== ui || !PL.a.duration) return;
      const r = ui.bar.getBoundingClientRect();
      PL.a.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * PL.a.duration;
    });
  }
  function paint() {
    const ui = PL.ui; if (!ui) return;
    const d = PL.a.duration || ui.dur || 0, c = PL.a.currentTime || 0, f = d ? Math.min(1, c / d) : 0;
    if (ui.fill) ui.fill.style.width = f * 100 + "%";
    if (ui.knob) ui.knob.style.left = f * 100 + "%";
    if (ui.cur) ui.cur.textContent = fmtTime(c);
    if (ui.durEl && d) ui.durEl.textContent = fmtTime(d);
    ui.btn.innerHTML = PL.a.paused ? PLAY : PAUSE;
  }
  ["timeupdate", "play", "pause", "ended", "loadedmetadata"].forEach((ev) => PL.a.addEventListener(ev, paint));
  async function togglePlayPath(path, ui) {
    if (PL.path === path && PL.ui === ui) { if (PL.a.paused) PL.a.play(); else PL.a.pause(); return; }
    if (PL.ui) { PL.a.pause(); PL.ui.btn.innerHTML = PLAY; }
    PL.ui = ui; PL.path = path; bindPlayer(ui);
    PL.a.src = await allow(path);
    try { await PL.a.play(); } catch (e) { toast("تعذّر تشغيل الملف."); }
  }
  function stopPlayer() { try { PL.a.pause(); } catch (e) {} if (PL.ui) PL.ui.btn.innerHTML = PLAY; PL.ui = null; PL.path = ""; }

  /* ------------------------------------------------------------------ microphone (16 kHz mono WAV) */
  const MICR = { on: false };
  async function micStart() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    const ac = new AudioContext(), src = ac.createMediaStreamSource(stream), proc = ac.createScriptProcessor(4096, 1, 1), chunks = [];
    proc.onaudioprocess = (e) => chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
    src.connect(proc); proc.connect(ac.destination);
    Object.assign(MICR, { on: true, ac, stream, proc, src, chunks, rate: ac.sampleRate, t0: Date.now() });
  }
  function micStop() {
    const r = MICR; MICR.on = false;
    try { r.proc.disconnect(); r.src.disconnect(); r.stream.getTracks().forEach((t) => t.stop()); r.ac.close(); } catch (e) {}
    let n = 0; r.chunks.forEach((c) => (n += c.length));
    const all = new Float32Array(n); let o = 0; r.chunks.forEach((c) => { all.set(c, o); o += c.length; });
    return { wav: makeWav16(resample(all, r.rate, 16000), 16000), secs: n / r.rate };
  }
  function resample(f32, from, to) {
    const ratio = from / to, n = Math.floor(f32.length / ratio), out = new Int16Array(n);
    for (let i = 0; i < n; i++) { let v = f32[Math.floor(i * ratio)]; v = Math.max(-1, Math.min(1, v)); out[i] = v < 0 ? v * 32768 : v * 32767; }
    return out;
  }
  /** A record button: first click records, second click stops → onDone(wavBytes, secs, savedPath) */
  function micButton(btn, onDone, label) {
    btn.innerHTML = ic("mic") + "<span>" + esc(label || "تسجيل بالمايك") + "</span>";
    let timer = null;
    btn.onclick = async () => {
      if (MICR.on && MICR.btn !== btn) return;
      if (!MICR.on) {
        try { await micStart(); } catch (e) { toast("المايك غير متاح. اسمح للبرنامج باستخدام الميكروفون من إعدادات ويندوز (Privacy ← Microphone)."); return; }
        MICR.btn = btn; btn.classList.add("rec");
        const tick = () => { btn.innerHTML = ic("stop") + "<span>إيقاف " + fmtTime((Date.now() - MICR.t0) / 1000) + "</span>"; };
        tick(); timer = setInterval(tick, 400);
        return;
      }
      clearInterval(timer); btn.classList.remove("rec"); btn.innerHTML = ic("mic") + "<span>" + esc(label || "تسجيل بالمايك") + "</span>";
      const r = micStop(); MICR.btn = null;
      if (r.secs < 0.4) { toast("التسجيل قصير جدًا."); return; }
      const p = await outPath("recording", "تسجيل " + new Date().toLocaleDateString("ar-EG").replace(/\//g, "-"), ".wav");
      await writeOut(p, r.wav);
      addRec({ kind: "recording", title: "تسجيل صوتي", path: p, dur: r.secs });
      onDone(r.wav, r.secs, p);
    };
  }

  /* ------------------------------------------------------------------ decoding local media (audio or video) */
  const MEDIA_EXT = ["wav", "mp3", "m4a", "aac", "ogg", "flac", "mp4", "mov", "m4v", "webm", "mkv", "avi"];
  async function decodeLocal(path, maxSec) {
    const res = await fetch(await allow(path));
    if (!res.ok) throw new Error("تعذّر فتح الملف.");
    const ab = await res.arrayBuffer();
    const ac = new AudioContext();
    let buf;
    try { buf = await ac.decodeAudioData(ab); } catch (e) { throw new Error("تعذّرت قراءة الصوت من هذا الملف. جرّب ملف WAV أو MP3 أو MP4."); } finally { try { ac.close(); } catch (e) {} }
    if (maxSec && buf.duration > maxSec + 1) throw new Error("مدة الملف " + fmtTime(buf.duration) + " — الحد الأقصى " + Math.round(maxSec / 60) + " دقيقة.");
    const ch = buf.numberOfChannels, len = buf.length, mono = new Float32Array(len);
    for (let c = 0; c < ch; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) mono[i] += d[i] / ch; }
    const pcm = resample(mono, buf.sampleRate, 16000);
    return { pcm, rate: 16000, secs: pcm.length / 16000 };
  }

  /* ------------------------------------------------------------------ result cards & send-to */
  function fileCard(r, opts) {
    opts = opts || {};
    const kindIcon = /\.(mov|mp4)$/i.test(r.path) ? "film" : (/\.(srt|vtt|txt)$/i.test(r.path) ? "text" : "voice");
    const media = isMedia(r.path), audio = isAudio(r.path) || /\.(mp4|mov|m4v|webm)$/i.test(r.path) && opts.playVideo;
    const c = el('<div class="fcard drag" draggable="true">' +
      '<div class="fhead">' + (audio ? '<button class="play">' + PLAY + "</button>" : '<div class="ficon ' + (kindIcon === "film" ? "vid" : kindIcon === "text" ? "txt" : "") + '">' + ic(kindIcon) + "</div>") +
      '<div class="finfo"><div class="fname"></div><div class="fmeta"></div></div></div>' +
      (audio ? '<div class="seek"><span class="t c">0:00</span><div class="bar"><div class="tr"></div><div class="fl"></div><div class="kn"></div></div><span class="t d">' + fmtTime(r.dur) + "</span></div>" : "") +
      '<div class="factions"></div></div>');
    qs(c, ".fname").textContent = baseName(r.path);
    qs(c, ".fmeta").textContent = (r.meta ? r.meta + " • " : "") + (r.dur ? fmtTime(r.dur) + " • " : "") + dirName(r.path);
    if (audio) {
      const ui = { btn: qs(c, ".play"), bar: qs(c, ".bar"), fill: qs(c, ".fl"), knob: qs(c, ".kn"), cur: qs(c, ".t.c"), durEl: qs(c, ".t.d"), dur: r.dur };
      ui.btn.onclick = () => togglePlayPath(r.path, ui);
    }
    const acts = qs(c, ".factions");
    const add = (icon, label, fn, cls) => { const b = el('<button class="btn sm ' + (cls || "") + '">' + ic(icon) + "<span>" + label + "</span></button>"); b.onclick = fn; acts.appendChild(b); return b; };
    add("folder", "إظهار في المجلد", () => H.shell.showItemInFolder(r.path));
    add("save", "حفظ نسخة في…", () => saveCopy(r.path));
    if (media) { const b = add("send", "إرسال إلى", (e) => openSend(b, r), "primary"); b.setAttribute("data-send", "1"); }
    (opts.extra || []).forEach((x) => add(x.icon, x.label, x.fn));
    acts.appendChild(el('<span class="sp"></span>'));
    if (media) acts.appendChild(el('<span class="dragtip">' + ic("grip") + "اسحب الملف إلى أي برنامج مونتاج</span>"));
    c.ondragstart = (e) => { e.preventDefault(); H.drag(r.path); };
    return c;
  }
  async function saveCopy(path) {
    const ext = (path.match(/\.[^.\\/]+$/) || [""])[0];
    const p = await H.dialog.save({ defaultPath: PATHS.documents + PATHS.sep + baseName(path), filters: [{ name: ext.slice(1).toUpperCase(), extensions: [ext.slice(1)] }] });
    if (!p) return;
    await H.files.copy(path, p); toast("✓ حُفظت نسخة في " + dirName(p));
  }
  /** Repeated texts share a title; the file name carries the number: "… (2)", "… (3)". */
  function recTitle(r) {
    const file = baseName(r.path || "").replace(/\.[^.]+$/, "");
    return !r.title || (file.indexOf(r.title + " (") === 0 && /^ \(\d+\)$/.test(file.slice(r.title.length))) ? file : r.title;
  }
  /** Library: the bin button removes the file itself, so it always asks first. */
  function askDeleteFile(r) {
    const files = [r.path].concat(r.srt ? [r.srt] : []).filter(Boolean);
    const m = el('<div class="modal"><div class="mbox ask" role="alertdialog" aria-modal="true" aria-label="حذف الملف من الجهاز"><b>' + (files.length > 1 ? "حذف الملفين من جهازك؟" : "حذف الملف من جهازك؟") + '</b><p class="delf"></p><div class="delwarn">تنبيه: سيُحذف الملف الأصلي من جهازك وليس من المكتبة فقط، وأي مشروع مونتاج يستخدمه سيفقده. سيُنقل إلى سلة المحذوفات، ويمكنك استعادته منها.</div><div class="row"><button class="btn ghost only">إزالة من المكتبة فقط</button><span class="sp"></span><button class="btn no">إلغاء</button><button class="btn del">' + ic("trash") + "<span>حذف من الجهاز</span></button></div></div></div>");
    qs(m, ".delf").textContent = files.map(baseName).join("\n"); qs(m, ".delf").title = files.join("\n");
    const close = () => { document.removeEventListener("keydown", key); m.remove(); };
    const key = (e) => { if (e.key === "Escape") close(); };
    qs(m, ".no").onclick = close;
    qs(m, ".only").onclick = () => { close(); delRec(r.id); toast("✓ أُزيل من المكتبة، والملف باقٍ على جهازك."); };
    qs(m, ".del").onclick = async () => {
      if (qs(m, ".del").disabled) return;
      qs(m, ".del").disabled = true;
      if (files.indexOf(PL.path) >= 0) { stopPlayer(); PL.a.removeAttribute("src"); PL.a.load(); }   // Windows can't move a file that is still open
      try {
        let moved = 0;
        for (const f of files) if (await H.shell.trash(f)) moved++;
        close();
        LS.set(REC, JSON.stringify(recs().filter((x) => x.id !== r.id && x.path !== r.path))); refreshRecs();
        toast(moved ? "✓ نُقل الملف إلى سلة المحذوفات." : "الملف غير موجود على الجهاز، وأُزيل من المكتبة.");
      } catch (e) { close(); toast("تعذّر حذف الملف. قد يكون مفتوحًا في برنامج آخر؛ أغلقه ثم أعد المحاولة.", 6000); }
    };
    document.addEventListener("keydown", key);
    document.body.appendChild(m); qs(m, ".no").focus();
  }
  /** delFile: in the library the button deletes the file (after a warning); in the other lists it only removes the line. */
  function recRow(r, delFile) {
    const audio = isAudio(r.path);
    const row = el('<div class="rec" draggable="true">' + (audio ? '<button class="play">' + PLAY + "</button>" : '<div class="ficon ' + (/\.(mov|mp4)$/i.test(r.path) ? "vid" : "txt") + '">' + ic(/\.(mov|mp4)$/i.test(r.path) ? "film" : "text") + "</div>") +
      '<div class="finfo"><div class="fname"></div><div class="fmeta"></div></div>' +
      '<button class="btn sm ghost icon" title="إظهار في المجلد">' + ic("folder") + "</button>" +
      (isMedia(r.path) ? '<button class="btn sm ghost icon" data-send="1" title="إرسال إلى">' + ic("send") + "</button>" : "") +
      '<button class="btn sm ghost icon" title="' + (delFile ? "حذف الملف" : "إزالة من السجل") + '">' + ic(delFile ? "trash" : "x") + "</button></div>");
    qs(row, ".fname").textContent = recTitle(r);
    qs(row, ".fmeta").textContent = KIND[r.kind] + " • " + when(r.ts) + (r.dur ? " • " + fmtTime(r.dur) : "") + " • " + baseName(r.path);
    if (audio) { const ui = { btn: qs(row, ".play"), dur: r.dur }; ui.btn.onclick = () => togglePlayPath(r.path, ui); }
    const bs = row.querySelectorAll(".btn");
    bs[0].onclick = () => H.shell.showItemInFolder(r.path);
    if (isMedia(r.path)) bs[1].onclick = () => openSend(bs[1], r);
    bs[bs.length - 1].onclick = () => (delFile ? askDeleteFile(r) : delRec(r.id));
    row.ondragstart = (e) => { e.preventDefault(); H.drag(r.path); };
    return row;
  }
  const REC_HOSTS = [];
  function recList(host, filter) { REC_HOSTS.push({ host, filter }); paintRecs(host, filter); }
  function paintRecs(host, filter) {
    host.innerHTML = "";
    const list = recs().filter(filter).slice(0, 60);
    if (!list.length) { host.appendChild(el('<div class="empty">لا توجد ملفات بعد — كل ما تولّده سيظهر هنا مع مكان حفظه.</div>')); return; }
    list.forEach((r) => host.appendChild(recRow(r, host.id === "lList")));
  }
  /** Empties one list after a second click. Only the list: the audio files stay in their folder. */
  function clearRecsButton(btn, kind) {
    const lbl = qs(btn, "span"), idle = lbl.textContent; let t = null;
    const reset = () => { clearTimeout(t); t = null; lbl.textContent = idle; btn.classList.remove("danger"); };
    btn.title = "يمسح القائمة فقط، وتبقى ملفات الصوت في المجلد";
    btn.onclick = () => {
      if (!recs().some((r) => r.kind === kind)) return toast("السجل فارغ.");
      if (!t) { lbl.textContent = "تأكيد مسح السجل؟"; btn.classList.add("danger"); t = setTimeout(reset, 4000); return; }
      reset(); stopPlayer();
      LS.set(REC, JSON.stringify(recs().filter((r) => r.kind !== kind))); refreshRecs();
      toast("✓ مُسح السجل، وملفات الصوت باقية في المجلد.");
    };
  }
  function refreshRecs() { REC_HOSTS.forEach((x) => paintRecs(x.host, x.filter)); }

  /* send to editors */
  async function openSend(anchor, r) {
    const pop = $("pop");
    pop.innerHTML = '<div class="popnote">جارٍ فحص البرامج المفتوحة…</div>';
    const rc = anchor.getBoundingClientRect();
    pop.style.top = Math.min(window.innerHeight - 420, rc.bottom + 6) + "px";
    pop.style.left = Math.max(12, rc.left - 120) + "px";
    pop.classList.remove("hidden");
    let st = {};
    try { st = await H.apps.running(); } catch (e) {}
    const name = baseName(r.path), vid = /\.(mov|mp4)$/i.test(r.path);
    pop.innerHTML = "";
    const head = (title, on, onTxt, offTxt) => pop.appendChild(el('<div class="pophd">' + esc(title) + '<span class="st ' + (on ? "on" : "") + '">' + esc(on ? onTxt : offTxt) + "</span></div>"));
    const item = (icon, label, fn) => { const d = el('<div class="popit">' + ic(icon) + "<span>" + esc(label) + "</span></div>"); d.onclick = () => { pop.classList.add("hidden"); fn(); }; pop.appendChild(d); };
    head("Adobe Premiere Pro", st.premiereBridge, "متصل", st.premiere ? "افتح لوحة ضاد" : "غير مفتوح");
    item("plus", vid ? "على تراك فيديو جديد عند مؤشر التشغيل" : "في أول مكان فارغ عند مؤشر التشغيل", () => sendPremiere(r, vid ? "new" : "empty"));
    if (!vid) item("plus", "على تراك صوت جديد عند مؤشر التشغيل", () => sendPremiere(r, "new"));
    item("download", "استيراد إلى المشروع فقط", () => sendPremiere(r, "import"));
    pop.appendChild(el('<div class="popsep"></div>'));
    head("Adobe After Effects", st.aftereffects, "مفتوح", "غير مفتوح");
    item("plus", "طبقة جديدة في الكومبوزيشن المفتوح", () => sendAE(r, "layer"));
    item("download", "استيراد إلى المشروع فقط", () => sendAE(r, "import"));
    pop.appendChild(el('<div class="popsep"></div>'));
    head("DaVinci Resolve", st.resolve, "مفتوح", "غير مفتوح");
    item("plus", "إضافة إلى آخر التايم لاين", () => sendResolve(r, "append"));
    item("download", "استيراد إلى Media Pool فقط", () => sendResolve(r, "import"));
    pop.appendChild(el('<div class="popsep"></div>'));
    head("CapCut", st.capcut, "مفتوح", "غير مفتوح");
    item("paste", "نسخ الملف للصقه في CapCut (Ctrl+V)", () => sendClip(r, "CapCut"));
    item("copy", "نسخ الملف لأي برنامج آخر", () => sendClip(r, ""));
    pop.appendChild(el('<div class="popnote">أو اسحب الملف من البطاقة وأفلته مباشرة على التايم لاين.</div>'));
    void name;
  }
  async function sendPremiere(r, mode) {
    toast("جارٍ الإرسال إلى بريمير…", 30000);
    const res = await H.apps.premiere({ path: r.path, name: baseName(r.path), mode, dur: r.dur || 1 });
    if (res.timeout) toast("بريمير لم يستلم الملف. افتح لوحة «ضاد» داخل بريمير (الإصدار 2.10 أو أحدث) ثم أعد المحاولة.", 7000);
    else toast(res.msg || (res.ok ? "✓ تم" : "تعذّر"), 6000);
  }
  async function sendAE(r, mode) {
    const res = await H.apps.ae(r.path, mode);
    toast(res.ok ? "✓ أُرسل إلى After Effects" + (mode === "layer" ? " — سيُضاف كطبقة عند الوقت الحالي في الكومبوزيشن المفتوح." : ".") : (res.msg || "تعذّر الإرسال."), 6000);
  }
  async function sendResolve(r, mode) {
    const res = await H.apps.resolve(r.path, mode);
    toast(res.auto ? "✓ أُضيف إلى DaVinci Resolve." : "الملف جاهز. في Resolve افتح: Workspace ← Scripts ← Dhad Voice - Add queued files", 9000);
  }
  async function sendClip(r, app) {
    const res = await H.apps.clipFile(r.path);
    toast(res.ok ? "✓ نُسخ الملف" + (app ? " — افتح " + app + " واضغط Ctrl+V داخل الوسائط أو التايم لاين." : " — الصقه بـ Ctrl+V.") : "تعذّر النسخ.", 6000);
  }

  /* ------------------------------------------------------------------ data (voices file) */
  async function loadData() {
    let def = null;
    try { def = JSON.parse(await H.fs.readText(PATHS.ui + PATHS.sep + "presets.default.json")); } catch (e) { def = { voices: { male: ["Daro"], female: ["Nika"] }, presets: [] }; }
    try { const f = await presetsFile(true); DATA = JSON.parse(await f.read()); if (!DATA || !Array.isArray(DATA.presets)) throw 0; } catch (e) { DATA = def; }
    if (!DATA.voices) DATA.voices = def.voices;
    if (!DATA.model) DATA.model = def.model || DEFAULT_TTS_MODEL;
    if (!DATA.textModel) DATA.textModel = def.textModel || DEFAULT_TEXT_MODEL;
    if (!DATA.builderVoices && def.builderVoices) DATA.builderVoices = def.builderVoices;
  }

  /* ------------------------------------------------------------------ dialects: Egyptian variants */
  const EGY = [
    { id: "egy_shaabi", label: "مصري شعبي", sub: "شوارع القاهرة", en: "street (shaabi) Cairene Egyptian", nat: "Egyptian", city: "Cairo", accent: "Cairo working-class street Egyptian (baladi/shaabi): fast, punchy and expressive, with street energy and slang." },
    { id: "egy_posh", label: "مصري راقي", sub: "الزمالك والتجمع", en: "upscale Cairene Egyptian", nat: "Egyptian", city: "Zamalek, Cairo", accent: "Polished upscale Cairene Egyptian with a soft, refined delivery and natural English words, the way young professionals in Zamalek speak." },
    { id: "egy_alex", label: "إسكندراني", sub: "الإسكندرية", en: "Alexandrian Egyptian", nat: "Egyptian", city: "Alexandria", accent: "Authentic Alexandrian Egyptian Arabic with the coastal Alexandrian lilt, stretched vowels and typical Alexandrian expressions." },
    { id: "egy_saidi", label: "صعيدي", sub: "صعيد مصر", en: "Upper Egyptian (Saidi)", nat: "Upper Egyptian", city: "Sohag", accent: "Authentic Saidi (Upper Egyptian) Arabic: ق pronounced as a hard g, ج as a soft dj, with the strong, rhythmic Saidi melody." },
    { id: "egy_fallahi", label: "فلاحي", sub: "ريف الدلتا", en: "rural Delta (Fallahi) Egyptian", nat: "Egyptian", city: "the Nile Delta countryside", accent: "Rural Nile Delta (Fallahi) Egyptian Arabic, earthy and warm, with the countryside melody and vowel colouring of the Delta villages." },
    { id: "egy_bedouin", label: "بدوي مصري", sub: "سيناء ومطروح", en: "Egyptian Bedouin", nat: "Egyptian Bedouin", city: "Sinai", accent: "Egyptian Bedouin Arabic from Sinai and Matrouh: ق as g, a dry desert melody close to the Bedouin dialects of the region." },
  ];
  EGY.forEach((d) => {
    if (DIALECTS.some((x) => x.id === d.id)) return;
    DIALECTS.push({ id: d.id, label: d.label, group: "egypt", en: d.en, nat: d.nat, city: d.city, color: "#d9822b", m: "Karim", f: "Salma", b: "Adam", g: "Farida", accent: d.accent });
    DIAL_SUB[d.id] = d.sub;
  });
  /* dialogue only: a speaker who isn't an Arab */
  const FOREIGN = [
    { id: "foreign_ar", label: "أجنبي (عربي)", sub: "بلكنة أجنبية", en: "Arabic with a foreign accent", hint: "Arabic spoken by a foreigner, with a clear English accent" },
    { id: "foreign_en", label: "أجنبي (إنجليزي)", sub: "نص إنجليزي", en: "English", hint: "Native American English" },
  ];
  FOREIGN.forEach((d) => { DIALECTS.push({ id: d.id, label: d.label, group: "foreign", en: d.en, nat: "foreign", city: "", color: "#64748b", m: "Adam", f: "Emma", b: "Leo", g: "Lily", accent: d.hint + ".", hint: d.hint }); DIAL_SUB[d.id] = d.sub; });
  DIAL_SUB.egyptian = "قاهري";
  const DGROUPS = [
    { title: "الأكثر استخدامًا", ids: ["saudi", "gulf", "egyptian", "msa"] },
    { title: "مصر", ids: ["egyptian", "egy_shaabi", "egy_posh", "egy_alex", "egy_saidi", "egy_fallahi", "egy_bedouin"] },
    { title: "الخليج", ids: ["kuwaiti", "qatari", "bahraini", "omani"] },
    { title: "باقي الدول العربية", ids: ["yemeni", "iraqi", "sudanese", "syrian", "lebanese", "jordanian", "palestinian", "libyan", "tunisian", "algerian", "moroccan", "mauritanian"] },
  ];
  const dialectGroups = () => DGROUPS.map((g) => ({ title: g.title, items: g.ids.map((id) => { const d = pick(DIALECTS, id); return { id, label: d.id === "egyptian" && g.title === "مصر" ? "مصري قاهري" : d.label, sub: DIAL_SUB[id], find: d.en + " " + d.city }; }) }));
  const spkDialGroups = () => dialectGroups().concat({ title: "متحدث أجنبي", items: FOREIGN.map((d) => ({ id: d.id, label: d.label, sub: d.sub, find: d.en + " english foreign" })) });
  const toneGroups = (fx) => {
    const g = [{ title: "الأداء", items: TONES.filter((t) => !t.special).map((t) => ({ id: t.id, label: t.label, sub: TONE_SUB[t.id] })) }];
    if (fx) g.push({ title: "مؤثرات خاصة", items: TONES.filter((t) => t.special).map((t) => ({ id: t.id, label: t.label, sub: TONE_SUB[t.id] })) });
    return g;
  };
  const PACE = [{ id: "normal", label: "طبيعية" }, { id: "slow", label: "هادئة" }, { id: "fast", label: "سريعة" }];
  const PACE_STYLE = { normal: "", slow: " Slow, unhurried pace with natural pauses.", fast: " Brisk, energetic pace." };
  const TEXTURE = [{ id: "normal", label: "طبيعية", sub: "كما هي" }, { id: "warm", label: "دافئة", sub: "قريبة ومريحة" }, { id: "deep", label: "عميقة رخيمة", sub: "طبقة منخفضة" }, { id: "bright", label: "مشرقة", sub: "واضحة وحيوية" }, { id: "husky", label: "مبحوحة", sub: "خامة خشنة" }, { id: "soft", label: "ناعمة", sub: "هادئة وخفيفة" }];
  const TEX_STYLE = { normal: "", warm: " Warm, rounded tone.", deep: " Deep, resonant, rich low tone.", bright: " Bright, clear, forward tone.", husky: " Slightly husky, textured voice.", soft: " Soft, gentle, airy tone." };
  const voiceGroups = (gender, autoName) => {
    const all = ((DATA && DATA.voices) || {})[gender] || [], fav = favVoices().filter((v) => all.indexOf(v) >= 0), item = (v) => ({ id: v, label: v });
    return [
    { title: "", items: [{ id: "", label: "تلقائي", sub: autoName ? "حاليًا " + autoName : "حسب النوع والسن واللهجة" }] },
    { title: "المفضلة", items: fav.map(item) },
    { title: gender === "female" ? "أصوات نسائية" : "أصوات رجالية", items: all.filter((v) => fav.indexOf(v) < 0).map(item) },
    ];
  };

  /* ------------------------------------------------------------------ navigation */
  const PAGES = [
    { id: "voice", label: "توليد الصوت", icon: "voice", sec: "الإنتاج" },
    { id: "dialog", label: "حوار", icon: "dialog" },
    { id: "transcribe", label: "تفريغ الصوت", icon: "transcribe" },
    { id: "captions", label: "الكابشن", icon: "captions" },
    { id: "tools", label: "أدوات النص والصوت", icon: "tools" },
    { id: "ambience", label: "مكتبة الأجواء", icon: "wave" },
    { id: "library", label: "المكتبة", icon: "library", sec: "الملفات" },
    { id: "settings", label: "الإعدادات", icon: "settings" },
  ];
  function go(id) {
    closeDD(); $("pop").classList.add("hidden");
    if (!TOURING && document.querySelector(".page:not(.hidden) .help")) LS.set("dhad.helpSkips", "0");   // read, not dismissed
    document.querySelectorAll(".nav").forEach((n) => n.classList.toggle("sel", n.dataset.id === id));
    document.querySelectorAll(".page").forEach((p) => p.classList.toggle("hidden", p.id !== "pg-" + id));
    LS.set("dhad.page", id);
    if (ACT[id] && !(ACT[id].busy > 0)) { ACT[id].state = ""; navMark(id); }
    $("main").scrollTop = 0;
    showHelp(id);
    const f = ON_SHOW[id]; if (f) f();
  }
  const ON_SHOW = {};
  function page(id, title, sub, body) {
    const p = el('<section class="page hidden" id="pg-' + id + '"><div class="phead"><div><h1>' + esc(title) + "</h1><p>" + esc(sub) + '</p></div></div><div id="h-' + id + '"></div>' + body + "</section>");
    $("pages").appendChild(p);
    return p;
  }

  /* ================================================================== VOICE */
  const VS = Object.assign({ gender: "male", age: "adult", dialect: "saudi", tone: "ad", pace: "normal", texture: "normal", voice: "" }, (() => { try { return JSON.parse(LS.get("dhad.voice", "{}")); } catch (e) { return {}; } })());
  const saveVS = () => LS.set("dhad.voice", JSON.stringify(VS));
  function buildVoice() {
    const d = pick(DIALECTS, VS.dialect), t = pick(TONES, VS.tone), a = pick(AGES, VS.age);
    const voice = VS.voice || voiceFor(VS.gender, VS.age, ["egy_shaabi", "egy_posh", "egy_alex", "egy_saidi", "egy_fallahi", "egy_bedouin"].indexOf(d.id) >= 0 ? "egyptian" : d.id);
    const style = compactStyle(VS.gender, VS.age, d.id, t.id) + (PACE_STYLE[VS.pace] || "") + (TEX_STYLE[VS.texture] || "");
    return { id: [d.id, VS.gender, VS.age, t.id].join("_"), name: d.label + " • " + (VS.gender === "female" ? "أنثى" : "ذكر") + " " + ageLabel(a, VS.gender) + " • " + t.label,
      voice, temperature: t.temp, style, shortStyle: style, color: d.color, chorus: !!t.chorus };
  }
  /* ---------------- brand names: saved pronunciations with the user's own recording ---------------- */
  const brandDir = () => PATHS.userData + PATHS.sep + "العلامات التجارية";
  const lexList = () => (Array.isArray(DATA.lexicon) ? DATA.lexicon : (DATA.lexicon = []));
  const lexRe = (w) => new RegExp("(^|[\\s\"'«»()\\[\\]،,.!?؟:;…\\-])" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?=$|[\\s\"'«»()\\[\\]،,.!?؟:;…\\-])", "i");
  function paintBrands() {
    const box = $("vBrands"); if (!box) return;
    const text = $("vText").value, found = lexList().filter((e) => e.w && lexRe(e.w).test(text));
    box.innerHTML = "";
    if (!found.length) { box.appendChild(el('<div class="hint">' + (lexList().length ? "لا توجد في النص أسماء محفوظة. اكتب اسم العلامة في النص، أو اختره من «استخدام نطق محفوظ»." : "سجّل نطق اسم البراند مرة واحدة بصوتك، وكل الأصوات بعد كده هتنطقه زيك بالظبط.") + "</div>")); return; }
    const row = el('<div class="brands"></div>');
    found.forEach((e) => {
      const c = el('<div class="brand' + (e.off ? " off" : "") + '">' + (e.audio ? '<button class="bplay" title="تسجيلك الأصلي">' + PLAY + "</button>" : "") + '<span class="bw"></span><span class="ba">تُنطق</span><span class="bs"></span><button class="bchk" title="تفعيل / إيقاف هذا النطق">' + (e.off ? "" : ic("check")) + '</button><button class="bprev" title="اسمع النطق بالصوت المختار">' + ic("voice") + "</button></div>");
      qs(c, ".bw").textContent = e.w; qs(c, ".bs").textContent = e.s;
      if (e.audio) { const ui = { btn: qs(c, ".bplay") }; ui.btn.onclick = () => togglePlayPath(e.audio, ui); }
      qs(c, ".bchk").onclick = async () => { e.off = !e.off; await savePresets(); paintBrands(); };
      qs(c, ".bprev").onclick = () => previewBrand(e.s, qs(c, ".bprev"));
      row.appendChild(c);
    });
    box.appendChild(row);
    box.appendChild(el('<div class="hint mt">النطق المفعّل (✓) يُستخدم تلقائيًا في التوليد. اضغط ▶ لسماع تسجيلك، أو أيقونة الصوت لسماع النطق بالصوت المختار.</div>'));
  }
  async function previewBrand(say, btn) {
    const key = await getKey(); if (!key) return toast("أضِف مفتاح Gemini أولًا.");
    btn.classList.add("busy");
    try {
      const v = buildVoice();
      const r = await tts(Object.assign({}, v, { rawText: true, chorus: false }), say, key);
      let c = r.pcm; try { c = cleanAudio(r.pcm, r.rate); } catch (e) {}
      const p = PATHS.temp + PATHS.sep + "brand_preview_" + Date.now() + ".wav";
      await writeOut(p, wavFrom(c, r.rate, 1));
      await togglePlayPath(p, { btn: el("<span></span>") });
    } catch (e) { toast(e.message || String(e), 6000); }
    finally { btn.classList.remove("busy"); }
  }
  function brandMenu(anchor, onPick) {
    const pop = $("pop"), L = lexList();
    pop.innerHTML = "";
    if (!L.length) pop.appendChild(el('<div class="popnote">لا توجد أسماء محفوظة بعد.</div>'));
    L.forEach((e) => { const d = el('<div class="popit">' + ic("tag") + "<span></span><span class=\"sp\"></span><small></small></div>"); qs(d, "span").textContent = e.w; qs(d, "small").textContent = e.s; d.onclick = () => { pop.classList.add("hidden"); onPick(e.w); }; pop.appendChild(d); });
    const rc = anchor.getBoundingClientRect();
    pop.style.top = rc.bottom + 6 + "px"; pop.style.left = Math.max(12, rc.left - 80) + "px";
    pop.classList.remove("hidden");
    anchor.setAttribute("data-send", "1");
  }
  /** Small window: type the name, record or upload how it sounds, check the pronunciation, save (with the audio). */
  function brandModal(entry, done) {
    const m = el('<div class="modal"><div class="mbox"><div class="mhead"><b>تسجيل نطق اسم جديد</b><button class="btn sm ghost icon">' + ic("x") + '</button></div>' +
      '<div class="grid2"><div class="field"><span class="lbl">الاسم كما يُكتب</span><input class="in" id="mbW" placeholder="مثل: Dhad"></div><div class="field"><span class="lbl">طريقة النطق بالحروف العربية</span><input class="in" id="mbS" dir="rtl" placeholder="سيُكتب تلقائيًا بعد التسجيل"></div></div>' +
      '<div class="row mt"><button class="btn" id="mbMic"></button><button class="btn" id="mbFile">' + ic("upload") + '<span>رفع ملف صوت</span></button><button class="btn ghost" id="mbPrev">' + ic("voice") + '<span>اسمع النطق</span></button><span class="sp"></span><span class="hint" id="mbRec"></span></div>' +
      '<div class="status-slot" id="mbSt"></div>' +
      '<div class="row mt"><span class="sp"></span><button class="btn" id="mbCancel">إلغاء</button><button class="btn primary" id="mbSave">' + ic("check") + "<span>حفظ النطق</span></button></div></div></div>");
    document.body.appendChild(m);
    let wav = null;
    const close = () => m.remove();
    qs(m, ".mhead .btn").onclick = close; qs(m, "#mbCancel").onclick = close;
    const st = (msg, kind) => { const b = qs(m, "#mbSt"); b.innerHTML = ""; if (msg) { const s0 = el('<div class="status ' + kind + '"></div>'); if (kind === "busy") s0.appendChild(el('<span class="spin"></span>')); s0.appendChild(el("<span></span>")).textContent = msg; b.appendChild(s0); } };
    const hear = async (w) => {
      wav = w; qs(m, "#mbRec").textContent = "✓ التسجيل جاهز";
      try {
        await needKey(); st("جارٍ الاستماع إلى النطق…", "busy");
        const hint = qs(m, "#mbW").value.trim();
        const out = await textModel(null, [{ inlineData: { mimeType: "audio/wav", data: bytesToB64(w) } }, { text: "The audio contains a person saying a brand name or word" + (hint ? " (written: \"" + hint + "\")" : "") + ". Write exactly how it is pronounced using Arabic letters with full diacritics so an Arabic TTS voice says it the same way. Return JSON: {\"word\": the word as normally written, \"arabic\": the pronunciation}." }], { json: true, timeout: 45000 });
        let j = null; try { j = JSON.parse(out); } catch (e) { const mm = /\{[\s\S]*\}/.exec(out); if (mm) try { j = JSON.parse(mm[0]); } catch (x) {} }
        if (!j || !j.arabic) throw new Error("تعذّر فهم النطق. جرّب تسجيلًا أوضح.");
        if (!hint && j.word) qs(m, "#mbW").value = j.word;
        qs(m, "#mbS").value = j.arabic;
        st("✓ راجع النطق، واسمعه بالصوت المختار، ثم احفظ.", "ok");
      } catch (e) { st(e.message || String(e), "err"); }
    };
    micButton(qs(m, "#mbMic"), (w) => hear(w), "انطق الاسم");
    qs(m, "#mbFile").onclick = async () => { const f = await H.dialog.open({ filters: [{ name: "Media", extensions: MEDIA_EXT }] }); if (f) { const d = await decodeLocal(f, 120); hear(makeWav16(d.pcm, 16000)); } };
    qs(m, "#mbPrev").onclick = () => { const s0 = qs(m, "#mbS").value.trim(); if (!s0) return toast("اكتب النطق أو سجّله أولًا."); previewBrand(s0, qs(m, "#mbPrev")); };
    qs(m, "#mbSave").onclick = async () => {
      const w = qs(m, "#mbW").value.trim(), s0 = qs(m, "#mbS").value.trim();
      if (!w || !s0) return toast("اكتب الاسم ونطقه أولًا.");
      const L = lexList(); let e = L.find((x) => x.w.toLowerCase() === w.toLowerCase());
      if (!e) { e = { w, s: s0 }; L.push(e); } else { e.s = s0; e.off = false; }
      if (wav) { const p = await H.files.unique(brandDir(), w.replace(/[<>:"\/\\|?*]/g, " ").trim() || "brand", ".wav"); await writeOut(p, wav); e.audio = p; }
      await savePresets(); close(); toast("✓ «" + w + "» ستُنطق «" + s0 + "»"); done && done();
    };
    setTimeout(() => qs(m, "#mbW").focus(), 50);
  }
  function buildVoicePage() {
    const p = page("voice", "توليد الصوت", "اكتب النص، اختر اللهجة وطريقة الأداء، وولّد تعليقًا صوتيًا جاهزًا للمونتاج.", `
      <div class="card"><h3>${ic("text")} النص<span class="sp"></span><small id="vCount"></small></h3>
        <textarea class="ta" id="vText" dir="auto" placeholder="الصق نص التعليق الصوتي هنا… واكتب الكلمات الإنجليزية بحروف إنجليزية"></textarea>
        <div class="tabar"><button class="btn sm" id="vMic"></button><button class="btn sm ghost" id="vCopy">${ic("copy")}<span>نسخ</span></button><button class="btn sm ghost" id="vPaste">${ic("paste")}<span>لصق</span></button><button class="btn sm ghost" id="vClear">${ic("trash")}<span>مسح</span></button><span class="sp"></span><button class="btn sm" id="vDiac">${ic("sparkles")}<span>إضافة التشكيل</span></button></div>
      </div>
      <div class="card"><h3>${ic("tag")} نطق العلامات التجارية<span class="sp"></span><button class="btn sm ghost" id="vBrandUse">${ic("library")}<span>استخدام نطق محفوظ</span></button><button class="btn sm" id="vBrandNew">${ic("mic")}<span>تسجيل نطق اسم جديد</span></button></h3><div id="vBrands"></div></div>
      <div class="card"><h3>${ic("voice")} الصوت والأداء<span class="sp"></span><small id="vSum"></small></h3>
        <div class="grid2"><div class="field"><span class="lbl">النوع</span><div id="vGender"></div></div><div class="field"><span class="lbl">السن</span><div id="vAge"></div></div></div>
        <div class="grid2 mt"><div class="field"><span class="lbl">اللهجة</span><div id="vDialect"></div></div><div class="field"><span class="lbl">طابع الأداء</span><div id="vTone"></div></div></div>
        <div class="grid3 mt"><div class="field"><span class="lbl">سرعة الإلقاء</span><div id="vPace"></div></div><div class="field"><span class="lbl">خامة الصوت</span><div id="vTex"></div></div><div class="field"><span class="lbl lblgem">${GEM}صوت Gemini</span><div id="vVoice"></div></div></div>
      </div>
      <button class="btn primary big" id="vGen">${ic("voice")}<span>توليد الصوت</span></button>
      <div class="status-slot"></div>
      <div class="mt" id="vResult"></div>
      <div class="card mt"><h3>${ic("library")} سجل الأصوات<span class="sp"></span><button class="btn sm ghost" id="vRecsClear">${ic("trash")}<span>مسح السجل</span></button><button class="btn sm ghost" data-open="voice">${ic("folder")}<span>فتح المجلد</span></button></h3><div class="recs" id="vRecs"></div></div>`);
    const ta = $("vText");
    ta.value = LS.get("dhad.vText", "");
    const upd = () => { const t = ta.value.trim(), w = t ? t.split(/\s+/).length : 0; $("vCount").textContent = w + " كلمة • تقريبًا " + Math.round(w / 2) + " ثانية"; LS.set("dhad.vText", ta.value); };
    ta.oninput = upd; upd();
    micButton($("vMic"), (wav) => run("voice", $("vMic"), async () => {
      setStatus("voice", "جارٍ تحويل كلامك إلى نص…", "busy");
      const out = await textModel("Transcribe the Arabic speech exactly as spoken, in its own dialect, with natural punctuation. Keep English words in English. Output only the transcript.", [{ inlineData: { mimeType: "audio/wav", data: bytesToB64(wav) } }, { text: "Transcribe this." }], { timeout: 60000 });
      ta.value = (ta.value.trim() ? ta.value.trim() + " " : "") + out.trim(); upd();
      setStatus("voice", "✓ أُضيف كلامك إلى النص.", "ok");
    }), "إملاء صوتي");
    textButtons(ta, $("vCopy"), $("vPaste"), upd);
    ta.addEventListener("input", () => paintBrands());
    $("vBrandNew").onclick = () => brandModal(null, () => paintBrands());
    $("vBrandUse").onclick = (e) => brandMenu($("vBrandUse"), (w) => { insertAtCaret(ta, (/\S$/.test(ta.value.slice(0, ta.selectionStart || 0)) ? " " : "") + w + " "); });
    paintBrands();
    $("vClear").onclick = () => { ta.value = ""; upd(); };
    let undo = null;
    $("vDiac").onclick = () => run("voice", $("vDiac"), async () => {
      if (undo !== null) { ta.value = undo; undo = null; upd(); qs($("vDiac"), "span").textContent = "إضافة التشكيل"; setStatus("voice", ""); return; }
      if (!ta.value.trim()) throw new Error("اكتب النص أولًا.");
      await needKey();
      setStatus("voice", "جارٍ تشكيل النص باللهجة المختارة…", "busy");
      const dId = /^egy_/.test(VS.dialect) ? "egyptian" : VS.dialect;
      const out = await textModel(diacPrompt(dId), [{ text: ta.value }], { temperature: 0.2, timeout: 30000, maxTokens: 8192 });
      undo = ta.value; ta.value = out; upd(); qs($("vDiac"), "span").textContent = "إلغاء التشكيل";
      setStatus("voice", "✓ تم تشكيل النص.", "ok");
    });
    const paint = () => {
      seg($("vGender"), GENDERS, VS.gender, (v) => { VS.gender = v; VS.voice = ""; saveVS(); paint(); });
      seg($("vAge"), AGES.map((a) => ({ id: a.id, label: ageLabel(a, VS.gender) })), VS.age, (v) => { if (v !== VS.age) VS.voice = ""; VS.age = v; saveVS(); paint(); });
      dd($("vDialect"), { groups: dialectGroups(), value: VS.dialect, search: "ابحث عن لهجة أو مدينة…", onChange: (v) => { VS.dialect = v; saveVS(); paint(); } });
      dd($("vTone"), { groups: toneGroups(true), value: VS.tone, onChange: (v) => { VS.tone = v; saveVS(); paint(); } });
      seg($("vPace"), PACE, VS.pace, (v) => { VS.pace = v; saveVS(); paintSum(); });
      dd($("vTex"), { groups: [{ title: "", items: TEXTURE }], value: VS.texture, onChange: (v) => { VS.texture = v; saveVS(); paintSum(); } });
      const auto = (() => { const s = VS.voice; VS.voice = ""; const v = buildVoice().voice; VS.voice = s; return v; })();
      dd($("vVoice"), geminiVoiceDD(VS.gender, auto, VS.voice, (v) => { VS.voice = v; saveVS(); paint(); }));
      paintSum();
    };
    const paintSum = () => { const v = buildVoice(); $("vSum").textContent = v.name + " • صوت " + v.voice; };
    paint();
    $("vGen").onclick = () => run("voice", $("vGen"), generateVoice);
    clearRecsButton($("vRecsClear"), "voice");
    recList($("vRecs"), (r) => r.kind === "voice");
  }
  async function generateVoice() {
    const text = $("vText").value.trim();
    if (!text) throw new Error("اكتب النص أولًا.");
    const key = await needKey();
    const v = buildVoice();
    stopPlayer();
    $("vResult").innerHTML = "";
    setStatus("voice", "جارٍ التوليد بصوت «" + v.name + "»… (10–40 ثانية)", "busy");
    let clean, rate, ch = 1;
    if (v.chorus) {
      const names = chorusVoices(v.voice, VS.gender);
      setStatus("voice", "جارٍ توليد " + names.length + " أصوات للكورس ودمجها…", "busy");
      const takes = await Promise.all(names.map((nm, i) => tts(Object.assign({}, v, { voice: nm, temperature: Math.min(1, v.temperature + i * 0.05) }), text, key)));
      rate = takes[0].rate; clean = mixChorus(takes.map((t) => { try { return cleanAudio(t.pcm, t.rate); } catch (e) { return t.pcm; } }), rate); ch = 2;
    } else {
      const r = await tts(v, text, key); rate = r.rate;
      try { clean = cleanAudio(r.pcm, rate); } catch (e) { clean = r.pcm; }
      if (tooLong(text, clean.length / (rate * 2))) {
        setStatus("voice", "جاء الصوت أطول من النص؛ جارٍ إعادة التوليد…", "busy");
        const r2 = await tts(Object.assign({}, v, { temperature: Math.max(0.3, v.temperature - 0.25) }), text, key);
        let c2 = r2.pcm; try { c2 = cleanAudio(r2.pcm, r2.rate); } catch (e) {}
        if (c2.length / (r2.rate * 2) < clean.length / (rate * 2)) { clean = c2; rate = r2.rate; }
      }
    }
    const dur = clean.length / (rate * 2 * ch);
    const p = await outPath("voice", nameFromText(text), ".wav");
    await writeOut(p, wavFrom(clean, rate, ch));
    const rec = addRec({ kind: "voice", title: nameFromText(text), path: p, dur, text, meta: v.name });
    $("vResult").appendChild(fileCard(rec, { extra: [ambExtra(rec)] }));
    setStatus("voice", "✓ تم توليد " + fmtTime(dur) + " وحُفظ باسم «" + baseName(p) + "».", "ok");
  }

  /* ================================================================== DIALOGUE */
  const DS = Object.assign({ A: { name: "أحمد", gender: "male", age: "adult", voice: "" }, B: { name: "سارة", gender: "female", age: "adult", voice: "" }, C: { name: "منى", gender: "female", age: "adult", voice: "" }, hasC: false, dialect: "egyptian", tone: "story" }, (() => { try { return JSON.parse(LS.get("dhad.dialog", "{}")); } catch (e) { return {}; } })());
  if (!DS.C) DS.C = { name: "منى", gender: "female", age: "adult", voice: "" };
  const saveDS = () => LS.set("dhad.dialog", JSON.stringify(DS));
  /** The dialect of one speaker: the shared one, or their own when "لهجة لكل متحدث" is on. */
  const spkDial = (k) => (DS.perDial && DS[k].dialect) || DS.dialect;
  const spkDialBase = (k) => (/^egy_/.test(spkDial(k)) ? "egyptian" : spkDial(k));
  const spkKeys = () => (DS.hasC ? ["A", "B", "C"] : ["A", "B"]);
  /** A distinct Gemini voice for each speaker (the user's pick wins; automatic picks avoid the others). */
  function spkVoices() {
    const used = [], out = {};
    spkKeys().forEach((k) => {
      const s = DS[k], list = ((DATA.voices || {})[s.gender] || []);
      let v = s.voice && list.indexOf(s.voice) >= 0 && used.indexOf(s.voice) < 0 ? s.voice : voiceFor(s.gender, s.age, spkDialBase(k), used[0]);
      if (used.indexOf(v) >= 0) v = list.find((x) => used.indexOf(x) < 0) || v;
      used.push(v); out[k] = v;
    });
    return out;
  }
  function buildDialogPage() {
    const p = page("dialog", "حوار", "اكتب حوارًا بين شخصين أو ثلاثة، وكل سطر يُنطق بصوت صاحبه في ملف واحد.", `
      <div class="card"><h3>${ic("dialog")} المتحدثون<span class="sp"></span><small>حتى 3 أشخاص</small></h3><div class="spkgrid" id="dSpk"></div></div>
      <div class="card"><h3>${ic("globe")} اللهجة والأداء</h3><div class="grid2"><div class="field"><span class="lbl">اللهجة</span><div id="dDialMode"></div></div><div class="field"><span class="lbl">طابع الحوار</span><div id="dTone"></div></div></div><div class="mt" id="dDialects"></div></div>
      <div class="card"><h3>${ic("text")} نص الحوار<span class="sp"></span><small id="dCount"></small></h3>
        <textarea class="ta" id="dText" dir="auto"></textarea>
        <div class="tabar"><span id="dAdds" class="row"></span><button class="btn sm ghost" id="dCopy">${ic("copy")}<span>نسخ</span></button><button class="btn sm ghost" id="dPaste">${ic("paste")}<span>لصق</span></button><button class="btn sm ghost" id="dClear">${ic("trash")}<span>مسح</span></button><span class="sp"></span><span class="hint">يبدأ كل سطر باسم المتحدث ثم نقطتين.</span></div>
      </div>
      <button class="btn primary big" id="dGen">${ic("dialog")}<span>توليد الحوار</span></button>
      <div class="status-slot"></div><div class="mt" id="dResult"></div>
      <div class="card mt"><h3>${ic("library")} سجل الحوارات<span class="sp"></span><button class="btn sm ghost" data-open="dialog">${ic("folder")}<span>فتح المجلد</span></button></h3><div class="recs" id="dRecs"></div></div>`);
    const ta = $("dText");
    ta.value = LS.get("dhad.dText", "");
    const parse = () => {
      const names = {}, lines = [];
      spkKeys().forEach((k) => { names[k] = DS[k].name.trim() || k; });
      ta.value.split(/\n+/).forEach((raw) => {
        const line = raw.trim(); if (!line) return;
        const m = /^([^:：]{1,30})\s*[:：]\s*(.*)$/.exec(line);
        let who = null, txt = line;
        if (m) { const nm = m[1].trim(); who = spkKeys().find((k) => nm === names[k] || nm.toUpperCase() === k) || null; if (who) txt = m[2].trim(); }
        if (!who) { if (lines.length) { lines[lines.length - 1].t += " " + txt; return; } who = "A"; }
        if (txt) lines.push({ s: who, t: txt });
      });
      return { lines, names };
    };
    const upd = () => { const { lines } = parse(); const w = lines.reduce((n, l) => n + l.t.split(/\s+/).length, 0); $("dCount").textContent = lines.length + " سطر • " + w + " كلمة"; LS.set("dhad.dText", ta.value); };
    ta.oninput = upd;
    const addLine = (k) => {
      const v = ta.value.replace(/\s+$/, "");
      ta.value = (v ? v + "\n" : "") + (DS[k].name.trim() || k) + ": ";
      upd(); ta.focus(); const n = ta.value.length; ta.setSelectionRange(n, n); ta.scrollTop = ta.scrollHeight;
    };
    textButtons(ta, $("dCopy"), $("dPaste"), upd);
    $("dClear").onclick = () => { ta.value = ""; upd(); };
    const paint = () => {
      const host = $("dSpk"); host.innerHTML = ""; host.classList.toggle("three", !!DS.hasC);
      const auto = spkVoices();
      spkKeys().forEach((k) => {
        const s = DS[k];
        const c = el('<div class="spk"><div class="spkh"><span class="av ' + k.toLowerCase() + '">' + k + '</span><input class="in" maxlength="24">' + (k === "C" ? '<button class="btn sm ghost icon" title="حذف المتحدث">' + ic("x") + "</button>" : "") + '</div><div class="seg-g"></div><div class="seg-a"></div><div class="dd-v"></div></div>');
        const inp = qs(c, "input"); inp.value = s.name;
        inp.oninput = () => { s.name = inp.value; saveDS(); labels(); upd(); };
        if (k === "C") qs(c, ".spkh .btn").onclick = () => { DS.hasC = false; saveDS(); paint(); upd(); };
        seg(qs(c, ".seg-g"), GENDERS, s.gender, (v) => { s.gender = v; s.voice = ""; saveDS(); paint(); });
        seg(qs(c, ".seg-a"), AGES.map((a) => ({ id: a.id, label: ageLabel(a, s.gender) })), s.age, (v) => { if (v !== s.age) s.voice = ""; s.age = v; saveDS(); paint(); });
        dd(qs(c, ".dd-v"), geminiVoiceDD(s.gender, auto[k], s.voice, (v) => { s.voice = v; saveDS(); paint(); }));
        host.appendChild(c);
      });
      if (!DS.hasC) {
        const add = el('<div class="spk addspk">' + ic("plus") + "<b>إضافة متحدث</b><span>شخص ثالث في الحوار</span></div>");
        add.onclick = () => { DS.hasC = true; saveDS(); paint(); upd(); };
        host.appendChild(add);
      }
      seg($("dDialMode"), [{ id: "one", label: "لهجة واحدة للجميع" }, { id: "each", label: "لهجة لكل متحدث" }], DS.perDial ? "each" : "one", (v) => { DS.perDial = v === "each"; saveDS(); paint(); });
      const dh = $("dDialects"); dh.innerHTML = ""; dh.className = "mt" + (DS.perDial ? (DS.hasC ? " grid3" : " grid2") : "");
      if (!DS.perDial) {
        const x = el("<div></div>"); dh.appendChild(x);
        dd(x, { groups: dialectGroups(), value: DS.dialect, search: "ابحث عن لهجة…", onChange: (v) => { DS.dialect = v; saveDS(); paint(); } });
      } else spkKeys().forEach((k) => {
        const f = el('<div class="field"><span class="lbl lbldial"><span class="av sm ' + k.toLowerCase() + '">' + k + '</span><span class="dn"></span></span><div class="dd-d"></div></div>');
        qs(f, ".dn").textContent = "لهجة " + (DS[k].name.trim() || k);
        dd(qs(f, ".dd-d"), { groups: spkDialGroups(), value: spkDial(k), search: "ابحث عن لهجة…", onChange: (v) => { DS[k].dialect = v; saveDS(); paint(); } });
        dh.appendChild(f);
      });
      dd($("dTone"), { groups: toneGroups(false), value: DS.tone, onChange: (v) => { DS.tone = v; saveDS(); } });
      labels();
    };
    const labels = () => {
      const box = $("dAdds"); box.innerHTML = "";
      spkKeys().forEach((k) => { const b = el('<button class="btn sm spkbtn ' + k.toLowerCase() + '">' + ic("plus") + "<span>" + esc(DS[k].name || k) + "</span></button>"); b.onclick = () => addLine(k); box.appendChild(b); });
      document.querySelectorAll("#dDialects .dn").forEach((n, i) => { const k = spkKeys()[i]; n.textContent = "لهجة " + (DS[k].name.trim() || k); });
      const A = DS.A.name || "A", B = DS.B.name || "B";
      ta.placeholder = A + ": صباح الخير يا " + B + "…\n" + B + ": صباح النور! هل أنت جاهز للتصوير؟" + (DS.hasC ? "\n" + (DS.C.name || "C") + ": أنا جاهزة كمان!" : "");
    };
    paint(); upd();
    $("dGen").onclick = () => run("dialog", $("dGen"), async () => {
      const { lines, names } = parse();
      if (!lines.length) throw new Error("اكتب الحوار أولًا؛ يبدأ كل سطر باسم المتحدث.");
      const key = await needKey();
      const t = pick(TONES, DS.tone), voices = spkVoices();
      const styleOf = (k) => compactStyle(DS[k].gender, DS[k].age, spkDial(k), t.id) + " Relaxed real conversation.";
      // Gemini speaks at most 2 voices per request: cut the script into runs of consecutive lines with ≤ 2 speakers.
      const segs = [];
      lines.forEach((l) => {
        const last = segs[segs.length - 1];
        if (last && (last.who.indexOf(l.s) >= 0 || last.who.length < 2)) { if (last.who.indexOf(l.s) < 0) last.who.push(l.s); last.lines.push(l); }
        else segs.push({ who: [l.s], lines: [l] });
      });
      stopPlayer(); $("dResult").innerHTML = "";
      const used = spkKeys().filter((k) => lines.some((l) => l.s === k));
      setStatus("dialog", "جارٍ توليد الحوار بـ " + used.length + " أصوات (" + used.map((k) => voices[k]).join(" و ") + ")…" + (segs.length > 1 ? " على " + segs.length + " مقاطع" : ""), "busy");
      const pcms = []; let rate = 24000;
      for (let i = 0; i < segs.length; i++) {
        const sg = segs[i];
        if (segs.length > 1) setStatus("dialog", "جارٍ توليد المقطع " + (i + 1) + " من " + segs.length + "…", "busy");
        let r;
        if (sg.who.length === 1) {
          const k = sg.who[0];
          r = await tts({ voice: voices[k], temperature: 0.75, style: styleOf(k), shortStyle: styleOf(k) }, sg.lines.map((l) => l.t).join("\n"), key);
        } else {
          const slot = {}; sg.who.forEach((k, j) => { slot[k] = "Speaker " + (j === 0 ? "A" : "B"); });
          const v = {
            rawText: false, temperature: 0.75, voice: voices[sg.who[0]], style: "",
            parts: sg.lines.map((l) => ({ text: toVocalTags(applyLexicon(l.t)), speechMetadata: { speaker: slot[l.s], style: styleOf(l.s) } })),
            speechConfig: { multiSpeakerVoiceConfig: { speakerVoiceConfigs: sg.who.map((k) => ({ speaker: slot[k], voiceConfig: { prebuiltVoiceConfig: { voiceName: voices[k] } } })) } },
          };
          r = await tts(v, sg.lines.map((l) => slot[l.s] + ": " + applyLexicon(l.t)).join("\n"), key);
        }
        rate = r.rate;
        let c = r.pcm; try { c = cleanAudio(r.pcm, r.rate, pcms.length ? 30 : undefined); } catch (e) {}   // lead-in only before the first line
        pcms.push(c);
      }
      const gap = new Uint8Array(Math.round(rate * 0.28) * 2);
      const parts = []; pcms.forEach((c, i) => { if (i) parts.push(gap); parts.push(c); });
      let total = 0; parts.forEach((x) => (total += x.length));
      const clean = new Uint8Array(total); let o = 0; parts.forEach((x) => { clean.set(x, o); o += x.length; });
      const dur = clean.length / (rate * 2);
      const title = nameFromText(lines.map((l) => l.t).join(" "));
      const p2 = await outPath("dialog", title, ".wav");
      await writeOut(p2, wavFrom(clean, rate, 1));
      const rec = addRec({ kind: "dialog", title, path: p2, dur, text: lines.map((l) => l.t).join("\n"), meta: used.map((k) => names[k]).join(" و") + " • " + used.map((k) => pick(DIALECTS, spkDial(k)).label).filter((x, i, a) => a.indexOf(x) === i).join(" / ") });
      $("dResult").appendChild(fileCard(rec, { extra: [ambExtra(rec)] }));
      setStatus("dialog", "✓ تم توليد الحوار " + fmtTime(dur) + " وحُفظ باسم «" + baseName(p2) + "».", "ok");
    });
    recList($("dRecs"), (r) => r.kind === "dialog");
  }

  /* ================================================================== TRANSCRIBE (Vibe-style) */
  const MAX_TR_SEC = 30 * 60, CHUNK = 240;
  async function transcribePcm(pcm, lang, wordsPerCue, onProgress) {
    // split into ~4-minute chunks at the quietest moment near each boundary
    const rate = 16000, n = pcm.length, bounds = [0];
    let pos = 0;
    while (n - pos > (CHUNK + 30) * rate) {
      const target = pos + CHUNK * rate, from = target - 15 * rate, to = Math.min(n, target + 15 * rate), w = 320;
      let best = target, bestE = Infinity;
      for (let i = from; i + w < to; i += w) { let e = 0; for (let j = 0; j < w; j += 4) e += Math.abs(pcm[i + j]); if (e < bestE) { bestE = e; best = i; } }
      bounds.push(best); pos = best;
    }
    bounds.push(n);
    const hint = lang === "ar" ? " The speech is in Arabic (any dialect)." : (lang ? " The speech is in " + langName(lang) + "." : "");
    let text = "", cues = [], detected = lang || "";
    for (let k = 0; k + 1 < bounds.length; k++) {
      onProgress && onProgress(k + 1, bounds.length - 1);
      const part = pcm.subarray(bounds[k], bounds[k + 1]), wav = makeWav16(part, rate);
      const out = await textModel("Transcribe the speech exactly as spoken, in its original language and dialect, with natural punctuation and paragraph breaks. Keep English words in English. Do not translate or summarize." + hint +
        " Return JSON: {\"language\": \"ar\" or \"en\" or another ISO code, \"text\": \"the transcript\"}.",
        [{ inlineData: { mimeType: "audio/wav", data: bytesToB64(wav) } }, { text: "Transcribe this audio." }], { json: true, timeout: 180000, maxTokens: 16384 });
      let j = null; try { j = JSON.parse(out); } catch (e) { const m = /\{[\s\S]*\}/.exec(out); if (m) try { j = JSON.parse(m[0]); } catch (x) {} }
      const t = (j && j.text ? String(j.text) : String(out || "")).trim();
      if (j && j.language && !detected) detected = String(j.language).slice(0, 2).toLowerCase();
      if (!t) continue;
      text += (text ? "\n\n" : "") + t;
      const off = bounds[k] / rate;
      timeCues(cueTexts(t, wordsPerCue), speechSpans(wav)).forEach((q) => cues.push({ t: q.t, a: q.a + off, b: q.b + off }));
    }
    if (!text) throw new Error("لم يُعثر على كلام واضح في الصوت.");
    return { text, cues, lang: detected || "ar" };
  }
  const vttTime = (s) => srtTime(s).replace(",", ".");
  const stamp2 = (s) => { const m = Math.floor(s / 60), x = Math.floor(s % 60); return "[" + (m < 10 ? "0" : "") + m + ":" + (x < 10 ? "0" : "") + x + "]"; };
  function formatTranscript(tr, fmt) {
    if (fmt === "srt") return tr.cues.map((q, i) => (i + 1) + "\n" + srtTime(q.a) + " --> " + srtTime(q.b) + "\n" + q.t + "\n").join("\n");
    if (fmt === "vtt") return "WEBVTT\n\n" + tr.cues.map((q) => vttTime(q.a) + " --> " + vttTime(q.b) + "\n" + q.t + "\n").join("\n");
    if (fmt === "timed") return tr.cues.map((q) => stamp2(q.a) + " " + q.t).join("\n");
    return tr.text;
  }
  const FMT_EXT = { text: ".txt", srt: ".srt", vtt: ".vtt", timed: ".txt" };
  function buildTranscribePage() {
    const p = page("transcribe", "تفريغ الصوت إلى نص", "حوّل أي تسجيل أو فيديو إلى نص أو ملف ترجمة SRT بتوقيت الكلام.", `
      <div style="text-align:center;margin-bottom:16px"><div id="tSrc"></div></div>
      <div class="card">
        <div class="grid2"><div class="field"><span class="lbl">لغة الكلام</span><div id="tLang"></div></div><div class="field"><span class="lbl">كلمات في كل سطر (لملفات الترجمة)</span><div id="tWords"></div></div></div>
        <div class="mt" id="tInput"></div>
        <button class="btn primary big mt" id="tGo">${ic("transcribe")}<span>تفريغ</span></button>
        <div class="status-slot"></div>
      </div>
      <div class="card hidden" id="tOut"><div class="row" style="margin-bottom:10px"><button class="btn sm" id="tCopy">${ic("copy")}<span>نسخ</span></button><button class="btn sm" id="tSave">${ic("download")}<span>حفظ ملف</span></button><button class="btn sm" id="tToCap">${ic("captions")}<span>تحويل إلى كابشن</span></button><span class="sp"></span><div id="tFmt" style="width:190px"></div></div>
        <textarea class="ta mono" id="tText" dir="auto" style="min-height:260px"></textarea><div class="hint mt" id="tSaved"></div></div>
      <div class="card"><h3>${ic("library")} سجل التفريغ<span class="sp"></span><button class="btn sm ghost" data-open="transcript">${ic("folder")}<span>فتح المجلد</span></button></h3><div class="recs" id="tRecs"></div></div>`);
    const T = { src: LS.get("dhad.tSrc", "file"), lang: LS.get("dhad.tLang", "auto"), words: parseInt(LS.get("dhad.tWords", "7"), 10) || 7, file: null, fmt: "text", tr: null, rec: null };
    seg($("tSrc"), [{ id: "mic", icon: "mic", label: "مايك", title: "تسجيل بالمايك" }, { id: "file", icon: "folder", label: "ملف", title: "ملف صوت أو فيديو" }, { id: "last", icon: "voice", label: "آخر صوت", title: "آخر صوت تم توليده" }], T.src, (v) => { T.src = v; LS.set("dhad.tSrc", v); T.file = null; paintInput(); }, "icons");
    dd($("tLang"), { groups: langGroups(true), value: T.lang, search: "ابحث عن لغة…", onChange: (v) => { T.lang = v; LS.set("dhad.tLang", v); } });
    dd($("tWords"), { groups: [{ title: "", items: [4, 5, 7, 10, 14].map((n) => ({ id: String(n), label: n + " كلمات" })) }], value: String(T.words), onChange: (v) => { T.words = parseInt(v, 10); LS.set("dhad.tWords", v); } });
    function paintInput() {
      const host = $("tInput"); host.innerHTML = "";
      if (T.file) {
        const c = fileCard({ path: T.file, meta: "الملف المختار" }, { playVideo: true });
        qs(c, ".factions").innerHTML = "";
        const ch = el('<button class="btn sm ghost">' + ic("redo") + "<span>تغيير الملف</span></button>"); ch.onclick = () => { T.file = null; paintInput(); };
        qs(c, ".factions").appendChild(ch);
        host.appendChild(c); return;
      }
      if (T.src === "file") { const z = el("<div></div>"); host.appendChild(z); dropzone(z, { title: "اختر ملفًا", sub: "يدعم ملفات الصوت والفيديو حتى 30 دقيقة", onFile: (f) => { T.file = f; paintInput(); } }); }
      if (T.src === "mic") { const z = el('<div class="drop" style="cursor:default"><div class="ic">' + ic("mic") + '</div><b>سجّل بصوتك</b><span>اضغط للتسجيل، ثم اضغط مرة أخرى للإيقاف</span><div class="mt"><button class="btn primary" id="tMic"></button></div></div>'); host.appendChild(z); micButton($("tMic"), (wav, s, path) => { T.file = path; paintInput(); }, "ابدأ التسجيل"); }
      if (T.src === "last") { const r = lastAudio(); if (r) { T.file = r.path; paintInput(); } else host.appendChild(el('<div class="empty">لم يُولَّد أي صوت بعد.</div>')); }
    }
    paintInput();
    const paintOut = () => { if (!T.tr) return; $("tText").value = formatTranscript(T.tr, T.fmt); $("tText").dir = T.tr.lang === "ar" ? "rtl" : "ltr"; };
    dd($("tFmt"), { groups: [{ title: "", items: [{ id: "text", label: "نص" }, { id: "srt", label: "ملف ترجمة SRT" }, { id: "vtt", label: "WebVTT" }, { id: "timed", label: "نص بالتوقيت" }] }], value: "text", onChange: (v) => { T.fmt = v; paintOut(); } });
    $("tGo").onclick = () => run("transcribe", $("tGo"), async () => {
      if (!T.file) throw new Error(T.src === "mic" ? "سجّل أولًا." : "اختر ملفًا أولًا.");
      await needKey();
      setStatus("transcribe", "جارٍ قراءة الصوت من الملف…", "busy");
      const d = await decodeLocal(T.file, MAX_TR_SEC);
      const tr = await transcribePcm(d.pcm, T.lang === "auto" ? "" : T.lang, T.words, (k, n) => setStatus("transcribe", "جارٍ التفريغ" + (n > 1 ? " (الجزء " + k + " من " + n + ")" : "") + "… مدة الملف " + fmtTime(d.secs), "busy"));
      T.tr = tr; $("tOut").classList.remove("hidden"); paintOut();
      const title = nameFromText(tr.text);
      const pTxt = await outPath("transcript", title, ".txt");
      await writeOut(pTxt, "\ufeff" + tr.text);
      const pSrt = pTxt.replace(/\.txt$/i, ".srt");
      await writeOut(pSrt, "\ufeff" + formatTranscript(tr, "srt"));
      T.rec = addRec({ kind: "transcript", title, path: pTxt, srt: pSrt, dur: d.secs, cues: tr.cues.slice(0, 1500), lang: tr.lang, src: T.file });
      $("tSaved").textContent = "حُفظ تلقائيًا: " + baseName(pTxt) + " و" + baseName(pSrt) + " — في " + dirName(pTxt);
      setStatus("transcribe", "✓ تم التفريغ (" + tr.cues.length + " سطرًا، " + fmtTime(d.secs) + ").", "ok");
    });
    $("tCopy").onclick = async () => { await H.clipboard.write($("tText").value); toast("✓ تم النسخ"); };
    $("tSave").onclick = async () => {
      if (!T.tr) return;
      const ext = FMT_EXT[T.fmt];
      const pth = await H.dialog.save({ defaultPath: (await kindDir("transcript")) + PATHS.sep + nameFromText(T.tr.text) + ext, filters: [{ name: ext.slice(1).toUpperCase(), extensions: [ext.slice(1)] }] });
      if (!pth) return;
      await writeOut(pth, "\ufeff" + $("tText").value); toast("✓ حُفظ في " + dirName(pth));
    };
    $("tToCap").onclick = () => { if (T.rec) { LS.set("dhad.capFromTr", T.rec.id); CAPS.src = "transcript"; LS.set("dhad.capSrc", "transcript"); go("captions"); } };
    recList($("tRecs"), (r) => r.kind === "transcript");
  }

  /* ================================================================== CAPTIONS */
  const CAPS = { src: LS.get("dhad.capSrc", "last"), lang: LS.get("dhad.capLang", "ar"), words: parseInt(LS.get("dhad.capWords", "5"), 10) || 5, pos: LS.get("dhad.capPos", "bottom"), size: LS.get("dhad.capSize", "169"), bg: LS.get("dhad.capBg", "alpha") === "alpha" ? "alpha" : "green", file: null };
  const SIZES = { "169": { w: 1920, h: 1080, label: "أفقي 16:9" }, "916": { w: 1080, h: 1920, label: "طولي 9:16" }, "11": { w: 1080, h: 1080, label: "مربع 1:1" } };
  const CHROMA = "#00FF00";   // standard key green
  async function renderMov(cues, size, fps, total, bg) {
    if (!(await webReady())) throw new Error("محرك الرسم غير جاهز. أعد المحاولة.");
    const st = Object.assign({ pos: CAPS.pos }, currentCapStyle());
    const ask = (text, n) => new Promise(async (res) => {
      const id = "c" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
      const wait = webWait((m) => m.ev === "animCue" && m.id === id, 120000);
      webPost({ cmd: "animCue", id, w: size.w, h: size.h, fps, n, style: st, anim: capAnim, text, rtl: RTL_LANGS.indexOf(CAPS.lang) >= 0, bg: bg === "green" ? CHROMA : "" });
      res(await wait);
    });
    const blankMsg = await ask("", 1);
    if (!blankMsg || !blankMsg.frames || !blankMsg.frames.length) throw new Error("تعذّر رسم الكابشن.");
    const blank = b64ToBytes(blankMsg.frames[0].b64), samples = [], F = (t) => Math.max(0, Math.round(t * fps));
    let pos = 0;
    for (let i = 0; i < cues.length; i++) {
      const q = cues[i], fa = Math.max(F(q.a), pos), fb = Math.max(fa + 1, F(q.b));
      if (fa > pos) samples.push({ png: blank, n: fa - pos });
      setStatus("captions", "جارٍ رسم الكابشن (" + (i + 1) + "/" + cues.length + ")…", "busy");
      const m = await ask(q.t, fb - fa);
      if (!m || !m.frames) throw new Error("تعذّر رسم السطر " + (i + 1));
      let used = 0;
      m.frames.forEach((fr) => { const k = Math.min(fr.n, fb - fa - used); if (k > 0) { samples.push({ png: b64ToBytes(fr.b64), n: k }); used += k; } });
      if (used < fb - fa) samples.push({ png: samples[samples.length - 1].png, n: fb - fa - used });
      pos = fb;
    }
    const end = Math.max(pos, F(total || 0));
    if (end > pos) samples.push({ png: blank, n: end - pos });
    return movFile(samples, size.w, size.h, fps);
  }
  function buildCaptionsPage() {
    const p = page("captions", "الكابشن", "حوّل الكلام إلى كابشن بالستايل والحركة، وصدّره فيديو شفافًا أو على خلفية كروما خضراء، أو ملف SRT.", `
      <div class="card"><h3>${ic("voice")} المصدر</h3><div id="cSrc"></div><div class="mt" id="cSrcBox"></div></div>
      <div class="card"><h3>${ic("settings")} الإعدادات</h3>
        <div class="grid3"><div class="field"><span class="lbl">لغة الكابشن</span><div id="cLang"></div></div><div class="field"><span class="lbl">كلمات في السطر</span><div id="cWords"></div></div><div class="field"><span class="lbl">الموضع</span><div id="cPos"></div></div></div>
        <div class="grid2 mt"><div class="field"><span class="lbl">مقاس الفيديو</span><div id="cSize"></div></div><div class="field"><span class="lbl">الخلفية</span><div id="cBg"></div></div></div>
      </div>
      <div class="card"><h3>${ic("text")} الستايل</h3><div class="tiles" id="cStyles"></div></div>
      <div class="card"><h3>${ic("film")} الحركة<span class="sp"></span><small>مرّر الماوس على أي حركة لمعاينتها</small></h3><div class="tiles" id="cAnims"></div></div>
      <div class="card"><h3>${ic("folder")} مكان الحفظ</h3><div id="cSave"></div><div class="path mt" id="cPath"></div></div>
      <div class="grid2"><button class="btn primary big" id="cMov">${ic("film")}<span>تصدير فيديو الكابشن (MOV)</span></button><button class="btn big" id="cSrt">${ic("text")}<span>تصدير ملف SRT</span></button></div>
      <div class="status-slot"></div><div class="mt" id="cResult"></div>
      <div class="card mt"><h3>${ic("library")} سجل الكابشن<span class="sp"></span><button class="btn sm ghost" data-open="caption">${ic("folder")}<span>فتح المجلد</span></button></h3><div class="recs" id="cRecs"></div></div>`);
    const save = () => { LS.set("dhad.capSrc", CAPS.src); LS.set("dhad.capLang", CAPS.lang); LS.set("dhad.capWords", String(CAPS.words)); LS.set("dhad.capPos", CAPS.pos); LS.set("dhad.capSize", CAPS.size); LS.set("dhad.capBg", CAPS.bg); };
    const paintSrc = () => {
      seg($("cSrc"), [{ id: "last", label: "آخر صوت تم توليده" }, { id: "transcript", label: "آخر تفريغ" }, { id: "file", label: "ملف صوت أو فيديو" }], CAPS.src, (v) => { CAPS.src = v; save(); paintSrc(); });
      const box = $("cSrcBox"); box.innerHTML = "";
      if (CAPS.src === "last") { const r = lastAudio(); box.appendChild(r ? fileCard(r) : el('<div class="empty">لم يُولَّد أي صوت بعد.</div>')); }
      if (CAPS.src === "transcript") { const r = trRec(); box.appendChild(r ? el('<div class="fcard"><div class="fhead"><div class="ficon txt">' + ic("text") + '</div><div class="finfo"><div class="fname">' + esc(r.title) + '</div><div class="fmeta">' + esc((r.cues || []).length + " سطرًا • " + fmtTime(r.dur) + " • " + when(r.ts)) + "</div></div></div></div>") : el('<div class="empty">لا يوجد تفريغ بعد — استخدم صفحة «تفريغ الصوت».</div>')); }
      if (CAPS.src === "file") {
        if (CAPS.file) { const c = fileCard({ path: CAPS.file, meta: "الملف المختار" }, { playVideo: true }); qs(c, ".factions").innerHTML = ""; const b = el('<button class="btn sm ghost">' + ic("redo") + "<span>تغيير الملف</span></button>"); b.onclick = () => { CAPS.file = null; paintSrc(); }; qs(c, ".factions").appendChild(b); box.appendChild(c); }
        else { const z = el("<div></div>"); box.appendChild(z); dropzone(z, { title: "اختر ملفًا", sub: "سيُفرَّغ الكلام تلقائيًا ثم يتحول إلى كابشن", onFile: (f) => { CAPS.file = f; paintSrc(); } }); }
      }
    };
    const trRec = () => { const id = LS.get("dhad.capFromTr", ""); return recs().find((r) => r.id === id && r.cues) || recs().find((r) => r.kind === "transcript" && r.cues); };
    ON_SHOW.captions = () => { paintSrc(); paintStyles(); paintAnims(); paintSave(); };
    dd($("cLang"), { groups: langGroups(false), value: CAPS.lang, search: "ابحث عن لغة…", onChange: (v) => { CAPS.lang = v; save(); } });
    dd($("cWords"), { groups: [{ title: "", items: [2, 3, 4, 5, 7, 10].map((n) => ({ id: String(n), label: n + " كلمات" })) }], value: String(CAPS.words), onChange: (v) => { CAPS.words = parseInt(v, 10); save(); } });
    seg($("cPos"), [{ id: "bottom", label: "أسفل" }, { id: "center", label: "منتصف" }, { id: "top", label: "أعلى" }], CAPS.pos, (v) => { CAPS.pos = v; save(); });
    seg($("cSize"), Object.keys(SIZES).map((k) => ({ id: k, label: SIZES[k].label })), CAPS.size, (v) => { CAPS.size = v; save(); });
    seg($("cBg"), [{ id: "alpha", label: "شفافة (Alpha)" }, { id: "green", label: "كروما خضراء" }], CAPS.bg, (v) => { CAPS.bg = v; save(); });
    async function paintStyles() {
      const box = $("cStyles"), list = capStyles(), cur = currentCapStyle().id, imgs = await tilePngs(list);
      box.innerHTML = "";
      list.forEach((st, i) => {
        const t = el('<div class="tile' + (st.id === cur ? " sel" : "") + '"><div class="sq">' + (imgs[i] ? '<img src="data:image/png;base64,' + imgs[i] + '">' : "") + '</div><div class="nm">' + esc(st.name) + "</div></div>");
        t.onclick = () => { LS.set("capStyle", st.id); animCache = {}; paintStyles(); paintAnims(); };
        box.appendChild(t);
      });
    }
    let timer = null;
    async function paintAnims() {
      const box = $("cAnims"), frames = await animFrames();
      box.innerHTML = ""; clearInterval(timer);
      const players = [];
      CAP_ANIMS.forEach((a, i) => {
        const fr = frames && frames[i];
        const t = el('<div class="tile' + (a.id === capAnim ? " sel" : "") + '"><div class="sq">' + (fr ? '<img src="data:image/png;base64,' + fr[fr.length - 1] + '">' : "") + '</div><div class="nm">' + esc(a.name) + "</div></div>");
        t.onclick = () => { capAnim = a.id; LS.set("capAnim", a.id); paintAnims(); };
        t.onmouseenter = () => t.classList.add("hov"); t.onmouseleave = () => t.classList.remove("hov");
        if (fr) players.push({ t, im: qs(t, "img"), fr, k: -1 });
        box.appendChild(t);
      });
      timer = setInterval(() => {
        if ($("pg-captions").classList.contains("hidden")) return;
        players.forEach((p) => {
          const live = p.t.classList.contains("sel") || p.t.classList.contains("hov");
          if (!live) { if (p.k !== -1) { p.k = -1; p.im.src = "data:image/png;base64," + p.fr[p.fr.length - 1]; } return; }
          p.k = (p.k + 1) % (p.fr.length + 6); p.im.src = "data:image/png;base64," + p.fr[Math.min(p.k, p.fr.length - 1)];
        });
      }, 110);
    }
    async function paintSave() {
      seg($("cSave"), [{ id: "0", label: "مجلد ضاد التلقائي" }, { id: "1", label: "أختار المكان عند كل تصدير" }], LS.get("dhad.capAsk", "0"), (v) => { LS.set("dhad.capAsk", v); paintSave(); });
      $("cPath").textContent = LS.get("dhad.capAsk", "0") === "1" ? "سيُسأل عن مكان الحفظ عند كل تصدير." : await kindDir("caption");
    }
    async function cuesFromSource() {
      let cues, title, lang = "ar";
      if (CAPS.src === "last") {
        const r = lastAudio(); if (!r) throw new Error("لم يُولَّد أي صوت بعد.");
        title = r.title;
        if (r.text) {
          setStatus("captions", "جارٍ توقيت الكابشن على الكلام…", "busy");
          const d = await decodeLocal(r.path);
          cues = timeCues(cueTexts(r.text.replace(/^[^:\n]{1,30}:\s*/gm, ""), CAPS.words), speechSpans(makeWav16(d.pcm, 16000)));
        } else { const d = await decodeLocal(r.path); cues = (await transcribePcm(d.pcm, "", CAPS.words)).cues; }
      } else if (CAPS.src === "transcript") {
        const r = trRec(); if (!r) throw new Error("لا يوجد تفريغ بعد.");
        title = r.title; lang = r.lang || "ar";
        cues = r.cues.slice();
        if (CAPS.words && r.cues.length) cues = regroup(cues, CAPS.words);
      } else {
        if (!CAPS.file) throw new Error("اختر ملفًا أولًا.");
        await needKey();
        setStatus("captions", "جارٍ قراءة الصوت وتفريغه…", "busy");
        const d = await decodeLocal(CAPS.file, MAX_TR_SEC);
        const tr = await transcribePcm(d.pcm, "", CAPS.words, (k, n) => setStatus("captions", "جارٍ التفريغ" + (n > 1 ? " (" + k + "/" + n + ")" : "") + "…", "busy"));
        cues = tr.cues; title = nameFromText(tr.text); lang = tr.lang;
      }
      if (!cues || !cues.length) throw new Error("لا يوجد كلام لعمل الكابشن.");
      if (CAPS.lang && lang && CAPS.lang !== lang) cues = await translateCuesTo(cues, CAPS.lang);
      return { cues, title };
    }
    function regroup(cues, n) {   // re-split timed lines to n words, spreading each line's time by characters
      const out = [];
      cues.forEach((q) => {
        const w = q.t.split(/\s+/).filter(Boolean); if (w.length <= n) { out.push(q); return; }
        const parts = []; for (let i = 0; i < w.length; i += n) parts.push(w.slice(i, i + n).join(" "));
        const tot = parts.reduce((s, x) => s + x.length, 0); let a = q.a;
        parts.forEach((x) => { const b = a + (q.b - q.a) * x.length / tot; out.push({ t: x, a, b }); a = b; });
      });
      return out;
    }
    $("cMov").onclick = () => run("captions", $("cMov"), async () => {
      const { cues, title } = await cuesFromSource();
      const size = SIZES[CAPS.size], fps = 30;
      const mov = await renderMov(cues, size, fps, cues[cues.length - 1].b + 0.3, CAPS.bg);
      const pth = await outPath("caption", "كابشن " + title, ".mov", LS.get("dhad.capAsk", "0") === "1");
      await writeOut(pth, mov);
      const rec = addRec({ kind: "caption", title: "كابشن " + title, path: pth, dur: cues[cues.length - 1].b, meta: size.label + " • " + (CAPS.bg === "green" ? "كروما خضراء" : "شفاف Alpha") + " • " + currentCapStyle().name });
      $("cResult").innerHTML = ""; $("cResult").appendChild(fileCard(rec));
      setStatus("captions", "✓ تم تصدير الكابشن (" + cues.length + " سطرًا) بمقاس " + size.w + "×" + size.h + ".", "ok");
    });
    $("cSrt").onclick = () => run("captions", $("cSrt"), async () => {
      const { cues, title } = await cuesFromSource();
      const pth = await outPath("caption", "كابشن " + title, ".srt", LS.get("dhad.capAsk", "0") === "1");
      await writeOut(pth, "\ufeff" + cues.map((q, i) => (i + 1) + "\n" + srtTime(q.a) + " --> " + srtTime(q.b) + "\n" + q.t + "\n").join("\n"));
      const rec = addRec({ kind: "caption", title: "كابشن " + title, path: pth, meta: "SRT • " + cues.length + " سطرًا" });
      $("cResult").innerHTML = ""; $("cResult").appendChild(fileCard(rec));
      setStatus("captions", "✓ تم تصدير ملف SRT (" + cues.length + " سطرًا).", "ok");
    });
    recList($("cRecs"), (r) => r.kind === "caption");
  }

  /* ================================================================== TOOLS */
  const TOOLS = [
    { id: "conv", icon: "langs", title: "تحويل لهجة النص", sub: "أعد كتابة النص بلهجة أخرى" },
    { id: "vconv", icon: "mic", title: "تسجيل إلى لهجة أخرى", sub: "حوّل تسجيلًا إلى صوت جديد بلهجة مختلفة" },
    { id: "tr", icon: "globe", title: "ترجمة", sub: "ترجمة النص بلغة طبيعية" },
    { id: "brand", icon: "tag", title: "نطق اسم العلامة", sub: "علّم البرنامج نطق اسم البراند" },
  ];
  const TOOL_HELP = {
    brand: ["قد ينطق الذكاء الاصطناعي اسم العلامة التجارية بشكل خاطئ، خصوصًا إذا كان الاسم أجنبيًا أو مبتكرًا. سجّل الاسم بصوتك مرة واحدة، وسيستخدم البرنامج نطقك في كل التسجيلات التالية.", "مثال: تُنطق Dhad «ضَاد» لا «دهاد»."],
    conv: ["لديك نص بالفصحى أو بلهجة معينة وتريده بلهجة أخرى؟ تعيد الأداة كتابته كما يتكلم أهل اللهجة فعلًا، بالمعنى والطول نفسيهما، فيأتي الصوت طبيعيًا.", "مثال: إعلان مصري تريد منه نسخة للسعودية."],
    vconv: ["ارفع تسجيلًا أو سجّل بصوتك بأي لهجة، وستحصل على الكلام نفسه بصوت معلّق جديد وباللهجة التي تختارها.", "مثال: سجّل فكرة الإعلان بالمصرية، واحصل عليها بصوت سعودي أو إماراتي."],
    tr: ["ترجم النص إلى أي لغة بأسلوب مناسب للتعليق الصوتي والترجمة المكتوبة، لا ترجمة حرفية.", "مثال: نسخة إنجليزية من الإعلان نفسه لعميل أجنبي، ثم ولّد صوتها بضغطة واحدة."],
  };
  function buildToolsPage() {
    const p = page("tools", "أدوات النص والصوت", "كل أداة تحفظ نتيجتها تلقائيًا وتظهر في سجلها مع مكان الحفظ.", `
      <div class="ttabs" id="ttabs"></div><div id="tpanel"></div>
      <div class="status-slot"></div><div class="mt" id="toolResult"></div>
      <div class="card mt"><h3>${ic("library")} سجل الأداة<span class="sp"></span><button class="btn sm ghost" data-open="tool">${ic("folder")}<span>فتح المجلد</span></button></h3><div class="recs" id="toolRecs"></div></div>`);
    let cur = LS.get("dhad.tool", "conv");
    const tabs = () => {
      $("ttabs").innerHTML = "";
      TOOLS.forEach((t) => { const d = el('<div class="ttab' + (t.id === cur ? " sel" : "") + '"><div class="ti">' + ic(t.icon) + "</div><b>" + t.title + "</b><span>" + t.sub + "</span></div>"); d.onclick = () => { cur = t.id; LS.set("dhad.tool", cur); tabs(); panel(); }; $("ttabs").appendChild(d); });
    };
    const recHost = $("toolRecs");
    const panel = () => {
      setStatus("tools", ""); $("toolResult").innerHTML = "";
      REC_HOSTS.splice(REC_HOSTS.findIndex((x) => x.host === recHost) >>> 0, REC_HOSTS.some((x) => x.host === recHost) ? 1 : 0);
      recList(recHost, (r) => r.kind === "tool" && r.tool === cur);
      ({ conv: toolText, tr: toolText, vconv: toolVconv, brand: toolBrand })[cur](cur);
      const H0 = TOOL_HELP[cur]; const hb = el("<div></div>"); $("tpanel").insertBefore(hb, $("tpanel").firstChild); HELP_SHOW.tools = () => helpBox(hb, H0[0], H0[1]); HELP_SHOW.tools();
    };
    tabs(); panel();
  }
  function textSourceCard(host, id) {
    host.innerHTML = `<div class="card"><h3>${ic("text")} النص<span class="sp"></span><button class="btn sm ghost" id="${id}Use">${ic("paste")}<span>استخدم نص صفحة الصوت</span></button><button class="btn sm ghost" id="${id}File">${ic("upload")}<span>فتح ملف نصي</span></button></h3><textarea class="ta small" id="${id}In" dir="auto" placeholder="اكتب أو الصق النص هنا"></textarea><div class="grid2 mt" id="${id}Opts"></div></div>`;
    $(id + "Use").onclick = () => { $(id + "In").value = $("vText").value; };
    $(id + "File").onclick = async () => { const f = await H.dialog.open({ filters: [{ name: "Text", extensions: ["txt", "srt", "md"] }] }); if (f) $(id + "In").value = (await H.fs.readText(f)).replace(/^\ufeff/, ""); };
  }
  function toolText(kind) {
    const host = $("tpanel"); textSourceCard(host, "tt");
    const opts = $("ttOpts");
    let target = kind === "conv" ? LS.get("dhad.convTo", "egyptian") : LS.get("dhad.trTo", "en");
    const f1 = el('<div class="field"><span class="lbl">' + (kind === "conv" ? "اللهجة المطلوبة" : "اللغة المطلوبة") + '</span><div id="ttTarget"></div></div>');
    opts.appendChild(f1);
    if (kind === "conv") dd($("ttTarget"), { groups: dialectGroups(), value: target, search: "ابحث عن لهجة…", onChange: (v) => { target = v; LS.set("dhad.convTo", v); } });
    else dd($("ttTarget"), { groups: langGroups(false, [{ id: "msa", label: "العربية الفصحى", sub: "من أي لهجة" }]), value: target, search: "ابحث عن لغة…", onChange: (v) => { target = v; LS.set("dhad.trTo", v); } });
    const f2 = el('<div class="field"><span class="lbl">&nbsp;</span><button class="btn primary" id="ttGo">' + ic(kind === "conv" ? "langs" : "globe") + "<span>" + (kind === "conv" ? "تحويل اللهجة" : "ترجمة") + "</span></button></div>");
    opts.appendChild(f2);
    $("ttGo").onclick = () => run("tools", $("ttGo"), async () => {
      const text = $("ttIn").value.trim(); if (!text) throw new Error("اكتب النص أولًا.");
      await needKey();
      let out;
      if (kind === "conv") {
        const d = pick(DIALECTS, target);
        const tgt = d.id === "msa" ? "clear, natural Modern Standard Arabic (Fusha) as used in professional voice-over" : "natural spoken " + d.en + " Arabic exactly as people in " + d.city + " really say it";
        setStatus("tools", "جارٍ تحويل النص إلى " + d.label + "…", "busy");
        out = await textModel("You are an expert Arabic voice-over copywriter. Rewrite the user's script into " + tgt + ". Keep the same meaning, tone, structure, line breaks and the '…' pauses. Keep brand names, English words and [bracketed tags] unchanged. Do not add or remove ideas. Output only the rewritten script.", [{ text }], { temperature: 0.4, maxTokens: 8192 });
      } else {
        const L = target === "msa" ? "clear Modern Standard Arabic" : "natural, fluent " + langName(target);
        setStatus("tools", "جارٍ الترجمة…", "busy");
        out = await textModel("Translate the user's script into " + L + " suitable for voice-over and subtitles. Keep brand names and line breaks. Remove [bracketed performance tags]. Output only the translation.", [{ text }], { temperature: 0.3, maxTokens: 8192 });
      }
      const title = (kind === "conv" ? "لهجة " : "ترجمة ") + nameFromText(text);
      const pth = await outPath("tool", title, ".txt");
      await writeOut(pth, "\ufeff" + out);
      const rec = addRec({ kind: "tool", tool: kind, title, path: pth, text: out });
      const box = $("toolResult"); box.innerHTML = "";
      const c = el('<div class="card"><h3>' + ic("check") + ' النتيجة<span class="sp"></span><small></small></h3><textarea class="ta small" dir="auto"></textarea><div class="factions"></div></div>');
      qs(c, "textarea").value = out; qs(c, "small").textContent = "حُفظت تلقائيًا: " + pth;
      const fa = qs(c, ".factions");
      const b = (icon, label, fn) => { const x = el('<button class="btn sm">' + ic(icon) + "<span>" + label + "</span></button>"); x.onclick = fn; fa.appendChild(x); };
      b("copy", "نسخ", async () => { await H.clipboard.write(qs(c, "textarea").value); toast("✓ تم النسخ"); });
      b("voice", "استخدمه في توليد الصوت", () => { $("vText").value = qs(c, "textarea").value; $("vText").dispatchEvent(new Event("input")); if (kind === "conv") { VS.dialect = target; saveVS(); } go("voice"); });
      b("folder", "إظهار في المجلد", () => H.shell.showItemInFolder(pth));
      box.appendChild(c);
      setStatus("tools", "✓ تم، وحُفظت النتيجة باسم «" + baseName(pth) + "».", "ok");
      void rec;
    });
  }
  function toolVconv() {
    const host = $("tpanel");
    host.innerHTML = `<div class="card"><h3>${ic("mic")} التسجيل الأصلي</h3><div id="vcSrc"></div><div class="mt" id="vcBox"></div>
      <div class="grid3 mt"><div class="field"><span class="lbl">اللهجة المطلوبة</span><div id="vcTo"></div></div><div class="field"><span class="lbl">صوت المتحدث</span><div id="vcG"></div></div><div class="field"><span class="lbl">&nbsp;</span><button class="btn primary" id="vcGo">${ic("voice")}<span>حوّل وولّد الصوت</span></button></div></div></div>`;
    const S = { src: "file", file: null, to: LS.get("dhad.vcTo", "saudi"), g: "auto" };
    const paint = () => {
      seg($("vcSrc"), [{ id: "file", label: "ملف صوت أو فيديو" }, { id: "mic", label: "تسجيل بالمايك" }, { id: "last", label: "آخر صوت تم توليده" }], S.src, (v) => { S.src = v; S.file = null; paint(); });
      const box = $("vcBox"); box.innerHTML = "";
      if (S.file) { const c = fileCard({ path: S.file, meta: "التسجيل الأصلي" }, { playVideo: true }); qs(c, ".factions").innerHTML = ""; const b = el('<button class="btn sm ghost">' + ic("redo") + "<span>تغيير</span></button>"); b.onclick = () => { S.file = null; paint(); }; qs(c, ".factions").appendChild(b); box.appendChild(c); return; }
      if (S.src === "file") { const z = el("<div></div>"); box.appendChild(z); dropzone(z, { title: "اختر تسجيلًا", sub: "أي لهجة — حتى 8 دقائق", onFile: (f) => { S.file = f; paint(); } }); }
      if (S.src === "mic") { const z = el('<div class="drop" style="cursor:default"><div class="ic">' + ic("mic") + '</div><b>سجّل بصوتك</b><span>تكلّم بأي لهجة</span><div class="mt"><button class="btn primary" id="vcMic"></button></div></div>'); box.appendChild(z); micButton($("vcMic"), (w, s, path) => { S.file = path; paint(); }, "ابدأ التسجيل"); }
      if (S.src === "last") { const r = lastAudio(); if (r) { S.file = r.path; paint(); } else box.appendChild(el('<div class="empty">لم يُولَّد أي صوت بعد.</div>')); }
    };
    paint();
    dd($("vcTo"), { groups: dialectGroups(), value: S.to, search: "ابحث عن لهجة…", onChange: (v) => { S.to = v; LS.set("dhad.vcTo", v); } });
    seg($("vcG"), [{ id: "auto", label: "مثل الأصل" }, { id: "male", label: "ذكر" }, { id: "female", label: "أنثى" }], S.g, (v) => { S.g = v; });
    $("vcGo").onclick = () => run("tools", $("vcGo"), async () => {
      if (!S.file) throw new Error("اختر التسجيل أولًا.");
      const key = await needKey();
      setStatus("tools", "جارٍ قراءة التسجيل…", "busy");
      const dec = await decodeLocal(S.file, 8 * 60);
      const d = pick(DIALECTS, S.to);
      const tgt = d.id === "msa" ? "clear Modern Standard Arabic (Fusha)" : "natural spoken " + d.en + " Arabic exactly as people in " + d.city + " say it";
      setStatus("tools", "جارٍ الاستماع وتحويل الكلام إلى " + d.label + "…", "busy");
      const out = await textModel(null, [{ inlineData: { mimeType: "audio/wav", data: bytesToB64(makeWav16(dec.pcm, 16000)) } }, { text: "Listen to this Arabic speech. 1) Transcribe exactly what is said. 2) Rewrite it in " + tgt + ", keeping meaning, tone and length; keep brand names and English words. 3) Say whether the speaker is male or female. Return JSON: {\"transcript\": \"...\", \"converted\": \"...\", \"gender\": \"male\" or \"female\"}." }], { json: true, timeout: 120000, maxTokens: 8192 });
      let j = null; try { j = JSON.parse(out); } catch (e) { const m = /\{[\s\S]*\}/.exec(out); if (m) try { j = JSON.parse(m[0]); } catch (x) {} }
      if (!j || !j.converted) throw new Error("تعذّر فهم التسجيل. جرّب صوتًا أوضح.");
      const gender = S.g !== "auto" ? S.g : (j.gender === "female" ? "female" : "male");
      const st = compactStyle(gender, "adult", d.id, "story");
      const v = { voice: voiceFor(gender, "adult", /^egy_/.test(d.id) ? "egyptian" : d.id), temperature: 0.7, style: st, shortStyle: st };
      setStatus("tools", "جارٍ توليد الصوت الجديد…", "busy");
      const r = await tts(v, j.converted, key);
      let clean = r.pcm; try { clean = cleanAudio(r.pcm, r.rate); } catch (e) {}
      const dur = clean.length / (r.rate * 2), title = nameFromText(j.converted) + " (" + d.label + ")";
      const pth = await outPath("tool", title, ".wav");
      await writeOut(pth, wavFrom(clean, r.rate, 1));
      const rec = addRec({ kind: "tool", tool: "vconv", title, path: pth, dur, text: j.converted, meta: "من: " + baseName(S.file) });
      const box = $("toolResult"); box.innerHTML = "";
      box.appendChild(fileCard(rec, { extra: [{ icon: "text", label: "النص الجديد في صفحة الصوت", fn: () => { $("vText").value = j.converted; $("vText").dispatchEvent(new Event("input")); go("voice"); } }] }));
      box.appendChild(el('<div class="card mt"><h3>' + ic("text") + ' النص</h3><div class="hint">الأصل: ' + esc(j.transcript || "") + '</div><div class="mt">' + esc(d.label) + ": " + esc(j.converted) + "</div></div>"));
      setStatus("tools", "✓ تم التحويل والتوليد (" + fmtTime(dur) + ").", "ok");
    });
  }
  function toolBrand() {
    const host = $("tpanel");
    host.innerHTML = `<div class="card"><h3>${ic("tag")} نطق أسماء العلامات التجارية<span class="sp"></span><button class="btn primary" id="bNew">${ic("mic")}<span>تسجيل نطق اسم جديد</span></button></h3>
      <div class="hint">كل اسم بيتحفظ على جهازك ومعاه تسجيلك الأصلي، ويتطبق تلقائيًا في صفحة توليد الصوت والحوار.</div></div>
      <div class="card"><h3>${ic("library")} القاموس</h3><div class="recs" id="bList"></div></div>`;
    const list = () => {
      const box = $("bList"); box.innerHTML = "";
      const L = lexList();
      if (!L.length) { box.appendChild(el('<div class="empty">القاموس فارغ.</div>')); return; }
      L.forEach((e, i) => {
        const r = el('<div class="rec">' + (e.audio ? '<button class="play">' + PLAY + "</button>" : '<div class="ficon">' + ic("tag") + "</div>") + '<div class="finfo"><div class="fname"></div><div class="fmeta"></div></div><button class="btn sm ghost" data-p>' + ic("voice") + '<span>اسمع النطق</span></button><button class="btn sm ghost icon" data-d title="حذف">' + ic("trash") + "</button></div>");
        qs(r, ".fname").textContent = e.w + (e.off ? " (متوقف)" : "");
        qs(r, ".fmeta").textContent = "يُنطق: " + e.s + (e.audio ? " • مع تسجيلك الأصلي" : "");
        if (e.audio) { const ui = { btn: qs(r, ".play") }; ui.btn.onclick = () => togglePlayPath(e.audio, ui); }
        qs(r, "[data-p]").onclick = () => previewBrand(e.s, qs(r, "[data-p]"));
        qs(r, "[data-d]").onclick = async () => { L.splice(i, 1); await savePresets(); list(); paintBrands(); };
        box.appendChild(r);
      });
    };
    list();
    $("bNew").onclick = () => brandModal(null, () => { list(); paintBrands(); });
  }

  /* ================================================================== LIBRARY */
  function buildLibraryPage() {
    const p = page("library", "المكتبة", "كل الملفات التي أنشأتها، مع مكان حفظها. اسحب أي ملف مباشرة إلى برنامج المونتاج.", `
      <div class="card"><div class="row"><div class="chips" id="lChips"></div><span class="sp"></span><input class="in" id="lSearch" placeholder="بحث…" style="width:200px"><button class="btn sm" id="lOpen">${ic("folder")}<span>فتح مجلد ضاد</span></button></div></div>
      <div class="recs" id="lList"></div>`);
    let f = "all";
    const chips = [{ id: "all", label: "الكل" }, { id: "voice", label: "أصوات" }, { id: "dialog", label: "حوارات" }, { id: "transcript", label: "تفريغ" }, { id: "caption", label: "كابشن" }, { id: "tool", label: "أدوات" }, { id: "mix", label: "أجواء" }, { id: "recording", label: "تسجيلات" }];
    const host = $("lList");
    const filter = (r) => (f === "all" || r.kind === f) && (!$("lSearch").value || (r.title + " " + r.path).indexOf($("lSearch").value) >= 0);
    const paintChips = () => { $("lChips").innerHTML = ""; chips.forEach((c) => { const d = el('<div class="chip' + (c.id === f ? " sel" : "") + '">' + c.label + "</div>"); d.onclick = () => { f = c.id; paintChips(); paintRecs(host, filter); }; $("lChips").appendChild(d); }); };
    paintChips();
    $("lSearch").oninput = () => paintRecs(host, filter);
    $("lOpen").onclick = async () => { const d = await baseDir(); await H.fs.mkdir(d); H.shell.openPath(d); };
    recList(host, filter);
  }

  /* ================================================================== AMBIENCE */
  /* background sounds (street, restaurant, desert…) and mixing them under a generated voice */
  let AMB_BUILTIN = [];
  const AS = Object.assign({ level: 18, lead: "1" }, (() => { try { return JSON.parse(LS.get("dhad.amb", "{}")); } catch (e) { return {}; } })(), { rec: "", file: "", sound: "" });
  const saveAS = () => LS.set("dhad.amb", JSON.stringify({ level: AS.level, lead: AS.lead }));
  const ambMine = () => { try { return JSON.parse(LS.get("dhad.ambMine", "[]")); } catch (e) { return []; } };
  const ambAll = () => AMB_BUILTIN.map((a) => Object.assign({}, a, { path: "ambience/" + a.file })).concat(ambMine().map((a) => ({ id: a.id, label: a.name, sub: "من ملفاتك", icon: "wave", path: a.path, mine: true })));
  const voiceRecs = () => recs().filter((r) => (r.kind === "voice" || r.kind === "dialog" || (r.kind === "tool" && isAudio(r.path))) && r.path).slice(0, 60);
  const MIX_RATE = 48000;
  async function decodeFull(path) {
    const res = await fetch(await allow(path));
    if (!res.ok) throw new Error("تعذّر فتح الملف «" + baseName(path) + "».");
    try { return await new OfflineAudioContext(2, 1, MIX_RATE).decodeAudioData(await res.arrayBuffer()); }
    catch (e) { throw new Error("تعذّرت قراءة الصوت من «" + baseName(path) + "»."); }
  }
  /** Loudness (RMS) of the parts that actually sound: pauses in speech must not make the voice look quiet. */
  function loudness(buf) {
    const w = Math.round(buf.sampleRate * 0.05), a = [];
    const chs = []; for (let c = 0; c < buf.numberOfChannels; c++) chs.push(buf.getChannelData(c));
    for (let i = 0; i + w <= buf.length; i += w) { let s = 0; chs.forEach((d) => { for (let k = i; k < i + w; k++) s += d[k] * d[k]; }); a.push(s / (w * chs.length)); }
    const top = a.reduce((m, x) => Math.max(m, x), 0), on = a.filter((x) => x > top * 0.001);
    return on.length ? Math.sqrt(on.reduce((s, x) => s + x, 0) / on.length) : 0;
  }
  /** voice + ambience → stereo 16-bit PCM. level = how many dB the ambience sits below the voice; lead = seconds of ambience before and after. */
  async function mixAmbience(voice, amb, level, lead, only) {
    const fade = Math.min(lead ? lead * 0.8 : 0.4, 1.5), total = voice.duration + lead * 2, n = Math.ceil(total * MIX_RATE);
    const ctx = new OfflineAudioContext(2, n, MIX_RATE), out = ctx.createGain(); out.connect(ctx.destination);
    const vl = loudness(voice), al = loudness(amb);
    if (!vl) throw new Error("لا يوجد كلام مسموع في الملف المختار.");
    if (!al) throw new Error("ملف الأجواء صامت.");
    const bed = ctx.createGain(), g = Math.min(vl / al * Math.pow(10, -level / 20), 8);
    bed.gain.setValueAtTime(0, 0); bed.gain.linearRampToValueAtTime(g, fade);
    bed.gain.setValueAtTime(g, Math.max(fade, total - fade)); bed.gain.linearRampToValueAtTime(0, total);
    bed.connect(out);
    // a short recording repeats with overlapping equal-power crossfades, so the seam can't be heard
    const x = Math.min(2, amb.duration / 4), step = amb.duration - x, N = 33;
    const up = new Float32Array(N), down = new Float32Array(N);
    for (let i = 0; i < N; i++) { up[i] = Math.sin(i / (N - 1) * Math.PI / 2); down[i] = Math.cos(i / (N - 1) * Math.PI / 2); }
    for (let t = 0, k = 0; t < total; t += step, k++) {
      const s = ctx.createBufferSource(), e = ctx.createGain(); s.buffer = amb;
      if (k) e.gain.setValueCurveAtTime(up, t, x);
      if (t + step < total) e.gain.setValueCurveAtTime(down, t + step, x);
      s.connect(e); e.connect(bed); s.start(t);
    }
    if (!only) { const s = ctx.createBufferSource(); s.buffer = voice; s.connect(out); s.start(lead); }
    const r = await ctx.startRendering(), L = r.getChannelData(0), Rr = r.getChannelData(1);
    let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(Rr[i]));
    const k = peak > 0.97 ? 0.97 / peak : 1, pcm = new Uint8Array(n * 4), dv = new DataView(pcm.buffer);
    for (let i = 0; i < n; i++) { dv.setInt16(i * 4, Math.round(L[i] * k * 32767), true); dv.setInt16(i * 4 + 2, Math.round(Rr[i] * k * 32767), true); }
    return { pcm, dur: total };
  }
  function buildAmbiencePage() {
    page("ambience", "مكتبة الأجواء", "ضع صوت المكان خلف التعليق الصوتي ليعيش المستمع المشهد كاملًا.", `
      <div class="card"><h3>${ic("wave")} اختر المكان<span class="sp"></span><button class="btn sm" id="aAdd">${ic("plus")}<span>إضافة صوت من جهازك</span></button></h3><div class="ambgrid" id="aGrid"></div></div>
      <div class="card"><h3>${ic("voice")} الدمج مع الكلام</h3>
        <div class="grid2"><div class="field"><span class="lbl">الصوت المولَّد</span><div class="row nowrap"><div id="aVoice" style="flex:1;min-width:0"></div><button class="btn icon" id="aVoiceFile" title="اختيار ملف صوتي من الجهاز" aria-label="اختيار ملف صوتي من الجهاز">${ic("folder")}</button></div></div>
        <div class="field"><span class="lbl">أجواء قبل الكلام وبعده</span><div id="aLead"></div></div></div>
        <div class="field mt"><span class="lbl">مستوى الأجواء خلف الكلام<span class="sp"></span><b id="aLevelTxt"></b></span><input type="range" class="rng" id="aLevel" min="6" max="32" step="1" aria-label="مستوى الأجواء خلف الكلام"></div>
        <div class="row mt"><button class="btn" id="aPrev"><i class="picn">${PLAY}</i><span>معاينة</span></button><button class="btn primary" id="aMix">${ic("wave")}<span>دمج وحفظ</span></button><span class="sp"></span><button class="btn ghost" id="aOnly" title="ملف بطول الكلام نفسه، لوضعه على تراك مستقل">${ic("save")}<span>حفظ الأجواء وحدها</span></button></div></div>
      <div class="status-slot"></div><div class="mt" id="aResult"></div>
      <div class="card mt"><h3>${ic("library")} سجل الأجواء<span class="sp"></span><button class="btn sm ghost" data-open="mix">${ic("folder")}<span>فتح المجلد</span></button></h3><div class="recs" id="aRecs"></div></div>`);
    const paintGrid = () => {
      const g = $("aGrid"), all = ambAll(); g.innerHTML = "";
      if (!all.some((a) => a.id === AS.sound)) AS.sound = "";
      if (!all.length) g.appendChild(el('<div class="empty">لا توجد أصوات بعد. أضف أي تسجيل من جهازك لتستخدمه خلفية للكلام.</div>'));
      all.forEach((a) => {
        const c = el('<div class="amb' + (a.id === AS.sound ? " sel" : "") + '" role="button" tabindex="0" aria-pressed="' + (a.id === AS.sound) + '"><span class="ambi">' + ic(IC[a.icon] ? a.icon : "wave") + '</span><span class="ambt"><b></b><small></small></span><button class="vact aplay" title="استماع" aria-label="استماع">' + PLAY + "</button>" + (a.mine ? '<button class="vact adel" title="إزالة من المكتبة" aria-label="إزالة من المكتبة">' + ic("x") + "</button>" : "") + "</div>");
        qs(c, "b").textContent = a.label; qs(c, "small").textContent = a.sub || "";
        const ui = { btn: qs(c, ".aplay"), amb: a.id };
        if (PL.ui && PL.ui.amb === a.id) { ui.btn.innerHTML = PL.a.paused ? PLAY : PAUSE; PL.ui.btn = ui.btn; }
        ui.btn.onclick = (e) => { e.stopPropagation(); togglePlayPath(a.path, PL.ui && PL.ui.amb === a.id ? PL.ui : ui); };
        c.onclick = () => { AS.sound = a.id; paintGrid(); };
        c.onkeydown = (e) => { if (e.target === c && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); c.click(); } };
        if (a.mine) qs(c, ".adel").onclick = (e) => { e.stopPropagation(); if (PL.ui && PL.ui.amb === a.id) stopPlayer(); LS.set("dhad.ambMine", JSON.stringify(ambMine().filter((x) => x.id !== a.id))); paintGrid(); };
        g.appendChild(c);
      });
    };
    const paintVoice = () => {
      const items = voiceRecs().map((r) => ({ id: r.id, label: recTitle(r), sub: (r.dur ? fmtTime(r.dur) + " • " : "") + when(r.ts) }));
      if (AS.file) items.unshift({ id: "file", label: baseName(AS.file), sub: "ملف من جهازك" });
      if (!items.length) items.push({ id: "", label: "ولّد صوتًا أولًا أو اختر ملفًا" });
      if (!items.some((x) => x.id === AS.rec)) AS.rec = items[0].id;
      dd($("aVoice"), { groups: [{ title: "", items }], value: AS.rec, search: items.length > 8 ? "ابحث…" : "", onChange: (v) => { AS.rec = v; } });
    };
    const lvl = () => { const v = AS.level; $("aLevelTxt").textContent = (v <= 11 ? "واضحة" : v <= 21 ? "متوازنة" : "خافتة") + " (−" + v + " dB)"; };
    // the slider grows towards "louder", the stored value is dB below the voice
    $("aLevel").value = 38 - AS.level; lvl();
    $("aLevel").oninput = () => { AS.level = 38 - parseInt($("aLevel").value, 10); lvl(); saveAS(); };
    seg($("aLead"), [{ id: "0", label: "بدون" }, { id: "1", label: "ثانية" }, { id: "2", label: "ثانيتان" }, { id: "4", label: "4 ثوانٍ" }], AS.lead, (v) => { AS.lead = v; saveAS(); });
    $("aVoiceFile").onclick = async () => { const f = await H.dialog.open({ filters: [{ name: "Media", extensions: MEDIA_EXT }] }); if (f) { AS.file = f; AS.rec = "file"; paintVoice(); } };
    $("aAdd").onclick = async () => {
      const f = await H.dialog.open({ filters: [{ name: "Audio", extensions: MEDIA_EXT }] }); if (!f) return;
      try {
        const ext = (f.match(/\.[^.\\/]+$/) || [".wav"])[0], name = baseName(f).replace(/\.[^.]+$/, "");
        const p = await H.files.unique(PATHS.userData + PATHS.sep + "أجواء", name, ext);   // a copy, so moving the original breaks nothing
        await decodeFull(f); await H.files.copy(f, p);
        const a = { id: "u" + Date.now(), name, path: p };
        LS.set("dhad.ambMine", JSON.stringify(ambMine().concat(a))); AS.sound = a.id; paintGrid(); toast("✓ أُضيف «" + name + "» إلى المكتبة.");
      } catch (e) { toast(e.message || String(e), 6000); }
    };
    const render = async (only) => {
      const a = ambAll().find((x) => x.id === AS.sound); if (!a) throw new Error("اختر صوت المكان أولًا.");
      const r = AS.rec === "file" ? null : recs().find((x) => x.id === AS.rec), path = r ? r.path : AS.rec === "file" ? AS.file : "";
      if (!path) throw new Error("ولّد صوتًا أولًا، أو اختر ملفًا صوتيًا من جهازك.");
      stopPlayer();
      setStatus("ambience", "جارٍ دمج «" + a.label + "» مع الكلام…", "busy");
      const [voice, amb] = await Promise.all([decodeFull(path), decodeFull(a.path)]);
      return Object.assign(await mixAmbience(voice, amb, AS.level, parseFloat(AS.lead), only), { a, r, name: r ? recTitle(r) : baseName(path).replace(/\.[^.]+$/, "") });
    };
    $("aPrev").onclick = () => run("ambience", $("aPrev"), async () => {
      if (PL.ui && PL.ui.mix && !PL.a.paused) { stopPlayer(); return; }
      const m = await render(false), p = PATHS.temp + PATHS.sep + "ambience_preview_" + Date.now() + ".wav";
      await writeOut(p, wavFrom(m.pcm, MIX_RATE, 2)); setStatus("ambience", "");
      await togglePlayPath(p, { btn: qs($("aPrev"), ".picn"), mix: true });
    });
    const save = (only) => async () => {
      const m = await render(only), title = m.name + " - " + (only ? "أجواء " : "") + m.a.label;
      const p = await outPath("mix", title, ".wav");
      await writeOut(p, wavFrom(m.pcm, MIX_RATE, 2));
      const rec = addRec({ kind: "mix", title, path: p, dur: m.dur, text: only ? "" : (m.r && m.r.text) || "", meta: only ? "أجواء فقط" : m.a.label + " خلف الكلام" });
      $("aResult").innerHTML = ""; $("aResult").appendChild(fileCard(rec));
      setStatus("ambience", "✓ حُفظ باسم «" + baseName(p) + "».", "ok");
    };
    $("aMix").onclick = () => run("ambience", $("aMix"), save(false));
    $("aOnly").onclick = () => run("ambience", $("aOnly"), save(true));
    ON_SHOW.ambience = () => { paintGrid(); paintVoice(); };
    recList($("aRecs"), (r) => r.kind === "mix");
  }
  const ambExtra = (rec) => ({ icon: "wave", label: "إضافة أجواء", fn: () => { AS.rec = rec.id; go("ambience"); } });

  /* ================================================================== SETTINGS */
  function buildSettingsPage() {
    const p = page("settings", "الإعدادات", "المفتاح، أماكن الحفظ، والربط مع برامج المونتاج.", `
      <div class="card"><h3>${ic("key")} مفتاح Gemini API<span class="sp"></span><span class="badge" id="sKeyBadge"></span></h3>
        <div class="row"><input class="in" id="sKey" type="password" placeholder="AIza…" style="flex:1"><button class="btn primary" id="sKeySave">حفظ المفتاح</button></div>
        <div class="row mt"><button class="btn sm ghost" id="sGetKey">${ic("ext")}<span>احصل على مفتاح مجاني</span></button><button class="btn sm ghost" id="sBilling">${ic("ext")}<span>الرصيد والفوترة في Google AI Studio</span></button></div></div>
      <div class="card"><h3>${ic("folder")} الحفظ</h3>
        <div class="setrow"><div class="sl"><b>مجلد الحفظ</b><span class="path" id="sDir"></span></div><button class="btn sm" id="sDirOpen">${ic("folder")}<span>فتح</span></button><button class="btn sm" id="sDirPick">تغيير</button><button class="btn sm ghost" id="sDirReset">الافتراضي</button></div>
        <div class="setrow"><div class="sl"><b>اسألني عن مكان الحفظ لكل ملف</b><span>بدل الحفظ التلقائي في مجلد ضاد (أصوات، حوارات، تفريغ، كابشن، أدوات، تسجيلات)</span></div><div class="switch" id="sAsk"></div></div>
        <div class="setrow"><div class="sl"><b>تسمية الملفات</b><span>اسم الملف = أول أربع كلمات من النص، ولو الاسم مكرر يتضاف (2)، (3)…</span></div></div></div>
      <div class="card"><h3>${ic("send")} الربط مع برامج المونتاج<span class="sp"></span><button class="btn sm ghost" id="sRefresh">${ic("refresh")}<span>تحديث</span></button></h3>
        <div class="setrow"><div class="sl"><b>Adobe Premiere Pro</b><span>يحتاج لوحة «ضاد» (الإصدار 2.10 أو أحدث) مفتوحة داخل بريمير؛ بعدها «إرسال إلى» يضع الملف على التايم لاين مباشرة.</span></div><span class="badge" id="sPr"></span></div>
        <div class="setrow"><div class="sl"><b>Adobe After Effects</b><span>يُضاف الملف كطبقة جديدة عند الوقت الحالي في الكومبوزيشن المفتوح.</span></div><span class="badge" id="sAe"></span></div>
        <div class="setrow"><div class="sl"><b>DaVinci Resolve</b><span>ثبّت سكربت ضاد مرة واحدة، وبعدها من Resolve: Workspace ← Scripts ← Dhad Voice. (في نسخة Studio يتم تلقائيًا.)</span></div><span class="badge" id="sRv"></span><button class="btn sm" id="sRvInstall">تثبيت السكربت</button></div>
        <div class="setrow"><div class="sl"><b>CapCut</b><span>«إرسال إلى» ينسخ الملف، ثم الصقه بـ Ctrl+V داخل CapCut. أو اسحب الملف من البطاقة مباشرة.</span></div><span class="badge" id="sCc"></span></div></div>
      <div class="card"><h3>${ic("text")} الشروحات</h3>
        <div class="setrow"><div class="sl"><b>إظهار الشروحات</b><span>شرح قصير أعلى كل صفحة عند فتحها، يوضّح ما تفعله ومتى تستخدمها.</span></div><div class="switch" id="sHelp" role="switch" tabindex="0" aria-label="إظهار الشروحات"></div></div>
        <div class="setrow"><div class="sl"><b>الجولة التعريفية</b><span>تعريف سريع بأقسام البرنامج، خطوة بخطوة.</span></div><button class="btn sm" id="sTour">${PLAY}<span>بدء الجولة</span></button></div></div>
      <div class="card"><h3>${ic("settings")} متقدم</h3>
        <div class="grid2"><div class="field"><span class="lbl">نموذج الصوت</span><input class="in" id="sTts" dir="ltr"></div><div class="field"><span class="lbl">النموذج النصي</span><input class="in" id="sTxt" dir="ltr"></div></div>
        <div class="row mt"><button class="btn sm" id="sModels">حفظ</button><span class="sp"></span><span class="hint" id="sVer"></span></div></div>`);
    $("sGetKey").onclick = () => H.shell.openExternal(KEY_URL);
    $("sBilling").onclick = () => H.shell.openExternal(BILLING_URL);
    $("sKeySave").onclick = async () => { const k = $("sKey").value.trim(); if (!k) return toast("الصق المفتاح أولًا."); await setKey(k); $("sKey").value = ""; await keyUI(); toast("✓ تم حفظ المفتاح متشفّرًا على الجهاز."); };
    const paintDir = async () => { $("sDir").textContent = await baseDir(); $("sAsk").classList.toggle("on", LS.get("dhad.askSave", "0") === "1"); };
    $("sAsk").onclick = () => { LS.set("dhad.askSave", LS.get("dhad.askSave", "0") === "1" ? "0" : "1"); paintDir(); };
    $("sDirPick").onclick = async () => { const d = await H.dialog.open({ directory: true }); if (d) { LS.set("dhad.saveDir", d); paintDir(); } };
    $("sDirReset").onclick = () => { LS.del("dhad.saveDir"); paintDir(); };
    $("sDirOpen").onclick = async () => { const d = await baseDir(); await H.fs.mkdir(d); H.shell.openPath(d); };
    const apps = async () => {
      let s = {}; try { s = await H.apps.running(); } catch (e) {}
      const b = (id, on, a, z) => { $(id).textContent = on ? a : z; $(id).classList.toggle("on", !!on); };
      b("sPr", s.premiereBridge, "متصل", s.premiere ? "مفتوح — افتح لوحة ضاد" : "غير مفتوح");
      b("sAe", s.aftereffects, "مفتوح", "غير مفتوح"); b("sRv", s.resolve, "مفتوح", "غير مفتوح"); b("sCc", s.capcut, "مفتوح", "غير مفتوح");
    };
    $("sHelp").onclick = () => { const on = !helpOn(); setHelp(on); if (on) showHelp("settings"); };
    $("sHelp").onkeydown = (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); $("sHelp").click(); } };
    $("sTour").onclick = () => startTour(false);
    setHelpSwitch();
    $("sRefresh").onclick = apps;
    $("sRvInstall").onclick = async () => { const r = await H.apps.resolveInstall(); toast(r.ok ? "✓ تم التثبيت. أعد فتح Resolve وستجده في Workspace ← Scripts." : "تعذّر التثبيت.", 6000); };
    $("sModels").onclick = async () => { DATA.model = $("sTts").value.trim() || DEFAULT_TTS_MODEL; DATA.textModel = $("sTxt").value.trim() || DEFAULT_TEXT_MODEL; await savePresets(); toast("✓ تم الحفظ"); };
    ON_SHOW.settings = () => { paintDir(); apps(); $("sTts").value = DATA.model; $("sTxt").value = DATA.textModel; keyUI(); };
  }
  async function keyUI() {
    const k = await getKey();
    $("keyState").innerHTML = '<span class="dot ' + (k ? "ok" : "") + '"></span><span>' + (k ? "المفتاح محفوظ (…" + esc(k.slice(-4)) + ")" : "لا يوجد مفتاح API") + "</span>";
    $("keyBanner").classList.toggle("hidden", !!k);
    if ($("sKeyBadge")) { $("sKeyBadge").textContent = k ? "محفوظ" : "غير موجود"; $("sKeyBadge").classList.toggle("on", !!k); }
  }

  /* ================================================================== start */
  async function start() {
    PATHS = await H.paths();
    $("ver").textContent = "الإصدار " + PATHS.version;
    await loadData();
    const nav = $("nav");
    PAGES.forEach((pg) => {
      if (pg.sec) nav.appendChild(el('<div class="navsep">' + pg.sec + "</div>"));
      const n = el('<div class="nav" data-id="' + pg.id + '">' + ic(pg.icon) + "<span>" + pg.label + "</span></div>");
      n.onclick = () => go(pg.id); nav.appendChild(n);
    });
    buildVoicePage(); buildDialogPage(); buildTranscribePage(); buildCaptionsPage(); buildToolsPage();
    try { AMB_BUILTIN = await (await fetch("ambience/index.json")).json(); } catch (e) {}
    if (!AMB_BUILTIN.length) {   // no built-in sounds in this build: talk about the user's own recordings only
      HELP.ambience = ["أضف تسجيلات أماكن من جهازك، مثل شارع أو مطعم، وضعها خلف التعليق الصوتي بالمستوى الذي يناسبك.", "مثال: إعلان مطعم خلفه أصوات زبائن وأطباق."];
      TOUR.find((x) => x.page === "ambience").d = "أضف تسجيلات أماكن من جهازك، وادمجها خلف الكلام بضغطة واحدة.";
    }
    buildAmbiencePage(); buildLibraryPage(); buildSettingsPage();
    document.addEventListener("click", async (e) => {
      const g = e.target.closest("[data-go]"); if (g) go(g.dataset.go);
      const o = e.target.closest("[data-open]"); if (o) { const d = await kindDir(o.dataset.open); await H.fs.mkdir(d); H.shell.openPath(d); }
    });
    $("keyState").onclick = () => go("settings");
    $("sVer").textContent = "Dhad Voice " + PATHS.version;
    await keyUI();
    go(LS.get("dhad.page", "voice"));
    if (helpOn() && LS.get("dhad.tour", "0") !== "1") startTour(true);
  }
  start().catch((e) => { document.body.insertAdjacentHTML("beforeend", '<div class="status err" style="position:fixed;bottom:10px;left:10px;right:10px">خطأ في التشغيل: ' + esc(e.message || e) + "</div>"); });
})();
