// يقرأ أحدث إصدار من GitHub Releases ليبقى رابط التحميل محدّثًا. لا مفاتيح هنا، والطلب عام بلا تسجيل دخول.
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);

  /* مثال اللهجات */
  const LINES = [
    ["فصحى", "جرّب المنتج ", "الآن", "، ولن تحتاج إلى غيره."],
    ["سعودي", "جرّب المنتج ", "الحين", "، وما راح تحتاج غيره."],
    ["مصري", "جرّب المنتج ", "دلوقتي", "، ومش هتحتاج غيره."],
    ["لبناني", "جرّب المنتج ", "هلّق", "، وما رح تحتاج غيره."],
    ["عراقي", "جرّب المنتج ", "هسّه", "، وما راح تحتاج غيره."],
    ["مغربي", "جرّب المنتوج ", "دابا", "، وما غاديش تحتاج غيرو."],
  ];
  const buttons = LINES.map(([name, before, now, after]) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = name;
    b.onclick = () => {
      buttons.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      const m = document.createElement("mark"); m.textContent = now;
      $("line").replaceChildren(before, m, after);
    };
    $("chips").appendChild(b);
    return b;
  });
  buttons[0].click();

  /* التحميل */
  const FILES = { exe: /^DhadVoice-Setup-.*\.exe$/i, ccx: /^DhadVoice_.*\.ccx$/i };
  const repo = document.querySelector('meta[name="dhad-repo"]').content.trim();
  const say = (t) => { $("latest").textContent = t; };
  const each = (sel, fn) => document.querySelectorAll(sel).forEach(fn);

  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) { say("سيتوفر التحميل قريبًا."); return; }

  // إذا تعذّر الوصول إلى الواجهة البرمجية تبقى الأزرار صالحة وتفتح صفحة الإصدار.
  const page = "https://github.com/" + repo + "/releases/latest";
  const fallback = () => { each("[data-dl]", (a) => { a.href = page; }); say("تعذّر جلب رقم الإصدار. تفتح الأزرار صفحة أحدث إصدار على GitHub."); };

  fetch("https://api.github.com/repos/" + repo + "/releases/latest", { headers: { Accept: "application/vnd.github+json" } })
    .then((r) => {
      if (r.status === 404) { say("سيتوفر التحميل قريبًا."); return null; }
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    })
    .then((rel) => {
      if (!rel) return;
      for (const kind of Object.keys(FILES)) {
        const f = rel.assets.find((x) => FILES[kind].test(x.name));
        each('[data-dl="' + kind + '"]', (a) => { a.href = f ? f.browser_download_url : page; });
        if (!f) continue;
        const v = (f.name.match(/\d+(?:\.\d+)+/) || [""])[0];
        const mb = f.size / 1048576;
        each('[data-info="' + kind + '"]', (p) => { p.textContent = "الإصدار " + v + "، " + (mb < 10 ? mb.toFixed(1) : Math.round(mb)) + " ميغابايت"; });
        if (kind === "exe" && f.digest) $("sha").textContent = f.digest.replace(/^sha256:/, "");
      }
      const date = new Date(rel.published_at).toLocaleDateString("ar-u-nu-latn-ca-gregory", { year: "numeric", month: "long", day: "numeric" });
      say("أحدث إصدار: " + rel.tag_name.replace(/^v/, "") + "، بتاريخ " + date);
    })
    .catch(fallback);
})();
