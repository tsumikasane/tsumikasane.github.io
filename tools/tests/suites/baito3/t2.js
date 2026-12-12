// バイト その3 the settings (⑧ シフト希望 は使う人が消した: 2026-11-18; ⑨ 給料日のお知らせ, 2026-12-12: none of it, in the settings or sent)
process.env.URL0 = process.env.URL0 || "http://localhost:8861/";
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { DATA, today } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const st = (p) => p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings")) || []).find((s) => s.id === "bt3") || {}, P);
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today));
  await p.addInitScript(() => { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); window.__copied = ""; Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t) => { window.__copied = t; } }, configurable: true }); });
  await seed(p, DATA, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(800);
  // the settings: 週の上限, 月の目標 (給料日のお知らせ: taken out, 2026-12-12)
  await p.click("#moneySettings"); await p.waitForTimeout(500);
  ok(await p.inputValue("#bt3WeekMax") === "20" && await p.inputValue("#bt3Aim") === "60000", "settings shown");
  await p.fill("#bt3WeekMax", "28"); await p.press("#bt3WeekMax", "Tab"); await p.waitForTimeout(300);
  ok((await st(p)).weekMax === 28, "④ limit saved");
  // ⑨ 給料日のお知らせ (its switch and 時刻, and the お知らせ, きょうは給料日 at 09:00 on 11/25 for October's pay, till then):
  // taken out at the user's call, 2026-12-12 (tools/REMOVED.md): none in the settings; none sent, though bt3's payOn is on
  ok(!(await p.$("#bt3PayOn")) && !(await p.$("#bt3PayAt")) && !(await p.$("#bt3PayForm")), "⑨ (taken out) none in the settings");
  await p.evaluate((P) => { const all = JSON.parse(localStorage.getItem(P + "settings")) || [], x = all.find((s) => s.id === "bt3"); x.payOn = true; x.payAt = "09:00"; localStorage.setItem(P + "settings", JSON.stringify(all)); }, P);
  await p.reload(); await p.waitForTimeout(800);
  const s9 = await st(p);
  ok(s9.payOn === true && s9.weekMax === 28, "⑨ (taken out) bt3's payOn stays saved, the rest too", s9);
  const al = await p.evaluate(() => window.__bt3.alarms(Date.now()).filter((a) => String(a.tag).startsWith("bt3-pay:") || /給料日/.test(a.title || "")));
  ok(!al.length, "⑨ (taken out) no きょうは給料日", al);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})();
