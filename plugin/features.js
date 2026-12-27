/* Dhad Voice — extra tabs: Dialogue (2 speakers), Text tools (dialect convert, translate,
 * pronunciation dictionary), Captions (SRT from the last take, aligned to the speech).
 * Uses globals from main.js. */

/* ------------------------------------------------------------------ */
/* shared: quick text-model call (thinking off, short timeouts, fallback model) */
/* ------------------------------------------------------------------ */
async function textModel(system, parts, opts) {
  opts = opts || {};
  const key = await getKey();
  if (!key) throw new Error("يلزم مفتاح Gemini API أولًا.");
  // Request shapes, fastest first. Newer models reject thinkingBudget (they use thinkingLevel), some reject both:
  // on "400 invalid argument" step to the next shape and remember the one that works.
  const VARIANTS = [{ think: { thinkingBudget: 0 }, temp: true }, { think: { thinkingLevel: "low" }, temp: true }, { think: null, temp: true }, { think: null, temp: false }];
  const mk = (v) => {
    const b = { contents: [{ role: "user", parts }], generationConfig: { maxOutputTokens: opts.maxTokens || 4096 } };
    if (v.temp) b.generationConfig.temperature = opts.temperature == null ? 0.3 : opts.temperature;
    if (system) b.systemInstruction = { parts: [{ text: system }] };
    if (opts.json) b.generationConfig.responseMimeType = "application/json";
    if (v.think) b.generationConfig.thinkingConfig = v.think;
    return b;
  };
  if (Date.now() - (parseInt(LS.get("textLevelTs", "0"), 10) || 0) > 12 * 3600 * 1000) LS.set("textLevel", "0");
  const start = Math.min(parseInt(LS.get("textLevel", "0"), 10) || 0, VARIANTS.length - 1);
  const models = [(DATA.textModel || DEFAULT_TEXT_MODEL).trim()].concat(TEXT_MODEL_FALLBACKS.filter((m) => m !== (DATA.textModel || "").trim()));
  let err = null;
  for (const model of models) {
    for (let lvl = start; lvl < VARIANTS.length; lvl++) {
      try {
        const r = await gemini(model, mk(VARIANTS[lvl]), key, "النموذج النصي", null, { tries: 2, timeout: opts.timeout || 30000 });
        const out = r.parts.filter((p) => typeof p.text === "string" && !p.thought).map((p) => p.text).join("").trim().replace(/^```[a-z]*\n?|\n?```$/gi, "").trim();
        if (!out) throw new ApiError("لم يُرجع النموذج نصًّا. أعد المحاولة.", 0);
        if (String(lvl) !== LS.get("textLevel", "0")) { LS.set("textLevel", String(lvl)); LS.set("textLevelTs", String(Date.now())); }
        return out;
      } catch (e) {
        err = e;
        if (e.code === 400 && !/API key/i.test(e.message || "")) continue;          // try the next request shape
        if (e.code >= 500 || e.code === 404 || e.code === 0 || e.code === -1) break;  // next model
        throw e;
      }
    }
  }
  throw (err && err.code === -1 ? new Error("تأخر النموذج في الرد. أعد المحاولة بعد قليل.") : err);
}
/** Pick the writing direction from the text itself: mostly Arabic → right-to-left, otherwise left-to-right. */
function autoDir(ta) {
  if (!ta) return;
  const t = ta.value || ta.getAttribute("placeholder") || "";
  const ar = (t.match(/[\u0600-\u06FF]/g) || []).length, lat = (t.match(/[A-Za-z]/g) || []).length;
  const rtl = ar >= lat;
  ta.setAttribute("dir", rtl ? "rtl" : "ltr");
  ta.style.direction = rtl ? "rtl" : "ltr";
  ta.style.textAlign = rtl ? "right" : "left";
}
/** Toggle-record from the microphone through the hidden webview. First click starts, second stops → onWav(Uint8Array). */
const MIC = { btn: null, id: "", t0: 0, timer: null };
async function micToggle(btn, onWav) {
  if (MIC.btn && MIC.btn !== btn) return;                      // another button is recording
  if (MIC.btn === btn) {                                          // stop
    clearInterval(MIC.timer);
    const id = MIC.id;
    const wait = webWait((m) => m.id === id && (m.ev === "recDone" || m.ev === "recError"), 8000);
    webPost({ cmd: "recStop", id });
    const m = await wait;
    btn.classList.remove("rec"); if (btn.dataset.label) btn.textContent = btn.dataset.label; btn.dataset.label = "";
    MIC.btn = null;
    if (!m || m.ev !== "recDone") { status("تعذّر إيقاف التسجيل" + (m && m.msg ? " (" + m.msg + ")" : "") + ".", "err"); return; }
    if ((m.secs || 0) < 0.4) { status("التسجيل قصير جدًا، أعد المحاولة.", "err"); return; }
    status("");
    await reviewRecording(btn, b64ToBytes(m.b64), m.secs || 0, onWav);
    return;
  }
  if (!(await webReady())) { status("يحتاج الميكروفون إلى المشغّل الداخلي، وهو غير متاح هنا. ارفع ملف صوت بدلًا من ذلك.", "err"); return; }
  const id = "m" + Date.now();
  const wait = webWait((m) => m.id === id && (m.ev === "recStarted" || m.ev === "recError"), 15000);
  webPost({ cmd: "recStart", id });
  status("جارٍ طلب إذن الميكروفون…", "busy");
  const m = await wait;
  if (!m || m.ev !== "recStarted") { status("الميكروفون غير متاح داخل بريمير" + (m && m.msg ? " (" + m.msg + ")" : "") + ". اسمح لبريمير باستخدام الميكروفون من إعدادات ويندوز (Privacy → Microphone)، أو ارفع ملف صوت.", "err"); return; }
  MIC.btn = btn; MIC.id = id; MIC.t0 = Date.now();
  btn.dataset.label = btn.textContent; btn.classList.add("rec");
  const tick = () => { btn.textContent = tr("stopRec") + "  " + fmtDur((Date.now() - MIC.t0) / 1000); };
  tick(); MIC.timer = setInterval(tick, 500);
  status("🔴 جارٍ التسجيل… اضغط " + tr("stopRec") + " عند الانتهاء.", "busy");
}
/* ---- recording review: listen, then use / re-record / delete ---- */
const REC_DIR = "ضاد — التسجيلات الصوتية";
async function recFolder() { return await ensureSub(await outputFolder(), REC_DIR); }
async function importToBin(proj, path, binName) {
  const root = await proj.getRootItem();
  let bin = await findItemByName(root, [binName]);
  if (!bin && typeof root.createBinAction === "function") {
    let made = false;
    try { made = runAction(proj, () => root.createBinAction(binName, true)); } catch (e) {}
    for (let i = 0; made && i < 10 && !bin; i++) { bin = await findItemByName(root, [binName]); if (!bin) await sleep(150); }
  }
  let target = root;
  try { if (bin) target = ppro.FolderItem ? ppro.FolderItem.cast(bin) : bin; } catch (e) { target = bin || root; }
  await proj.importFiles([path], true, target || root, false);
}
async function reviewRecording(btn, bytes, secs, onWav) {
  let row = btn.parentNode; while (row && row.parentNode && !(row.classList && row.classList.contains("row"))) row = row.parentNode;
  const anchor = (row && row.classList && row.classList.contains("row")) ? row : btn;
  const old = anchor.nextSibling && anchor.nextSibling.classList && anchor.nextSibling.classList.contains("reccard") ? anchor.nextSibling : null;
  if (old) old.parentNode.removeChild(old);
  let file = null, path = "", name = "REC_" + stamp() + ".wav";
  try { const dir = await recFolder(); file = await dir.createFile(name, { overwrite: true }); await file.write(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), { format: formats.binary }); path = file.nativePath; }
  catch (e) { file = null; }
  const card = el("div", "reccard");
  card.appendChild(el("div", "rectitle", "راجِع التسجيل قبل استخدامه"));
  const head = el("div", "rhead");
  const pb = el("div", "playbtn", "▶"); head.appendChild(pb);
  const info = el("div", "rinfo"); info.appendChild(el("div", "rname", "تسجيل صوتي • " + fmtDur(secs)));
  info.appendChild(el("div", "mini", path ? "محفوظ في «" + REC_DIR + "»" : "لم يُحفظ على القرص"));
  head.appendChild(info); card.appendChild(head);
  const seek = el("div", "seek"); seek.setAttribute("dir", "ltr");
  const cur = el("span", "stime", "0:00"), bar = el("div", "sbar"), du = el("span", "stime", fmtDur(secs));
  bar.appendChild(el("div", "strack")); const fill = el("div", "sfill"); const knob = el("div", "sknob"); bar.appendChild(fill); bar.appendChild(knob);
  seek.appendChild(cur); seek.appendChild(bar); seek.appendChild(du); card.appendChild(seek);
  const ui = { btn: pb, bar, fill, knob, cur, durEl: du };
  pb.addEventListener("click", () => { if (path) togglePlay(path, ui, secs); else status("تعذّر حفظ التسجيل، لذلك لا يمكن تشغيله.", "err"); });
  const acts = el("div", "row");
  const bUse = el("div", "btn sm primary", "✓ استخدام");
  const bAgain = el("div", "btn sm", "⟲ إعادة التسجيل");
  const bDel = el("div", "btn sm danger", "🗑 حذف");
  acts.appendChild(bUse); acts.appendChild(bAgain); acts.appendChild(bDel); card.appendChild(acts);
  anchor.parentNode.insertBefore(card, anchor.nextSibling);
  const stopIfPlaying = () => { if (P.ui === ui) { pPause(); stopTimer(); P.path = ""; P.ui = null; } };
  const removeCard = () => { stopIfPlaying(); if (card.parentNode) card.parentNode.removeChild(card); };
  const delFile = async () => { if (file) { try { await file.delete(); } catch (e) {} } };
  bDel.addEventListener("click", async () => { removeCard(); await delFile(); status("تم حذف التسجيل.", "ok"); });
  bAgain.addEventListener("click", async () => { removeCard(); await delFile(); micToggle(btn, onWav); });
  bUse.addEventListener("click", async () => {
    removeCard();
    onWav(bytes);
    if (path && ppro) { try { const proj = await activeProject(); if (proj) await importToBin(proj, path, REC_DIR); } catch (e) {} }
  });
  try { card.scrollIntoView(); } catch (e) {}
}
function busyBtn(btn, on, label) {
  if (on) { btn.dataset.label = btn.textContent; btn.textContent = label || "…"; btn.classList.add("busy"); }
  else { if (btn.dataset.label) btn.textContent = btn.dataset.label; btn.dataset.label = ""; btn.classList.remove("busy"); }
}

