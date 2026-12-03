// カレンダー その2: (年 turned by a swipe: 年 taken out, 2026-11-24); (a ふりかえり being typed, not redrawn under the finger: the
// ふりかえり taken out at the user's call, 2026-12-03, tools/REMOVED.md) the plan opened, drawn again by another device's
// change, with no ふりかえり to type in, the one written before kept
process.env.URL0 = process.env.URL0 || "http://localhost:8772/";
const { chromium } = require("playwright");
const { phone, seed, at, P } = require("./lib");
const { make, today } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1 });
  await seed(p, make(), "calendar"); await p.waitForTimeout(1000);
  // ⑦ 年 (and its swipe): taken out at the user's call (2026-11-24, tools/REMOVED.md)
  ok(!(await p.$('#calViews button[data-view="year"]')) && !(await p.$("#calYear")), "⑦ 年: gone");
  // ⑩ the plan opened (説明会, over), drawn again by a change elsewhere (another device's): no ふりかえり to type in (taken
  // out, 2026-12-03); 英会話's written before (11/4) kept as it was
  await p.click('#calViews button[data-view="month"]'); await p.waitForTimeout(400);
  await p.evaluate(() => [...document.querySelectorAll(".cal-day")].find((x) => x.getAttribute("aria-label").startsWith("11月10日")).click()); await p.waitForTimeout(700);
  await p.locator("#calDayList .row-btn", { hasText: "説明会" }).click(); await p.waitForTimeout(700);
  ok(!(await p.$("#edNoteText")), "⑩ (taken out) no ふりかえり to type in");
  await p.evaluate(() => window.dispatchEvent(new StorageEvent("storage", { key: "tsumikasane:events" }))); await p.waitForTimeout(300);
  ok(!(await p.$("#edNoteText")) && (await p.inputValue("#edTitle")) === "説明会", "⑩ drawn again: the plan still open, no ふりかえり");
  const evs = JSON.parse(await p.evaluate((P) => localStorage.getItem(P + "events"), P));
  ok(!evs.find((e) => e.id === "e7").notes && evs.find((e) => e.id === "e5").notes?.["2026-11-04"]?.text === "発音をほめられた", "⑩ none written now; the one before kept", evs.find((e) => e.id === "e5").notes);
  ok(!p.errs.length, "no error", p.errs);
  console.log(fails ? `${fails} FAILED` : "ALL OK");
  await b.close();
})();
