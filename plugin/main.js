/* Dhad Voice | ضاد — Premiere Pro UXP panel (v2.2)
 * Gemini TTS for Arabic dialects.
 *  - Voice builder: gender + age, dialect (all Arab countries), tone → structured performance prompt.
 *  - "My voices": user-made presets.
 *  - Add Diacritics: a Gemini text model adds tashkeel for the chosen dialect.
 *  - Audio cleanup (click / end-burst / DC removal) before saving.
 *  - In-panel player with seek bar (hidden <webview> running player.html; <video> as backup). Never an external app.
 *  - Add to Timeline: inserts on a NEW audio track below all others (createInsertProjectItemAction
 *    with index = track count), falling back to the lowest empty track at the playhead.
 */
const uxp = require("uxp");
const lfs = uxp.storage.localFileSystem;
const formats = uxp.storage.formats;
let ppro = null;
try { ppro = require("premierepro"); } catch (e) { ppro = null; }

const $ = (id) => document.getElementById(id);
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} },
};
const sleep = (t) => new Promise((r) => setTimeout(r, t));

const KEY_URL = "https://aistudio.google.com/apikey";
const DEFAULT_TTS_MODEL = "gemini-3.8-flash-tts";
const DEFAULT_TEXT_MODEL = "gemini-flash-latest";
const TEXT_MODEL_FALLBACKS = ["gemini-flash-lite-latest"];
const V2_BUILTIN_IDS = ["saudi_male_30", "saudi_female", "gulf_male", "egyptian_male", "egyptian_female", "msa_male_doc", "msa_female_doc"];

const OUT_DIR = "ضاد_VO";
const I18N = {
  en: { getKey: "Get free API key ↗", pasteKey: "Paste key", paste: "Paste", clear: "Clear", clearList: "Clear list",
        addDiac: "✨ Add Diacritics", undoDiac: "↺ Undo Diacritics", addingDiac: "✨ Adding…", generate: "Generate Voice", generating: "Generating…",
        addTimeline: "＋ Add to Timeline", adding: "Adding…", reuse: "Reuse text", newVoice: "+ New voice", save: "Save", duplicate: "Duplicate",
        cancel: "Cancel", delete: "Delete", sure: "Sure? Click again", saveKey: "Save key", openVoices: "Open voices file", reload: "Reload",
        back: "← Back", lastTake: "LAST TAKE", copy: "Copy", copied: "✓ Copied", myVoices: "My voices",
        tabVoice: "Voice", tabDialog: "Dialogue", tabTools: "Text tools", tabCaptions: "Captions", genDialog: "Generate Dialogue", generatingDialog: "Generating dialogue…",
        convert: "Convert dialect", undo: "Undo", translate: "Translate to English", useScript: "Use as script", add: "Save", fromAudio: "📁 Audio file", dictate: "🎤 Dictate", sayIt: "🎤 Say it", recordConv: "🎤 Record", stopRec: "⏹ Stop",
        capAdd: "＋ Add captions to timeline", capSave: "Save SRT", voiceConv: "🎤 Upload audio & convert", resize: "Drag to resize", nextToProject: "Next to project", chooseFolder: "Choose folder", needName: "Name & style required", pasteFirst: "Paste the key first" },
  ar: { getKey: "احصل على مفتاح مجاني ↗", pasteKey: "لصق المفتاح", paste: "لصق", clear: "مسح", clearList: "مسح القائمة",
        addDiac: "✨ إضافة التشكيل", undoDiac: "↺ إلغاء التشكيل", addingDiac: "✨ جارٍ التشكيل…", generate: "توليد الصوت", generating: "جارٍ التوليد…",
        addTimeline: "＋ إضافة إلى التايم لاين", adding: "جارٍ الإضافة…", reuse: "استخدم النص", newVoice: "+ صوت جديد", save: "حفظ", duplicate: "نسخة",
        cancel: "إلغاء", delete: "حذف", sure: "هل أنت متأكد؟ اضغط مرة أخرى", saveKey: "حفظ المفتاح", openVoices: "فتح ملف الأصوات", reload: "إعادة تحميل",
        back: "→ رجوع", lastTake: "آخر تسجيل", copy: "نسخ", copied: "✓ تم النسخ", myVoices: "أصواتي",
        tabVoice: "صوت", tabDialog: "حوار", tabTools: "أدوات النص", tabCaptions: "كابشن", genDialog: "توليد الحوار", generatingDialog: "جارٍ توليد الحوار…",
        convert: "تحويل اللهجة", undo: "تراجع", translate: "ترجمة للإنجليزي", useScript: "استخدامه نصًّا", add: "حفظ", fromAudio: "📁 ملف صوت", dictate: "🎤 إملاء صوتي", sayIt: "🎤 انطق الاسم", recordConv: "🎤 تسجيل", stopRec: "⏹ إيقاف",
        capAdd: "＋ إضافة الكابشن إلى التايم لاين", capSave: "حفظ ملف SRT", voiceConv: "🎤 رفع تسجيل وتحويله", resize: "اسحب لتغيير الحجم", nextToProject: "بجوار ملف المشروع", chooseFolder: "اختيار مجلد", needName: "اكتب الاسم والوصف", pasteFirst: "الصق المفتاح أولًا" },
};
let LANG = LS.get("uiLang", "en") === "ar" ? "ar" : "en";
function tr(k) { return (I18N[LANG] && I18N[LANG][k]) || I18N.en[k] || k; }
function applyLang() {
  document.querySelectorAll("[data-i18n]").forEach((e) => { e.textContent = tr(e.getAttribute("data-i18n")); });
  $("langEn").classList.toggle("sel", LANG === "en");
  $("langAr").classList.toggle("sel", LANG === "ar");
  setDiacBtn(); setBusy(busy);
  if (RESULT.voice && !$("resAdd").classList.contains("added")) $("resAdd").textContent = tr("addTimeline");
  if (RESULT.dialog && !$("dResAdd").classList.contains("added")) $("dResAdd").textContent = tr("addTimeline");
  renderHistory();
}
const ACCENTS = [
  { id: "blue", c: "#1473e6", h: "#2c8ae8" }, { id: "pink", c: "#d81b7f", h: "#ec2a92" }, { id: "purple", c: "#7a4fd6", h: "#8f66e8" },
  { id: "green", c: "#1e9e5a", h: "#27b86a" }, { id: "teal", c: "#0f9d9a", h: "#16b8b4" }, { id: "orange", c: "#e0751b", h: "#f08a33" }, { id: "red", c: "#d7373f", h: "#e5525a" },
];
function applyAccent(id) {
  const a = ACCENTS.find((x) => x.id === id) || ACCENTS[0];
  LS.set("accent", a.id);
  let st = $("accentStyle");
  if (!st) { st = document.createElement("style"); st.id = "accentStyle"; document.head.appendChild(st); }
  st.textContent =
    ".btn.primary, .genbtn, .chip.sel, .playbtn, .iconbtn.on, .opt.sel, .sfill, .backsm, .arrowbox { background-color: " + a.c + "; }\n" +
    ".backsm:hover { background-color: " + a.h + "; }\n.picklbl, .grplbl { border-right-color: " + a.c + "; }\n.chip.allchip { border-color: " + a.h + "; }\n" +
    ".btn.primary:hover, .genbtn:hover, .playbtn:hover, .iconbtn.on:hover { background-color: " + a.h + "; }\n" +
    ".opt.sel, .voicelist .vrow.sel, textarea.script:focus, .field:focus { border-color: " + a.c + "; }\n" +
    ".result { border-color: " + a.c + "; }\n.voicesum, .hdur { color: " + a.h + "; }\n" +
    ".chip.mine.sel { background-color: #7a4fd6; }\n" +
    ".seg .chip.sel, .dditem.sel, .genwrap .glow { background-color: " + a.c + "; }\n.dditem.sel:hover { background-color: " + a.h + "; }\n" +
    ".dd.open, .reccard { border-color: " + a.c + "; }\n.ddgrp { color: " + a.h + "; }\n" +
    ".genbtn:hover, .btn.primary:hover { box-shadow: 0 0 18px " + a.c + "; }";
  const box = $("swatches"); box.innerHTML = "";
  ACCENTS.forEach((x) => {
    const sw = el("div", "swatch" + (x.id === a.id ? " sel" : "")); sw.style.backgroundColor = x.c; sw.title = x.id;
    sw.addEventListener("click", () => applyAccent(x.id));
    box.appendChild(sw);
  });
}

let DATA = null;
let editingId = null;
let busy = false;
let diacBusy = false;
let diacUndo = null;
let lastResult = null;      // { path, file, name, dur }

/* ------------------------------------------------------------------ */
/* voice builder definitions                                           */
/* ------------------------------------------------------------------ */
const GENDERS = [{ id: "male", label: "ذكر" }, { id: "female", label: "أنثى" }];
const AGES = [
  { id: "adult", m: "بالغ", f: "بالغة" },
  { id: "child", m: "طفل", f: "طفلة" },
  { id: "elder", m: "كبير سن", f: "كبيرة سن" },
];
// group: gulf | arab | msa.  m/f/b/g = adult man/woman, boy, girl first names for the audio profile.
// group main = top row (Gulf + Egypt + MSA), arab = the collapsible list
const DIALECTS = [
  { id: "saudi", label: "سعودي", group: "main", en: "Saudi (Najdi)", nat: "Saudi", city: "Riyadh", color: "#1f9d8a", m: "Faisal", f: "Noura", b: "Yousef", g: "Lamar",
    accent: "Authentic Najdi Saudi Arabic from Riyadh, the way people really talk at home and with friends." },
  { id: "gulf", label: "إماراتي", group: "main", en: "Emirati", nat: "Emirati", city: "Dubai", color: "#2f7fd6", m: "Rashid", f: "Mariam", b: "Hamdan", g: "Shamma",
    accent: "Authentic Emirati Arabic from Dubai, relaxed and natural, with the Emirati melody." },
  { id: "egyptian", label: "مصري", group: "main", en: "Egyptian (Cairene)", nat: "Egyptian", city: "Cairo", color: "#d9822b", m: "Karim", f: "Salma", b: "Adam", g: "Farida",
    accent: "Authentic Cairene Egyptian Arabic, warm and street-real: ج as a hard g, ق as a glottal stop where Cairenes say it." },
  { id: "kuwaiti", label: "كويتي", group: "main", en: "Kuwaiti", nat: "Kuwaiti", city: "Kuwait City", color: "#3c6e91", m: "Bader", f: "Dana", b: "Salem", g: "Fajer",
    accent: "Authentic Kuwaiti Arabic: ج often pronounced as y (ي) and ك as ch (چ) where Kuwaitis say it, with the soft, sing-song Kuwaiti melody." },
  { id: "qatari", label: "قطري", group: "main", en: "Qatari", nat: "Qatari", city: "Doha", color: "#8a1538", m: "Jassim", f: "Al-Anoud", b: "Tamim", g: "Hessa",
    accent: "Authentic Qatari Arabic from Doha: ق often as g, ج often as y in everyday words, with the Qatari Gulf melody." },
  { id: "bahraini", label: "بحريني", group: "main", en: "Bahraini", nat: "Bahraini", city: "Manama", color: "#b8434f", m: "Ali", f: "Zahra", b: "Hussain", g: "Fatima",
    accent: "Authentic urban Bahraini Arabic from Manama, with its gentle, distinctive Bahraini intonation." },
  { id: "omani", label: "عماني", group: "main", en: "Omani", nat: "Omani", city: "Muscat", color: "#5a8f29", m: "Said", f: "Shaikha", b: "Azzan", g: "Maryam",
    accent: "Authentic Omani Arabic from Muscat, with the calm Omani rhythm and intonation; ق often as g." },
  { id: "msa", label: "فصحى", group: "main", en: "Modern Standard Arabic", nat: "Arab", city: "a pan-Arab production house", color: "#7b3fe4", m: "Tariq", f: "Layla", b: "Omar", g: "Jana",
    accent: "Flawless Modern Standard Arabic (Fusha) with classical pronunciation and correct case endings, spoken by a native speaker so it still sounds alive and human. No dialect." },
  { id: "yemeni", label: "يمني", group: "arab", en: "Yemeni (Sanaani)", nat: "Yemeni", city: "Sana'a", color: "#a0522d", m: "Abdullah", f: "Arwa", b: "Saleh", g: "Balqees",
    accent: "Authentic Sanaani Yemeni Arabic: ق as g, with the warm Yemeni melody." },
  { id: "iraqi", label: "عراقي", group: "arab", en: "Iraqi (Baghdadi)", nat: "Iraqi", city: "Baghdad", color: "#2e7d6b", m: "Mustafa", f: "Zainab", b: "Ali", g: "Rusul",
    accent: "Authentic Baghdadi Iraqi Arabic: ق as g, ك as ch (چ) in many words, with the deep, warm Iraqi melody." },
  { id: "sudanese", label: "سوداني", group: "arab", en: "Sudanese", nat: "Sudanese", city: "Khartoum", color: "#6d4c41", m: "Mohamed", f: "Rawan", b: "Ahmed", g: "Hiba",
    accent: "Authentic Khartoum Sudanese Arabic: ق as g, with the gentle, flowing Sudanese melody." },
  { id: "syrian", label: "سوري", group: "arab", en: "Syrian (Damascene)", nat: "Syrian", city: "Damascus", color: "#c0392b", m: "Omar", f: "Lina", b: "Karam", g: "Sham",
    accent: "Authentic Damascene Syrian Arabic: ق as a glottal stop, with the soft, musical Shami melody." },
  { id: "lebanese", label: "لبناني", group: "arab", en: "Lebanese (Beiruti)", nat: "Lebanese", city: "Beirut", color: "#2e8b57", m: "Elie", f: "Maya", b: "Charbel", g: "Yara",
    accent: "Authentic Beiruti Lebanese Arabic: ق as a glottal stop, light and melodic Lebanese intonation." },
  { id: "jordanian", label: "أردني", group: "arab", en: "Jordanian (Ammani)", nat: "Jordanian", city: "Amman", color: "#7d3c98", m: "Zaid", f: "Rania", b: "Hashem", g: "Salma",
    accent: "Authentic urban Ammani Jordanian Arabic, with the relaxed Jordanian melody." },
  { id: "palestinian", label: "فلسطيني", group: "arab", en: "Palestinian", nat: "Palestinian", city: "Jerusalem", color: "#117a65", m: "Khaled", f: "Reem", b: "Majd", g: "Leen",
    accent: "Authentic urban Palestinian Arabic from Jerusalem, with the warm Palestinian melody." },
  { id: "libyan", label: "ليبي", group: "arab", en: "Libyan", nat: "Libyan", city: "Tripoli", color: "#9c640c", m: "Muftah", f: "Hana", b: "Anas", g: "Malak",
    accent: "Authentic Libyan Arabic from Tripoli, with the Libyan rhythm and intonation." },
  { id: "tunisian", label: "تونسي", group: "arab", en: "Tunisian", nat: "Tunisian", city: "Tunis", color: "#cb4335", m: "Mehdi", f: "Amira", b: "Youssef", g: "Eya",
    accent: "Authentic Tunisian Arabic (Tounsi) from Tunis, with its quick Tunisian rhythm and French-tinged everyday flavour." },
  { id: "algerian", label: "جزائري", group: "arab", en: "Algerian", nat: "Algerian", city: "Algiers", color: "#1e8449", m: "Amine", f: "Lydia", b: "Rayan", g: "Ines",
    accent: "Authentic Algerian Arabic (Darja) from Algiers, with the Algerian rhythm and intonation." },
  { id: "moroccan", label: "مغربي", group: "arab", en: "Moroccan (Darija)", nat: "Moroccan", city: "Casablanca", color: "#b03a2e", m: "Hamza", f: "Salma", b: "Ilyas", g: "Hiba",
    accent: "Authentic Moroccan Darija from Casablanca, with its fast Moroccan rhythm and natural vowel reduction." },
  { id: "mauritanian", label: "موريتاني", group: "arab", en: "Mauritanian (Hassaniya)", nat: "Mauritanian", city: "Nouakchott", color: "#5d6d7e", m: "Sidi", f: "Mariem", b: "Ahmedou", g: "Khadijetou",
    accent: "Authentic Mauritanian Hassaniya Arabic from Nouakchott, with the Hassaniya melody." },
];
/** City / note shown beside each dialect in the dropdown. */
const DIAL_SUB = { saudi: "نجدي — الرياض", gulf: "دبي", egyptian: "القاهرة", msa: "لكل الدول", kuwaiti: "الكويت", qatari: "الدوحة", bahraini: "المنامة", omani: "مسقط",
  yemeni: "صنعاء", iraqi: "بغداد", sudanese: "الخرطوم", syrian: "دمشق", lebanese: "بيروت", jordanian: "عمّان", palestinian: "القدس", libyan: "طرابلس",
  tunisian: "تونس", algerian: "الجزائر", moroccan: "الدار البيضاء", mauritanian: "نواكشوط — حسّانية" };