/* ------------------------------------------------------------------ */
/* pronunciation dictionary                                            */
/* ------------------------------------------------------------------ */
function lexicon() { return (DATA && Array.isArray(DATA.lexicon)) ? DATA.lexicon : []; }
function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
/** Replace each dictionary word (whole word, case-insensitive for Latin) with its pronunciation. */
function applyLexicon(text) {
  let out = text;
  const B_ = "\\s\"'«»()\\[\\]،,.!?؟:;…\\-";
  lexicon().forEach((e) => {
    if (!e.w || !e.s || e.off) return;
    const re = new RegExp("(^|[" + B_ + "])(" + escRe(e.w) + ")(?=$|[" + B_ + "])", "gi");
    out = out.replace(re, (m, pre) => pre + e.s);
  });
  return out;
}
function renderLexicon() {
  const box = $("lexList"); if (!box) return;
  box.innerHTML = "";
  const L = lexicon();
  if (!L.length) { box.appendChild(el("div", "mini", "القاموس فارغ.")); return; }
  L.forEach((e, i) => {
    const r = el("div", "lexrow");
    r.appendChild(el("span", "lexw", e.w));
    r.appendChild(el("span", "lexarrow", "←"));
    r.appendChild(el("span", "lexs", e.s));
    r.appendChild(el("span", "spacer"));
    const d = el("span", "lexdel", "✕"); d.title = "Delete";
    d.addEventListener("click", async () => { DATA.lexicon.splice(i, 1); await savePresets(); renderLexicon(); });
    r.appendChild(d);
    box.appendChild(r);
  });
}
async function addLexEntry(w, s) {
  w = (w || "").trim(); s = (s || "").trim();
  if (!w || !s) { status("اكتب الكلمة ونطقها أولًا.", "err"); return; }
  if (!Array.isArray(DATA.lexicon)) DATA.lexicon = [];
  const ex = DATA.lexicon.find((e) => e.w.toLowerCase() === w.toLowerCase());
  if (ex) ex.s = s; else DATA.lexicon.push({ w, s });
  await savePresets();
  $("lexWord").value = ""; $("lexSay").value = "";
  renderLexicon();
  status("✓ أُضيفت إلى القاموس: «" + w + "» ستُنطق «" + s + "».", "ok");
}
const AUDIO_MIME = { wav: "audio/wav", mp3: "audio/mp3", m4a: "audio/aac", aac: "audio/aac", ogg: "audio/ogg", flac: "audio/flac" };
async function pickAudioFile() {
  let f;
  try { f = await lfs.getFileForOpening({ types: Object.keys(AUDIO_MIME) }); } catch (e) { status("تعذّر فتح الملف: " + (e.message || e), "err"); return null; }
  if (!f) return null;
  const ext = (f.name.split(".").pop() || "").toLowerCase();
  return { data: new Uint8Array(await f.read({ format: formats.binary })), mime: AUDIO_MIME[ext] || "audio/wav" };
}
async function lexFromBytes(data, mime, btn) {
  busyBtn(btn, true, "🎧 …");
  status("جارٍ الاستماع إلى النطق وكتابته…", "busy");
  try {
    if (data.length > 15 * 1024 * 1024) throw new Error("الملف كبير جدًا. أرسل تسجيلًا قصيرًا يحتوي الكلمة فقط.");
    const hint = $("lexWord").value.trim();
    const prompt = "The audio contains a person saying a brand name or word" + (hint ? " (it is written: \"" + hint + "\")" : "") + ". " +
      "Listen carefully and write exactly how it is pronounced using Arabic letters with full diacritics (tashkeel), so an Arabic text-to-speech voice will say it the same way. " +
      "Return JSON: {\"word\": the word as normally written (Latin if it is a foreign brand), \"arabic\": the pronunciation in Arabic letters with diacritics}.";
    const out = await textModel(null, [{ inlineData: { mimeType: mime, data: bytesToB64(data) } }, { text: prompt }], { json: true, timeout: 45000 });
    let j = null; try { j = JSON.parse(out); } catch (e) { const m = /\{[\s\S]*\}/.exec(out); if (m) try { j = JSON.parse(m[0]); } catch (x) {} }
    if (!j || !j.arabic) throw new Error("تعذّر فهم النطق. جرّب تسجيلًا أوضح.");
    if (!$("lexWord").value.trim() && j.word) $("lexWord").value = j.word;
    $("lexSay").value = j.arabic; autoDir($("lexSay")); autoDir($("lexWord"));
    status("✓ تم التعرّف على النطق. راجعه ثم اضغط " + tr("add") + ".", "ok");
  } catch (e) { status(e.message || String(e), "err"); }
  finally { busyBtn(btn, false); }
}
async function lexFromAudio() { const a = await pickAudioFile(); if (a) await lexFromBytes(a.data, a.mime, $("lexAudio")); }

/* ------------------------------------------------------------------ */
/* text tools: dialect conversion + translation                        */
/* ------------------------------------------------------------------ */
let convUndo = null;
function renderConvTarget() {
  const d = pick(DIALECTS, B.dialect);
  $("convTarget").textContent = "سيُحوَّل إلى اللهجة المختارة في تبويب الصوت: " + d.label;
  $("vconvTarget").textContent = "اللهجة المطلوبة (من تبويب الصوت): " + d.label;
}
async function convertDialect() {
  const ta = $("scriptText"), text = ta.value.trim();
  if (!text) { status("اكتب النص في تبويب الصوت أولًا.", "err"); return; }
  const d = pick(DIALECTS, B.dialect), btn = $("btnConvert");
  const target = d.id === "msa" ? "clear, natural Modern Standard Arabic (Fusha) as used in professional voice-over" : "natural spoken " + d.en + " Arabic exactly as people in " + d.city + " really say it";
  busyBtn(btn, true, "…"); status("جارٍ تحويل النص إلى اللهجة " + d.label + "…", "busy");
  try {
    const out = await textModel("You are an expert Arabic voice-over copywriter. Rewrite the user's script into " + target + ". " +
      "Keep the same meaning, tone, structure, line breaks and the '…' pauses. Keep brand names, English words and [bracketed tags] unchanged. " +
      "Do not add new ideas or remove any. Output only the rewritten script.", [{ text }], { temperature: 0.4 });
    convUndo = ta.value; ta.value = out; autoDir(ta); updateTextMeta();
    $("btnConvertUndo").classList.remove("hidden");
    status("✓ تم التحويل إلى اللهجة " + d.label + ". للتراجع اضغط " + tr("undo") + ".", "ok");
  } catch (e) { status(e.message || String(e), "err"); }
  finally { busyBtn(btn, false); }
}
async function translateEn() {
  const text = $("scriptText").value.trim();
  if (!text) { status("اكتب النص في تبويب الصوت أولًا.", "err"); return; }
  const btn = $("btnTranslate");
  busyBtn(btn, true, "…"); status("جارٍ الترجمة…", "busy");
  try {
    const out = await textModel("Translate the user's Arabic voice-over script into natural, fluent English suitable for voice-over and subtitles. " +
      "Keep brand names. Keep line breaks. Remove [bracketed performance tags]. Output only the translation.", [{ text }], { temperature: 0.3 });
    $("trText").value = out; autoDir($("trText"));
    $("trBox").classList.remove("hidden"); $("trActions").classList.remove("hidden");
    status("✓ تمت الترجمة.", "ok");
  } catch (e) { status(e.message || String(e), "err"); }
  finally { busyBtn(btn, false); }
}

async function voiceConvertBytes(data, mime, btn) {
  const d = pick(DIALECTS, B.dialect);
  const target = d.id === "msa" ? "clear Modern Standard Arabic (Fusha)" : "natural spoken " + d.en + " Arabic exactly as people in " + d.city + " say it";
  busyBtn(btn, true, "🎧 …");
  status("جارٍ الاستماع إلى التسجيل وتحويله إلى اللهجة " + d.label + "…", "busy");
  try {
    if (data.length > 18 * 1024 * 1024) throw new Error("التسجيل كبير جدًا. أرسل ملفًا أقل من 18 ميجابايت.");
    const prompt = "Listen to this Arabic speech. 1) Transcribe exactly what is said, in its original dialect. 2) Rewrite it in " + target +
      ", keeping the same meaning, tone and length; keep brand names and English words. 3) Say whether the speaker is male or female. " +
      "Return JSON: {\"transcript\": \"...\", \"converted\": \"...\", \"gender\": \"male\" or \"female\"}.";
    const out = await textModel(null, [{ inlineData: { mimeType: mime, data: bytesToB64(data) } }, { text: prompt }], { json: true, timeout: 90000, maxTokens: 8192 });
    let j = null; try { j = JSON.parse(out); } catch (e) { const m = /\{[\s\S]*\}/.exec(out); if (m) try { j = JSON.parse(m[0]); } catch (x) {} }
    if (!j || !j.converted) throw new Error("تعذّر فهم التسجيل. أعد المحاولة بصوت أوضح.");
    $("vconvText").value = "الأصل: " + (j.transcript || "") + "\n\n" + d.label + ": " + j.converted; autoDir($("vconvText"));
    $("vconvBox").classList.remove("hidden");
    if (j.gender === "male" || j.gender === "female") { B.gender = j.gender; mineId = ""; saveBuilder(); renderPicker(); }
    $("scriptText").value = j.converted; updateTextMeta();
    show("viewMain"); setStatusView("viewMain");
    status("✓ تم التحويل إلى اللهجة " + d.label + "؛ جارٍ توليد الصوت…", "busy");
    await generate();
  } catch (e) { status(e.message || String(e), "err"); }
  finally { busyBtn(btn, false); }
}
async function voiceConvert() { const a = await pickAudioFile(); if (a) await voiceConvertBytes(a.data, a.mime, $("btnVoiceConv")); }
/** Dictation for the Voice tab: speak → text appended to the script. */
async function dictateBytes(data) {
  const btn = $("btnDictate"), d = pick(DIALECTS, B.dialect);
  busyBtn(btn, true, "📝 …");
  status("جارٍ تحويل كلامك إلى نص…", "busy");
  try {
    const out = await textModel("Transcribe the Arabic speech exactly as spoken, in its own dialect, with natural punctuation. Keep English words in English. Output only the transcript.",
      [{ inlineData: { mimeType: "audio/wav", data: bytesToB64(data) } }, { text: "Transcribe this (" + d.en + " Arabic expected)." }], { timeout: 60000 });
    const ta = $("scriptText");
    ta.value = (ta.value.replace(/\s+$/, "") ? ta.value.replace(/\s+$/, "") + " " : "") + out.trim();
    updateTextMeta();
    status("✓ أُضيف كلامك إلى النص.", "ok");
  } catch (e) { status(e.message || String(e), "err"); }
  finally { busyBtn(btn, false); }
}

