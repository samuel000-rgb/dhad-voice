// Runs the engine's audio functions outside the app:  node desktop/audio.test.js [recording.wav …]
const fs = require("fs"), path = require("path"), vm = require("vm");
const src = fs.readFileSync(path.join(__dirname, "../plugin/main.js"), "utf8");
const app = fs.readFileSync(path.join(__dirname, "desktop2/app.js"), "utf8");
const grab = (s, name) => { const m = new RegExp("^( *)function " + name + "\\([\\s\\S]*?^\\1}", "m").exec(s); if (!m) throw new Error("missing " + name); return m[0]; };
const { audioSamples, cleanAudio, pcmToWav, recTitle } = vm.runInNewContext(
  "const LEAD_MS = " + /const LEAD_MS = (\d+)/.exec(src)[1] + ";" + ["audioSamples", "cleanAudio", "pcmToWav"].map((n) => grab(src, n)).join("\n") +
  "\nconst baseName = (p) => p.split(/[\\\\/]/).pop();\n" + grab(app, "recTitle") + "\n({ audioSamples, cleanAudio, pcmToWav, recTitle })",
  { Uint8Array, Float32Array, Uint16Array, DataView, ArrayBuffer });
let fails = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const R = 24000, cat = (...a) => new Uint8Array(Buffer.concat(a.map((x) => Buffer.from(x))));
const i16 = (b) => new Int16Array(b.slice().buffer);
const peak = (a, from, to) => { let p = 0; for (let i = Math.max(0, from | 0); i < Math.min(a.length, to | 0); i++) p = Math.max(p, Math.abs(a[i])); return p; };

// speech-like tone from the very first sample to 50 ms before the end
const n = R * 2, tone = new Int16Array(n);
for (let i = 0; i < n - R * 0.05; i++) tone[i] = 8000 * Math.sin(2 * Math.PI * 200 * i / R) * (0.7 + 0.3 * Math.sin(i / 1500));
const raw = new Uint8Array(tone.buffer), body = new Uint8Array(7631);
for (let i = 0, s = 7; i < body.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; body[i] = i % 600 < 430 ? 32 + ((s >> 16) % 90) : s >> 16; }   // mostly text, like the real chunk
const head = Buffer.alloc(8); head.write("C2PA"); head.writeUInt32LE(body.length, 4);
const c2pa = cat(head, body, [0]);
const wav = new Uint8Array(pcmToWav(raw, R, 1, 16));
const open = wav.slice(); new DataView(open.buffer).setUint32(40, 0xffffffff, true);
const wav48 = new Uint8Array(pcmToWav(raw, 48000, 1, 16));

const same = (b) => Buffer.compare(Buffer.from(audioSamples(b, R).pcm), Buffer.from(raw)) === 0;
ok(same(raw), "plain PCM is untouched");
ok(same(wav), "WAV header removed");
ok(same(cat(wav, c2pa)), "WAV + C2PA chunk → samples only");
ok(same(cat(open, c2pa)), "WAV with open-ended size + C2PA → samples only");
ok(same(cat(raw, c2pa)), "raw PCM + C2PA → samples only");
ok(audioSamples(wav48, R).rate === 48000, "sample rate read from the WAV header");

const out = i16(cleanAudio(audioSamples(cat(wav, c2pa), R).pcm, R));
ok(peak(out, 0, R * 0.249) === 0, "a quarter second of silence before the first word");
ok(peak(out, R * 0.25, R * 0.3) > 2000, "speech starts right after it (first word not cut)");
ok(peak(out, 0, out.length) < 9500, "no burst in the take (peak " + peak(out, 0, out.length) + ")");
ok(peak(i16(cleanAudio(raw, R, 30)), R * 0.03, R * 0.08) > 2000, "dialogue lines after the first keep the short lead");

const T = "يا عم صباح الفل";
ok(recTitle({ title: T, path: "C:\\x\\" + T + ".wav" }) === T, "first take has no number");
ok(recTitle({ title: T, path: "C:\\x\\" + T + " (7).wav" }) === T + " (7)", "repeated take is numbered in the list");
ok(recTitle({ title: "تفريغ آخر", path: "C:\\x\\ملف.wav" }) === "تفريغ آخر", "other titles are unchanged");

// optional: saved recordings that still contain the burst
process.argv.slice(2).forEach((f) => {
  const b = new Uint8Array(fs.readFileSync(f)), a = i16(audioSamples(b, R).pcm);
  console.log("INFO " + path.basename(f) + " " + (a.length / R).toFixed(2) + "s, peak of last 0.3s " + peak(a, a.length - R * 0.3, a.length));
});
console.log(fails ? fails + " FAILED" : "ALL PASSED"); process.exit(fails ? 1 : 0);