const DIAL_GROUPS = [
  { title: "الأكثر استخدامًا", ids: ["saudi", "gulf", "egyptian", "msa"] },
  { title: "الخليج", ids: ["kuwaiti", "qatari", "bahraini", "omani"] },
  { title: "باقي الدول العربية", fold: true, ids: ["yemeni", "iraqi", "sudanese", "syrian", "lebanese", "jordanian", "palestinian", "libyan", "tunisian", "algerian", "moroccan", "mauritanian"] },
];
function dialectRead(d) {
  return d.id === "msa"
    ? "Read in Modern Standard Arabic exactly as written, following its diacritics."
    : "Read the Arabic in " + d.en + " dialect exactly as written, following its diacritics.";
}
function dialectAccent(d) {
  return d.id === "msa" ? d.accent + " No foreign accent." : d.accent + " Not formal news Arabic, not another country's dialect, no foreign accent.";
}
function dialectDiac(d) {
  return d.id === "msa"
    ? "Modern Standard Arabic (Fusha) with full, correct grammatical case endings (i'rab)"
    : d.en + " Arabic as spoken colloquially in " + d.city + " — use dialect vowels, not Fusha case endings";
}
const TONES = [
  { id: "ad", label: "إعلاني", temp: 0.7,
    scene: "A warm, dim recording booth in {city} late at night. {Who} leans in close to the microphone, script in one hand, coffee going cold. The producer just asked for one more take that feels honest and personal, like telling a close friend about something you truly love, not selling it.",
    style: "Sincere, warm and self-assured, with a real smile you can hear. Emotion rises naturally toward the payoff and lands with pride and warmth.",
    pace: "Conversational and unhurried. The first line breathes, the middle gathers energy, and the brand moment slows down just enough to land." },
  { id: "doc", label: "وثائقي", temp: 0.6,
    scene: "A wood-panelled narration booth in {city}. The film's footage plays on a monitor, and {who} speaks to it like telling someone a story that really matters, moved by what is on screen.",
    style: "Rich, grounded and deeply engaged, with gravity and wonder. Authoritative but human, never announcer-like.",
    pace: "Measured and cinematic, with real thinking pauses between ideas and a gentle build at the important lines." },
  { id: "story", label: "حكائي", temp: 0.7,
    scene: "A cosy room in {city} in the evening under a soft lamp. {Who} is telling a story to a small group of listeners sitting close, watching their faces react.",
    style: "Intimate, expressive and playful, full of colour, with small smiles, curiosity and gentle suspense.",
    pace: "Alive and varied: leaning in and slowing down for the suspense, speeding up with excitement, pausing before the surprise." },
  { id: "hype", label: "حماسي", temp: 0.7,
    scene: "A bright studio in {city}. The promo beat is still pumping in {his} headphones and {who} is standing up, moving with the music, grinning.",
    style: "Bursting with genuine excitement and energy, bold and punchy, like sharing amazing news with friends.",
    pace: "Quick and driving, punching the key words, with tiny breaths between phrases and every word still crystal clear." },
  { id: "calm", label: "هادي", temp: 0.6,
    scene: "A softly lit studio in {city}. {Who} is speaking to one listener who needs comfort and reassurance, sitting close and relaxed.",
    style: "Gentle, warm and soothing, deeply kind and patient, sincere and caring.",
    pace: "Patient and unhurried, with long soft breaths between thoughts and words that melt into each other." },
  // ---- special voices (shown in their own row) ----
  { id: "shout", label: "صراخ", special: true, temp: 0.75,
    scene: "A noisy street market in {city}. {Who} is shouting at the top of {his} lungs to be heard over the crowd, full of fire.",
    style: "Loud, raw, full-throated shouting with real intensity and strain in the throat, like genuinely yelling across a crowd. Not a calm voice that is just a bit louder: truly shouting, every phrase pushed hard.",
    pace: "Punchy bursts with sharp breaths between the shouted phrases." },
  { id: "whisper", label: "همس", special: true, temp: 0.6,
    scene: "Late at night in a dark room in {city}. {Who} leans right next to the listener's ear, sharing a secret nobody else may hear.",
    style: "A true whisper: breathy, airy and intimate with almost no voiced tone, soft consonants and the hiss of breath, so close you can hear the lips.",
    pace: "Slow, hushed and deliberate, with tiny pauses as if checking nobody is listening." },
  { id: "dala3", label: "غنج", special: true, temp: 0.75,
    scene: "A sunny afternoon in {city}. {Who} is playfully teasing a close friend to get what {he} wants, smiling the whole time.",
    style: "Sweet, cute and playful, sing-song and charming, stretching some vowels in a pampered, coquettish way, with a smile and a little giggle in the voice.",
    pace: "Bouncy and melodic, slowing down on the sweet words and speeding up when teasing." },
  { id: "chorus", label: "كورس", special: true, chorus: true, temp: 0.7,
    scene: "A recording studio in {city} during a music session. The singers stand together at the microphones, chanting the hook of the song in unison.",
    style: "Rhythmic group chant like the backing chorus of an Arabic pop or shaabi song: strong, confident and musical, every syllable on the beat, energetic and celebratory.",
    pace: "Steady musical rhythm, as if following a beat, with clear accents on the strong syllables." },
  { id: "horror", label: "رعب", special: true, temp: 0.7,
    scene: "An abandoned house in {city} at midnight. Only a candle is burning, and {who} speaks slowly from the shadows.",
    style: "Eerie, creepy and unsettling, low and gravelly, with a cold menacing calm and an occasional dark breathy laugh.",
    pace: "Very slow and drawn out, with long chilling pauses before the key words." },
  { id: "cartoon", label: "شخصية كرتونية", special: true, temp: 0.85,
    scene: "A colourful animation studio in {city}. {Who} is voicing a funny, over-the-top cartoon character for a kids' show.",
    style: "Exaggerated, bouncy and animated cartoon character voice, very expressive with big pitch jumps, funny and full of personality.",
    pace: "Lively and quick with comic timing, big pauses before the jokes." },
  { id: "news", label: "إخباري", temp: 0.5,
    scene: "A broadcast studio in {city}. {Who} sits at the news desk, the red tally light is on, and millions are listening.",
    style: "Clear, credible and composed, engaged with the story and with natural authority.",
    pace: "Steady and confident, with crisp phrase endings and short breaths between stories." },
];
/** One-line description beside each delivery in the "طابع الأداء" dropdown. */
const TONE_SUB = { ad: "إعلان تلفزيوني دافئ", doc: "سرد سينمائي", story: "قصة بإحساس", hype: "برومو سريع", calm: "ناعم ومريح", news: "مذيع أخبار",
  shout: "صوت مرتفع بانفعال حقيقي", whisper: "همس قريب من الأذن", dala3: "دلال ونبرة مرحة", chorus: "ثلاثة أصوات معًا", horror: "نبرة مخيفة وبطيئة", cartoon: "صوت كرتوني مبالغ فيه" };
const PERSONA = {
  male_adult: { name: (d) => d.m, desc: "A {nat} man in his early thirties", voice: "Young, warm, rich, medium-low voice, never old.", ctx: "A seasoned voice actor with years of TV and radio commercials, who still sounds like a real person talking, not a presenter.", his: "his" },
  female_adult: { name: (d) => d.f, desc: "A {nat} woman in her early thirties", voice: "Warm, elegant, confident and friendly voice.", ctx: "A seasoned voice actress with years of TV and radio commercials, who still sounds like a real person talking, not a presenter.", his: "her" },
  male_child: { name: (d) => d.b, desc: "A real {nat} boy, about nine years old", voice: "A genuine child's voice: light, bright, curious and playful, clearly a real child and never an adult imitating one.", ctx: "A natural, spontaneous kid reading a script for the first time, a little excited to be in a real studio.", his: "his" },
  female_child: { name: (d) => d.g, desc: "A real {nat} girl, about nine years old", voice: "A genuine child's voice: light, bright, sweet and playful, clearly a real child and never an adult imitating one.", ctx: "A natural, spontaneous kid reading a script for the first time, a little excited to be in a real studio.", his: "her" },
  male_elder: { name: (d) => "Abu " + d.m, desc: "A {nat} old man, about seventy-eight years old", elder: true,
    voice: "Unmistakably an elderly man's voice, never middle-aged: aged, gravelly and a little raspy, thinner and slightly breathy at the edges, with a soft natural tremble on longer vowels and a lower, weathered timbre. He sounds like a real grandfather.",
    ctx: "A grandfather sitting in his armchair, telling it with a lifetime of experience, warm and wise, a little tired but full of feeling.", his: "his" },
  female_elder: { name: (d) => "Umm " + d.m, desc: "A {nat} old woman, about seventy-eight years old", elder: true,
    voice: "Unmistakably an elderly woman's voice, never middle-aged: aged and slightly hoarse, thinner and a little breathy, with a gentle natural quaver on longer vowels and the soft crackle of old age. She sounds like a real grandmother.",
    ctx: "A grandmother sitting with her family, speaking with tenderness, a lifetime of warmth and a little tiredness in her voice.", his: "her" },
};
const DEFAULT_BUILDER_VOICES = {
  male_adult: "Daro", female_adult: "Nika",
  male_child: "Elio", female_child: "Lumi",
  male_elder: "Gero", female_elder: "Hali",
  male_adult_gulf: "Arlo", male_adult_egyptian: "Finn", male_adult_msa: "Cruz",
  female_adult_egyptian: "Cleo", female_adult_msa: "Enya",
};
const REALISM = "A real human performance recorded close on a studio condenser microphone. Soft natural breaths before phrases, tiny thinking micro-pauses, organic pitch movement, and emphasis that follows the meaning of each sentence, so every line sounds felt and truly meant. Phrases flow into each other like natural speech instead of evenly spaced words.";
const PREAMBLE = "Synthesize speech for the performance defined below. The profile, scene, performance notes and context are direction only. Do NOT speak them. Speak only the lines under the transcript header, exactly once, word for word, and then stop. Never repeat, continue, add, translate or improvise any words.";
const FIDELITY = "Speak the transcript exactly once, word for word, in the given order. Say nothing before it and nothing after it. Never repeat a line and never invent extra words, even if the dialect would normally phrase it differently.";
const READ_RULES = "Natural pauses at every '…' and at punctuation. Say any English words (like brand names) in clear natural English.";

let B = { gender: "male", age: "adult", dialect: "saudi", tone: "ad" };
let mineId = "";

function pick(list, id) { return list.find((x) => x.id === id) || list[0]; }
function ageLabel(a, g) { return g === "female" ? a.f : a.m; }
function builderVoiceName() {
  const bv = Object.assign({}, DEFAULT_BUILDER_VOICES, (DATA && DATA.builderVoices) || {});
  const k = B.gender + "_" + B.age;
  return bv[k + "_" + B.dialect] || bv[k] || (B.gender === "female" ? "Nika" : "Daro");
}
function builderDirection() {
  const d = pick(DIALECTS, B.dialect), t = pick(TONES, B.tone);
  const p = PERSONA[B.gender + "_" + B.age] || PERSONA.male_adult;
  const name = p.name(d);
  const fill = (s) => s.replace(/\{city\}/g, d.city).replace(/\{Who\}/g, name).replace(/\{who\}/g, name).replace(/\{his\}/g, p.his).replace(/\{he\}/g, p.his === "her" ? "she" : "he");
  return "# AUDIO PROFILE: " + name + "\n" + p.desc.replace("{nat}", d.nat) + ". " + p.voice + "\n\n" +
    "## THE SCENE\n" + fill(t.scene) + "\n\n" +
    "### PERFORMANCE\n" +
    "Style: " + t.style + "\n" +
    "Pace: " + t.pace + (p.elder ? " Overall a bit slower than a young speaker, with the unhurried rhythm and small pauses of old age." : "") + "\n" +
    "Accent: " + dialectAccent(d) + "\n" +
    "Realism: " + REALISM + "\n" +
    "Reading: " + dialectRead(d) + " " + READ_RULES + "\n" +
    "Script: " + FIDELITY + "\n\n" +
    "### CONTEXT\n" + p.ctx;
}
function customDirection(preset) {
  const s = (preset.style || "").trim();
  if (/^#\s*AUDIO PROFILE/im.test(s) || /^###\s*PERFORMANCE/im.test(s)) return s;
  return "# AUDIO PROFILE: " + (preset.name || "Voice") + "\n\n### PERFORMANCE\nStyle: " + s + "\nRealism: " + REALISM + "\nScript: " + FIDELITY;
}
/** Short delivery direction for Gemini 3.8+ (speechMetadata.style). The transcript must contain only spoken words. */
const TONE_SHORT = { ad: "warm, sincere TV-commercial read with a smile, building to the payoff", doc: "poised, cinematic documentary narration", story: "intimate, expressive storytelling",
  hype: "energetic, punchy promo read", calm: "gentle, soothing and slow", news: "clear, credible newsreader", shout: "loud, raw shouting", whisper: "a true breathy whisper",
  dala3: "sweet, playful, flirty sing-song", chorus: "rhythmic group chant on the beat", horror: "eerie, slow and menacing", cartoon: "exaggerated, bouncy cartoon character" };
const PERSONA_SHORT = { male_adult: "man in his early 30s, warm rich voice", female_adult: "woman in her early 30s, warm elegant voice", male_child: "9-year-old boy, a real child's voice",
  female_child: "9-year-old girl, a real child's voice", male_elder: "78-year-old man, aged gravelly voice with a slight tremble, slower", female_elder: "78-year-old woman, aged hoarse voice with a gentle quaver, slower" };
/** One short line of direction (Gemini 3.8 wants style short). */
function compactStyle(g, a, dId, tId) {
  const d = pick(DIALECTS, dId), t = TONE_SHORT[tId] || TONE_SHORT.ad;
  const who = (d.id === "msa" ? "Arab" : d.nat) + " " + (PERSONA_SHORT[g + "_" + a] || PERSONA_SHORT.male_adult);
  const acc = d.id === "msa" ? "Modern Standard Arabic (Fusha)" : d.en + " Arabic accent from " + d.city;
  return who + ". " + acc + ". " + t + ". Natural and human.";
}
function builderShortStyle() { return compactStyle(B.gender, B.age, B.dialect, B.tone); }
function _unusedLongStyle() {
  const d = pick(DIALECTS, B.dialect), t = pick(TONES, B.tone);
  const p = PERSONA[B.gender + "_" + B.age] || PERSONA.male_adult;
  return p.desc.replace("{nat}", d.nat) + ". " + p.voice + " Accent: " + d.accent + " " + t.style + " Pace: " + t.pace +
    (p.elder ? " Slower, unhurried rhythm of old age." : "") + " Natural human delivery with soft breaths. " + dialectRead(d) + " Say English words in natural English.";
}
/** Is this a Gemini TTS model that uses the 3.8+ schema (verbatim text + speechMetadata)? */
function isNewTts(model) {
  const m = /gemini-(\d+)(?:\.(\d+))?/.exec(model || "");
  if (!m) return true;
  return parseFloat(m[1] + "." + (m[2] || "0")) >= 3.8;
}
/** [sigh] / (laughs) style tags → the <angle bracket> tags Gemini 3.8 understands. */
function toVocalTags(text) { return text.replace(/\[([^\]\n]{1,30})\]/g, "<$1>"); }
function builderLabel() {
  const d = pick(DIALECTS, B.dialect), a = pick(AGES, B.age), t = pick(TONES, B.tone);
  const g = B.gender === "female" ? "أنثى" : "ذكر";
  return d.label + " • " + g + " " + ageLabel(a, B.gender) + " • " + t.label;
}
function currentVoice() {
  const mine = mineId && DATA.presets.find((p) => p.id === mineId);
  if (mine) {
    return { id: mine.id, name: mine.name, voice: mine.voice, temperature: mine.temperature, style: customDirection(mine), shortStyle: (mine.style || "").replace(/\s+/g, " ").slice(0, 220), color: colorFor(mine), dialect: B.dialect };
  }
  const t = pick(TONES, B.tone);
  return {
    id: [B.dialect, B.gender, B.age, B.tone].join("_"),
    name: builderLabel(), voice: builderVoiceName(), temperature: t.temp,
    style: builderDirection(), shortStyle: builderShortStyle(), color: pick(DIALECTS, B.dialect).color, dialect: B.dialect,
  };
}