/* ------------------------------------------------------------------ */
/* dialogue (Gemini multi-speaker: one call, two voices)               */
/* ------------------------------------------------------------------ */
const SPK = { A: { gender: "male", age: "adult", voice: "" }, B: { gender: "female", age: "adult", voice: "" } };
const DLG = { dialect: "", tone: "story" };   // the Dialogue tab has its own dialect & delivery
function dlgDialect() { return pick(DIALECTS, DLG.dialect || B.dialect); }
function dlgTone() { const t = pick(TONES, DLG.tone); return t.special ? pick(TONES, "story") : t; }
function loadSpk() {
  try { const s = JSON.parse(LS.get("dlgSpk", "{}")); ["A", "B"].forEach((k) => { if (s[k]) Object.assign(SPK[k], s[k]); }); } catch (e) {}
  const n = JSON.parse(LS.get("dlgNames", "null") || "null");
  if (n) { $("spkAName").value = n.A || $("spkAName").value; $("spkBName").value = n.B || $("spkBName").value; }
  $("dlgText").value = LS.get("dlgText", "");
  try { Object.assign(DLG, JSON.parse(LS.get("dlgStyle", "{}"))); } catch (e) {}
  if (!DLG.dialect) DLG.dialect = B.dialect;
}
function saveSpk() {
  LS.set("dlgSpk", JSON.stringify(SPK));
  LS.set("dlgStyle", JSON.stringify(DLG));
  LS.set("dlgNames", JSON.stringify({ A: $("spkAName").value, B: $("spkBName").value }));
}
function spkVoice(k, avoid) {
  const s = SPK[k], list = (DATA.voices || {})[s.gender] || [];
  if (s.voice && list.indexOf(s.voice) >= 0 && s.voice !== avoid) return s.voice;
  return voiceFor(s.gender, s.age, dlgDialect().id, avoid);
}
function voiceFor(gender, age, dialect, avoid) {
  const bv = Object.assign({}, DEFAULT_BUILDER_VOICES, (DATA && DATA.builderVoices) || {});
  const k = gender + "_" + age;
  let v = bv[k + "_" + dialect] || bv[k] || (gender === "female" ? "Nika" : "Daro");
  if (v === avoid) {
    const pool = ((DATA.voices || {})[gender] || []).filter((x) => x !== avoid);
    v = pool[0] || v;
  }
  return v;
}
function renderSpk() {
  const vA = spkVoice("A"), vB = spkVoice("B", vA), auto = { A: vA, B: vB };
  ["A", "B"].forEach((k) => {
    const s = SPK[k];
    renderChips("spk" + k + "Gender", GENDERS, s.gender, (id) => { s.gender = id; s.voice = ""; saveSpk(); renderSpk(); });
    renderChips("spk" + k + "Age", AGES.map((a) => ({ id: a.id, label: ageLabel(a, s.gender) })), s.age, (id) => { s.age = id; saveSpk(); renderSpk(); });
    const list = ((DATA.voices || {})[s.gender] || []).map((v) => ({ id: v, label: v }));
    dropdown("ddVoice" + k, {
      label: "صوت Gemini", value: s.voice || "تلقائي", sub: s.voice ? "" : auto[k], sel: s.voice || "",
      onPick: (id) => { s.voice = id; saveSpk(); renderSpk(); },
      groups: [{ title: "", items: [{ id: "", label: "تلقائي", sub: "يُختار حسب النوع والسن واللهجة" }] }, { title: s.gender === "female" ? "أصوات نسائية" : "أصوات رجالية", items: list }],
    });
  });
  const d = dlgDialect(), t = dlgTone();
  dialectDropdown("ddDlgDialect", d.id, (id) => { DLG.dialect = id; saveSpk(); renderSpk(); });
  toneDropdown("ddDlgTone", t.id, (id) => { DLG.tone = id; saveSpk(); renderSpk(); }, false, "طابع الحوار");
  const nA = $("spkAName").value.trim() || "A", nB = $("spkBName").value.trim() || "B";
  $("dlgSummary").textContent = d.label + " • " + t.label + " — " + nA + ": " + vA + " • " + nB + ": " + vB;
  const open = LS.get("dlgSetOpen", "1") === "1";
  $("dlgSetPanel").classList.toggle("hidden", !open);
  $("dlgSetArrow").textContent = open ? "▼" : "◀";
  $("dlgSumHead").textContent = open ? "" : nA + " و" + nB + " • " + d.label + " • " + t.label;
  $("dlgAddA").textContent = "＋ " + nA; $("dlgAddB").textContent = "＋ " + nB;
  $("dlgText").setAttribute("placeholder", nA + ": صباح الخير يا " + nB + "…\n" + nB + ": صباح النور! هل أنت جاهز للتصوير؟");
  $("dlgHint").textContent = "يبدأ كل سطر باسم المتحدث ثم نقطتين، مثل: " + nA + ": مرحبًا يا " + nB + ".";
  updateDlgMeta();
}
function parseDialog() {
  const nA = $("spkAName").value.trim() || "A", nB = $("spkBName").value.trim() || "B";
  const lines = [];
  $("dlgText").value.split(/\n+/).forEach((raw) => {
    const line = raw.trim(); if (!line) return;
    const m = /^([^:：]{1,30})\s*[:：]\s*(.+)$/.exec(line);
    let who = null, txt = line;
    if (m) {
      const nm = m[1].trim();
      if (nm === nA || nm.toUpperCase() === "A") who = "A";
      else if (nm === nB || nm.toUpperCase() === "B") who = "B";
      if (who) txt = m[2].trim();
    }
    if (!who) { if (lines.length) { lines[lines.length - 1].t += " " + txt; return; } who = "A"; }
    lines.push({ s: who, t: txt });
  });
  return { lines, nA, nB };
}
function updateDlgMeta() {
  const { lines } = parseDialog();
  const words = lines.reduce((n, l) => n + spokenWords(l.t), 0);
  $("dlgMeta").textContent = lines.length + " سطر • " + words + " كلمة • تقريبًا " + Math.round(words / 2.0) + " ث";
}
/** ＋A / ＋B: add a new line that starts with the speaker's name, keep everything already written,
 *  and leave the cursor at the end of the line (never select the existing text). */
function addDlgLine(k) {
  const ta = $("dlgText"), nm = $("spk" + k + "Name").value.trim() || k;
  const cur = String(ta.value || "").replace(/\s+$/, "");
  const next = (cur ? cur + "\n" : "") + nm + ": ";
  ta.value = next;
  if (ta.value !== next) { ta.value = ""; ta.value = next; }       // UXP: an empty textarea sometimes ignores the first assignment
  autoDir(ta);
  LS.set("dlgText", next); updateDlgMeta();
  placeCaretEnd(ta);
}
/** Focus a text box with the caret at the end. If the host selects everything on focus, drop the focus instead
 *  so the next keystroke can never replace the whole text. */
