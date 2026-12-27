/* Dhad Voice desktop — loaded before main.js.
 * Recreates the small part of the UXP API the plugin uses (files, dialogs, secure storage, shell)
 * on top of window.dhadHost (Electron preload). require("premierepro") returns nothing, so every
 * Premiere-only feature switches itself off. */
(function () {
  const H = window.dhadHost;
  const PATHS = H.paths();
  const BIN = "binary";
  const join = (a, b, sep) => (a.endsWith("/") || a.endsWith("\\") ? a + b : a + sep + b);
  const baseName = (p) => String(p).split(/[\\/]/).pop();

  function toU8(d) {
    if (d instanceof Uint8Array) return d;
    if (d instanceof ArrayBuffer) return new Uint8Array(d);
    if (ArrayBuffer.isView(d)) return new Uint8Array(d.buffer, d.byteOffset, d.byteLength);
    return new Uint8Array(0);
  }
  function fileEntry(p) {
    return {
      name: baseName(p), nativePath: p, isFolder: false, isFile: true,
      async read(o) {
        if (o && o.format === BIN) { const u = await H.fs.read(p); return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength); }
        return H.fs.readText(p);
      },
      async write(d, o) {
        if (typeof d === "string") return H.fs.write(p, d, true);
        return H.fs.write(p, toU8(d), false);
      },
      async delete() { return H.fs.remove(p); },
      async getMetadata() { const s = await H.fs.stat(p); return { size: s ? s.size : 0, dateModified: s ? new Date(s.mtimeMs) : null }; },
    };
  }
  function folderEntry(p, sep) {
    return {
      name: baseName(p), nativePath: p, isFolder: true, isFile: false,
      async getEntry(name) {
        const c = join(p, name, sep), s = await H.fs.stat(c);
        if (!s) throw new Error("Could not find an entry named " + name);
        return s.isDir ? folderEntry(c, sep) : fileEntry(c);
      },
      async createFile(name, o) {
        const c = join(p, name, sep), s = await H.fs.stat(c);
        if (!s || (o && o.overwrite)) await H.fs.write(c, "", true);
        return fileEntry(c);
      },
      async createFolder(name) { const c = join(p, name, sep); await H.fs.mkdir(c); return folderEntry(c, sep); },
      async delete() { return H.fs.remove(p); },
    };
  }
  async function entryFor(p) {
    const P = await PATHS, s = await H.fs.stat(p);
    if (!s) throw new Error("not found: " + p);
    return s.isDir ? folderEntry(p, P.sep) : fileEntry(p);
  }
  async function ensureFolder(p) { const P = await PATHS; await H.fs.mkdir(p); return folderEntry(p, P.sep); }
  function urlToPath(u, sep) {
    let s = String(u).replace(/^file:/i, "");
    try { s = decodeURI(s); } catch (e) {}
    s = s.replace(/^\/+/, "");
    if (/^[A-Za-z]:/.test(s)) return s.replace(/\//g, sep === "\\" ? "\\" : "/");
    return "/" + s;
  }
  const filters = (types) => (types && types.length ? [{ name: "Media", extensions: types.filter((t) => t && t !== "*") }, { name: "All files", extensions: ["*"] }] : undefined);

  const localFileSystem = {
    async getPluginFolder() { const P = await PATHS; return folderEntry(P.ui, P.sep); },
    async getDataFolder() { const P = await PATHS; return ensureFolder(join(P.userData, "data", P.sep)); },
    async getTemporaryFolder() { const P = await PATHS; return ensureFolder(P.temp); },
    async getEntryWithUrl(u) { const P = await PATHS; return entryFor(urlToPath(u, P.sep)); },
    async createPersistentToken(entry) { return "path:" + entry.nativePath; },
    async getEntryForPersistentToken(tok) { return entryFor(String(tok).replace(/^path:/, "")); },
    async getFileForOpening(o) { const p = await H.dialog.open({ filters: filters(o && o.types) }); return p ? fileEntry(p) : null; },
    async getFileForSaving(name, o) {
      const P = await PATHS;
      const p = await H.dialog.save({ defaultPath: join(P.documents, name, P.sep), filters: filters(o && o.types) });
      return p ? fileEntry(p) : null;
    },
    async getFolder() { const P = await PATHS; const p = await H.dialog.open({ directory: true, defaultPath: P.documents }); return p ? folderEntry(p, P.sep) : null; },
  };
  const uxp = {
    host: { version: "Desktop" }, versions: { uxp: "desktop" },
    storage: {
      formats: { binary: BIN, utf8: "utf8" }, localFileSystem,
      secureStorage: { getItem: (k) => H.secure.get(k), setItem: (k, v) => H.secure.set(k, typeof v === "string" ? v : String(v)) },
    },
    shell: { openExternal: (u) => H.shell.openExternal(u), openPath: (p) => H.shell.openPath(p) },
  };
  window.require = (n) => (n === "uxp" ? uxp : null);

  /* hidden player: the plugin asks for a UXP <webview>; here it is a same-origin iframe */
  const realCreate = document.createElement.bind(document);
  document.createElement = function (tag, o) {
    if (String(tag).toLowerCase() !== "webview") return realCreate(tag, o);
    const f = realCreate("iframe");
    f.setAttribute("allow", "microphone; autoplay");
    const set = f.setAttribute.bind(f);
    f.setAttribute = (k, v) => set(k, k === "src" ? String(v).replace(/^plugin:\/*/, "") : v);
    f.postMessage = (m) => { try { f.contentWindow.postMessage(m, "*"); } catch (e) {} };
    return f;
  };

  /* Gemini calls go through the main process */
  const realFetch = window.fetch.bind(window);
  window.fetch = async (url, opts) => {
    if (!/^https:\/\/generativelanguage\.googleapis\.com\//.test(String(url))) return realFetch(url, opts);
    const r = await H.http.request(String(url), { method: (opts && opts.method) || "GET", headers: (opts && opts.headers) || {}, body: opts && opts.body });
    return { ok: r.ok, status: r.status, async text() { return r.text; }, async json() { return JSON.parse(r.text); } };
  };

  /* UXP clipboard API */
  try {
    const cb = navigator.clipboard || {};
    cb.getContent = async () => ({ "text/plain": await H.clipboard.read() });
    cb.setContent = async (o) => H.clipboard.write((o && (o["text/plain"] || o.text)) || "");
    cb.writeText = async (t) => H.clipboard.write(t);
    cb.readText = async () => H.clipboard.read();
    if (!navigator.clipboard) Object.defineProperty(navigator, "clipboard", { value: cb });
  } catch (e) {}

  try { if (localStorage.getItem("uiLang") === null) localStorage.setItem("uiLang", "ar"); } catch (e) {}
  window.DHAD_DESKTOP = true;
  document.documentElement.classList.add("desktop");
})();