/* ------------------------------------------------------------------ */
/* state / status                                                      */
/* ------------------------------------------------------------------ */
const PALETTE = ["#1473e6", "#7a4fd6", "#1f9d8a", "#d9822b", "#c2187a", "#a83279", "#5a8f29", "#b8434f", "#3c6e91"];
let edTemp = 0.7;
let edVoice = "Daro";

/* Status messages appear only in the tab that started the operation.
 * The tab is taken from the last click inside a view; while an operation is running ("busy")
 * it stays locked to that tab until the operation reports success or an error. */
let STATUS_VIEW = "viewMain", STATUS_LOCK = false;
function viewOf(node) {
  for (let n = node; n && n !== document.body; n = n.parentNode) { if (n.classList && n.classList.contains("view")) return n.id; }
  return "";
}
document.addEventListener("click", (e) => { if (STATUS_LOCK) return; const v = viewOf(e.target); if (v) STATUS_VIEW = v; }, true);
function setStatusView(v) { STATUS_VIEW = v; }
function statusBoxFor(view) {
  if (view === "viewMain") return $("status");
  const v = $(view);
  return (v && v.querySelector(".statusbox")) || $("status");
}
function status(msg, kind) {
  const box = statusBoxFor(STATUS_VIEW);
  STATUS_LOCK = kind === "busy" && !!msg;
  statusInto(box, msg, kind);
}
const BILLING_URL = "https://aistudio.google.com/billing";
function statusInto(s, msg, kind) {
  if (!s) return;
  if (!msg) { s.classList.add("hidden"); return; }
  s.innerHTML = "";
  if (kind === "err") s.appendChild(el("span", "warnicon", "⚠"));
  s.appendChild(el("span", "stext", msg));
  if (kind === "err" && /\(402\)/.test(msg)) {
    const b = el("div", "btn sm primary stbtn", "فتح صفحة الفوترة في Google AI Studio ↗");
    b.addEventListener("click", () => openUrl(BILLING_URL));
    s.appendChild(b);
  }
  s.className = "status" + (s.classList.contains("statusbox") || s.id !== "status" ? " statusbox" : "") + (kind ? " " + kind : "");
}
async function openUrl(u) {
  try { await uxp.shell.openExternal(u, "Dhad Voice"); }
  catch (e) { try { await uxp.shell.openExternal(u); } catch (e2) { status("تعذّر فتح المتصفح. افتح هذا الرابط يدويًا:\n" + u, "err"); } }
}
function show(view) {
  ["viewMain", "viewDialog", "viewTools", "viewCaptions", "viewVoices", "viewSettings"].forEach((v) => { if ($(v)) $(v).classList.toggle("hidden", v !== view); });
  document.querySelectorAll("#tabs .tab").forEach((t) => t.classList.toggle("sel", t.getAttribute("data-view") === view));
  if (!STATUS_LOCK) STATUS_VIEW = view;
  if (typeof closeDD === "function") closeDD();
  if (typeof onShowView === "function") onShowView(view);
  $("navSettings").classList.toggle("on", view === "viewSettings");
  $("navVoices").classList.toggle("on", view === "viewVoices");
  try { $("scroll").scrollTop = 0; } catch (e) {}
}
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function flash(btn, text, ms) {
  const old = btn.dataset.label || btn.textContent;
  btn.dataset.label = old; btn.textContent = text;
  setTimeout(() => { btn.textContent = btn.dataset.label; btn.dataset.label = ""; }, ms || 2500);
}

/* ------------------------------------------------------------------ */
/* voice picker UI                                                     */
/* ------------------------------------------------------------------ */
function saveBuilder() { LS.set("builder", JSON.stringify(B)); LS.set("mineId", mineId); }
function loadBuilder() {
  try {
    const s = JSON.parse(LS.get("builder", "{}"));
    if (GENDERS.some((x) => x.id === s.gender)) B.gender = s.gender;
    if (AGES.some((x) => x.id === s.age)) B.age = s.age;
    if (DIALECTS.some((x) => x.id === s.dialect)) B.dialect = s.dialect;
    if (TONES.some((x) => x.id === s.tone)) B.tone = s.tone;
  } catch (e) {}
  mineId = LS.get("mineId", "");
}
function setB(k, v) { B[k] = v; mineId = ""; saveBuilder(); renderPicker(); }
function renderChips(boxId, items, selId, onPick, extraCls) {
  const box = $(boxId); box.innerHTML = "";
  items.forEach((it) => {
    const c = el("div", "chip" + (extraCls ? " " + extraCls : "") + (it.id === selId ? " sel" : ""), it.label);
    c.addEventListener("click", () => onPick(it.id));
    box.appendChild(c);
  });
}
/* ---------- dropdown: closed = one row (label • value • note), open = grouped list with optional search ---------- */
let DD_OPEN = null;
function closeDD() { if (DD_OPEN) { DD_OPEN.classList.remove("open"); const a = DD_OPEN.querySelector(".ddhead .arrow"); if (a) a.textContent = "◀"; DD_OPEN = null; } }
document.addEventListener("click", (e) => {
  if (!DD_OPEN) return;
  let attached = false;
  for (let n = e.target; n; n = n.parentNode) { if (n === DD_OPEN) return; if (n === document.body) attached = true; }
  if (!attached) return;                       // the clicked row was re-rendered away (e.g. "show more")
  closeDD();
});
/** o = { label, value, sub, groups: [{ title, fold, items: [{ id, label, sub, find }] }], sel, onPick, search } */
function dropdown(hostId, o) {
  const host = $(hostId); if (!host) return;
  const isOpen = DD_OPEN === host;
  host.innerHTML = "";
  host.className = "dd" + (isOpen ? " open" : "");
  const head = el("div", "ddhead");
  head.appendChild(el("span", "ddlbl", o.label));
  head.appendChild(el("span", "spacer"));
  head.appendChild(el("span", "ddval", o.value || "—"));
  if (o.sub) head.appendChild(el("span", "ddsub", o.sub));
  const ab = el("span", "arrowbox"); ab.appendChild(el("span", "arrow", isOpen ? "▼" : "◀")); head.appendChild(ab);
  head.addEventListener("click", () => {
    if (DD_OPEN === host) { closeDD(); return; }
    closeDD(); DD_OPEN = host; host.classList.add("open"); ab.firstChild.textContent = "▼";
  });
  host.appendChild(head);
  const panel = el("div", "ddpanel");
  const list = el("div", "ddlist");
  let unfold = false;
  const fill = (q) => {
    list.innerHTML = "";
    q = (q || "").trim().toLowerCase();
    let any = false;
    o.groups.forEach((g) => {
      const items = g.items.filter((it) => !q || (it.label + " " + (it.sub || "") + " " + (it.find || "")).toLowerCase().indexOf(q) >= 0);
      if (!items.length) return;
      any = true;
      const folded = g.fold && !q && !unfold && !items.some((it) => it.id === o.sel);
      if (folded) {
        const t = el("div", "ddgrp ddfold", g.title + "  ▾");
        t.addEventListener("click", (e) => { e.stopPropagation(); unfold = true; fill(""); });
        list.appendChild(t);
        return;
      }
      if (g.title) list.appendChild(el("div", "ddgrp", g.title));
      items.forEach((it) => {
        const r = el("div", "dditem" + (it.id === o.sel ? " sel" : ""));
        r.appendChild(el("span", "ddilbl", it.label));
        r.appendChild(el("span", "spacer"));
        if (it.sub) r.appendChild(el("span", "ddisub", it.sub));
        r.addEventListener("click", () => { closeDD(); o.onPick(it.id); });
        list.appendChild(r);
      });
    });
    if (!any) list.appendChild(el("div", "ddempty", "لا توجد نتائج."));
  };
  if (o.search) {
    const s = document.createElement("input");
    s.type = "text"; s.className = "field ddsearch"; s.placeholder = o.search;
    s.addEventListener("input", () => fill(s.value));
    panel.appendChild(s);
  }
  panel.appendChild(list);
  host.appendChild(panel);
  fill("");
}
function dialectDropdown(hostId, selId, onPick, label) {
  const d = pick(DIALECTS, selId);
  dropdown(hostId, {
    label: label || "اللهجة", value: d.label, sub: DIAL_SUB[d.id], sel: d.id, onPick, search: "🔍 ابحث عن لهجة أو مدينة…",
    groups: DIAL_GROUPS.map((g) => ({ title: g.title, fold: g.fold, items: g.ids.map((id) => { const x = pick(DIALECTS, id); return { id, label: x.label, sub: DIAL_SUB[id], find: x.en + " " + x.city }; }) })),
  });
}
function toneDropdown(hostId, selId, onPick, withFx, label) {
  const t = pick(TONES, selId);
  const groups = [{ title: "الأداء", items: TONES.filter((x) => !x.special).map((x) => ({ id: x.id, label: x.label, sub: TONE_SUB[x.id] })) }];
  if (withFx) groups.push({ title: "مؤثرات خاصة (FX)", items: TONES.filter((x) => x.special).map((x) => ({ id: x.id, label: x.label, sub: TONE_SUB[x.id] })) });
  dropdown(hostId, { label: label || "طابع الأداء", value: t.label, sub: "", sel: t.id, onPick, groups });
}
function renderPicker() {
  if (mineId && !DATA.presets.some((p) => p.id === mineId)) mineId = "";
  const sel = (v) => (mineId ? "" : v);
  renderChips("chipsGender", GENDERS, sel(B.gender), (id) => setB("gender", id));
  renderChips("chipsAge", AGES.map((a) => ({ id: a.id, label: ageLabel(a, B.gender) })), sel(B.age), (id) => setB("age", id));
  dialectDropdown("ddDialect", B.dialect, (id) => setB("dialect", id));
  toneDropdown("ddTone", B.tone, (id) => setB("tone", id), true);
  $("myVoicesWrap").classList.toggle("hidden", !DATA.presets.length);
  renderChips("chipsMine", DATA.presets.map((p) => ({ id: p.id, label: p.name })), mineId, (id) => {
    mineId = mineId === id ? "" : id; saveBuilder(); renderPicker();
  }, "mine");
  const v = currentVoice();
  const vOpen = LS.get("voiceOpen", "1") === "1";
  $("voicePanel").classList.toggle("hidden", !vOpen);
  $("voiceArrow").textContent = vOpen ? "▼" : "◀";
  $("voiceSumHead").textContent = vOpen ? "" : v.name;
  $("voiceSummary").textContent = mineId
    ? "صوت خاص: " + v.name + " • صوت " + v.voice + " (التشكيل باللهجة: " + pick(DIALECTS, B.dialect).label + ")"
    : v.name + " • صوت " + v.voice;
}

/* ------------------------------------------------------------------ */
/* presets file (data folder)                                          */
/* ------------------------------------------------------------------ */
async function readDefaultPresets() {
  const pf = await lfs.getPluginFolder();
  const f = await pf.getEntry("presets.default.json");
  return JSON.parse(await f.read());
}
async function presetsFile(create) {
  const df = await lfs.getDataFolder();
  try { return await df.getEntry("presets.json"); }
  catch (e) {
    if (!create) return null;
    const def = await readDefaultPresets();
    const f = await df.createFile("presets.json", { overwrite: true });
    await f.write(JSON.stringify(def, null, 2));
    return f;
  }
}
async function loadPresets() {
  const def = await readDefaultPresets();
  try {
    const f = await presetsFile(true);
    DATA = JSON.parse(await f.read());
    if (!DATA || !Array.isArray(DATA.presets)) throw new Error("bad file");
  } catch (e) {
    DATA = def;
    status("كان في ملف الأصوات خلل، فتم تحميل الملف الأصلي.", "err");
  }
  let changed = false;
  if ((DATA.version || 1) < 3) {
    try {
      const df = await lfs.getDataFolder();
      const bk = await df.createFile("presets.v2.backup.json", { overwrite: true });
      await bk.write(JSON.stringify(DATA, null, 2));
    } catch (e) {}
    DATA.presets = DATA.presets.filter((p) => V2_BUILTIN_IDS.indexOf(p.id) < 0);
    DATA.version = def.version;
    changed = true;
  }
  if (!DATA.voices) { DATA.voices = def.voices; changed = true; }
  if (!DATA.model) { DATA.model = def.model || DEFAULT_TTS_MODEL; changed = true; }
  if (!DATA.textModel) { DATA.textModel = def.textModel || DEFAULT_TEXT_MODEL; changed = true; }
  if (!DATA.builderVoices && def.builderVoices) { DATA.builderVoices = def.builderVoices; changed = true; }
  if (changed) await savePresets();
  renderPicker();
  renderVoiceList();
  $("modelName").value = DATA.model;
  $("textModelName").value = DATA.textModel;
}
async function savePresets() {
  const df = await lfs.getDataFolder();
  const f = await df.createFile("presets.json", { overwrite: true });
  await f.write(JSON.stringify(DATA, null, 2));
}
function colorFor(p) { const i = DATA.presets.indexOf(p); return PALETTE[(i < 0 ? 0 : i) % PALETTE.length]; }
function initialFor(p) { const n = (p.name || "?").trim(); return n.charAt(0); }

