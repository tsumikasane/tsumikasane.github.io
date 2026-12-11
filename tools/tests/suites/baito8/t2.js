// バイト その8 ⑨⑩: what is pressed and typed (④ は使う人が消した: 2026-11-18)
process.env.URL0 = process.env.URL0 || "http://localhost:8868/";
const { chromium } = require("playwright");
const { P, at, phone, seed, openShift } = require("./lib");
const { DATA, today } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today));
  await p.addInitScript(() => { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); window.__copied = ""; Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t) => { window.__copied = t; } }, configurable: true }); });
  await seed(p, DATA, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(900);
  // ⑨ 代わりのお願い (「代わりの人を探している」 and 「代わりのお願いを文字で送る」 in the sheet): taken out at the user's
  // call (2026-12-12, tools/REMOVED.md, baitonoseek): none in t27's sheet; saved, nothing copied, no mark put on
  await openShift(p, "t27");
  ok(!(await p.$("#recForm #reShiftSeek, #recForm #bt8SwapSend, #recForm .bt8-swap")) && !/代わりの人を探している|代わりのお願い/.test(await txt(p, "#recForm")), "⑨ (taken out) none in the sheet");
  await p.locator("#recSave").click(); await p.waitForTimeout(500);
  ok(!(await p.evaluate(() => window.__copied)) && !("seeking" in (await ls(p, "shifts")).find((x) => x.id === "t27")), "⑨ saved: nothing copied, no mark");
  // ⑩ これから時給が変わる日: taken out at the user's call (2026-11-19, tools/REMOVED.md); wageNext stays on the job
  await p.click("#moneySettings"); await p.waitForTimeout(500);
  ok(!(await p.$('#jobForms [data-job="j1"] .bt8-next')) && !(await txt(p, "#jobForms")).includes("これから時給が変わる日"), "⑩ gone from the job's form");
  ok(!(await txt(p, "#jobForms")).includes("時給が変わったとき"), "その2 ④ 時給が変わったとき: gone from the job's form");
  const j = (await ls(p, "settings")).find((s) => s.id === "jobs").items[0];
  ok(j.wageNext && j.wageNext.from === "2026-12-01" && j.wageNext.wage === 1100, "⑩ wageNext kept: " + JSON.stringify(j.wageNext));
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})();
