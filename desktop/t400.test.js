// e2e: the text model rejects thinkingBudget with 400 → translation still works
const { _electron: electron } = require("playwright"); const fs = require("fs");
(async () => {
  const home = fs.mkdtempSync("/tmp/dhad400-");
  const app = await electron.launch({ executablePath: "/home/claude/app/node_modules/electron/dist/electron", args: ["/home/claude/app", "--no-sandbox"], env: Object.assign({}, process.env, { HOME: home, XDG_CONFIG_HOME: home + "/.config" }) });
  await app.evaluate(({ ipcMain }) => {
    global.__shapes = [];
    ipcMain.removeHandler("http.request");
    ipcMain.handle("http.request", async (e, url, opts) => {
      const b = JSON.parse(opts.body), tc = b.generationConfig.thinkingConfig;
      global.__shapes.push(tc ? Object.keys(tc)[0] : "none");
      if (tc) return { ok: false, status: 400, text: JSON.stringify({ error: { message: "Request contains an invalid argument." } }) };
      return { ok: true, status: 200, text: JSON.stringify({ candidates: [{ content: { parts: [{ text: "What are you doing today?" }] } }] }) };
    });
  });
  const w = await app.firstWindow(); await w.waitForTimeout(1500); await w.click("#tour .tskip"); await w.waitForTimeout(200);
  await w.click('.nav[data-id="settings"]'); await w.fill("#sKey", "AIzaX1234"); await w.click("#sKeySave"); await w.waitForTimeout(200);
  await w.click('.nav[data-id="tools"]'); await w.click(".ttab >> nth=2"); await w.fill("#ttIn", "عامل ايه النهاردة؟"); await w.click("#ttGo"); await w.waitForTimeout(2000);
  const res = await w.inputValue("#toolResult textarea").catch(() => "");
  const shapes = await app.evaluate(() => global.__shapes);
  console.log(res === "What are you doing today?" ? "PASS translation works after 400" : "FAIL " + res, JSON.stringify(shapes));
  await w.click(".ttab >> nth=2"); await w.fill("#ttIn", "صباح الخير"); await w.click("#ttGo"); await w.waitForTimeout(1500);
  const shapes2 = await app.evaluate(() => global.__shapes);
  console.log(shapes2.length === shapes.length + 1 ? "PASS remembers the working request shape" : "FAIL " + JSON.stringify(shapes2));
  await app.close();
})();