/* ------------------------------------------------------------------ */
/* my voices + editor                                                  */
/* ------------------------------------------------------------------ */
function renderVoiceList() {
  const l = $("voiceList"); l.innerHTML = "";
  if (!DATA.presets.length) { l.appendChild(el("div", "hint", "لا توجد أصوات خاصة بعد. اضغط «صوت جديد».")); return; }
  DATA.presets.forEach((p) => {
    const c = el("div", "vrow" + (p.id === editingId ? " sel" : ""));
    const av = el("div", "avatar", initialFor(p)); av.style.backgroundColor = colorFor(p);
    const tx = el("div", "vtext");
    tx.appendChild(el("div", "vname", p.name));
    tx.appendChild(el("div", "vtag", p.tag || ("صوت " + p.voice)));
    c.appendChild(av); c.appendChild(tx);
    c.addEventListener("click", () => openEditor(p, false));
    l.appendChild(c);
  });
}
function renderVoiceChips() {
  const box = $("edVoiceChips"); box.innerHTML = "";
  const mk = (v, fem) => {
    const c = el("div", "chip" + (fem ? " f" : "") + (v === edVoice ? " sel" : ""), (fem ? "♀ " : "♂ ") + v);
    c.addEventListener("click", () => { edVoice = v; renderVoiceChips(); });
    box.appendChild(c);
  };
  (DATA.voices.male || []).forEach((v) => mk(v, false));
  (DATA.voices.female || []).forEach((v) => mk(v, true));
}
function setEdTemp(v) {
  edTemp = Math.max(0, Math.min(2, Math.round(v * 20) / 20));
  $("edTempShow").textContent = edTemp.toFixed(2); $("edTempVal").textContent = edTemp.toFixed(2);
}
function openEditor(p, isNew) {
  editingId = isNew ? null : p.id;
  $("edTitle").textContent = isNew ? "صوت جديد" : ("تعديل: " + p.name);
  $("edName").value = isNew ? (p && p.name ? p.name + " (نسخة)" : "") : p.name;
  $("edTag").value = p && p.tag ? p.tag : "";
  edVoice = (p && p.voice) || "Daro";
  setEdTemp(p && typeof p.temperature === "number" ? p.temperature : 0.7);
  $("edStyle").value = p && p.style ? p.style : "";
  renderVoiceChips();
  $("btnDelPreset").classList.toggle("hidden", isNew);
  $("btnDupPreset").classList.toggle("hidden", isNew);
  $("presetEditor").classList.remove("hidden");
  renderVoiceList();
}
function closeEditor() { $("presetEditor").classList.add("hidden"); editingId = null; renderVoiceList(); }
async function savePresetFromEditor() {
  const name = $("edName").value.trim();
  const style = $("edStyle").value.trim();
  const tag = $("edTag").value.trim();
  if (!name || !style) { flash($("btnSavePreset"), tr("needName")); return; }
  let id = editingId;
  if (id) {
    const p = DATA.presets.find((x) => x.id === id);
    Object.assign(p, { name, tag, style, voice: edVoice, temperature: edTemp });
  } else {
    id = "custom_" + Date.now();
    DATA.presets.push({ id, name, tag, voice: edVoice, temperature: edTemp, style });
  }
  await savePresets();
  mineId = id; saveBuilder();
  closeEditor(); renderPicker();
  show("viewMain"); status("تم حفظ الصوت: " + name, "ok");
}
function newPresetFromBuilder() {
  const v = currentVoice();
  openEditor({ name: "", tag: mineId ? "" : v.name, voice: v.voice, temperature: v.temperature, style: v.style }, true);
}

/* ------------------------------------------------------------------ */
/* API key                                                             */
/* ------------------------------------------------------------------ */
async function getKey() {
  try {
    const v = await uxp.storage.secureStorage.getItem("gemini_key");
    if (v) {
      if (typeof v === "string") return v;
      let s = ""; const b = new Uint8Array(v); for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
      if (s) return s;
    }
  } catch (e) {}
  return LS.get("gemini_key_fallback", "");
}
async function setKey(k) {
  let ok = false;
  try { await uxp.storage.secureStorage.setItem("gemini_key", k); ok = true; LS.del("gemini_key_fallback"); } catch (e) {}
  if (!ok) LS.set("gemini_key_fallback", k);
}
async function renderKeyUI() {
  const k = await getKey();
  $("keyState").textContent = k ? ("✓ المفتاح محفوظ (…" + k.slice(-4) + ")") : "لا يوجد مفتاح بعد. اتبع الخطوات أدناه.";
  const b = $("keyBadge");
  b.textContent = "●";
  b.title = k ? "جاهز للتوليد" : "محتاج مفتاح API";
  b.className = "keydot " + (k ? "ok" : "warn");
  $("keyHint").classList.toggle("hidden", !!k);
  $("keyCheck").classList.toggle("hidden", !k);
}
async function openKeyPage() {
  try { await uxp.shell.openExternal(KEY_URL, "لإنشاء مفتاح Gemini مجاني"); }
  catch (e) {
    try { await uxp.shell.openExternal(KEY_URL); }
    catch (e2) { status("تعذّر فتح المتصفح. افتح هذا الرابط يدويًا:\n" + KEY_URL, "err"); }
  }
}

/* ------------------------------------------------------------------ */
/* audio helpers                                                       */
/* ------------------------------------------------------------------ */
function b64ToBytes(b64) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const lookup = new Uint8Array(256);
  for (let i = 0; i < chars.length; i++) lookup[chars.charCodeAt(i)] = i;
  lookup["-".charCodeAt(0)] = 62; lookup["_".charCodeAt(0)] = 63;
  b64 = b64.replace(/[^A-Za-z0-9+/\-_]/g, "");
  const len = b64.length;
  const outLen = Math.floor(len * 3 / 4);
  const out = new Uint8Array(outLen);
  let p = 0;
  for (let i = 0; i < len; i += 4) {
    const e1 = lookup[b64.charCodeAt(i)], e2 = lookup[b64.charCodeAt(i + 1)];
    const e3 = i + 2 < len ? lookup[b64.charCodeAt(i + 2)] : 0, e4 = i + 3 < len ? lookup[b64.charCodeAt(i + 3)] : 0;
    if (p < outLen) out[p++] = (e1 << 2) | (e2 >> 4);
    if (i + 2 < len && p < outLen) out[p++] = ((e2 & 15) << 4) | (e3 >> 2);
    if (i + 3 < len && p < outLen) out[p++] = ((e3 & 3) << 6) | e4;
  }
  return out.subarray(0, p);
}
function pcmToWav(pcm, rate, channels, bits) {
  const blockAlign = channels * bits / 8;
  const buf = new ArrayBuffer(44 + pcm.length);
  const v = new DataView(buf);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); v.setUint32(4, 36 + pcm.length, true); w(8, "WAVE");
  w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, channels, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * blockAlign, true); v.setUint16(32, blockAlign, true); v.setUint16(34, bits, true);
  w(36, "data"); v.setUint32(40, pcm.length, true);
  new Uint8Array(buf, 44).set(pcm);
  return buf;
}

/**
 * Gemini may answer with a whole WAV file, or append a "C2PA" (content credentials) chunk after the samples.
 * Played as PCM, those bytes are a loud ~150 ms burst at the end of the take. Returns only the samples.
 */
function audioSamples(b, rate) {
  const dv = new DataView(b.buffer, b.byteOffset, b.length);
  const tag = (o) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
  let pcm = b;
  if (b.length > 44 && tag(0) === "RIFF" && tag(8) === "WAVE") {
    for (let o = 12; o + 8 <= b.length;) {
      const id = tag(o), size = dv.getUint32(o + 4, true);
      if (id === "fmt ") rate = dv.getUint32(o + 12, true) || rate;
      if (id === "data") { pcm = b.subarray(o + 8, size ? Math.min(b.length, o + 8 + size) : b.length); break; }
      o += 8 + size + (size & 1);
    }
  }
  // the same chunk glued to raw PCM (or to a WAV with an open-ended data size): it must run exactly to the end
  const pv = new DataView(pcm.buffer, pcm.byteOffset, pcm.length);
  for (let o = pcm.length - 8; o >= 0; o--) {
    if (pcm[o] !== 67 || pcm[o + 1] !== 50 || pcm[o + 2] !== 80 || pcm[o + 3] !== 65) continue;
    const rest = pcm.length - (o + 8 + pv.getUint32(o + 4, true));
    if (rest === 0 || rest === -1 || rest === 1) { pcm = pcm.subarray(0, o); break; }
  }
  return { pcm: pcm.subarray(0, pcm.length & ~1), rate };
}

/**
 * Removes the start/end glitches of Gemini TTS output (16-bit mono PCM, little-endian):
 *  1. drop the first 10 ms (where a click usually sits)
 *  2. split the audio into "islands" of sound separated by >= 80 ms of quiet
 *  3. drop edge islands that are glitches, not speech: very short clicks, clipped
 *     full-scale bursts, or loud noise-like bursts
 *  4. trim clipped windows stuck to the very start/end of the speech
 *  5. trim leading/trailing silence, keeping a short breath / natural tail
 *  6. high-pass at 60 Hz (removes DC offset & rumble), fade in / fade out, pad with silence
 * leadMs = silence before the first word (a quarter second by default, so the take never starts abruptly)
 */
const LEAD_MS = 250;
function cleanAudio(pcmBytes, rate, leadMs) {
  const n = pcmBytes.length >> 1;
  const x = new Float32Array(n);
  const dv = new DataView(pcmBytes.buffer, pcmBytes.byteOffset, n * 2);
  for (let i = 0; i < n; i++) x[i] = dv.getInt16(i * 2, true);

  const ms = (v) => Math.round(rate * v / 1000);
  const base = Math.min(ms(10), n);
  if (n - base < ms(80)) return pcmBytes;

  const win = ms(10);
  const nw = Math.floor((n - base) / win);
  const rms = new Float32Array(nw), mean = new Float32Array(nw), clip = new Uint16Array(nw), zc = new Uint16Array(nw);
  for (let w = 0; w < nw; w++) {
    const o = base + w * win;
    let m = 0; for (let i = 0; i < win; i++) m += x[o + i]; m /= win;
    let acc = 0, c = 0, z = 0, prev = x[o] - m;
    for (let i = 0; i < win; i++) {
      const s = x[o + i] - m; acc += s * s;
      if (Math.abs(x[o + i]) >= 30000) c++;
      if ((s >= 0) !== (prev >= 0)) z++;
      prev = s;
    }
    rms[w] = Math.sqrt(acc / win); mean[w] = m; clip[w] = c; zc[w] = z;
  }
  const sorted = Array.from(rms).sort((a, b) => a - b);
  const ref = sorted[Math.floor(sorted.length * 0.9)] || 0;
  const thr = Math.max(ref * 0.05, 120);

  const GAP = 8;
  const isl = [];
  for (let w = 0; w < nw; w++) {
    if (rms[w] < thr) continue;
    const last = isl[isl.length - 1];
    if (last && w - last.b <= GAP) last.b = w; else isl.push({ a: w, b: w });
  }
  const median = (arr) => { if (!arr.length) return 0; const s = arr.slice().sort((p, q) => p - q); return s[s.length >> 1]; };
  function glitch(k) {
    const g = isl[k], len = g.b - g.a + 1;
    if (len <= 3) return true;
    if (len > 40) return false;
    let c = 0, z = 0, r = 0;
    for (let w = g.a; w <= g.b; w++) { c += clip[w]; z += zc[w]; r += rms[w]; }
    const clipFrac = c / (len * win), zcr = z / (len * win / rate), avg = r / len;
    const rest = [];
    isl.forEach((o, j) => { if (j !== k) for (let w = o.a; w <= o.b; w++) rest.push(rms[w]); });
    const restMed = median(rest);
    if (clipFrac > 0.02 || (zcr > 4500 && avg > restMed * 2)) return true;
    // tail / head debris after a real pause: clicks, digital noise, a breathy blip or a stray syllable fragment
    const nb = k === isl.length - 1 ? isl[k - 1] : (k === 0 ? isl[1] : null);
    const gap = nb ? (k === 0 ? nb.a - g.b : g.a - nb.b) : 0;
    if (nb && gap >= 15 && len <= 25 && (avg < restMed * 0.5 || zcr > 3500)) return true;
    if (nb && k === isl.length - 1 && gap >= 60 && len <= 60) return true;
    return false;
  }
  let lo = 0, hi = isl.length - 1;
  let leftWall = base, rightWall = n;
  while (hi > lo && glitch(hi)) { rightWall = base + isl[hi].a * win; hi--; }
  while (hi > lo && glitch(lo)) { leftWall = base + (isl[lo].b + 1) * win; lo++; }
  if (hi === lo && isl.length && isl[lo].b - isl[lo].a + 1 <= 3) { hi = -1; }

  let start = base, end = n;
  if (hi >= lo && hi >= 0) {
    // clipped windows glued to the start/end of the speech (a burst with no gap before it)
    let a = isl[lo].a, b = isl[hi].b;
    let k = 0;
    while (b > a && k < 30 && clip[b] > win * 0.05) { b--; k++; }
    if (k) rightWall = Math.min(rightWall, base + (b + 1) * win);
    k = 0;
    while (a < b && k < 30 && clip[a] > win * 0.05) { a++; k++; }
    if (k) leftWall = Math.max(leftWall, base + a * win);
    const sStart = base + a * win, sEnd = base + (b + 1) * win;
    start = Math.max(leftWall > base ? leftWall + ms(10) : base, sStart - ms(60));
    end = Math.min(rightWall - ms(10), sEnd + ms(180));
    if (end - start < ms(50)) { start = sStart; end = Math.min(n, sEnd); }
  }

  const quiet = [];
  for (let w = 0; w < nw; w++) if (rms[w] < thr) quiet.push(mean[w]);
  let dc = median(quiet);
  if (!quiet.length) { let s = 0; for (let i = start; i < end; i++) s += x[i]; dc = s / Math.max(1, end - start); }
  const w0 = 2 * Math.PI * 60 / rate, cw = Math.cos(w0), al = Math.sin(w0) / (2 * Math.SQRT1_2);
  const a0 = 1 + al, b0 = (1 + cw) / 2 / a0, b1 = -(1 + cw) / a0, b2 = b0, a1 = -2 * cw / a0, a2 = (1 - al) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;

  const len = end - start;
  const fadeIn = Math.min(ms(15), len >> 2);
  const fadeOut = Math.min(ms(90), len >> 2);
  const pad = ms(30), lead = ms(leadMs === undefined ? LEAD_MS : leadMs);
  const out = new Uint8Array((lead + len + pad) * 2);
  const ov = new DataView(out.buffer);
  for (let i = 0; i < len; i++) {
    const xi = x[start + i] - dc;
    const y = b0 * xi + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = xi; y2 = y1; y1 = y;
    let s = y;
    if (i < fadeIn) s *= 0.5 - 0.5 * Math.cos(Math.PI * i / fadeIn);
    const fromEnd = len - 1 - i;
    if (fromEnd < fadeOut) s *= 0.5 - 0.5 * Math.cos(Math.PI * fromEnd / fadeOut);
    ov.setInt16((lead + i) * 2, Math.max(-32768, Math.min(32767, Math.round(s))), true);
  }
  return out;
}

