const { _electron: electron } = require("playwright");
const fs = require("fs");
const APP = __dirname, SHOTS = "/home/claude/apptest/v11";
fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
(async () => {
  const home = fs.mkdtempSync("/tmp/dhad11-");
  const app = await electron.launch({ executablePath: APP + "/node_modules/electron/dist/electron", args: [APP, "--no-sandbox", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"], env: Object.assign({}, process.env, { HOME: home, XDG_CONFIG_HOME: home + "/.config" }) });
  await app.evaluate(({ ipcMain, shell, BrowserWindow }) => {
    BrowserWindow.getAllWindows().forEach((w) => w.setSize(1280, 900));
    ipcMain.removeHandler("http.request");
    ipcMain.handle("http.request", async (e, url, opts) => {
      const body = JSON.parse(opts.body), ok = (o) => ({ ok: true, status: 200, text: JSON.stringify(o) });
      global.__last = body;
      if (body.generationConfig && body.generationConfig.responseModalities) {
        const sc = body.generationConfig.speechConfig; global.__ttsCalls = global.__ttsCalls || [];
        global.__ttsCalls.push(sc.multiSpeakerVoiceConfig ? sc.multiSpeakerVoiceConfig.speakerVoiceConfigs.length : 1);
        if (global.__slow) await new Promise((r) => setTimeout(r, 1200));
        const rate = 24000, n = rate * 3, a = new Int16Array(n);
        for (let i = 0; i < n; i++) { const t = i / rate; if ((t > 0.3 && t < 1.2) || (t > 1.5 && t < 2.4)) a[i] = 8000 * Math.sin(2 * Math.PI * 200 * t); if (t > 2.75 && t < 2.85) a[i] = (Math.random() - 0.5) * 20000; }
        return ok({ candidates: [{ content: { parts: [{ inlineData: { mimeType: "audio/L16;rate=24000", data: Buffer.from(a.buffer).toString("base64") } }] } }] });
      }
      const all = JSON.stringify(body.contents);
      if (/Transcribe this audio/.test(all)) return ok({ candidates: [{ content: { parts: [{ text: JSON.stringify({ language: "ar", text: "أهلا بيكم يا جماعة، النهارده عندنا خبر حلو جدا، تعالوا نشوفه سوا" }) }] } }] });
      if (/converted/.test(all)) return ok({ candidates: [{ content: { parts: [{ text: JSON.stringify({ transcript: "إزيك عامل إيه", converted: "كيفك وش أخبارك", gender: "male" }) }] } }] });
      if (body.systemInstruction && /subtitle lines/.test(body.systemInstruction.parts[0].text)) { const arr = JSON.parse(body.contents[0].parts[0].text); return ok({ candidates: [{ content: { parts: [{ text: JSON.stringify({ lines: arr.map((x, i) => "Line " + (i + 1)) }) }] } }] }); }
      const txt = body.contents[0].parts.map((p) => p.text || "").join("").replace(/([\u0621-\u064A])/g, "$1\u064E");
      return ok({ candidates: [{ content: { parts: [{ text: txt }] } }] });
    });
    global.__revealed = []; shell.showItemInFolder = (p) => global.__revealed.push(p); shell.openPath = async (p) => { global.__revealed.push(p); return ""; };
  });
  const w = await app.firstWindow();
  const errs = []; w.on("pageerror", (e) => errs.push(e.message)); w.on("console", (m) => { if (m.type() === "error" && !/favicon/.test(m.text())) errs.push(m.text()); });
  await w.waitForTimeout(1800);
  ok(await w.isVisible("#tour"), "welcome tour on first launch"); await w.click("#tour .tskip"); await w.waitForTimeout(200);
  const docs = (await app.evaluate(({ app }) => app.getPath("documents"))) + "/ضاد_VO";
  const shot = (n) => w.screenshot({ path: SHOTS + "/" + n + ".png" });
  await shot("01_voice_nokey");
  ok((await w.$$eval(".nav", (e) => e.length)) === 8, "sidebar with 8 sections");
  // key
  await w.click('.nav[data-id="settings"]'); await w.fill("#sKey", "AIzaTESTKEY1234"); await w.click("#sKeySave"); await w.waitForTimeout(300);
  ok(await w.isHidden("#keyBanner"), "key saved, banner hidden");
  await shot("07_settings");
  // voice
  await w.click('.nav[data-id="voice"]');
  await w.fill("#vText", "أهلا بيكم في ضاد النهارده عندنا عرض"); await w.dispatchEvent("#vText", "input");
  await w.click("#vDialect .selhead"); await w.waitForTimeout(150);
  const grps = await w.$$eval("#vDialect .selgrp", (e) => e.map((x) => x.textContent));
  ok(grps.join() === "الأكثر استخدامًا,مصر,الخليج,باقي الدول العربية", "dialect groups: " + grps.join(" | "));
  const egy = await w.$$eval("#vDialect .selit span:first-child", (e) => e.map((x) => x.textContent));
  ok(["مصري قاهري", "مصري شعبي", "مصري راقي", "إسكندراني", "صعيدي", "فلاحي", "بدوي مصري"].every((x) => egy.includes(x)), "Egyptian variants listed");
  await shot("02_voice_dialects");
  await w.click("#vDialect .selit:has-text('صعيدي')");
  await w.click("#vTex .selhead"); await w.click("#vTex .selit:has-text('عميقة رخيمة')");
  await w.click("#vPace >> text=هادئة");
  await w.click("#vGen"); await w.waitForTimeout(2500);
  const sty = await app.evaluate(() => global.__last.contents[0].parts[0].speechMetadata.style);
  ok(/Saidi|Upper Egyptian/.test(sty) && /Deep, resonant/.test(sty) && /Slow/.test(sty), "style carries dialect + texture + pace: " + sty);
  const vdir = docs + "/أصوات";
  let wavs = fs.existsSync(vdir) ? fs.readdirSync(vdir) : [];
  ok(wavs.includes("أهلا بيكم في ضاد.wav"), "file named from first 4 words: " + wavs.join());
  await w.click("#vGen"); await w.waitForTimeout(2500);
  wavs = fs.readdirSync(vdir);
  ok(wavs.includes("أهلا بيكم في ضاد (2).wav"), "duplicate name → (2): " + wavs.join());
  // tail glitch removed: no loud sound in last 0.3 s
  const b = fs.readFileSync(vdir + "/أهلا بيكم في ضاد.wav"), pcm = new Int16Array(b.buffer.slice(b.byteOffset + 44));
  const durV = pcm.length / 24000;
  ok(durV < 2.6, "noise burst after the last word removed (file " + durV.toFixed(2) + " s; with the burst it would be ~2.8 s)");
  ok((await w.$$eval("#vRecs .rec", (e) => e.length)) === 2, "voice records list");
  await w.click("#vResult .play"); await w.waitForTimeout(700);
  ok(await w.evaluate(() => !document.getElementById("aud").paused), "plays in the app");
  await w.click("#vResult .play");
  await w.click("#vResult [data-send]"); await w.waitForTimeout(500);
  const popTxt = await w.textContent("#pop");
  ok(/Premiere/.test(popTxt) && /After Effects/.test(popTxt) && /DaVinci/.test(popTxt) && /CapCut/.test(popTxt), "send-to menu lists Premiere, AE, Resolve, CapCut");
  await w.evaluate(() => { document.getElementById("main").scrollTop = 0; });
  await shot("03_voice_result_send");
  await w.mouse.click(5, 5);
  // premiere bridge: simulate the plugin polling
  await w.click("#vResult [data-send]"); await w.waitForTimeout(400); await w.click("#pop .popit >> nth=0");
  const http = require("http"); const get = (u) => new Promise((r) => http.get(u, (res) => { let d = ""; res.on("data", (c) => (d += c)); res.on("end", () => r(JSON.parse(d))); }));
  await new Promise((r) => setTimeout(r, 300));
  const job = await get("http://127.0.0.1:47321/next?client=premiere");
  ok(job.job && job.job.mode === "empty" && /أهلا بيكم في ضاد/.test(job.job.path), "Premiere bridge queued the job: " + JSON.stringify(job.job && { mode: job.job.mode, name: job.job.name }));
  await new Promise((r) => { const q = http.request({ host: "127.0.0.1", port: 47321, path: "/done", method: "POST", headers: { "Content-Type": "application/json" } }, () => r()); q.end(JSON.stringify({ id: job.job.id, ok: true, msg: "✓ أُضيف على A3" })); });
  await w.waitForTimeout(900);
  ok(/A3/.test(await w.textContent("#toast")), "result from Premiere shown: " + await w.textContent("#toast"));
  // dialogue
  await app.evaluate(() => { global.__ttsCalls = []; });
  await w.click('.nav[data-id="dialog"]');
  ok((await w.textContent("#pg-dialog h1")) === "حوار" && (await w.textContent('.nav[data-id="dialog"]')).trim() === "حوار", "section renamed «حوار»");
  ok(await w.isVisible("#h-dialog .help"), "help box on the dialogue page");
  await w.click("#dClear"); await w.click("#dAdds .spkbtn >> nth=0"); await w.keyboard.type("صباح الخير"); await w.click("#dAdds .spkbtn >> nth=1"); await w.keyboard.type("صباح النور");
  ok((await w.inputValue("#dText")) === "أحمد: صباح الخير\nسارة: صباح النور", "+A/+B lines");
  // paste at the caret, not over everything
  await app.evaluate(({ clipboard }) => clipboard.writeText("جدًا"));
  await w.evaluate(() => { const t = document.getElementById("dText"); const i = t.value.indexOf("الخير") + 5; t.focus(); t.setSelectionRange(i, i); t.dispatchEvent(new Event("select")); });
  await w.click("#dPaste");
  ok((await w.inputValue("#dText")) === "أحمد: صباح الخيرجدًا\nسارة: صباح النور", "paste inserts at the caret and keeps the rest");
  await w.evaluate(() => { const t = document.getElementById("dText"); t.value = "أحمد: صباح الخير\nسارة: صباح النور"; t.dispatchEvent(new Event("input")); });
  await w.click("#dCopy"); ok((await app.evaluate(({ clipboard }) => clipboard.readText())).includes("سارة: صباح النور"), "copy button");
  // third speaker
  await w.click("#dSpk .addspk");
  ok((await w.$$eval("#dSpk .spk:not(.addspk)", (e) => e.length)) === 3 && (await w.$$eval("#dAdds .spkbtn", (e) => e.length)) === 3, "third speaker added (card + button)");
  await w.click("#dAdds .spkbtn >> nth=2"); await w.keyboard.type("وأنا كمان");
  await app.evaluate(() => { global.__slow = true; });
  await w.click("#dGen"); await w.waitForTimeout(400);
  ok(await w.$eval('.nav[data-id="dialog"] .navst', (e) => e.classList.contains("busy")), "sidebar spinner while the dialogue is generating");
  await w.screenshot({ path: SHOTS + "/04b_dialog_busy.png" });
  await w.waitForFunction(() => /✓/.test((document.querySelector("#pg-dialog .status-slot") || {}).textContent || ""), null, { timeout: 15000 });
  await app.evaluate(() => { global.__slow = false; });
  const calls = await app.evaluate(() => global.__ttsCalls);
  ok(calls.length === 2 && calls[0] === 2 && calls[1] === 1, "3 speakers → split into requests with ≤ 2 voices: " + JSON.stringify(calls));
  ok(await w.$eval('.nav[data-id="dialog"] .navst', (e) => e.classList.contains("ok")), "sidebar ✓ when done");
  ok(fs.existsSync(docs + "/حوارات/صباح الخير صباح النور.wav"), "dialogue saved with text name");
  await shot("04_dialog");
  // transcribe from a file (the generated wav)
  await w.click('.nav[data-id="transcribe"]');
  await w.click("#tSrc > div >> nth=2"); await w.waitForTimeout(300);
  await shot("05a_transcribe_input");
  await w.click("#tGo"); await w.waitForTimeout(3000);
  ok(/أهلا بيكم/.test(await w.inputValue("#tText")), "transcript text");
  await w.click("#tFmt .selhead"); await w.click("#tFmt .selit:has-text('SRT')");
  ok(/00:00:00,\d{3} --> /.test(await w.inputValue("#tText")), "SRT format view");
  const tdir = docs + "/تفريغ"; const tf = fs.readdirSync(tdir);
  ok(tf.some((x) => x.endsWith(".txt")) && tf.some((x) => x.endsWith(".srt")), "transcript auto-saved as TXT + SRT: " + tf.join());
  await shot("05_transcribe");
  // captions from transcript, green-screen bg vertical
  await w.click("#tToCap"); await w.waitForTimeout(1500);
  await w.click("#cSize >> text=طولي 9:16"); await w.click("#cBg >> text=كروما خضراء");
  await w.click("#cMov"); await w.waitForTimeout(6000);
  const cdir = docs + "/كابشن"; const cf = fs.existsSync(cdir) ? fs.readdirSync(cdir) : [];
  ok(cf.some((x) => x.endsWith(".mov")), "caption MOV exported: " + cf.join());
  const mov = cf.find((x) => x.endsWith(".mov")); if (mov) fs.copyFileSync(cdir + "/" + mov, SHOTS + "/cap_green.mov");
  await w.evaluate(() => { document.getElementById("main").scrollTop = 0; });
  await shot("06_captions");
  await w.evaluate(() => { document.getElementById("main").scrollTop = 900; }); await w.hover("#cAnims .tile >> nth=2"); await w.waitForTimeout(500);
  await shot("06b_captions_styles");
  // tools: dialect convert
  await w.click('.nav[data-id="tools"]');
  await w.click(".ttab >> nth=0"); await w.click("#ttUse"); await w.click("#ttGo"); await w.waitForTimeout(1500);
  ok(fs.existsSync(docs + "/أدوات") && fs.readdirSync(docs + "/أدوات").some((x) => /^لهجة /.test(x)), "tool result auto-saved: " + (fs.existsSync(docs + "/أدوات") ? fs.readdirSync(docs + "/أدوات").join() : ""));
  ok((await w.$$eval("#toolRecs .rec", (e) => e.length)) === 1, "tool has its own records");
  await shot("08_tools");
  await w.click(".ttab >> nth=1"); await w.waitForTimeout(300); await shot("08b_tools_vconv");
  // brand pronunciation from the voice page (modal, recording saved with the entry)
  await w.click('.nav[data-id="voice"]');
  ok((await w.$$eval("#vVoice svg.gem", (e) => e.length)) >= 1 && (await w.$$eval(".lblgem svg.gem", (e) => e.length)) === 1, "Gemini voice picker marked with its icon");
  await w.click("#vBrandNew"); await w.waitForTimeout(250); await w.fill("#mbW", "Dhad"); await w.fill("#mbS", "ضَاد");
  await w.click("#mbMic"); await w.waitForTimeout(1200); await w.click("#mbMic"); await w.waitForTimeout(1500);
  await w.fill("#mbS", "ضَاد");
  await w.screenshot({ path: SHOTS + "/10_brand_modal.png" });
  await w.click("#mbSave"); await w.waitForTimeout(500);
  const lex = await w.evaluate(() => DATA.lexicon);
  ok(lex.length === 1 && lex[0].audio && fs.existsSync(lex[0].audio), "brand saved with the user's recording: " + (lex[0] && lex[0].audio));
  await w.fill("#vText", "أهلا بيكم في Dhad النهارده"); await w.dispatchEvent("#vText", "input");
  ok((await w.$$eval("#vBrands .brand", (e) => e.length)) === 1, "brand found in the text and shown as a chip");
  await w.click("#vGen"); await w.waitForTimeout(2500);
  ok(/ضَاد/.test(await app.evaluate(() => global.__last.contents[0].parts[0].text)), "saved pronunciation used in the voice text");
  await w.evaluate(() => { document.getElementById("main").scrollTop = 0; });
  await w.screenshot({ path: SHOTS + "/11_voice_brand.png" });
  // languages
  await w.click('.nav[data-id="transcribe"]'); await w.click("#tLang .selhead");
  const nl = await w.$$eval("#tLang .selit", (e) => e.length);
  ok(nl >= 20, "transcription languages: " + nl);
  await w.fill("#tLang .selmenu input", "Turk"); ok((await w.$$eval("#tLang .selit", (e) => e.length)) === 1, "language search");
  await w.keyboard.press("Escape"); await w.mouse.click(5, 5);
  await w.click('.nav[data-id="tools"]'); await w.click(".ttab >> nth=0"); await w.waitForTimeout(200);
  ok(await w.isVisible("#tpanel .help"), "help box in each tool");
  await w.click('.nav[data-id="library"]'); await w.waitForTimeout(300);
  ok((await w.$$eval("#lList .rec", (e) => e.length)) >= 6, "library lists all files");
  await shot("09_library");
  { const n0 = (await w.$$("#lList .rec")).length;
    const del = () => w.click("#lList .rec >> nth=0 >> .btn >> nth=-1");
    await del(); ok(/سلة المحذوفات/.test(await w.textContent(".modal .delwarn")), "library delete warns first");
    await w.click(".modal .no"); ok((await w.$$("#lList .rec")).length === n0, "cancel keeps the file");
    await del(); await w.click(".modal .only"); await w.waitForTimeout(200); ok((await w.$$("#lList .rec")).length === n0 - 1, "removed from the library only"); }
  ok(errs.length === 0, "no page errors " + JSON.stringify(errs.slice(0, 4)));
  await app.close();
  console.log(fails ? fails + " FAILED" : "ALL PASSED");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