function placeCaretEnd(ta) {
  const n = ta.value.length;
  if (typeof ta.setSelectionRange !== "function") return;
  try { ta.focus(); ta.setSelectionRange(n, n); } catch (e) {}
  setTimeout(() => {
    try {
      ta.setSelectionRange(n, n);
      if (ta.selectionStart !== ta.selectionEnd) ta.blur();
    } catch (e) { try { ta.blur(); } catch (x) {} }
  }, 30);
}
function dialogDirection(nA, nB) {
  const d = dlgDialect(), t = dlgTone();
  const desc = (k, nm) => { const p = PERSONA[SPK[k].gender + "_" + SPK[k].age] || PERSONA.male_adult; return "Speaker " + k + " (" + nm + "): " + p.desc.replace("{nat}", d.nat) + ". " + p.voice; };
  return "# AUDIO PROFILE: A natural conversation between two people\n\n" +
    "## THE SCENE\nTwo people in " + d.city + " talking to each other for real, reacting to what the other one says, recorded close on studio microphones.\n\n" +
    "### SPEAKERS\n" + desc("A", nA) + "\n" + desc("B", nB) + "\n\n" +
    "### PERFORMANCE\n" +
    "Style: " + t.style + " A real back-and-forth: each speaker reacts to the previous line with genuine emotion.\n" +
    "Pace: Natural conversational turn-taking with short, realistic gaps between the speakers.\n" +
    "Accent: Both speakers: " + dialectAccent(d) + "\n" +
    "Realism: " + REALISM + "\n" +
    "Reading: " + dialectRead(d) + " " + READ_RULES + "\n" +
    "Script: " + FIDELITY + " Each line is spoken only by the speaker named at its start; never read the speaker labels aloud.";
}
/** Short per-speaker direction for Gemini 3.8 multi-speaker turns (speechMetadata.style). */
function speakerStyle(k) { return compactStyle(SPK[k].gender, SPK[k].age, dlgDialect().id, dlgTone().id) + " Relaxed real conversation."; }
async function generateDialog() {
  if (busy) return;
  const { lines, nA, nB } = parseDialog();
  if (!lines.length) { status("اكتب الحوار أولًا؛ يبدأ كل سطر باسم المتحدث.", "err"); return; }
  const key = await getKey();
  if (!key) { status("يلزم مفتاح Gemini API من الإعدادات.", "err"); return; }
  const d = dlgDialect();
  const vA = spkVoice("A"), vB = spkVoice("B", vA);
  const transcript = lines.map((l) => "Speaker " + l.s + ": " + applyLexicon(l.t)).join("\n");
  const plain = lines.map((l) => (l.s === "A" ? nA : nB) + ": " + l.t).join("\n");
  // Gemini 3.8 TTS: one part per turn, each tagged with its speaker (+ a turn-level style).
  const styleA = speakerStyle("A"), styleB = speakerStyle("B");
  const turnParts = lines.map((l) => ({ text: toVocalTags(applyLexicon(l.t)), speechMetadata: { speaker: "Speaker " + l.s, style: l.s === "A" ? styleA : styleB } }));
  const v = {
    id: "dialog_" + d.id, parts: turnParts, name: "حوار: " + nA + " و" + nB + " • " + d.label, voice: vA, rawText: true,
    style: dialogDirection(nA, nB), color: d.color, temperature: 0.75,
    speechConfig: { multiSpeakerVoiceConfig: { speakerVoiceConfigs: [
      { speaker: "Speaker A", voiceConfig: { prebuiltVoiceConfig: { voiceName: vA } } },
      { speaker: "Speaker B", voiceConfig: { prebuiltVoiceConfig: { voiceName: vB } } },
    ] } },
  };
  busy = true;
  const btn = $("btnDialogGen"); btn.classList.add("busy"); $("dlgGenLabel").textContent = tr("generatingDialog");
  status("جارٍ توليد الحوار بصوتين (" + vA + " و " + vB + ")… (20–60 ثانية)", "busy");
  try {
    let r;
    try { r = await tts(v, transcript, key); }
    catch (e) {
      // older TTS models don't know speechMetadata → fall back to the "Speaker A: …" transcript
      if (e.code === 400 && /speech_?metadata|unknown name|invalid json payload/i.test(e.message || "")) r = await tts(Object.assign({}, v, { parts: null }), transcript, key);
      else throw e;
    }
    const { pcm, rate } = r;
    let clean = pcm; try { clean = cleanAudio(pcm, rate); } catch (e) {}
    const wav = pcmToWav(clean, rate, 1, 16), dur = clean.length / (rate * 2);
    const folder = await outputFolder();
    const fileName = "VO_" + v.id + "_" + stamp() + ".wav";
    const file = await folder.createFile(fileName, { overwrite: true });
    await file.write(wav, { format: formats.binary });
    const spokenText = lines.map((l) => l.t).join("\n");
    const h = getHistory("dialog");
    h.unshift({ preset: v.name, color: v.color, file: fileName, path: file.nativePath, dur, text: plain, ts: Date.now(), when: "" });
    setHistory(h, "dialog");
    showResult({ path: file.nativePath, file: fileName, name: v.name, dur, text: spokenText, lang: "ar" }, "dialog");
    status("✓ تم توليد الحوار " + fmtDur(dur) + " وحُفظ في " + folder.name, "ok");
    celebrate("dlgGenWrap", "btnDialogGen");
    try { $("dlgResultCard").scrollIntoView(); } catch (e) {}
  } catch (e) {
    status(e.message || String(e), "err");
  } finally {
    busy = false; btn.classList.remove("busy"); $("dlgGenLabel").textContent = tr("genDialog");
  }
}