/* ---- little celebration when a voice is ready ---- */
function celebrate(wrapId, btnId, checkId) {
  const wrap = $(wrapId || "genWrap"), btn = $(btnId || "btnGenerate");
  // flash green twice
  [0, 260, 520, 780].forEach((t, i) => setTimeout(() => btn.classList.toggle("okflash", i % 2 === 0), t));
  setTimeout(() => btn.classList.remove("okflash"), 1050);
  // ✓ next to the section title for 5 s
  const ck = $(checkId || "genCheck");
  if (ck) { ck.classList.remove("hidden"); clearTimeout(celebrate.t); celebrate.t = setTimeout(() => ck.classList.add("hidden"), 5000); }
  // tiny confetti burst
  const colors = ["#4fc88a", "#ffd43b", "#ff6b9a", "#6fb1ff", "#b28bff", "#ffffff"];
  const w = wrap.clientWidth || 300, parts = [];
  for (let i = 0; i < 16; i++) {
    const c = el("div", "confetti");
    c.style.backgroundColor = colors[i % colors.length];
    const x = w / 2 + (Math.random() - 0.5) * 60, y = 14;
    c.style.left = x + "px"; c.style.top = y + "px";
    wrap.appendChild(c);
    const ang = Math.random() * Math.PI * 2, sp = 0.8 + Math.random() * 1.6;
    parts.push({ c, x, y, vx: Math.cos(ang) * sp * 2.2, vy: Math.sin(ang) * sp - 1.6, life: 0 });
  }
  const iv = setInterval(() => {
    let alive = 0;
    parts.forEach((p) => {
      p.life += 1; if (p.life > 32) { if (p.c.parentNode) p.c.parentNode.removeChild(p.c); return; }
      alive++;
      p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.vx *= 0.95;
      p.c.style.left = Math.round(p.x) + "px"; p.c.style.top = Math.round(p.y) + "px";
      p.c.style.opacity = String(Math.max(0, 1 - p.life / 32));
    });
    if (!alive) clearInterval(iv);
  }, 20);
}

/** Chorus: mix several mono takes (already cleaned) into a wide stereo track. */
function mixChorus(takes, rate) {
  const pans = [[1, 1], [1, 0.45], [0.45, 1], [0.8, 0.6], [0.6, 0.8]];   // [left gain, right gain]
  const delays = [0, 0.018, 0.031, 0.024, 0.012];
  const views = takes.map((t) => { const n = t.length >> 1; const dv = new DataView(t.buffer, t.byteOffset, n * 2); return { n, dv }; });
  let len = 0;
  views.forEach((v, i) => { len = Math.max(len, v.n + Math.round(delays[i % delays.length] * rate)); });
  const L = new Float32Array(len), Rr = new Float32Array(len);
  views.forEach((v, i) => {
    const off = Math.round(delays[i % delays.length] * rate), pg = pans[i % pans.length], g = i === 0 ? 0.9 : 0.75;
    for (let k = 0; k < v.n; k++) { const s = v.dv.getInt16(k * 2, true) * g; L[k + off] += s * pg[0]; Rr[k + off] += s * pg[1]; }
  });
  let peak = 1; for (let k = 0; k < len; k++) peak = Math.max(peak, Math.abs(L[k]), Math.abs(Rr[k]));
  const norm = peak > 29000 ? 29000 / peak : 1;
  const out = new Uint8Array(len * 4), ov = new DataView(out.buffer);
  for (let k = 0; k < len; k++) {
    ov.setInt16(k * 4, Math.max(-32768, Math.min(32767, Math.round(L[k] * norm))), true);
    ov.setInt16(k * 4 + 2, Math.max(-32768, Math.min(32767, Math.round(Rr[k] * norm))), true);
  }
  return out;
}
function chorusVoices(main, gender) {
  const pool = ((DATA && DATA.voices && DATA.voices[gender]) || []).filter((v) => v !== main);
  return [main].concat(pool.slice(0, 2));
}

function stamp() {
  const d = new Date(); const z = (n) => (n < 10 ? "0" : "") + n;
  return d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + "_" + z(d.getHours()) + z(d.getMinutes()) + z(d.getSeconds()) + String(d.getMilliseconds()).padStart(3, "0");
}
function fmtDur(sec) { sec = Math.max(0, sec || 0); const m = Math.floor(sec / 60), s = Math.floor(sec % 60); return m + ":" + (s < 10 ? "0" : "") + s; }

/* ------------------------------------------------------------------ */
/* output folder                                                       */
/* ------------------------------------------------------------------ */
async function activeProject() {
  if (!ppro) return null;
  try { return await ppro.Project.getActiveProject(); } catch (e) { return null; }
}
function pathToFileUrl(p) {          // for lfs.getEntryWithUrl (same form as v2.0)
  let s = p.replace(/\\/g, "/");
  if (!s.startsWith("/")) s = "/" + s;
  return "file:" + s;
}
function mediaUrl(p) {               // for the <video> element
  let s = p.replace(/\\/g, "/");
  if (!s.startsWith("/")) s = "/" + s;
  return "file://" + encodeURI(s).replace(/#/g, "%23");
}
async function ensureSub(folder, name) {
  try { const e = await folder.getEntry(name); if (e.isFolder) return e; } catch (e) {}
  return await folder.createFolder(name);
}
async function outputFolder() {
  const tok = LS.get("outFolderToken", "");
  if (outMode() === "folder" && tok) {
    try { return await lfs.getEntryForPersistentToken(tok); } catch (e) { LS.set("outMode", "project"); }
  }
  const proj = await activeProject();
  if (proj && proj.path) {
    try {
      const dir = proj.path.replace(/[\\/][^\\/]*$/, "");
      const dirEntry = await lfs.getEntryWithUrl(pathToFileUrl(dir));
      return await ensureSub(dirEntry, OUT_DIR);
    } catch (e) {}
  }
  const df = await lfs.getDataFolder();
  return await ensureSub(df, OUT_DIR);
}
function outMode() { return LS.get("outMode", "project") === "folder" ? "folder" : "project"; }
async function renderFolderLbl() {
  const mode = outMode();
  $("optProject").classList.toggle("sel", mode === "project");
  $("optFolder").classList.toggle("sel", mode === "folder");
  let folderPath = "";
  const tok = LS.get("outFolderToken", "");
  if (tok) { try { folderPath = (await lfs.getEntryForPersistentToken(tok)).nativePath; } catch (e) {} }
  $("optFolderSub").textContent = folderPath ? folderPath.replace(/^.*[\\/]/, "") : "";
  $("optProjectSub").textContent = OUT_DIR;
  let where = "";
  if (mode === "folder" && folderPath) where = folderPath;
  else {
    const proj = await activeProject();
    if (proj && proj.path) where = proj.path.replace(/[\\/][^\\/]*$/, "") + (proj.path.indexOf("\\") >= 0 ? "\\" : "/") + OUT_DIR;
    else where = "احفظ المشروع أولًا؛ تُحفظ الملفات حاليًا في مجلد الإضافة (" + OUT_DIR + ")";
  }
  $("outFolderLbl").textContent = "📁 " + where;
}

/* ------------------------------------------------------------------ */
/* Gemini                                                              */
/* ------------------------------------------------------------------ */
function arabicError(code, msg, what) {
  msg = msg || "";
  what = what || "الموديل";
  if (code === 400 && /API key/i.test(msg)) return "المفتاح غير صحيح. راجع مفتاح API في الإعدادات.";
  if (code === 400) return "رُفض الطلب (400): " + msg.slice(0, 160);
  if (code === 401 || code === 403) return "المفتاح غير مصرّح له باستخدام " + what + " (" + code + "). قد يتطلب ذلك حسابًا مدفوعًا.";
  if (code === 404) return what + " غير متاح في حسابك (404). غيّر اسمه من الإعدادات ← متقدم.";
  if (code === 402) return "نفد الرصيد المدفوع مسبقًا في حساب Google AI Studio (402). هذه ليست مشكلة في الإضافة: اشحن الرصيد من صفحة الفوترة ثم أعد المحاولة.";
  if (code === 429) return "نفدت الحصة المجانية مؤقتًا (429). انتظر دقيقة ثم أعد المحاولة، أو ربما انتهى الحد اليومي.";
  if (code === 503) return "خوادم Google مشغولة حاليًا (503) وتمت المحاولة عدة مرات. انتظر دقيقة ثم أعد المحاولة.";
  if (code >= 500) return "يواجه خادم Google مشكلة حاليًا (" + code + ") وتمت المحاولة عدة مرات. أعد المحاولة بعد قليل.";
  return "حدث خطأ (" + code + "): " + msg.slice(0, 160);
}
class ApiError extends Error { constructor(msg, code) { super(msg); this.code = code; } }
/** One Gemini call with automatic retries for 5xx / network errors (the preview models get overloaded). */
function withTimeout(promise, ms) {
  return new Promise((res, rej) => {
    const t = setTimeout(() => rej(new ApiError("تأخر الخادم في الرد.", -1)), ms);
    promise.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); });
  });
}
async function gemini(model, body, key, what, onRetry, opts) {
  opts = opts || {};
  const tries = opts.tries || 4, timeout = opts.timeout || 180000;
  let lastErr = null;
  for (let attempt = 0; attempt < tries; attempt++) {
    if (attempt) { if (onRetry) onRetry(attempt, tries); await sleep(1200 * Math.pow(2, attempt - 1)); }
    let res, txt;
    try {
      res = await withTimeout(fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify(body),
      }), timeout);
      txt = await withTimeout(res.text(), timeout);
    } catch (e) {
      lastErr = e && e.code === -1 ? e : new ApiError("لا يوجد اتصال بالإنترنت أو الخادم لا يستجيب.", 0);
      if (opts.noRetryOnTimeout && e && e.code === -1) throw lastErr;
      continue;
    }
    let json = null; try { json = JSON.parse(txt); } catch (e) {}
    if (!res.ok) {
      const m = json && json.error ? json.error.message : txt;
      lastErr = new ApiError(arabicError(res.status, m, what), res.status);
      if (res.status >= 500) continue;
      throw lastErr;
    }
    const cand = ((json || {}).candidates || [])[0] || {};
    return { parts: (cand.content && cand.content.parts) || [], finishReason: cand.finishReason || "" };
  }
  throw lastErr;
}
function buildPrompt(direction, text) {
  return PREAMBLE + "\n\n" + direction + "\n\n#### TRANSCRIPT\n" + text;
}
function spokenWords(text) { const t = text.replace(/\[[^\]]*\]/g, " ").trim(); return t ? t.split(/\s+/).length : 0; }
/** True when the audio is far longer than the script could take → the model repeated or improvised. */
function tooLong(text, dur) { const exp = spokenWords(text) / 2.0; return dur > Math.max(exp * 2.2 + 2, exp + 7); }
async function tts(v, text, key) {
  const model = (DATA.model || DEFAULT_TTS_MODEL).trim();
  const spoken = v.rawText ? text : applyLexicon(text);
  // Gemini 3.8+: the text is spoken verbatim, so the direction goes in speechMetadata.style (old models: one prompt).
  const parts = v.parts || (isNewTts(model)
    ? [{ text: toVocalTags(spoken), speechMetadata: { style: v.shortStyle || "" } }]
    : [{ text: buildPrompt(v.style, spoken) }]);
  const body = {
    contents: [{ role: "user", parts }],
    generationConfig: {
      temperature: v.temperature,
      responseModalities: ["AUDIO"],
      speechConfig: v.speechConfig || { voiceConfig: { prebuiltVoiceConfig: { voiceName: v.voice } } },
    },
  };
  const onRetry = (n, tot) => status("الخادم مشغول، جارٍ إعادة المحاولة (" + (n + 1) + "/" + tot + ")…", "busy");
  // If the server rejects the request shape (400 invalid argument), step down: shorter style → no style. Remember what works.
  const ladder = [body];
  if (isNewTts(model)) {
    const mk = (styleMode, newVoice, keepTemp) => {
      const x = JSON.parse(JSON.stringify(body));
      x.contents[0].parts.forEach((p) => {
        if (!p.speechMetadata) return;
        if (styleMode === "short" && p.speechMetadata.style) p.speechMetadata.style = p.speechMetadata.style.split(". ").slice(0, 2).join(". ").slice(0, 120);
        if (styleMode === "none") { if (p.speechMetadata.speaker) p.speechMetadata = { speaker: p.speechMetadata.speaker }; else delete p.speechMetadata; }
      });
      if (!keepTemp) delete x.generationConfig.temperature;
      if (newVoice) {   // newer docs: voiceConfig.voice instead of prebuiltVoiceConfig.voiceName
        const sc = x.generationConfig.speechConfig;
        const conv = (vc) => (vc && vc.prebuiltVoiceConfig ? { voice: vc.prebuiltVoiceConfig.voiceName } : vc);
        if (sc.voiceConfig) sc.voiceConfig = conv(sc.voiceConfig);
        if (sc.multiSpeakerVoiceConfig) sc.multiSpeakerVoiceConfig.speakerVoiceConfigs.forEach((v) => { v.voiceConfig = conv(v.voiceConfig); });
      }
      return x;
    };
    ladder.push(mk("full", true, true), mk("full", true, false), mk("short", false, true), mk("short", true, false), mk("none", false, true), mk("none", true, false));
  }
  if (Date.now() - (parseInt(LS.get("ttsLevelTs", "0"), 10) || 0) > 12 * 3600 * 1000) LS.set("ttsLevel", "0");   // retry the full request twice a day
  let start = Math.min(parseInt(LS.get("ttsLevel", "0"), 10) || 0, ladder.length - 1);
  let chunks = [], rate = 24000, finishReason = "";
  for (let lvl = start; lvl < ladder.length; lvl++) {
    let bad = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      let r;
      try { r = await gemini(model, ladder[lvl], key, "موديل الصوت", onRetry); }
      catch (e) { if (e.code === 400 && /invalid argument|style|speech_?metadata/i.test(e.message || "") && lvl + 1 < ladder.length) { bad = e; break; } throw e; }
      finishReason = r.finishReason;
      chunks = [];
      const seen = {};
      r.parts.forEach((p) => {
        if (!(p.inlineData && p.inlineData.data)) return;
        const d = p.inlineData.data, sig = d.length + ":" + d.slice(0, 64) + d.slice(-64);
        if (seen[sig]) return;
        seen[sig] = 1;
        const m = /rate=(\d+)/.exec(p.inlineData.mimeType || "");
        const a = audioSamples(b64ToBytes(d), m ? parseInt(m[1], 10) : rate);
        if (a.pcm.length) { chunks.push(a.pcm); rate = a.rate; }
      });
      if (chunks.length) break;
      await sleep(1000 * (attempt + 1));
    }
    if (chunks.length) { if (String(lvl) !== LS.get("ttsLevel", "0")) { LS.set("ttsLevel", String(lvl)); LS.set("ttsLevelTs", String(Date.now())); } break; }
    if (!bad) break;
  }
  if (!chunks.length) throw new Error("لم يُرجع النموذج صوتًا " + (finishReason ? "(" + finishReason + ")" : "") + ". أعد المحاولة أو اختصر النص.");
  let total = 0; chunks.forEach((c) => (total += c.length));
  const pcm = new Uint8Array(total); let o = 0; chunks.forEach((c) => { pcm.set(c, o); o += c.length; });
  return { pcm, rate };
}

