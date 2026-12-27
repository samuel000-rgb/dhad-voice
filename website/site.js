// يقرأ أحدث إصدار من GitHub Releases. لا مفاتيح هنا، والطلب عام بلا تسجيل دخول.
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const all = (sel) => [...document.querySelectorAll(sel)];
  document.documentElement.classList.add("js");

  /* الإيكولايزر: ارتفاع وسرعة وبداية عشوائية لكل عمود */
  const rnd = (a, b) => a + Math.random() * (b - a);
  all(".waves i").forEach((x) => {
    x.style.height = rnd(25, 100).toFixed(0) + "%";
    x.style.animationDuration = rnd(1.8, 3.6).toFixed(2) + "s";
    x.style.animationDelay = "-" + rnd(0, 7).toFixed(2) + "s";
  });

  const line = document.querySelector(".eqline");
  for (let k = 0; k < 45; k++) {
    const x = document.createElement("i"), near = 1 - Math.abs(k - 22) / 22;
    x.style.height = Math.min(100, Math.max(5, near ** 1.5 * rnd(60, 130))).toFixed(0) + "%";
    x.style.animationDuration = rnd(1.8, 3.6).toFixed(2) + "s"; x.style.animationDelay = "-" + rnd(0, 7).toFixed(2) + "s";
    line.append(x);
  }

  /* القائمة على الموبايل */
  const burger = document.querySelector(".burger"), nav = $("nav");
  const toggle = (open) => { nav.classList.toggle("open", open); burger.setAttribute("aria-expanded", String(open)); };
  burger.onclick = () => toggle(!nav.classList.contains("open"));
  nav.onclick = (e) => { if (e.target.closest("a")) toggle(false); };

  /* الظهور والعدّ عند التمرير */
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const count = (el) => {
    const to = Number(el.dataset.count), t0 = performance.now();
    const step = (t) => { const k = Math.min(1, (t - t0) / 1200); el.textContent = Math.round(to * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  const seen = new IntersectionObserver((items) => items.forEach((x) => {
    if (!x.isIntersecting) return;
    seen.unobserve(x.target);
    if (x.target.dataset.count) { if (!still) count(x.target); } else x.target.classList.add("in");
  }), { threshold: 0.08 });
  all(".reveal, [data-count]").forEach((x) => seen.observe(x));

  /* موجة خفيفة تتبع الفأرة: للأجهزة ذات الفأرة فقط، وتتوقف تمامًا عند السكون */
  if (!still && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    const cv = document.createElement("canvas"), g = cv.getContext("2d"), LIFE = 800, STEP = 5;
    cv.className = "trail"; cv.setAttribute("aria-hidden", "true"); document.body.append(cv);
    const fit = () => { const d = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * d; cv.height = innerHeight * d; g.setTransform(d, 0, 0, d, 0, 0); g.lineCap = "round"; };
    fit(); addEventListener("resize", fit);
    const strands = [["255,61,154", 9, 0, 2], ["224,64,251", 6, 2.1, 1.5], ["150,90,255", 11, 4.2, 1.5]];
    let pts = [], mouse = null, head = null, dist = 0, on = false;
    const draw = (t) => {
      const dx = mouse.x - head.x, dy = mouse.y - head.y, len = Math.hypot(dx, dy), go = len * 0.3;
      if (len > 0.5) {
        const n = Math.max(1, Math.ceil(go / STEP)), nx = -dy / len, ny = dx / len;
        for (let k = 1; k <= n; k++) pts.push({ x: head.x + dx * 0.3 * k / n, y: head.y + dy * 0.3 * k / n, nx, ny, d: dist + go * k / n, t });
        head.x += dx * 0.3; head.y += dy * 0.3; dist += go;
      }
      pts = pts.filter((p) => t - p.t < LIFE).slice(-260);
      g.clearRect(0, 0, innerWidth, innerHeight);
      for (const [rgb, amp, phase, width] of strands) {
        g.lineWidth = width;
        let a = null;
        pts.forEach((p, i) => {
          const u = 1 - (t - p.t) / LIFE, tail = Math.min(1, Math.max(0, (dist - p.d - 10) / 60)), off = Math.sin(p.d * 0.055 + phase - t * 0.006) * amp * Math.sin(Math.PI * Math.min(1, (pts.length - i) / 60 + (1 - u) * 0.6));
          const b = { x: p.x + p.nx * off, y: p.y + p.ny * off };
          if (a) { g.strokeStyle = "rgba(" + rgb + "," + (u * u * 0.75 * tail).toFixed(3) + ")"; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
          a = b;
        });
      }
      on = pts.length > 0 || len > 0.5;
      if (on) requestAnimationFrame(draw);
    };
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      mouse = { x: e.clientX + 9, y: e.clientY + 17 }; // ذيل السهم لا رأسه
      if (!head || (!on && Math.hypot(mouse.x - head.x, mouse.y - head.y) > 300)) head = { ...mouse };
      if (!on) { on = true; requestAnimationFrame(draw); }
    }, { passive: true });
  }

  /* العينات: ضع الملف في website/audio واكتب مساره في الخانة الثالثة، مثل "audio/saudi.mp3" */
  const SAMPLES = [
    ["سعودي", "الرياض", ""], ["إماراتي", "دبي", ""], ["مصري", "القاهرة", ""], ["كويتي", "الكويت", ""],
    ["لبناني", "بيروت", ""], ["عراقي", "بغداد", ""], ["مغربي", "الدار البيضاء", ""], ["فصحى", "أداء إخباري ووثائقي", ""],
  ];
  const PLAY = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><polygon points="7 4 20 12 7 20"/></svg>';
  const PAUSE = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';
  let current = null;
  if (SAMPLES.some((s) => s[2])) $("samplesNote").textContent = "اختر لهجة واضغط زر التشغيل.";
  SAMPLES.forEach(([name, place, src], n) => {
    const card = document.createElement("article"); card.className = "sample";
    const btn = document.createElement("button"); btn.type = "button"; btn.innerHTML = PLAY; btn.setAttribute("aria-label", "تشغيل عينة: " + name);
    const info = document.createElement("div"), b = document.createElement("b"), sub = document.createElement("span");
    b.textContent = name; sub.textContent = place; info.append(b, sub);
    const bars = document.createElement("div"); bars.className = "bars"; bars.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 36; i++) { const x = document.createElement("i"); x.style.height = Math.round(18 + 82 * Math.abs(Math.sin(i * 0.7 + n * 1.3) * Math.cos(i * 0.23 + n))) + "%"; bars.append(x); }
    card.append(btn, info, bars); $("cards").append(card);
    if (!src) { btn.onclick = () => { sub.textContent = "العينة قريبًا"; clearTimeout(btn.t); btn.t = setTimeout(() => { sub.textContent = place; }, 2200); }; return; }
    const audio = new Audio(src); audio.preload = "none";
    const paint = () => { const on = !audio.paused; card.classList.toggle("playing", on); btn.innerHTML = on ? PAUSE : PLAY; btn.setAttribute("aria-label", (on ? "إيقاف عينة: " : "تشغيل عينة: ") + name); };
    audio.onplay = audio.onpause = paint;
    audio.ontimeupdate = () => { const k = audio.currentTime / (audio.duration || 1); [...bars.children].forEach((x, i) => x.classList.toggle("on", i / 36 < k)); };
    btn.onclick = () => { if (!audio.paused) return audio.pause(); if (current && current !== audio) current.pause(); current = audio; audio.play().catch(() => { sub.textContent = "تعذّر تشغيل العينة"; }); };
  });

  /* التحميل: الأزرار رمادية «قريبًا» إلى أن يتوفر ملف فعلي */
  const FILES = { exe: /^DhadVoice-Setup-.*\.exe$/i, ccx: /^DhadVoice_.*\.ccx$/i };
  const repo = document.querySelector('meta[name="dhad-repo"]').content.trim();
  const enable = (kind, href) => all('[data-dl="' + kind + '"]').forEach((a) => { a.href = href; a.removeAttribute("aria-disabled"); a.querySelector("span").textContent = a.dataset.label; });
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return;
  const page = "https://github.com/" + repo + "/releases";

  fetch("https://api.github.com/repos/" + repo + "/releases/latest", { headers: { Accept: "application/vnd.github+json" } })
    .then((r) => { if (r.status === 404) return null; if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then((rel) => {
      if (!rel) return;
      for (const kind of Object.keys(FILES)) {
        const f = rel.assets.find((x) => FILES[kind].test(x.name));
        if (!f) continue;
        enable(kind, f.browser_download_url);
        const v = (f.name.match(/\d+(?:\.\d+)+/) || [""])[0], mb = f.size / 1048576;
        all('[data-info="' + kind + '"]').forEach((p) => { p.textContent = "الإصدار " + v + "، " + (mb < 10 ? mb.toFixed(1) : Math.round(mb)) + " ميغابايت"; });
        if (kind === "exe" && f.digest) $("sha").textContent = f.digest.replace(/^sha256:/, "");
      }
      const date = new Date(rel.published_at).toLocaleDateString("ar-u-nu-latn-ca-gregory", { year: "numeric", month: "long", day: "numeric" });
      $("latest").textContent = "أحدث إصدار: " + rel.tag_name.replace(/^v/, "") + "، بتاريخ " + date;
    })
    .catch(() => {
      const a = document.createElement("a"); a.href = page; a.textContent = "صفحة الإصدارات على GitHub";
      $("latest").replaceChildren("تعذّر التحقق من أحدث إصدار. راجع ", a, ".");
    });
})();
