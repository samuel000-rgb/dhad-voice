/* Dhad Voice desktop — loaded after features.js.
 * Swaps the Premiere-only actions for desktop ones: files are saved in Documents\ضاد_VO,
 * "Add to Timeline" becomes "Show in folder", captions are exported (MOV with alpha or SRT). */
(function () {
  const H = window.dhadHost;
  const OUT = "ضاد_VO";

  Object.assign(I18N.en, { addTimeline: "📁 Show in folder", capAdd: "⬇ Export captions", nextToProject: "Documents folder" });
  Object.assign(I18N.ar, { addTimeline: "📁 إظهار في المجلد", capAdd: "⬇ تصدير الكابشن", nextToProject: "مجلد المستندات" });

  /* ---- files ---- */
  window.outputFolder = async function () {
    const tok = LS.get("outFolderToken", "");
    if (outMode() === "folder" && tok) { try { return await lfs.getEntryForPersistentToken(tok); } catch (e) { LS.set("outMode", "project"); } }
    const P = await H.paths();
    await H.fs.mkdir(P.documents + P.sep + OUT);
    return await lfs.getEntryWithUrl(pathToFileUrl(P.documents + P.sep + OUT));
  };
  window.renderFolderLbl = async function () {
    const mode = outMode(), P = await H.paths();
    $("optProject").classList.toggle("sel", mode === "project");
    $("optFolder").classList.toggle("sel", mode === "folder");
    let folderPath = "";
    const tok = LS.get("outFolderToken", "");
    if (tok) folderPath = String(tok).replace(/^path:/, "");
    $("optFolderSub").textContent = folderPath ? folderPath.replace(/^.*[\\/]/, "") : "";
    $("optProjectSub").textContent = "Documents" + P.sep + OUT;
    $("outFolderLbl").textContent = "📁 " + (mode === "folder" && folderPath ? folderPath : P.documents + P.sep + OUT);
  };
  async function reveal(path) { try { await H.shell.showItemInFolder(path); } catch (e) {} }
  window.doAdd = async function (btn, path) { await reveal(path); };

  /* ---- captions: export instead of timeline ---- */
  let capSize = LS.get("capSize", "169");
  const SIZES = { "169": { w: 1920, h: 1080 }, "916": { w: 1080, h: 1920 }, "11": { w: 1080, h: 1080 } };
  const origRender = window.renderCaptions;
  window.renderCaptions = function () {
    if (capSrc === "sel") { capSrc = "last"; LS.set("capSrc", "last"); }
    if (srtDest === "project") { srtDest = "next"; LS.set("srtDest", "next"); }
    origRender();
    renderChips("capSrc", [{ id: "last", label: "آخر تسجيل" }, { id: "file", label: "ملف صوت أو فيديو" }], capSrc, (id) => { capSrc = id; LS.set("capSrc", id); renderCaptions(); });
    renderChips("srtDest", [{ id: "next", label: "مجلد ضاد" }, { id: "folder", label: "مجلد آخر" }], srtDest, async (id) => {
      if (id === "folder") { const ok = await pickSrtFolder(); if (!ok) return; }
      srtDest = id; LS.set("srtDest", id); renderCaptions();
    });
    if (!$("capSize")) {
      const lbl = el("label", "lbl", "مقاس الفيديو"), seg = el("div", "seg"); seg.id = "capSize";
      const pos = $("capPos"); pos.parentNode.insertBefore(lbl, pos.nextSibling); pos.parentNode.insertBefore(seg, lbl.nextSibling);
    }
    renderChips("capSize", [{ id: "169", label: "أفقي 16:9" }, { id: "916", label: "طولي 9:16" }, { id: "11", label: "مربع 1:1" }], capSize, (id) => { capSize = id; LS.set("capSize", id); renderCaptions(); });
    $("capSize").classList.toggle("hidden", capOut !== "video");
    $("capSize").previousSibling.classList.toggle("hidden", capOut !== "video");
    const sub = (id, t) => { const e = $(id) && $(id).querySelector(".optsub"); if (e) e.textContent = t; };
    sub("capOutVideo", "ملف MOV شفاف بالستايل والحركة");
    sub("capOutText", "يُفتح في أي برنامج مونتاج");
    const nm = $("capOutText") && $("capOutText").querySelector(".optname"); if (nm) nm.textContent = "ملف كابشن SRT";
    $("capAdd").textContent = capOut === "video" ? "⬇ تصدير فيديو الكابشن (MOV)" : "⬇ تصدير ملف SRT";
    $("capSave").classList.add("hidden");
  };
  window.renderSrtPath = async function () {
    let p = "";
    try { p = (await srtFolder()).nativePath; } catch (e) {}
    $("srtPath").textContent = "📁 " + (p || "—");
    $("srtNote").textContent = srtDest === "folder" ? "تُحفظ الملفات في المجلد الذي اخترته." : "تُحفظ الملفات في مجلد ضاد داخل «المستندات».";
  };
  window.captionsToTimeline = async function () {
    const btn = $("capAdd");
    busyBtn(btn, true, "…");
    try {
      const src = await captionSource(null, null);
      const cues = await buildCues(src);
      if (capOut === "video") {
        const size = SIZES[capSize] || SIZES["169"], fps = 30;
        const mov = await renderAlphaMov(cues, size, fps, cues[cues.length - 1].b + 0.3);
        status("جارٍ حفظ فيديو الكابشن…", "busy");
        const dir = await ensureSub(await outputFolder(), "captions");
        const fileName = "CAP_" + src.name.slice(0, 40) + "_" + stamp() + ".mov";
        const f = await dir.createFile(fileName, { overwrite: true });
        await f.write(mov.buffer, { format: formats.binary });
        status("✓ تم تصدير الكابشن فيديو شفافًا (MOV بقناة Alpha) بمقاس " + size.w + "×" + size.h + ".\nالستايل: «" + currentCapStyle().name + "» • الحركة: «" + pick(CAP_ANIMS, capAnim).name + "» • " + cues.length + " سطرًا.\nاسحب الملف إلى التايم لاين في برنامج المونتاج فوق الصوت مباشرةً.\n📁 " + f.nativePath, "ok");
        reveal(f.nativePath);
      } else {
        const sf = await writeSrt(cues, src.name);
        status("✓ تم تصدير ملف الكابشن " + sf.name + " (" + cues.length + " سطرًا).\n📁 " + sf.path, "ok");
        reveal(sf.path);
      }
    } catch (e) { status(e.message || String(e), "err"); }
    finally { busyBtn(btn, false); renderCaptions(); }
  };

  /* ---- start ---- */
  if (typeof window.__dhadInit === "function") window.__dhadInit();
})();