/* ------------------------------------------------------------------ */
/* Add Diacritics (tashkeel)                                           */
/* ------------------------------------------------------------------ */
const HARAKAT = /[ً-ْٰـ]/g;
function baseLetters(s) { return s.replace(HARAKAT, "").replace(/\s+/g, ""); }
function diacPrompt(dialectId) {
  const d = pick(DIALECTS, dialectId);
  return "You are an expert Arabic diacritizer. Add full, accurate diacritics (tashkeel: fatha, damma, kasra, sukun, shadda, tanween) " +
    "to the user's Arabic voice-over script so a text-to-speech voice pronounces it correctly in " + dialectDiac(d) + ".\n" +
    "Rules:\n- Only ADD diacritics. Keep every word, letter, punctuation mark, '…', number, emoji and line break exactly as given.\n" +
    "- Do not translate, correct, rephrase, add or remove any word.\n- Leave English / Latin words and [bracketed tags] untouched.\n" +
    "- If a letter already has a diacritic, keep it unless it is clearly wrong for this dialect.\n" +
    "- Output ONLY the diacritized script, with no quotes, notes or explanations.";
}
function setDiacBtn() {
  const b = $("btnTashkeel");
  b.classList.toggle("busy", diacBusy);
  b.textContent = diacBusy ? tr("addingDiac") : (diacUndo !== null ? tr("undoDiac") : tr("addDiac"));
}
async function addDiacritics() {
  if (diacBusy) return;
  const ta = $("scriptText");
  if (diacUndo !== null) {
    ta.value = diacUndo; diacUndo = null; setDiacBtn(); updateTextMeta();
    status("أُعيد النص كما كان.", "ok");
    return;
  }
  const text = ta.value;
  if (!text.trim()) { status("اكتب النص أولًا.", "err"); return; }
  if (!/[؀-ۿ]/.test(text)) { status("لا يوجد نص عربي لتشكيله.", "err"); return; }
  const key = await getKey();
  if (!key) { status("يلزم مفتاح Gemini API أولًا.", "err"); return; }
  const dialect = B.dialect;
  diacBusy = true; setDiacBtn();
  try { ta.readOnly = true; } catch (e) {}
  status("جارٍ تشكيل النص باللهجة " + pick(DIALECTS, dialect).label + "…", "busy");
  // Diacritics must be quick: thinking off, ~25 s per try, 2 tries, then the lite model.
  const mkBody = (noThink) => {
    const b = {
      systemInstruction: { parts: [{ text: diacPrompt(dialect) }] },
      contents: [{ role: "user", parts: [{ text }] }],
      generationConfig: { temperature: 0.2, maxOutputTokens: Math.min(8192, 200 + text.length * 6) },
    };
    if (noThink) b.generationConfig.thinkingConfig = { thinkingBudget: 0 };
    return b;
  };
  const models = [(DATA.textModel || DEFAULT_TEXT_MODEL).trim()].concat(TEXT_MODEL_FALLBACKS.filter((m) => m !== (DATA.textModel || "").trim()));
  const t0 = Date.now();
  const clock = setInterval(() => { if (diacBusy) status("جارٍ تشكيل النص باللهجة " + pick(DIALECTS, dialect).label + "… " + Math.round((Date.now() - t0) / 1000) + " ث", "busy"); }, 1000);
  try {
    let r = null, err = null;
    for (const model of models) {
      try {
        try {
          r = await gemini(model, mkBody(true), key, "موديل التشكيل", null, { tries: 2, timeout: 25000 });
        } catch (e) {
          if (e.code === 400 && !/API key/i.test(e.message || "")) r = await gemini(model, mkBody(false), key, "موديل التشكيل", null, { tries: 2, timeout: 25000 });
          else throw e;
        }
        break;
      } catch (e) {
        err = e;
        if (!(e.code >= 500 || e.code === 404 || e.code === 0 || e.code === -1)) throw e;   // next model only for server / model / timeout errors
      }
    }
    if (!r) throw (err && err.code === -1 ? new Error("استغرق التشكيل وقتًا أطول من اللازم ولم يستجب الخادم. أعد المحاولة بعد قليل.") : err);
    let out = r.parts.filter((p) => typeof p.text === "string" && !p.thought).map((p) => p.text).join("").trim();
    out = out.replace(/^```[a-z]*\n?|\n?```$/gi, "").trim();
    if (!out) throw new Error("لم يُرجع نموذج التشكيل نصًّا " + (r.finishReason ? "(" + r.finishReason + ")" : "") + ". أعد المحاولة.");
    diacUndo = text;
    ta.value = out;
    updateTextMeta();
    if (baseLetters(text) !== baseLetters(out)) status("✓ تم التشكيل، لكن النموذج غيّر بعض الحروف أو الكلمات. راجع النص أو اضغط «إلغاء التشكيل».", "err");
    else status("✓ تم تشكيل النص. للتراجع اضغط «إلغاء التشكيل».", "ok");
  } catch (e) {
    status(e.message || String(e), "err");
  } finally {
    clearInterval(clock);
    try { ta.readOnly = false; } catch (e) {}
    diacBusy = false; setDiacBtn();
  }
}

/* ------------------------------------------------------------------ */
/* in-panel player                                                     */
/* ------------------------------------------------------------------ */
/* Audio plays INSIDE the panel, never in an external app.
   Backend 1 — "web": a hidden <webview> running player.html (real browser engine → WAV + seeking work
               on Windows). The WAV bytes are sent to it as base64 over the UXP message bridge.
   Backend 2 — "video": the UXP <video> element (UXP 9.1+), trying several local-URL forms.
   The first backend that actually plays is remembered.                                            */
const P = { path: "", ui: null, timer: null, dur: 0, backend: LS.get("playBackend", ""), loading: false,
            v: null, vmode: LS.get("playMode", ""), web: { el: null, ready: false, failed: false, st: { cur: 0, dur: 0, paused: true }, waiters: [] } };
const PLAY_MODES = ["temp", "file1", "file3", "raw"];
function bytesToB64(u8) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "", i = 0;
  for (; i + 2 < u8.length; i += 3) {
    const n = (u8[i] << 16) | (u8[i + 1] << 8) | u8[i + 2];
    out += chars[(n >> 18) & 63] + chars[(n >> 12) & 63] + chars[(n >> 6) & 63] + chars[n & 63];
  }
  if (i < u8.length) {
    const n = (u8[i] << 16) | ((i + 1 < u8.length ? u8[i + 1] : 0) << 8);
    out += chars[(n >> 18) & 63] + chars[(n >> 12) & 63] + (i + 1 < u8.length ? chars[(n >> 6) & 63] : "=") + "=";
  }
  return out;
}
function plainFileUrl(p) { let s = p.replace(/\\/g, "/"); if (!s.startsWith("/")) s = "/" + s; return "file:" + s; }
async function readFileBytes(path) {
  const src = await lfs.getEntryWithUrl(plainFileUrl(path));
  const data = await src.read({ format: formats.binary });
  return new Uint8Array(data);
}

/* ---- web backend ---- */
function webEl() {
  const W = P.web;
  if (W.el || W.failed) return W.el;
  try {
    const w = document.createElement("webview");
    w.className = "webplayer";
    w.setAttribute("src", "plugin:/player.html");
    w.addEventListener("loaderror", () => { W.failed = true; });
    document.body.appendChild(w);
    W.el = w;
  } catch (e) { W.failed = true; }
  return W.el;
}
window.addEventListener("message", (e) => {
  let m = e.data;
  if (typeof m === "string") { try { m = JSON.parse(m); } catch (x) { return; } }
  if (!m || !m.ev) return;
  const W = P.web;
  if (m.ev === "ready") { W.ready = true; }
  if (typeof m.cur === "number") W.st = { cur: m.cur, dur: m.dur || W.st.dur, paused: !!m.paused };
  const ws = W.waiters.slice(); W.waiters = [];
  ws.forEach((fn) => fn(m));
  if (P.backend === "web" && P.ui) {
    if (m.ev === "ended") { W.st.paused = true; W.st.cur = W.st.dur; setPlayIcon(false); stopTimer(); }
    tick();
  }
});
function webWait(pred, ms) {
  return new Promise((res) => {
    const W = P.web;
    let done = false;
    const fn = (m) => { if (done) return; if (pred(m)) { done = true; res(m); } else W.waiters.push(fn); };
    W.waiters.push(fn);
    setTimeout(() => { if (!done) { done = true; res(null); } }, ms);
  });
}
function webPost(o) { try { P.web.el.postMessage(JSON.stringify(o)); return true; } catch (e) { return false; } }
async function webReady() {
  const W = P.web;
  if (!webEl()) return false;
  if (W.ready) return true;
  for (let i = 0; i < 8 && !W.ready && !W.failed; i++) {
    webPost({ cmd: "ping" });
    await webWait((m) => m.ev === "ready", 500);
  }
  return W.ready;
}
async function webLoadPlay(path) {
  if (!(await webReady())) return false;
  let bytes;
  try { bytes = await readFileBytes(path); } catch (e) { return false; }
  const id = "p" + Date.now();
  const wait = webWait((m) => m.id === id && (m.ev === "playing" || m.ev === "error"), 5000);
  if (!webPost({ cmd: "load", id, b64: bytesToB64(bytes), mime: "audio/wav" })) return false;
  const m = await wait;
  return !!(m && m.ev === "playing");
}

/* ---- video backend ---- */
function videoEl() {
  if (P.v) return P.v;
  const v = document.createElement("video");
  v.setAttribute("preload", "auto");
  v.style.position = "absolute"; v.style.width = "1px"; v.style.height = "1px"; v.style.left = "0px"; v.style.bottom = "0px";
  document.body.appendChild(v);
  v.addEventListener("ended", () => { if (P.backend === "video") { setPlayIcon(false); stopTimer(); tick(); } });
  P.v = v;
  return v;
}
async function tempCopy(path) {
  const name = "play_" + path.replace(/^.*[\\/]/, "");
  const tmp = await lfs.getTemporaryFolder();
  try { await tmp.getEntry(name); return "plugin-temp:/" + name; } catch (e) {}
  const data = await readFileBytes(path);
  const f = await tmp.createFile(name, { overwrite: true });
  await f.write(data.buffer, { format: formats.binary });
  return "plugin-temp:/" + name;
}
async function urlFor(mode, path) {
  if (mode === "temp") return await tempCopy(path);
  if (mode === "file1") return plainFileUrl(path);
  if (mode === "file3") return mediaUrl(path);
  return path;
}
async function videoTry(v, url) {
  try { v.pause(); } catch (e) {}
  v.src = url;
  try { v.load(); } catch (e) {}
  try { await v.play(); } catch (e) { return false; }
  const t0 = Date.now();
  while (Date.now() - t0 < 1500) {
    await sleep(100);
    if ((v.currentTime || 0) > 0.04) return true;
    if (v.error) return false;
  }
  try { v.pause(); } catch (e) {}
  return false;
}
async function videoLoadPlay(path) {
  const v = videoEl();
  const modes = P.vmode ? [P.vmode].concat(PLAY_MODES.filter((m) => m !== P.vmode)) : PLAY_MODES.slice();
  for (const m of modes) {
    let url = "";
    try { url = await urlFor(m, path); } catch (e) { continue; }
    if (P.path !== path) return false;
    if (await videoTry(v, url)) { if (P.vmode !== m) { P.vmode = m; LS.set("playMode", m); } return true; }
  }
  return false;
}

/* ---- shared UI ---- */
function setPlayIcon(playing) { if (P.ui && P.ui.btn) P.ui.btn.textContent = playing ? "❚❚" : "▶"; }
function pState() {
  if (P.backend === "web") { const s = P.web.st; return { cur: s.cur || 0, dur: s.dur || P.dur, paused: s.paused }; }
  const v = P.v;
  if (!v) return { cur: 0, dur: P.dur, paused: true };
  return { cur: v.currentTime || 0, dur: (isFinite(v.duration) && v.duration > 0) ? v.duration : P.dur, paused: v.paused };
}
function tick() {
  if (!P.ui) return;
  const s = pState();
  const r = s.dur ? Math.max(0, Math.min(1, s.cur / s.dur)) : 0;
  P.ui.fill.style.width = Math.round(r * 1000) / 10 + "%";
  P.ui.knob.style.left = Math.round(r * 1000) / 10 + "%";
  P.ui.cur.textContent = fmtDur(s.cur);
  P.ui.durEl.textContent = fmtDur(s.dur);
}
function stopTimer() { if (P.timer) { clearInterval(P.timer); P.timer = null; } }
function startTimer() { stopTimer(); P.timer = setInterval(tick, 100); }
function hostInfo() {
  try { return "Premiere " + uxp.host.version + " • UXP " + String((uxp.versions && uxp.versions.uxp) || "?").replace(/^uxp-/, "").split("-")[0]; }
  catch (e) { return ""; }
}
function pPause() {
  if (P.backend === "web") { webPost({ cmd: "pause" }); P.web.st.paused = true; }
  else if (P.v) { try { P.v.pause(); } catch (e) {} }
}
async function pResume() {
  if (P.backend === "web") {
    const s = P.web.st;
    if (s.dur && s.cur >= s.dur - 0.05) webPost({ cmd: "seek", t: 0 });
    const w = webWait((m) => m.ev === "playing" || m.ev === "error", 3000);
    webPost({ cmd: "play" });
    const m = await w; return !!(m && m.ev === "playing");
  }
  const v = P.v;
  try { if (v.ended || (v.currentTime || 0) >= pState().dur - 0.05) v.currentTime = 0; await v.play(); return true; } catch (e) { return false; }
}
function pSeek(t) {
  if (P.backend === "web") { webPost({ cmd: "seek", t }); P.web.st.cur = t; }
  else if (P.v) { try { P.v.currentTime = t; } catch (e) {} }
  tick();
}
function bindSeek(ui) {
  if (ui.bound) return;
  ui.bound = true;
  ui.bar.addEventListener("click", (ev) => {
    if (P.ui !== ui || !P.path) return;
    const rect = ui.bar.getBoundingClientRect();
    const r = Math.max(0, Math.min(1, (ev.clientX - rect.left) / Math.max(1, rect.width)));
    pSeek(r * pState().dur);
  });
}
async function togglePlay(path, ui, dur) {
  if (P.loading) return;
  bindSeek(ui);
  if (P.path === path && P.ui === ui && P.backend) {
    if (pState().paused) { if (await pResume()) { setPlayIcon(true); startTimer(); } }
    else { pPause(); setPlayIcon(false); stopTimer(); tick(); }
    return;
  }
  pPause();
  if (P.ui) { setPlayIcon(false); if (P.ui.row) P.ui.row.classList.remove("playing"); if (P.ui.seekBox) P.ui.seekBox.classList.add("hidden"); }
  stopTimer();
  P.path = path; P.ui = ui; P.dur = dur || 0;
  P.web.st = { cur: 0, dur: dur || 0, paused: true };
  if (ui.row) ui.row.classList.add("playing");
  if (ui.seekBox) ui.seekBox.classList.remove("hidden");
  tick();
  P.loading = true; ui.btn.textContent = "…";
  let ok = false;
  try {
    const order = P.backend === "video" ? ["video", "web"] : ["web", "video"];
    for (const b of order) {
      P.backend = b;
      ok = b === "web" ? await webLoadPlay(path) : await videoLoadPlay(path);
      if (P.path !== path) return;
      if (ok) { LS.set("playBackend", b); break; }
    }
  } finally { P.loading = false; }
  if (ok) { setPlayIcon(true); startTimer(); return; }
  P.backend = ""; P.path = "";
  setPlayIcon(false);
  status("تعذّر تشغيل الصوت داخل اللوحة (" + hostInfo() + "). الملف سليم ومحفوظ في " + OUT_DIR + ".\nأرسل هذا السطر إلى المطوّر لإصلاحه.", "err");
}
function resultUI(p) {
  p = p || "res";
  return { isCard: true, btn: $(p + "Play"), bar: $(p + "Bar"), fill: $(p + "Fill"), knob: $(p + "Knob"), cur: $(p + "Cur"), durEl: $(p + "Dur") };
}
let RES_UI = null, DRES_UI = null;