/* ------------------------------------------------------------------ */
/* captions                                                            */
/* ------------------------------------------------------------------ */
let capLang = LS.get("capLang", "ar") === "en" ? "en" : "ar";
let capWords = parseInt(LS.get("capWords", "5"), 10) || 5;
let capPos = ["bottom", "center", "top"].indexOf(LS.get("capPos", "bottom")) >= 0 ? LS.get("capPos", "bottom") : "bottom";
let capSrc = ["sel", "last", "file"].indexOf(LS.get("capSrc", "last")) >= 0 ? LS.get("capSrc", "last") : "last";
let capOut = LS.get("capOut", "video") === "text" ? "text" : "video";
let capAnim = LS.get("capAnim", "none");
let srtDest = ["project", "next", "folder"].indexOf(LS.get("srtDest", "project")) >= 0 ? LS.get("srtDest", "project") : "project";
let capFile = null;          // { path, name } for "external file"
const CAP_BIN = "ضاد — الكابشن";
const CAP_STYLE = { size: 48, scale: 1.6, color: "#ffffff", shadow: "rgba(0,0,0,0.85)", blur: 12, dist: 6 };
const CAP_PRESETS = [
  { id: "dhad", name: "Dhad", color: "#ffffff", shadow: true, size: 48 },
  { id: "yellow", name: "أصفر", color: "#FFD43B", stroke: 7, strokeColor: "#000000", size: 50 },
  { id: "box", name: "صندوق", color: "#ffffff", box: "rgba(0,0,0,0.78)", size: 44 },
  { id: "brand", name: "وردي", color: "#ffffff", box: "#D81B7F", size: 44 },
  { id: "neon", name: "نيون", color: "#B9FBFF", glow: "#00E5FF", size: 48 },
  { id: "minimal", name: "بسيط", color: "#ffffff", weight: 600, size: 42 },
];
const CAP_ANIMS = [
  { id: "none", name: "بدون حركة" }, { id: "fade", name: "ظهور تدريجي", en: "Fade" }, { id: "pop", name: "قفزة", en: "Pop" },
  { id: "slide", name: "انزلاق لأعلى", en: "Slide Up" }, { id: "type", name: "آلة كاتبة", en: "Typewriter" }, { id: "word", name: "كلمة بكلمة", en: "Word by Word" },
  { id: "karaoke", name: "تمييز الكلمة", en: "Karaoke" }, { id: "bounce", name: "ارتداد", en: "Bounce" },
];
if (!CAP_ANIMS.some((x) => x.id === capAnim)) capAnim = "none";
function capStyles() { return CAP_PRESETS.concat((DATA && Array.isArray(DATA.capStyles)) ? DATA.capStyles : []); }
function currentCapStyle() { const id = LS.get("capStyle", "dhad"); return capStyles().find((x) => x.id === id) || CAP_PRESETS[0]; }
let tileCache = {};
async function tilePngs(styles) {
  const need = styles.filter((x) => !tileCache[JSON.stringify(x)]);
  if (need.length && (await webReady())) {
    const id = "t" + Date.now();
    const wait = webWait((m) => m.ev === "tiles" && m.id === id, 8000);
    webPost({ cmd: "tiles", id, size: 150, styles: need });
    const m = await wait;
    if (m && m.pngs) need.forEach((x, i) => { tileCache[JSON.stringify(x)] = m.pngs[i]; });
  }
  return styles.map((x) => tileCache[JSON.stringify(x)] || "");
}
async function renderStyleGallery() {
  const box = $("capStyles"); if (!box) return;
  const list = capStyles(), cur = currentCapStyle().id;
  const imgs = await tilePngs(list);
  box.innerHTML = "";
  list.forEach((st, i) => {
    const t = el("div", "stile" + (st.id === cur ? " sel" : ""));
    const sq = el("div", "sq");
    if (imgs[i]) { const im = document.createElement("img"); im.src = "data:image/png;base64," + imgs[i]; sq.appendChild(im); }
    else { const c = el("span", "cssprev", "ضاد"); c.style.color = st.color; if (st.box) { sq.style.backgroundColor = st.box; } sq.appendChild(c); }
    t.appendChild(sq); t.appendChild(el("div", "sname", st.name));
    t.addEventListener("click", () => { LS.set("capStyle", st.id); renderStyleGallery(); animCache = {}; renderAnimGallery(); });
    if (st.custom) t.addEventListener("dblclick", () => openStyleEditor(st));
    box.appendChild(t);
  });
  const add = el("div", "stile add");
  const sq = el("div", "sq", "+"); add.appendChild(sq); add.appendChild(el("div", "sname", "ستايل جديد"));
  add.addEventListener("click", () => openStyleEditor(null));
  box.appendChild(add);
  const sel = currentCapStyle();
  if (sel.custom) { const e = el("div", "mini", "انقر نقرًا مزدوجًا على الستايل لتعديله."); e.style.width = "100%"; e.style.textAlign = "right"; box.appendChild(e); }
}
/* ---- animation gallery: rounded tiles, the selected / hovered one plays its preview ---- */
let animCache = {}, animTimer = null;
async function animFrames() {
  const st = currentCapStyle(), key = JSON.stringify(st);
  if (animCache.key === key && animCache.frames) return animCache.frames;
  if (!(await webReady())) return null;
  const id = "a" + Date.now();
  const wait = webWait((m) => m.ev === "animTiles" && m.id === id, 15000);
  webPost({ cmd: "animTiles", id, size: 150, style: st, anims: CAP_ANIMS.map((x) => x.id), n: 14 });
  const m = await wait;
  if (!m || !m.frames) return null;
  animCache = { key, frames: m.frames };
  return m.frames;
}
async function renderAnimGallery() {
  const box = $("capAnims"); if (!box) return;
  const frames = await animFrames();
  box.innerHTML = "";
  if (animTimer) { clearInterval(animTimer); animTimer = null; }
  const players = [];
  CAP_ANIMS.forEach((a, i) => {
    const t = el("div", "stile anim" + (a.id === capAnim ? " sel" : "") + (capOut === "text" ? " off" : ""));
    const sq = el("div", "sq");
    const fr = frames && frames[i];
    if (fr && fr.length) { const im = document.createElement("img"); im.src = "data:image/png;base64," + fr[fr.length - 1]; sq.appendChild(im); players.push({ im, fr, tile: t, id: a.id, k: 0 }); }
    else sq.appendChild(el("span", "cssprev", "▶"));
    t.appendChild(sq); t.appendChild(el("div", "sname", a.name));
    t.addEventListener("click", () => { capAnim = a.id; LS.set("capAnim", a.id); renderAnimGallery(); });
    t.addEventListener("mouseenter", () => { t.classList.add("hov"); });
    t.addEventListener("mouseleave", () => { t.classList.remove("hov"); });
    box.appendChild(t);
  });
  $("animNote").textContent = capOut === "text" ? "الحركة متاحة مع «فيديو شفاف» فقط؛ النص القابل للتعديل يظهر ثابتًا." : "تُطبَّق الحركة على كل سطر عند ظهوره في الفيديو الشفاف.";
  if (players.length) animTimer = setInterval(() => {
    if ($("viewCaptions").classList.contains("hidden")) return;
    players.forEach((p) => {
      const live = p.tile.classList.contains("sel") || p.tile.classList.contains("hov");
      if (!live) { if (p.k !== -1) { p.k = -1; p.im.src = "data:image/png;base64," + p.fr[p.fr.length - 1]; } return; }
      p.k = (p.k + 1) % (p.fr.length + 6);
      p.im.src = "data:image/png;base64," + p.fr[Math.min(p.k, p.fr.length - 1)];
    });
  }, 110);
}
let SE = null;
const SE_COLORS = ["#ffffff", "#FFD43B", "#FF6B6B", "#6FB1FF", "#4FC88A", "#B28BFF", "#000000"];
function openStyleEditor(st) {
  SE = st ? JSON.parse(JSON.stringify(st)) : { id: "custom_" + Date.now(), custom: true, name: "", color: "#ffffff", shadow: true, size: 48 };
  $("seTitle").textContent = st ? "تعديل: " + st.name : "ستايل جديد";
  $("seName").value = SE.name;
  $("seDelete").classList.toggle("hidden", !st);
  $("styleEditor").classList.remove("hidden");
  renderStyleEditor();
}
async function renderStyleEditor() {
  if (!SE) return;
  const sw = $("seColor"); sw.innerHTML = "";
  SE_COLORS.forEach((c) => { const d = el("div", "swatch" + (SE.color === c ? " sel" : "")); d.style.backgroundColor = c; d.addEventListener("click", () => { SE.color = c; renderStyleEditor(); }); sw.appendChild(d); });
  const boxSel = !SE.box ? "none" : (SE.box === "#D81B7F" ? "pink" : "dark");
  renderChips("seBox", [{ id: "none", label: "بدون" }, { id: "dark", label: "صندوق داكن" }, { id: "pink", label: "صندوق وردي" }], boxSel, (id) => { SE.box = id === "none" ? null : (id === "pink" ? "#D81B7F" : "rgba(0,0,0,0.78)"); renderStyleEditor(); });
  const fx = SE.glow ? "glow" : (SE.stroke ? "stroke" : (SE.shadow ? "shadow" : "none"));
  renderChips("seFx", [{ id: "shadow", label: "ظل" }, { id: "stroke", label: "حدّ أسود" }, { id: "glow", label: "توهّج" }, { id: "none", label: "بدون" }], fx, (id) => {
    SE.shadow = id === "shadow"; SE.stroke = id === "stroke" ? 7 : 0; SE.strokeColor = "#000000"; SE.glow = id === "glow" ? "#00E5FF" : null; renderStyleEditor();
  });
  $("seSizeVal").textContent = SE.size; $("seSizeShow").textContent = SE.size;
  const [png] = await tilePngs([SE]);
  if (png) $("sePreview").src = "data:image/png;base64," + png;
}
async function saveStyleEditor() {
  SE.name = $("seName").value.trim() || "ستايلي";
  if (!Array.isArray(DATA.capStyles)) DATA.capStyles = [];
  const i = DATA.capStyles.findIndex((x) => x.id === SE.id);
  if (i >= 0) DATA.capStyles[i] = SE; else DATA.capStyles.push(SE);
  await savePresets();
  LS.set("capStyle", SE.id);
  $("styleEditor").classList.add("hidden"); SE = null;
  renderStyleGallery(); animCache = {}; renderAnimGallery();
}
/* ---- captions tab UI ---- */
const CAP_SRC_HINT = { sel: "حدّد كليب صوت أو فيديو على التايم لاين، أو ملفًا في لوحة المشروع، ثم اضغط «إضافة الكابشن».", file: "اختر ملف صوت أو فيديو من جهازك." };
function capSourceText() {
  if (capSrc === "last") return (lastResult && lastResult.text) ? "آخر تسجيل: " + lastResult.name + " • " + fmtDur(lastResult.dur) + (lastResult.placedAt != null ? " • مضاف إلى التايم لاين" : "") : "لا يوجد تسجيل بعد. ولِّد صوتًا أولًا.";
  if (capSrc === "file") return capFile ? "الملف: " + capFile.name : CAP_SRC_HINT.file;
  return CAP_SRC_HINT.sel;
}
function renderCaptions() {
  renderChips("capSrc", [{ id: "sel", label: "العنصر المحدد" }, { id: "last", label: "آخر تسجيل" }, { id: "file", label: "ملف خارجي" }], capSrc, (id) => { capSrc = id; LS.set("capSrc", id); renderCaptions(); });
  $("capPick").classList.toggle("hidden", capSrc !== "file");
  $("capSource").textContent = capSourceText();
  $("capAr").classList.toggle("sel", capLang === "ar");
  $("capEn").classList.toggle("sel", capLang === "en");
  renderChips("capPos", [{ id: "bottom", label: "أسفل" }, { id: "center", label: "منتصف" }, { id: "top", label: "أعلى" }], capPos, (id) => { capPos = id; LS.set("capPos", id); renderCaptions(); });
  renderChips("capWords", [3, 5, 7, 10].map((n) => ({ id: String(n), label: n + " كلمات" })), String(capWords), (id) => { capWords = parseInt(id, 10); LS.set("capWords", id); renderCaptions(); });
  $("capOutVideo").classList.toggle("sel", capOut === "video");
  $("capOutText").classList.toggle("sel", capOut === "text");
  renderChips("srtDest", [{ id: "project", label: "داخل المشروع" }, { id: "next", label: "بجوار المشروع" }, { id: "folder", label: "مجلد آخر" }], srtDest, async (id) => {
    if (id === "folder") { const ok = await pickSrtFolder(); if (!ok) return; }
    srtDest = id; LS.set("srtDest", id); renderCaptions();
  });
  renderSrtPath();
}
function onCapOpen() { renderCaptions(); renderStyleGallery(); renderAnimGallery(); }
async function pickSrtFolder() {
  try { const f = await lfs.getFolder(); if (!f) return false; LS.set("srtFolderToken", await lfs.createPersistentToken(f)); return true; }
  catch (e) { status("تعذّر اختيار المجلد: " + (e.message || e), "err"); return false; }
}
async function srtFolder() {
  if (srtDest === "folder") { const tok = LS.get("srtFolderToken", ""); if (tok) { try { return await lfs.getEntryForPersistentToken(tok); } catch (e) {} } }
  return await outputFolder();
}
async function renderSrtPath() {
  let p = "";
  try { const f = await srtFolder(); p = f.nativePath; } catch (e) {}
  $("srtPath").textContent = "📁 " + (p || "—");
  $("srtNote").textContent = srtDest === "project" ? "ويُستورد أيضًا في مجلد «" + CAP_BIN + "» داخل المشروع." : (srtDest === "next" ? "يُحفظ في مجلد ضاد بجوار ملف المشروع." : "يُحفظ في المجلد الذي اخترته.");
}
/** Speech time map from a WAV: list of [start, end] seconds where someone is talking. */
function speechSpans(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let ch = 1, rate = 24000, off = 12, dataOff = 44, dataLen = bytes.length - 44;
  try {
    while (off + 8 <= bytes.length) {
      const id = String.fromCharCode(bytes[off], bytes[off + 1], bytes[off + 2], bytes[off + 3]), sz = dv.getUint32(off + 4, true);
      if (id === "fmt ") { ch = dv.getUint16(off + 10, true); rate = dv.getUint32(off + 12, true); }
      if (id === "data") { dataOff = off + 8; dataLen = Math.min(sz, bytes.length - dataOff); break; }
      off += 8 + sz + (sz & 1);
    }
  } catch (e) {}
  const frames = Math.floor(dataLen / (2 * ch)), win = Math.round(rate * 0.02), nw = Math.floor(frames / win);
  const rms = new Float32Array(nw);
  for (let w = 0; w < nw; w++) {
    let acc = 0;
    for (let i = 0; i < win; i++) { const s = dv.getInt16(dataOff + ((w * win + i) * ch) * 2, true); acc += s * s; }
    rms[w] = Math.sqrt(acc / win);
  }
  const sorted = Array.from(rms).sort((a, b) => a - b), ref = sorted[Math.floor(sorted.length * 0.9)] || 0, thr = Math.max(ref * 0.06, 150);
  const spans = []; let cur = null;
  for (let w = 0; w < nw; w++) {
    if (rms[w] >= thr) { if (cur && w - cur.b <= 6) cur.b = w; else { cur = { a: w, b: w }; spans.push(cur); } }
  }
  return { spans: spans.map((s) => [s.a * 0.02, (s.b + 1) * 0.02]), dur: frames / rate };
}
/** Split text into caption cues of ~n words, breaking early at sentence ends. */
function cueTexts(text, n) {
  const words = text.replace(/\[[^\]]*\]/g, " ").replace(/<[^>]{1,30}>/g, " ").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const cues = []; let cur = [];
  words.forEach((w) => {
    cur.push(w);
    if (cur.length >= n || (cur.length >= 2 && /[.!?؟…،,]$/.test(w))) { cues.push(cur.join(" ")); cur = []; }
  });
  if (cur.length) cues.push(cur.join(" "));
  return cues;
}
/** Map each cue onto the speech time (silences skipped) by its share of characters,
 *  then snap every boundary to the nearest real pause in the audio so captions change when the speaker breathes. */