/* ------------------------------------------------------------------ */
/* Premiere: import + Add to Timeline                                  */
/* ------------------------------------------------------------------ */
async function findItemByName(folderItem, names) {
  let items = [];
  try { items = await folderItem.getItems(); } catch (e) { return null; }
  for (const it of items) { if (names.indexOf(it.name) >= 0) return it; }
  return null;
}
async function importItem(proj, nativePath, fileName) {
  const root = await proj.getRootItem();
  const names = [fileName, fileName.replace(/\.wav$/i, "")];
  let item = await findItemByName(root, names);
  if (item) return item;
  await proj.importFiles([nativePath], true, root, false);
  for (let i = 0; i < 15 && !item; i++) {
    item = await findItemByName(root, names);
    if (!item) await sleep(300);
  }
  return item;
}
function secs(t) {
  if (t === null || t === undefined) return 0;
  if (typeof t === "number") return t;
  if (typeof t.seconds === "number") return t.seconds;
  if (typeof t.ticks === "string" || typeof t.ticks === "number") return Number(t.ticks) / 254016000000;
  return 0;
}
async function audioTrackCount(seq) { try { return await seq.getAudioTrackCount(); } catch (e) { return -1; } }
async function videoTrackCount(seq) { try { return await seq.getVideoTrackCount(); } catch (e) { return -1; } }
function clipType() {
  try { if (ppro.Constants && ppro.Constants.TrackItemType && ppro.Constants.TrackItemType.CLIP !== undefined) return ppro.Constants.TrackItemType.CLIP; } catch (e) {}
  return 1;
}
async function trackItemsOf(track) {
  if (!track) return null;
  const items = await track.getTrackItems(clipType(), false);
  return items || [];
}
async function trackFree(seq, i, t0, t1) {
  try {
    const items = await trackItemsOf(await seq.getAudioTrack(i));
    if (items === null) return null;
    for (const it of items) {
      const s = secs(await it.getStartTime()), e = secs(await it.getEndTime());
      if (s < t1 - 0.001 && e > t0 + 0.001) return false;
    }
    return true;
  } catch (e) { return null; }
}
/** Start times of every clip on every track — used to make sure an insert didn't shift anything. */
async function snapshot(seq) {
  const snap = [];
  const grab = async (getter, count, tag) => {
    for (let i = 0; i < count; i++) {
      try {
        const items = await trackItemsOf(await getter(i));
        for (const it of items || []) snap.push(tag + i + ":" + secs(await it.getStartTime()).toFixed(3));
      } catch (e) {}
    }
  };
  await grab((i) => seq.getAudioTrack(i), Math.max(0, await audioTrackCount(seq)), "A");
  await grab((i) => seq.getVideoTrack(i), Math.max(0, await videoTrackCount(seq)), "V");
  return snap.sort().join("|");
}
async function findPlaced(seq, names, t0) {
  const n = await audioTrackCount(seq);
  for (let i = n - 1; i >= 0; i--) {
    try {
      const items = await trackItemsOf(await seq.getAudioTrack(i));
      for (const it of items || []) {
        let nm = ""; try { nm = await it.getName(); } catch (e) {}
        const s = secs(await it.getStartTime());
        if (names.indexOf(nm) >= 0 && Math.abs(s - t0) < 0.05) return i;
      }
    } catch (e) {}
  }
  return -1;
}
function runAction(proj, makeAction) {
  let done = false, err = null;
  proj.lockedAccess(() => {
    try {
      done = proj.executeTransaction((compound) => { compound.addAction(makeAction()); }, "Add Dhad VO");
    } catch (e) { err = e; }
  });
  if (err) throw err;
  return done !== false;
}
async function addToTimeline(nativePath, fileName, dur, mode) {
  if (!ppro) return { ok: false, msg: "واجهة بريمير البرمجية غير متاحة. اسحب الملف يدويًا من مجلد " + OUT_DIR + "." };
  const proj = await activeProject();
  if (!proj) return { ok: false, msg: "لا يوجد مشروع مفتوح في بريمير." };
  const item = await importItem(proj, nativePath, fileName);
  if (!item) return { ok: false, msg: "✓ تم الاستيراد، لكن تعذّر العثور عليه في المشروع. اسحبه يدويًا." };
  if (mode === "import") return { ok: true, msg: "✓ تم استيراد الملف إلى المشروع (Project panel)." };
  const seq = await proj.getActiveSequence();
  if (!seq) return { ok: false, msg: "✓ تم الاستيراد، لكن لا يوجد تسلسل (Sequence) مفتوح. افتح تسلسلًا ثم اضغط «إضافة إلى التايم لاين» مرة أخرى." };

  const names = [fileName, fileName.replace(/\.wav$/i, "")];
  const errors = [];
  try {
    const time = await seq.getPlayerPosition();
    const t0 = secs(time), t1 = t0 + (dur || 1);
    const editor = ppro.SequenceEditor.getEditor(seq);
    // Adobe's sample passes the ProjectItem from getItems() directly; ClipProjectItem gave "Invalid parameter".
    const clips = [item];
    try { const c = ppro.ClipProjectItem.cast(item); if (c && c !== item) clips.push(c); } catch (e) {}
    const times = [time];
    try { if (ppro.TickTime && ppro.TickTime.createWithSeconds) times.push(ppro.TickTime.createWithSeconds(t0)); } catch (e) {}
    const attempt = (label, make) => {
      for (const c of clips) for (const tm of times) {
        try { if (runAction(proj, () => make(c, tm))) return true; }
        catch (e) { errors.push(label + ": " + (e.message || e)); }
      }
      return false;
    };
    const before = await audioTrackCount(seq);

    // 1) NEW audio track below all others: insert with index = track count creates the track (Premiere API docs).
    if (before >= 0 && mode !== "empty") {
      const snapBefore = await snapshot(seq);
      const ok = attempt("insert", (c, tm) => editor.createInsertProjectItemAction(c, tm, 0, before, true));
      if (ok) {
        await sleep(200);
        const after = await audioTrackCount(seq);
        const where = await findPlaced(seq, names, t0);
        if (where >= 0 || after > before) {
          const track = (where >= 0 ? where : after - 1) + 1;
          const snapAfter = await snapshot(seq);
          const shifted = snapBefore.split("|").filter((x) => x && snapAfter.indexOf(x) < 0).length > 0;
          return { ok: true, track, t0, msg: "أُضيف على تراك صوت جديد A" + track + " أسفل كل التراكات، عند مؤشر التشغيل ✓" +
            (shifted ? "\n⚠ يبدو أن كليبات أخرى تحرّكت؛ إن حدث ذلك اضغط Ctrl+Z." : "") };
        }
      }
    }

    // 2) fallback: the lowest audio track that is empty at the playhead (overwrite never touches other clips there)
    const n = await audioTrackCount(seq);
    const order = []; for (let i = 0; i < n; i++) order.push(i);
    if (mode !== "empty") order.reverse();
    for (const i of order) {
      if ((await trackFree(seq, i, t0, t1)) !== true) continue;
      const ok = attempt("overwrite A" + (i + 1), (c, tm) => editor.createOverwriteItemAction(c, tm, 0, i));
      if (ok) return { ok: true, track: i + 1, t0, msg: (mode === "empty" ? "أُضيف في أول مكان فارغ على A" + (i + 1) + " عند مؤشر التشغيل ✓" : "تعذّر إنشاء تراك جديد، فأُضيف على A" + (i + 1) + " (آخر تراك فارغ عند مؤشر التشغيل) ✓") };
    }
    if (mode === "empty" && n >= 0) {
      const ok = attempt("insert", (c, tm) => editor.createInsertProjectItemAction(c, tm, 0, n, true));
      if (ok) return { ok: true, track: n + 1, t0, msg: "لم يوجد مكان فارغ، فأُضيف على تراك صوت جديد A" + (n + 1) + " ✓" };
    }
    return { ok: false, msg: "✓ تم الاستيراد، لكن تعذّر إنشاء تراك جديد ولا يوجد تراك صوت فارغ عند مؤشر التشغيل. أضف تراك صوت (Add Track) ثم أعد المحاولة." +
      (errors.length ? "\n(" + errors.slice(0, 4).join(" • ").slice(0, 220) + ")" : "") };
  } catch (e) {
    return { ok: false, msg: "✓ تم الاستيراد، لكن تعذّرت إضافته إلى التايم لاين (" + (e.message || e) + ")؛ اسحبه يدويًا." };
  }
}

/* ------------------------------------------------------------------ */
/* history                                                             */
/* ------------------------------------------------------------------ */
/* Two separate record lists: "voice" (Voice tab) and "dialog" (Dialogue tab). Each has its own result card.
   The take shown in the result card is NOT repeated in the list below it. */
const HL = {
  voice: { key: "history", box: "history", arrow: "histArrow", count: "histCount", openKey: "histOpen", card: "resultCard", reuse: "scriptText", p: "res" },
  dialog: { key: "dlgHistory", box: "dlgHistory", arrow: "dlgHistArrow", count: "dlgHistCount", openKey: "dlgHistOpen", card: "dlgResultCard", reuse: "dlgText", p: "dRes" },
};
const RESULT = { voice: null, dialog: null };
function getHistory(kind) { try { return JSON.parse(LS.get(HL[kind || "voice"].key, "[]")); } catch (e) { return []; } }
function setHistory(h, kind) { LS.set(HL[kind || "voice"].key, JSON.stringify(h.slice(0, 12))); }
function seekUI(row) {
  const box = el("div", "seek hidden"); box.setAttribute("dir", "ltr");
  const cur = el("span", "stime", "0:00");
  const bar = el("div", "sbar"); bar.appendChild(el("div", "strack"));
  const fill = el("div", "sfill"); const knob = el("div", "sknob");
  bar.appendChild(fill); bar.appendChild(knob);
  const durEl = el("span", "stime", "0:00");
  box.appendChild(cur); box.appendChild(bar); box.appendChild(durEl);
  return { seekBox: box, bar, fill, knob, cur, durEl, row };
}
async function doAdd(btn, path, file, dur) {
  const old = btn.textContent;
  btn.textContent = tr("adding");
  status("جارٍ الإضافة إلى التايم لاين…", "busy");
  const res = await addToTimeline(path, file, dur);
  if (res.ok) [lastResult, RESULT.voice, RESULT.dialog].forEach((r) => { if (r && r.path === path) r.placedAt = res.t0; });
  status(res.msg, res.ok ? "ok" : "err");
  btn.textContent = res.ok ? ("✓ A" + res.track) : old;
  btn.classList.toggle("added", !!res.ok);
  if (res.ok) setTimeout(() => { btn.textContent = old; btn.classList.remove("added"); }, 4000);
}
function fmtWhen(it) {
  if (!it.ts) return it.when || "";
  const d = new Date(it.ts);
  let h = d.getHours(); const m = d.getMinutes();
  const pm = h >= 12; h = h % 12; if (h === 0) h = 12;
  const ampm = LANG === "ar" ? (pm ? "م" : "ص") : (pm ? "PM" : "AM");
  return d.getDate() + "/" + (d.getMonth() + 1) + "/" + d.getFullYear() + "  " + h + ":" + (m < 10 ? "0" : "") + m + " " + ampm;
}
let histOpen = LS.get("histOpen", "0") === "1";
function renderHistory(kind) {
  if (!kind) { renderHistory("voice"); if ($(HL.dialog.box)) renderHistory("dialog"); return; }
  const c = HL[kind];
  const box = $(c.box); if (!box) return;
  const open = LS.get(c.openKey, "0") === "1";
  const all = getHistory(kind);
  const cardOn = $(c.card) && !$(c.card).classList.contains("hidden") && RESULT[kind];
  const h = cardOn ? all.filter((it) => it.path !== RESULT[kind].path) : all;   // never show the card's take twice
  box.innerHTML = "";
  $(c.arrow).textContent = open ? "▼" : "◀";
  $(c.count).textContent = h.length ? "(" + h.length + ")" : "";
  if (!all.length) { box.appendChild(el("div", "empty", "ستظهر التسجيلات هنا بعد أول توليد")); return; }
  const list = open ? h : (cardOn ? [] : h.slice(0, 1));
  list.forEach((it, idx) => {
    const latest = !cardOn && idx === 0;
    const d = el("div", "hitem" + (latest ? " latest" : ""));
    if (latest) d.appendChild(el("div", "latestbadge", tr("lastTake")));
    const hd = el("div", "hhead");
    const dot = el("div", "hdot"); dot.style.backgroundColor = it.color || "#1473e6";
    hd.appendChild(dot);
    hd.appendChild(el("div", "hname", it.preset));
    hd.appendChild(el("div", "hdur", fmtDur(it.dur)));
    hd.appendChild(el("div", "spacer"));
    hd.appendChild(el("div", "mini", fmtWhen(it)));
    const t = el("div", "htext", it.text.slice(0, 110) + (it.text.length > 110 ? "…" : ""));
    const r = el("div", "hact");
    const pb = el("div", "playbtn small", "▶"); pb.title = "Play";
    const ui = seekUI(d); ui.btn = pb;
    pb.addEventListener("click", () => togglePlay(it.path, ui, it.dur));
    r.appendChild(pb);
    const reuse = el("div", "btn sm", tr("reuse"));
    reuse.addEventListener("click", () => { const ta = $(c.reuse); ta.value = it.text; if (kind === "voice") { diacUndo = null; setDiacBtn(); updateTextMeta(); } else { LS.set("dlgText", ta.value); if (typeof updateDlgMeta === "function") updateDlgMeta(); } status("✓ أُعيد النص", "ok"); });
    r.appendChild(reuse);
    r.appendChild(el("div", "spacer"));
    const add = el("div", "btn sm", tr("addTimeline"));
    add.addEventListener("click", () => doAdd(add, it.path, it.file, it.dur));
    r.appendChild(add);
    d.appendChild(hd); d.appendChild(t); d.appendChild(r); d.appendChild(ui.seekBox);
    if (P.path === it.path && P.ui && !P.ui.isCard) { P.ui = ui; ui.seekBox.classList.remove("hidden"); d.classList.add("playing"); setPlayIcon(!pState().paused); tick(); }
    box.appendChild(d);
  });
}

/* ------------------------------------------------------------------ */
/* generate                                                            */
/* ------------------------------------------------------------------ */
function updateTextMeta() {
  if (typeof autoDir === "function") autoDir($("scriptText"));
  const t = $("scriptText").value;
  const words = t.trim() ? t.trim().split(/\s+/).length : 0;
  $("textMeta").textContent = words + " كلمة • تقريبًا " + Math.round(words / 2.1) + " ث";
  LS.set("lastText", t);
}
function setBusy(b) {
  busy = b;
  $("btnGenerate").classList.toggle("busy", b);
  $("genLabel").textContent = b ? tr("generating") : tr("generate");
}
function showResult(r, kind) {
  kind = kind || "voice";
  const c = HL[kind], p = c.p;
  lastResult = r; RESULT[kind] = r;
  $(p + "Name").textContent = r.name;
  $(p + "Meta").textContent = fmtDur(r.dur) + " • " + r.file;
  $(p + "Add").textContent = tr("addTimeline");
  $(p + "Add").classList.remove("added");
  $(p + "Cur").textContent = "0:00"; $(p + "Dur").textContent = fmtDur(r.dur);
  $(p + "Fill").style.width = "0%"; $(p + "Knob").style.left = "0%";
  $(p + "Play").textContent = "▶";
  $(c.card).classList.remove("hidden");
  renderHistory(kind);
}
async function generate() {
  if (busy) return;
  const text = $("scriptText").value.trim();
  if (!text) { status("اكتب النص أولًا.", "err"); return; }
  const key = await getKey();
  if (!key) { status("يلزم مفتاح Gemini API. اضغط «احصل على مفتاح مجاني» في الأعلى.", "err"); $("keyHint").classList.remove("hidden"); return; }
  const v = currentVoice();
  setBusy(true);
  if (P.path && !pState().paused) { pPause(); setPlayIcon(false); stopTimer(); }
  $("resultCard").classList.add("hidden");
  status("جارٍ التوليد بصوت «" + v.name + "»… (10–40 ثانية)", "busy");
  try {
    const isChorus = !mineId && pick(TONES, B.tone).chorus;
    let channels = 1;
    let pcm, rate, clean;
    if (isChorus) {
      const names = chorusVoices(v.voice, B.gender);
      status("جارٍ توليد " + names.length + " أصوات للكورس ودمجها… (قد يستغرق دقيقة)", "busy");
      const takes = await Promise.all(names.map((nm, i) => tts(Object.assign({}, v, { voice: nm, temperature: Math.min(1, v.temperature + i * 0.05) }), text, key)));
      rate = takes[0].rate;
      const cleaned = takes.map((t) => { try { return cleanAudio(t.pcm, t.rate); } catch (e) { return t.pcm; } });
      clean = mixChorus(cleaned, rate);
      channels = 2;
    } else {
      ({ pcm, rate } = await tts(v, text, key));
      clean = pcm;
      try { clean = cleanAudio(pcm, rate); } catch (e) { clean = pcm; }
    }
    let warn = "";
    if (!isChorus && tooLong(text, clean.length / (rate * 2))) {
      status("جاء الصوت أطول من النص (غالبًا مع تكرار أو كلام زائد)؛ جارٍ إعادة التوليد…", "busy");
      const v2 = Object.assign({}, v, { temperature: Math.max(0.3, v.temperature - 0.25) });
      const r2 = await tts(v2, text, key);
      let c2 = r2.pcm; try { c2 = cleanAudio(r2.pcm, r2.rate); } catch (e) {}
      if (c2.length / (r2.rate * 2) < clean.length / (rate * 2)) { clean = c2; rate = r2.rate; }
      if (tooLong(text, clean.length / (rate * 2))) warn = "\n⚠ ما زال الصوت أطول من المتوقع. استمع إليه، وإن وُجد كلام زائد فأعد التوليد.";
    }
    const wav = pcmToWav(clean, rate, channels, 16);
    const dur = clean.length / (rate * 2 * channels);
    const folder = await outputFolder();
    const fileName = "VO_" + v.id + "_" + stamp() + ".wav";
    const file = await folder.createFile(fileName, { overwrite: true });
    await file.write(wav, { format: formats.binary });
    const now = new Date(); const z = (n) => (n < 10 ? "0" : "") + n;
    const h = getHistory();
    h.unshift({ preset: v.name, color: v.color, file: fileName, path: file.nativePath, dur, text, ts: now.getTime(), when: z(now.getHours()) + ":" + z(now.getMinutes()) });
    setHistory(h); renderHistory();
    showResult({ path: file.nativePath, file: fileName, name: v.name, dur, text, lang: "ar" }, "voice");
    if (!warn) celebrate();
    status("✓ تم توليد " + fmtDur(dur) + " وحُفظ في " + folder.name + warn, warn ? "err" : "ok");
  } catch (e) {
    status(e.message || String(e), "err");
  } finally {
    setBusy(false);
  }
}

/* ------------------------------------------------------------------ */
/* wire up                                                             */
/* ------------------------------------------------------------------ */
function on(id, ev, fn) { const e = $(id); if (e) e.addEventListener(ev, fn); }

async function showVersion() {
  try {
    const pf = await lfs.getPluginFolder();
    const m = JSON.parse(await (await pf.getEntry("manifest.json")).read());
    $("verTop").textContent = "v" + m.version;
    $("verLbl").textContent = "Dhad Voice | ضاد v" + m.version;
  } catch (e) {}
}
function setupGrip() {
  const ta = $("scriptText"), grip = $("scriptGrip");
  const saved = parseInt(LS.get("scriptH", "0"), 10);
  if (saved >= 80) ta.style.height = saved + "px";
  let startY = 0, startH = 0, drag = false;
  const move = (e) => {
    if (!drag) return;
    const h = Math.max(80, Math.min(700, startH + (e.clientY - startY)));
    ta.style.height = h + "px";
  };
  const up = () => { if (!drag) return; drag = false; LS.set("scriptH", String(parseInt(ta.style.height, 10) || 150)); };
  grip.addEventListener("pointerdown", (e) => { drag = true; startY = e.clientY; startH = ta.offsetHeight || 150; try { grip.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); });
  grip.addEventListener("pointermove", move); grip.addEventListener("pointerup", up);
  grip.addEventListener("mousedown", (e) => { if (drag) return; drag = true; startY = e.clientY; startH = ta.offsetHeight || 150; e.preventDefault(); });
  document.addEventListener("mousemove", move); document.addEventListener("mouseup", up);
}

function addGlowLayers() {
  document.querySelectorAll(".genwrap").forEach((w) => { if (!w.querySelector(".glow")) w.insertBefore(el("div", "glow"), w.firstChild); });
}
/* ---- bridge to «ضاد لويندوز»: the desktop app queues files, this panel places them on the timeline ---- */
const BRIDGE = "http://127.0.0.1:47321";
let bridgeBusy = false;
async function bridgePoll() {
  if (bridgeBusy || !ppro) return;
  bridgeBusy = true;
  try {
    const r = await withTimeout(fetch(BRIDGE + "/next?client=premiere"), 1200);
    if (!r.ok) return;
    const j = JSON.parse(await r.text());
    if (!j || !j.job) return;
    const job = j.job;
    let res;
    try { res = await runBridgeJob(job); } catch (e) { res = { ok: false, msg: e.message || String(e) }; }
    try { await fetch(BRIDGE + "/done", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: job.id, ok: !!res.ok, msg: res.msg || "" }) }); } catch (e) {}
    status("ضاد لويندوز ← " + (res.msg || ""), res.ok ? "ok" : "err");
  } catch (e) { /* desktop app not running */ }
  finally { bridgeBusy = false; }
}
async function runBridgeJob(job) {
  const name = job.name || String(job.path).replace(/^.*[\\/]/, "");
  if (/\.(mov|mp4|png|webm)$/i.test(name)) {
    const proj = await activeProject();
    if (!proj) return { ok: false, msg: "لا يوجد مشروع مفتوح في بريمير." };
    if (job.mode === "import") { await importItem(proj, job.path, name); return { ok: true, msg: "✓ تم استيراد " + name + " إلى المشروع." }; }
    const seq = await proj.getActiveSequence();
    if (!seq) return { ok: false, msg: "افتح تسلسلًا (Sequence) أولًا." };
    const t0 = secs(await seq.getPlayerPosition());
    const r = await placeOnNewVideoTrack(proj, seq, job.path, name, t0);
    return r.ok ? { ok: true, msg: "✓ أُضيف " + name + " على تراك فيديو جديد V" + r.track + " عند مؤشر التشغيل." } : { ok: false, msg: "تم الاستيراد لكن تعذّرت الإضافة للتايم لاين." };
  }
  return await addToTimeline(job.path, name, job.dur || 1, job.mode || "new");
}
async function init() {
  $("scriptText").value = LS.get("lastText", "");
  updateTextMeta();
  loadBuilder();
  await loadPresets();
  await renderKeyUI();
  await renderFolderLbl();
  RES_UI = resultUI("res"); DRES_UI = resultUI("dRes");
  applyAccent(LS.get("accent", "blue"));
  applyLang();
  addGlowLayers();

  document.querySelectorAll("#tabs .tab").forEach((t) => t.addEventListener("click", () => show(t.getAttribute("data-view"))));
  on("navSettings", "click", () => { renderFolderLbl(); show($("viewSettings").classList.contains("hidden") ? "viewSettings" : "viewMain"); });
  on("navVoices", "click", () => { closeEditor(); show($("viewVoices").classList.contains("hidden") ? "viewVoices" : "viewMain"); });
  on("backFromVoices", "click", () => { closeEditor(); show("viewMain"); });
  on("backFromSettings", "click", () => show("viewMain"));

  on("btnGetKeyMain", "click", openKeyPage);
  on("btnGetKey", "click", openKeyPage);
  on("btnGoSettings", "click", () => { show("viewSettings"); try { $("apiKey").focus(); } catch (e) {} });

  on("scriptText", "input", () => { if (diacUndo !== null && !diacBusy) { diacUndo = null; setDiacBtn(); } updateTextMeta(); });
  on("btnClearText", "click", () => { $("scriptText").value = ""; diacUndo = null; setDiacBtn(); updateTextMeta(); });
  on("btnPaste", "click", async () => {
    try {
      const c = await navigator.clipboard.getContent();
      const t = c && (c["text/plain"] || c.text);
      if (t) { $("scriptText").value = t; diacUndo = null; setDiacBtn(); updateTextMeta(); }
    } catch (e) { status("تعذّرت قراءة الحافظة. الصق باستخدام Ctrl+V.", "err"); }
  });
  on("btnTashkeel", "click", addDiacritics);
  on("btnCopy", "click", async () => {
    const tx = $("scriptText").value;
    if (!tx) return;
    try { if (navigator.clipboard.setContent) await navigator.clipboard.setContent({ "text/plain": tx }); else await navigator.clipboard.writeText(tx); flash($("btnCopy"), tr("copied"), 1500); }
    catch (e) { try { await navigator.clipboard.writeText(tx); flash($("btnCopy"), tr("copied"), 1500); } catch (e2) { status("تعذّر النسخ. حدّد النص واضغط Ctrl+C.", "err"); } }
  });
  on("brandHome", "click", () => { closeEditor(); show("viewMain"); });
  on("btnGenerate", "click", generate);
  on("resPlay", "click", () => { const r = RESULT.voice; if (r) togglePlay(r.path, RES_UI, r.dur); });
  on("dResPlay", "click", () => { const r = RESULT.dialog; if (r) togglePlay(r.path, DRES_UI, r.dur); });
  on("dResAdd", "click", () => { const r = RESULT.dialog; if (r) doAdd($("dResAdd"), r.path, r.file, r.dur); });
  on("dlgHistToggle", "click", () => { LS.set("dlgHistOpen", LS.get("dlgHistOpen", "0") === "1" ? "0" : "1"); renderHistory("dialog"); });
  on("btnClearDlgHist", "click", (e) => { e.stopPropagation(); setHistory([], "dialog"); renderHistory("dialog"); });
  on("resAdd", "click", () => { const r = RESULT.voice; if (r) doAdd($("resAdd"), r.path, r.file, r.dur); });
  on("btnClearHist", "click", (e) => { e.stopPropagation(); setHistory([], "voice"); renderHistory("voice"); });
  on("voiceToggle", "click", () => { LS.set("voiceOpen", LS.get("voiceOpen", "1") === "1" ? "0" : "1"); renderPicker(); });
  on("histToggle", "click", () => { histOpen = !histOpen; LS.set("histOpen", histOpen ? "1" : "0"); renderHistory("voice"); });
  on("arabToggle", "click", () => { LS.set("arabOpen", LS.get("arabOpen", "0") === "1" ? "0" : "1"); renderPicker(); });
  setupGrip();
  showVersion();
  try { $("scriptGrip").title = tr("resize"); } catch (e) {}

  on("btnNewPreset", "click", newPresetFromBuilder);
  on("btnDupPreset", "click", () => { const p = DATA.presets.find((x) => x.id === editingId); if (p) openEditor(p, true); });
  on("btnCancelPreset", "click", closeEditor);
  on("btnSavePreset", "click", savePresetFromEditor);
  on("tempMinus", "click", () => setEdTemp(edTemp - 0.05));
  on("tempPlus", "click", () => setEdTemp(edTemp + 0.05));
  on("btnDelPreset", "click", async () => {
    const p = DATA.presets.find((x) => x.id === editingId);
    if (!p) return;
    const b = $("btnDelPreset");
    if (b.dataset.confirm !== p.id) {
      b.dataset.confirm = p.id; b.textContent = tr("sure");
      setTimeout(() => { b.dataset.confirm = ""; b.textContent = tr("delete"); }, 4000);
      return;
    }
    DATA.presets = DATA.presets.filter((x) => x.id !== p.id);
    if (mineId === p.id) mineId = "";
    await savePresets(); saveBuilder();
    b.dataset.confirm = ""; b.textContent = tr("delete");
    closeEditor(); renderPicker();
  });

  on("btnSaveKey", "click", async () => {
    const k = $("apiKey").value.trim();
    if (!k) { flash($("btnSaveKey"), tr("pasteFirst")); return; }
    await setKey(k); $("apiKey").value = ""; await renderKeyUI();
    show("viewMain"); status("✓ تم حفظ المفتاح. جاهز للتوليد.", "ok");
  });
  on("modelName", "change", async () => { DATA.model = $("modelName").value.trim() || DEFAULT_TTS_MODEL; $("modelName").value = DATA.model; await savePresets(); });
  on("textModelName", "change", async () => { DATA.textModel = $("textModelName").value.trim() || DEFAULT_TEXT_MODEL; $("textModelName").value = DATA.textModel; await savePresets(); });
  on("optFolder", "click", async () => {
    try {
      const f = await lfs.getFolder();
      if (f) { LS.set("outFolderToken", await lfs.createPersistentToken(f)); LS.set("outMode", "folder"); }
      else if (LS.get("outFolderToken", "")) LS.set("outMode", "folder");
    } catch (e) { status("تعذّر اختيار المجلد: " + e.message, "err"); }
    await renderFolderLbl();
  });
  on("optProject", "click", async () => { LS.set("outMode", "project"); await renderFolderLbl(); });
  on("langEn", "click", () => { LANG = "en"; LS.set("uiLang", "en"); applyLang(); });
  on("langAr", "click", () => { LANG = "ar"; LS.set("uiLang", "ar"); applyLang(); });
  on("btnOpenPresets", "click", async () => {
    try { const f = await presetsFile(true); await uxp.shell.openPath(f.nativePath); } catch (e) { status("تعذّر فتح الملف: " + e.message, "err"); }
  });
  on("btnReloadPresets", "click", async () => { await loadPresets(); show("viewMain"); status("✓ تم تحميل الأصوات", "ok"); });

  if (typeof featuresInit === "function") featuresInit();
  if (ppro) setInterval(bridgePoll, 1500);
  if (!ppro) status("واجهة بريمير البرمجية غير متاحة؛ سيُحفظ الملف فقط دون إضافته إلى التايم لاين.", "err");
}

init().catch((e) => status("خطأ في التشغيل: " + (e.message || e), "err"));