function timeCues(cues, sp) {
  const spans = sp.spans.length ? sp.spans : [[0, sp.dur]];
  const total = spans.reduce((t, s) => t + (s[1] - s[0]), 0) || sp.dur || 1;
  const at = (x) => { let left = x * total; for (const s of spans) { const L = s[1] - s[0]; if (left <= L + 1e-6) return s[0] + left; left -= L; } return spans[spans.length - 1][1]; };
  const lens = cues.map((c) => c.replace(/\s/g, "").length), all = lens.reduce((a, b) => a + b, 0) || 1;
  const gaps = [];
  for (let i = 0; i + 1 < spans.length; i++) if (spans[i + 1][0] - spans[i][1] >= 0.1) gaps.push([spans[i][1], spans[i + 1][0]]);
  const bounds = []; let acc = 0;
  for (let i = 0; i < cues.length - 1; i++) { acc += lens[i]; bounds.push(at(acc / all)); }
  const used = {};
  const snapped = bounds.map((tb, i) => {
    const strong = /[.!?؟…،,]$/.test(cues[i]);
    let best = -1, bd = strong ? 1.2 : 0.7;
    gaps.forEach((g, gi) => { if (used[gi]) return; const mid = (g[0] + g[1]) / 2, dd = Math.abs(mid - tb); if (dd < bd) { bd = dd; best = gi; } });
    if (best >= 0) { used[best] = 1; return { end: gaps[best][0] + 0.08, start: Math.max(gaps[best][0] + 0.08, gaps[best][1] - 0.06) }; }
    return { end: tb, start: tb };
  });
  const first = spans[0][0], last = spans[spans.length - 1][1];
  const out = cues.map((c, i) => ({ t: c, a: i === 0 ? Math.max(0, first - 0.05) : snapped[i - 1].start, b: i === cues.length - 1 ? last + 0.15 : snapped[i].end }));
  for (let i = 0; i < out.length; i++) {
    if (i > 0 && out[i].a < out[i - 1].b) out[i].a = out[i - 1].b;
    if (out[i].b - out[i].a < 0.4) out[i].b = out[i].a + 0.4;
    if (i + 1 < out.length && out[i].b > out[i + 1].a) out[i + 1].a = out[i].b;
  }
  return out;
}
function srtTime(s) {
  const ms = Math.round(s * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60, r = ms % 1000;
  const z = (n, l) => String(n).padStart(l, "0");
  return z(h, 2) + ":" + z(m, 2) + ":" + z(sec, 2) + "," + z(r, 3);
}
async function translateCues(cues, to) {
  const target = to === "ar" ? "Arabic" : "English";
  status("جارٍ ترجمة الكابشن سطرًا بسطر…", "busy");
  const out = await textModel("You translate subtitle lines into short, natural " + target + " subtitle lines. Translate each line on its own, keep the same number of lines and the same order. Return JSON: {\"lines\": [ ... ]}.",
    [{ text: JSON.stringify(cues.map((q) => q.t)) }], { json: true, temperature: 0.2, timeout: 45000 });
  let j = null; try { j = JSON.parse(out); } catch (e) { const m = /\{[\s\S]*\}/.exec(out); if (m) try { j = JSON.parse(m[0]); } catch (x) {} }
  const lines = j && Array.isArray(j.lines) ? j.lines : null;
  if (!lines || lines.length !== cues.length) throw new Error("عادت الترجمة بعدد أسطر مختلف. أعد المحاولة.");
  return cues.map((q, i) => Object.assign({}, q, { t: String(lines[i]).trim() }));
}
/* ---- caption source: the selected item, the last take, or an external file ---- */
const MEDIA_EXT = ["wav", "mp3", "m4a", "aac", "ogg", "flac", "mp4", "mov", "m4v", "webm", "mkv", "avi", "mxf"];
const MEDIA_MIME = { wav: "audio/wav", mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg", flac: "audio/flac", mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm", mkv: "video/x-matroska" };
const MAX_MEDIA_MB = 150, MAX_TRANSCRIBE_SEC = 8 * 60;
async function pickCapFile() {
  let f;
  try { f = await lfs.getFileForOpening({ types: MEDIA_EXT }); } catch (e) { status("تعذّر فتح الملف: " + (e.message || e), "err"); return; }
  if (!f) return;
  capFile = { path: f.nativePath, name: f.name };
  renderCaptions();
}
/** What is selected in Premiere: a clip on the timeline (with its in/out and position) or an item in the Project panel. */
async function selectedMedia(proj, seq) {
  const found = [];
  try {
    const sel = seq ? await seq.getSelection() : null;
    const items = sel ? await sel.getTrackItems() : [];
    for (const ti of items || []) {
      try {
        const pi = await ti.getProjectItem();
        const clip = ppro.ClipProjectItem.cast(pi);
        const path = clip ? await clip.getMediaFilePath() : "";
        if (!path) continue;
        const start = secs(await ti.getStartTime()), end = secs(await ti.getEndTime()), inPt = secs(await ti.getInPoint());
        if (found.some((f) => f.path === path && Math.abs(f.start - start) < 0.01)) continue;   // linked audio + video of the same clip
        found.push({ kind: "timeline", path, name: pi.name || path.replace(/^.*[\\/]/, ""), start, from: inPt, to: inPt + (end - start) });
      } catch (e) {}
    }
  } catch (e) {}
  if (found.length > 1) throw new Error("حُدِّد أكثر من كليب على التايم لاين. حدِّد كليبًا واحدًا فقط.");
  if (found.length === 1) return found[0];
  try {
    const ps = await ppro.ProjectUtils.getSelection(proj);
    const items = ps ? await ps.getItems() : [];
    const media = [];
    for (const pi of items || []) {
      try { const clip = ppro.ClipProjectItem.cast(pi); const path = clip ? await clip.getMediaFilePath() : ""; if (path) media.push({ kind: "project", path, name: pi.name || path.replace(/^.*[\\/]/, "") }); } catch (e) {}
    }
    if (media.length > 1) throw new Error("حُدِّد أكثر من ملف في لوحة المشروع. حدِّد ملفًا واحدًا فقط.");
    if (media.length === 1) return media[0];
  } catch (e) { if (/أكثر من/.test(e.message || "")) throw e; }
  throw new Error("لا يوجد عنصر محدد. حدِّد كليب صوت أو فيديو على التايم لاين، أو ملفًا في لوحة المشروع.");
}
/** Any audio/video file → 16 kHz mono WAV (optionally only from..to seconds), decoded inside the webview. */
async function decodeToWav(path, from, to) {
  const ext = (path.split(".").pop() || "").toLowerCase();
  const entry = await lfs.getEntryWithUrl(plainFileUrl(path));
  let size = 0; try { const md = await entry.getMetadata(); size = md.size || 0; } catch (e) {}
  if (size > MAX_MEDIA_MB * 1024 * 1024) throw new Error("الملف كبير جدًا (" + Math.round(size / 1048576) + " ميجابايت). الحد الأقصى " + MAX_MEDIA_MB + " ميجابايت؛ صدِّر الصوت فقط ثم أعد المحاولة.");
  const data = new Uint8Array(await entry.read({ format: formats.binary }));
  if (!(await webReady())) throw new Error("قراءة الصوت تحتاج المشغّل الداخلي، وهو غير متاح الآن.");
  const id = "d" + Date.now();
  const wait = webWait((m) => m.id === id && (m.ev === "decoded" || m.ev === "decodeError"), 120000);
  webPost({ cmd: "decode", id, b64: bytesToB64(data), mime: MEDIA_MIME[ext] || "application/octet-stream", from: from || 0, to: to || 0 });
  const m = await wait;
  if (!m || m.ev !== "decoded") throw new Error("تعذّر قراءة الصوت من الملف" + (m && m.msg ? " (" + m.msg + ")" : "") + ". جرّب ملف صوت WAV أو MP3.");
  return { wav: b64ToBytes(m.b64), secs: m.secs };
}
async function transcribeWav(wav) {
  status("جارٍ تفريغ الكلام إلى نص…", "busy");
  const out = await textModel("Transcribe the speech exactly as spoken, in its original language and dialect, with natural punctuation. Keep English words in English. " +
    "Return JSON: {\"language\": \"ar\" or \"en\" or another ISO code, \"text\": \"the transcript\"}.",
    [{ inlineData: { mimeType: "audio/wav", data: bytesToB64(wav) } }, { text: "Transcribe this audio." }], { json: true, timeout: 120000, maxTokens: 8192 });
  let j = null; try { j = JSON.parse(out); } catch (e) { const m = /\{[\s\S]*\}/.exec(out); if (m) try { j = JSON.parse(m[0]); } catch (x) {} }
  const text = j && j.text ? String(j.text).trim() : String(out || "").trim();
  if (!text) throw new Error("لم يُعثر على كلام واضح في الصوت.");
  return { text, lang: j && j.language ? String(j.language).slice(0, 2).toLowerCase() : "ar" };
}
/** → { wav, text, lang, t0 (timeline seconds where the audio starts, or null = playhead), name } */
async function captionSource(proj, seq) {
  if (capSrc === "last") {
    if (!lastResult || !lastResult.text) throw new Error("لا يوجد تسجيل بعد. ولِّد صوتًا أولًا، أو اختر مصدرًا آخر.");
    return { wav: await readFileBytes(lastResult.path), text: lastResult.text.replace(/^[^:\n]{1,30}:\s*/gm, ""), lang: "ar", t0: lastResult.placedAt != null ? lastResult.placedAt : null, name: lastResult.file.replace(/\.wav$/i, "") };
  }
  let src;
  if (capSrc === "file") {
    if (!capFile) { await pickCapFile(); if (!capFile) throw new Error("لم يُختر ملف."); }
    src = { kind: "file", path: capFile.path, name: capFile.name };
  } else {
    if (!proj) throw new Error("لا يوجد مشروع مفتوح في بريمير.");
    src = await selectedMedia(proj, seq);
  }
  if (src.from != null && src.to - src.from > MAX_TRANSCRIBE_SEC) throw new Error("الكليب أطول من " + (MAX_TRANSCRIBE_SEC / 60) + " دقائق. قصِّره أو قسِّمه ثم أعد المحاولة.");
  status("جارٍ قراءة الصوت من «" + src.name + "»…", "busy");
  const d = await decodeToWav(src.path, src.from, src.to);
  if (d.secs > MAX_TRANSCRIBE_SEC + 1) throw new Error("مدة الصوت " + fmtDur(d.secs) + "، والحد الأقصى " + (MAX_TRANSCRIBE_SEC / 60) + " دقائق. حدِّد جزءًا أقصر على التايم لاين.");
  const tr_ = await transcribeWav(d.wav);
  return { wav: d.wav, text: tr_.text, lang: tr_.lang, t0: src.kind === "timeline" ? src.start : null, name: src.name.replace(/\.[^.]+$/, "") };
}
async function buildCues(src) {
  let cues = timeCues(cueTexts(src.text, capWords), speechSpans(src.wav));
  const isAr = src.lang === "ar";
  if (capLang === "en" && isAr) cues = await translateCues(cues, "en");
  else if (capLang === "ar" && !isAr && src.lang) cues = await translateCues(cues, "ar");
  showCuePreview(cues);
  return cues;
}
function showCuePreview(cues) {
  const fmt = (x) => { const m = Math.floor(x / 60), sec = (x % 60).toFixed(1); return m + ":" + (sec < 10 ? "0" : "") + sec; };
  $("capPreview").value = cues.map((q, i) => "‎" + (i + 1) + ".  " + fmt(q.a) + " – " + fmt(q.b) + "‎\n" + q.t).join("\n\n");
  $("capPreview").setAttribute("dir", capLang === "ar" ? "rtl" : "ltr");
  $("capPreview").style.direction = capLang === "ar" ? "rtl" : "ltr";
  $("capPreview").style.textAlign = capLang === "ar" ? "right" : "left";
  $("capPreviewBox").classList.remove("hidden");
}
async function seqFrameSize(seq) {
  const tries = [async () => seq.getFrameSize(), async () => (await seq.getSettings()).getVideoFrameRect(), async () => (await seq.getSettings()).videoFrameRect];
  for (const f of tries) {
    try { const r = await f(); const w = r.width || r.right, h = r.height || r.bottom; if (w > 100 && h > 100) return { w: Math.round(w), h: Math.round(h) }; } catch (e) {}
  }
  return { w: 1920, h: 1080 };
}
async function seqFps(seq) {
  try { const tb = Number(await seq.getTimebase()); if (tb > 0) { const f = 254016000000 / tb; if (f > 5 && f < 121) return f; } } catch (e) {}
  return 30;
}
/* ---- QuickTime .mov writer: PNG frames (with alpha), identical frames stored once ---- */
function movFile(samples, w, h, fps) {
  // samples: [{ png: Uint8Array, n: frames }]  (the same Uint8Array object may repeat → stored once)
  const TS = Math.round(fps * 1000), FD = 1000;
  const enc = (str) => { const u = new Uint8Array(str.length); for (let i = 0; i < str.length; i++) u[i] = str.charCodeAt(i) & 255; return u; };
  const cat = (arr) => { let n = 0; arr.forEach((a) => { n += a.length; }); const o = new Uint8Array(n); let p = 0; arr.forEach((a) => { o.set(a, p); p += a.length; }); return o; };
  const u32 = (v) => new Uint8Array([(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255]);
  const u16 = (v) => new Uint8Array([(v >>> 8) & 255, v & 255]);
  const z = (n) => new Uint8Array(n);
  const box = (type, ...parts) => { const body = cat(parts); return cat([u32(body.length + 8), enc(type), body]); };
  const matrix = cat([u32(0x00010000), u32(0), u32(0), u32(0), u32(0x00010000), u32(0), u32(0), u32(0), u32(0x40000000)]);
  // unique payloads
  const uniq = [], idx = new Map();
  samples.forEach((s) => { if (!idx.has(s.png)) { idx.set(s.png, uniq.length); uniq.push(s.png); } });
  const ftyp = box("ftyp", enc("qt  "), u32(0x200), enc("qt  "));
  let dataLen = 0; const uOff = uniq.map((u) => { const o = dataLen; dataLen += u.length; return o; });
  const mdatStart = ftyp.length + 8;
  const totalFrames = samples.reduce((t, s) => t + s.n, 0), dur = totalFrames * FD;
  const stts = []; samples.forEach((s) => { const d = s.n * FD; const last = stts[stts.length - 1]; if (last && last[1] === d) last[0]++; else stts.push([1, d]); });
  const name = new Uint8Array(32); name[0] = 3; name.set(enc("PNG"), 1);
  const stsd = box("stsd", u32(0), u32(1), box("png ", z(6), u16(1), u16(0), u16(0), u32(0), u32(0), u32(0x200), u16(w), u16(h), u32(0x00480000), u32(0x00480000), u32(0), u16(1), name, u16(32), u16(0xFFFF)));
  const stbl = box("stbl", stsd,
    box("stts", u32(0), u32(stts.length), ...stts.map((e) => cat([u32(e[0]), u32(e[1])]))),
    box("stsc", u32(0), u32(1), u32(1), u32(1), u32(1)),
    box("stsz", u32(0), u32(0), u32(samples.length), ...samples.map((s) => u32(s.png.length))),
    box("stco", u32(0), u32(samples.length), ...samples.map((s) => u32(mdatStart + uOff[idx.get(s.png)]))));
  const minf = box("minf", box("vmhd", u32(1), u16(0x40), u16(0x8000), u16(0x8000), u16(0x8000)),
    box("hdlr", u32(0), enc("dhlr"), enc("alis"), u32(0), u32(0), u32(0), new Uint8Array([11]), enc("DataHandler")),
    box("dinf", box("dref", u32(0), u32(1), box("alis", u32(1)))), stbl);
  const mdia = box("mdia", box("mdhd", u32(0), u32(0), u32(0), u32(TS), u32(dur), u16(0), u16(0)),
    box("hdlr", u32(0), enc("mhlr"), enc("vide"), u32(0), u32(0), u32(0), new Uint8Array([12]), enc("VideoHandler")), minf);
  const tkhd = box("tkhd", u32(0x0000000F), u32(0), u32(0), u32(1), u32(0), u32(dur), z(8), u16(0), u16(0), u16(0), u16(0), matrix, u32(w << 16 >>> 0), u32(h << 16 >>> 0));
  const mvhd = box("mvhd", u32(0), u32(0), u32(0), u32(TS), u32(dur), u32(0x00010000), u16(0x0100), z(10), matrix, z(24), u32(2));
  const moov = box("moov", mvhd, box("trak", tkhd, mdia));
  const mdatHead = cat([u32(dataLen + 8), enc("mdat")]);
  const out = new Uint8Array(ftyp.length + 8 + dataLen + moov.length);
  let p = 0; out.set(ftyp, p); p += ftyp.length; out.set(mdatHead, p); p += 8;
  uniq.forEach((u) => { out.set(u, p); p += u.length; });
  out.set(moov, p);
  return out;
}
/** Render every caption (with its animation) in the webview and pack one transparent .mov. */
async function renderAlphaMov(cues, size, fps, totalSec) {
  if (!(await webReady())) throw new Error("رسم الكابشن يحتاج المشغّل الداخلي، وهو غير متاح الآن.");
  const st = Object.assign({ pos: capPos }, currentCapStyle());
  const ask = (text, n) => new Promise(async (res) => {
    const id = "c" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
    const wait = webWait((m) => m.ev === "animCue" && m.id === id, 90000);
    webPost({ cmd: "animCue", id, w: size.w, h: size.h, fps, n, style: st, anim: capAnim, text, rtl: capLang === "ar" });
    res(await wait);
  });
  const blankMsg = await ask("", 1);
  if (!blankMsg || !blankMsg.frames || !blankMsg.frames.length) throw new Error("تعذّر رسم الكابشن" + (blankMsg && blankMsg.error ? ": " + blankMsg.error : "."));
  const blank = b64ToBytes(blankMsg.frames[0].b64);
  const samples = [];
  const F = (t) => Math.max(0, Math.round(t * fps));
  let pos = 0;
  for (let i = 0; i < cues.length; i++) {
    const q = cues[i], fa = Math.max(F(q.a), pos), fb = Math.max(fa + 1, F(q.b));
    if (fa > pos) samples.push({ png: blank, n: fa - pos });
    status("جارٍ رسم الكابشن بستايل «" + st.name + "» (" + (i + 1) + "/" + cues.length + ")…", "busy");
    const m = await ask(q.t, fb - fa);
    if (!m || !m.frames) throw new Error("تعذّر رسم السطر " + (i + 1) + (m && m.error ? ": " + m.error : "."));
    let used = 0;
    m.frames.forEach((fr) => { const n = Math.min(fr.n, fb - fa - used); if (n > 0) { samples.push({ png: b64ToBytes(fr.b64), n }); used += n; } });
    if (used < fb - fa) samples.push({ png: samples[samples.length - 1].png, n: fb - fa - used });
    pos = fb;
  }
  const end = Math.max(pos, F(totalSec || 0));
  if (end > pos) samples.push({ png: blank, n: end - pos });
  return movFile(samples, size.w, size.h, fps);
}
async function placeOnNewVideoTrack(proj, seq, path, fileName, t0) {
  const item = await importItem(proj, path, fileName);
  if (!item) throw new Error("تعذّر استيراد الملف إلى المشروع.");
  const editor = ppro.SequenceEditor.getEditor(seq);
  const vIdx = Math.max(0, await videoTrackCount(seq));
  const at = ppro.TickTime.createWithSeconds(t0);
  let ok = false;
  try { ok = runAction(proj, () => editor.createInsertProjectItemAction(item, at, vIdx, -1, true)); } catch (e) {}
  if (!ok) { try { ok = runAction(proj, () => editor.createInsertProjectItemAction(item, at, vIdx, 0, true)); } catch (e) {} }
  if (!ok) { try { ok = runAction(proj, () => editor.createOverwriteItemAction(item, at, vIdx, -1)); } catch (e) {} }
  return { ok, track: vIdx + 1 };
}
function srtText(cues) { return cues.map((q, i) => (i + 1) + "\n" + srtTime(q.a) + " --> " + srtTime(q.b) + "\n" + q.t + "\n").join("\n"); }
async function writeSrt(cues, baseName, folder) {
  folder = folder || (await srtFolder());
  const name = baseName + "_" + capLang + "_" + stamp() + ".srt";
  const f = await folder.createFile(name, { overwrite: true });
  await f.write("﻿" + srtText(cues));
  return { name, path: f.nativePath, folder };
}
async function capContext(needSeq) {
  const proj = ppro ? await activeProject() : null;
  const seq = proj ? await proj.getActiveSequence() : null;
  if (needSeq) {
    if (!ppro) throw new Error("واجهة بريمير البرمجية غير متاحة.");
    if (!proj) throw new Error("لا يوجد مشروع مفتوح في بريمير.");
    if (!seq) throw new Error("افتح تسلسلًا (Sequence) أولًا.");
  }
  return { proj, seq };
}
async function captionsToTimeline() {
  const btn = $("capAdd");
  busyBtn(btn, true, "…");
  try {
    const { proj, seq } = await capContext(true);
    const src = await captionSource(proj, seq);
    const cues = await buildCues(src);
    const t0 = src.t0 != null ? src.t0 : secs(await seq.getPlayerPosition());
    const where = src.t0 != null ? "في توقيت الصوت تمامًا" : "عند مؤشر التشغيل (Playhead)";
    if (capOut === "video") {
      let why = "";
      try {
        const size = await seqFrameSize(seq), fps = await seqFps(seq);
        const mov = await renderAlphaMov(cues, size, fps, cues[cues.length - 1].b + 0.3);
        status("جارٍ حفظ الفيديو الشفاف وإضافته…", "busy");
        const dir = await ensureSub(await outputFolder(), "captions");
        const fileName = "CAP_" + src.name.slice(0, 40) + "_" + stamp() + ".mov";
        const f = await dir.createFile(fileName, { overwrite: true });
        await f.write(mov.buffer, { format: formats.binary });
        const r = await placeOnNewVideoTrack(proj, seq, f.nativePath, fileName, t0);
        if (r.ok) {
          status("✓ أُضيف الكابشن فيديو شفافًا (Alpha) على تراك فيديو جديد V" + r.track + "، " + where + ".\nالستايل: «" + currentCapStyle().name + "» • الحركة: «" + pick(CAP_ANIMS, capAnim).name + "» • " + cues.length + " سطرًا.\nالملف محفوظ في: " + dir.nativePath, "ok");
          return;
        }
        why = "تم إنشاء الفيديو لكن تعذّرت إضافته للتايم لاين؛ ستجده في لوحة المشروع";
      } catch (e) { why = e.message || String(e); }
      const sf = await writeSrt(cues, src.name);
      try { await importItem(proj, sf.path, sf.name); } catch (e) {}
      status("تعذّر إنشاء الفيديو الشفاف (" + why.slice(0, 120) + ").\nتم إنشاء ملف كابشن " + sf.name + " واستيراده؛ اسحبه من لوحة المشروع إلى التايم لاين.", "err");
      return;
    }
    // editable text: Premiere captions from an SRT
    const sf = await writeSrt(cues, src.name);
    const before = await captionCount(seq);
    let placed = false;
    try {
      const item = await importItem(proj, sf.path, sf.name);
      if (item) {
        const editor = ppro.SequenceEditor.getEditor(seq);
        try { runAction(proj, () => editor.createOverwriteItemAction(item, ppro.TickTime.createWithSeconds(t0), 0, -1)); } catch (e) {}
        await sleep(300);
        placed = (await captionCount(seq)) > before;
      }
    } catch (e) {}
    status((placed ? "✓ أُضيف الكابشن نصًّا قابلًا للتعديل على تراك كابشن، " + where + "." : "✓ تم إنشاء ملف الكابشن " + sf.name + " (" + cues.length + " سطرًا) واستيراده إلى المشروع.\nاسحبه من لوحة المشروع إلى التايم لاين عند " + fmtDur(t0) + " ليصبح كابشن قابلًا للتعديل.") +
      "\nلتطبيق ستايل ضاد: حمّل ملف الستايل من الأسفل، ثم من Essential Graphics اختر Track Style ← Import.", "ok");
  } catch (e) { status(e.message || String(e), "err"); }
  finally { busyBtn(btn, false); renderCaptions(); }
}
async function captionCount(seq) { try { return await seq.getCaptionTrackCount(); } catch (e) { return -1; } }
async function captionsSave() {
  const btn = $("capSave");
  busyBtn(btn, true, "…");
  try {
    const { proj, seq } = await capContext(capSrc === "sel");
    const src = await captionSource(proj, seq);
    const cues = await buildCues(src);
    const sf = await writeSrt(cues, src.name);
    let extra = "";
    if (srtDest === "project" && proj) { try { await importToBin(proj, sf.path, CAP_BIN); extra = "\nوتم استيراده في مجلد «" + CAP_BIN + "» داخل المشروع."; } catch (e) { extra = "\nتعذّر استيراده داخل المشروع."; } }
    status("✓ حُفظ ملف " + sf.name + " (" + cues.length + " سطرًا)\n📁 " + sf.folder.nativePath + extra, "ok");
  } catch (e) { status(e.message || String(e), "err"); }
  finally { busyBtn(btn, false); }
}
async function downloadStyleFile() {
  try {
    const pf = await lfs.getPluginFolder();
    const src = await pf.getEntry("Dhad_Caption_Style.prtextstyle");
    const data = await src.read({ format: formats.binary });
    const f = await lfs.getFileForSaving("Dhad_Caption_Style.prtextstyle", { types: ["prtextstyle"] });
    if (!f) return;
    await f.write(data, { format: formats.binary });
    status("✓ حُفظ ملف الستايل في:\n" + f.nativePath, "ok");
  } catch (e) { status("تعذّر حفظ ملف الستايل: " + (e.message || e), "err"); }
}

/* ------------------------------------------------------------------ */
/* wiring                                                              */
/* ------------------------------------------------------------------ */
function onShowView(view) {
  if (!DATA) return;
  if (view === "viewDialog") renderSpk();
  if (view === "viewTools") { renderConvTarget(); renderLexicon(); }
  if (view === "viewCaptions") onCapOpen();
}
function featuresInit() {
  loadSpk();
  ["scriptText", "dlgText", "trText", "lexWord", "lexSay", "spkAName", "spkBName", "seName"].forEach((id) => { const t = $(id); if (!t) return; autoDir(t); t.addEventListener("input", () => autoDir(t)); });
  on("dlgText", "input", () => { LS.set("dlgText", $("dlgText").value); updateDlgMeta(); });
  ["spkAName", "spkBName"].forEach((id) => { on(id, "change", () => { saveSpk(); renderSpk(); }); on(id, "input", () => { saveSpk(); renderSpk(); }); });
  on("dlgAddA", "click", () => addDlgLine("A"));
  on("dlgAddB", "click", () => addDlgLine("B"));
  on("dlgText", "input", () => autoDir($("dlgText")));
  on("dlgClear", "click", () => { $("dlgText").value = ""; LS.set("dlgText", ""); updateDlgMeta(); });
  on("btnDialogGen", "click", generateDialog);
  on("btnConvert", "click", convertDialect);
  on("btnConvertUndo", "click", () => { if (convUndo !== null) { $("scriptText").value = convUndo; convUndo = null; updateTextMeta(); $("btnConvertUndo").classList.add("hidden"); status("أُعيد النص كما كان.", "ok"); } });
  on("btnTranslate", "click", translateEn);
  on("btnVoiceConv", "click", voiceConvert);
  on("trCopy", "click", async () => { const t = $("trText").value; try { if (navigator.clipboard.setContent) await navigator.clipboard.setContent({ "text/plain": t }); else await navigator.clipboard.writeText(t); flash($("trCopy"), tr("copied"), 1500); } catch (e) {} });
  on("trUse", "click", () => { $("scriptText").value = $("trText").value; autoDir($("scriptText")); updateTextMeta(); show("viewMain"); status("أصبح النص الإنجليزي في تبويب الصوت.", "ok"); });
  on("lexAdd", "click", () => addLexEntry($("lexWord").value, $("lexSay").value));
  on("lexAudio", "click", lexFromAudio);
  on("lexMic", "click", () => micToggle($("lexMic"), (wav) => lexFromBytes(wav, "audio/wav", $("lexMic"))));
  on("vconvMic", "click", () => micToggle($("vconvMic"), (wav) => voiceConvertBytes(wav, "audio/wav", $("vconvMic"))));
  on("btnDictate", "click", () => micToggle($("btnDictate"), (wav) => dictateBytes(wav)));
  document.querySelectorAll("#viewTools .tool").forEach((t) => t.querySelector(".toolhead").addEventListener("click", () => {
    const open = !t.classList.contains("open");
    document.querySelectorAll("#viewTools .tool").forEach((o) => { o.classList.remove("open"); const ar = o.querySelector(".arrow"); if (ar) ar.textContent = "◀"; });
    if (open) { t.classList.add("open"); const ar = t.querySelector(".arrow"); if (ar) ar.textContent = "▼"; }
  }));
  on("dlgSetToggle", "click", () => { LS.set("dlgSetOpen", LS.get("dlgSetOpen", "1") === "1" ? "0" : "1"); renderSpk(); });
  on("seSave", "click", saveStyleEditor);
  on("seCancel", "click", () => { $("styleEditor").classList.add("hidden"); SE = null; });
  on("seDelete", "click", async () => { if (!SE) return; DATA.capStyles = (DATA.capStyles || []).filter((x) => x.id !== SE.id); await savePresets(); if (LS.get("capStyle", "") === SE.id) LS.set("capStyle", "dhad"); $("styleEditor").classList.add("hidden"); SE = null; renderStyleGallery(); animCache = {}; renderAnimGallery(); });
  on("seSizeMinus", "click", () => { if (SE) { SE.size = Math.max(24, SE.size - 4); renderStyleEditor(); } });
  on("seSizePlus", "click", () => { if (SE) { SE.size = Math.min(96, SE.size + 4); renderStyleEditor(); } });
  on("capAr", "click", () => { capLang = "ar"; LS.set("capLang", "ar"); renderCaptions(); });
  on("capEn", "click", () => { capLang = "en"; LS.set("capLang", "en"); renderCaptions(); });
  on("capAdd", "click", captionsToTimeline);
  on("capSave", "click", captionsSave);
  on("capPick", "click", pickCapFile);
  on("capOutVideo", "click", () => { capOut = "video"; LS.set("capOut", "video"); renderCaptions(); renderAnimGallery(); });
  on("capOutText", "click", () => { capOut = "text"; LS.set("capOut", "text"); renderCaptions(); renderAnimGallery(); });
  on("btnStyleFile", "click", downloadStyleFile);
}
