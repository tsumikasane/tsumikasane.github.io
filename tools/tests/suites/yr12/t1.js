// この1年 as twelve small months (the user's call, 2026-11-27: as 日記's, for ToDo's 完了のふりかえり, ルーティーン and 目標
// too). ToDo's lived in 完了のふりかえり, which was taken out at the user's call (2026-12-17, tools/REMOVED.md), so here only:
// その他 has no 完了のふりかえり and nothing of it is left; no errors. (ルーティーン's: routine3; 目標's: goal15, unchanged)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const T = (d, h = 20) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const D = (id, d, h) => ({ id, text: "やること " + id, done: true, doneAt: T(d, h), createdAt: T(d, 8), updatedAt: T(d, h) });
// done: 2025-11-30 (before the twelve months), 2026-06-10, 2026-11-20 twice, today 2026-11-27; one やめた on 11/25 (not done)
const todos = [D("a", "2025-11-30"), D("b", "2026-06-10"), D("c", "2026-11-20", 9), D("d", "2026-11-20", 21), D("e", "2026-11-27", 9),
  { id: "x", text: "やめたもの", done: true, cancelled: true, doneAt: T("2026-11-25"), createdAt: T("2026-11-24"), updatedAt: T("2026-11-25") }, { id: "o", text: "まだ", done: false, createdAt: T("2026-11-26") }];
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date("2026-11-27T12:00:00+09:00"), { deviceScaleFactor: 1 });
  await seed(p, { todos }, "todo"); await p.waitForTimeout(800);
  await p.click("#todoMore"); await p.waitForTimeout(250);
  const m = await p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent));
  ok(m.length > 0 && !m.includes("完了のふりかえり") && m.includes("週のふりかえり"), "(taken out, 2026-12-17) no 完了のふりかえり in その他; 週のふりかえり kept", m);
  ok(!(await p.$("#tdRevBody")) && !(await p.$("#tdReviewView")), "nothing of 完了のふりかえり left");
  await p.click("#todoMenuNo"); await p.waitForTimeout(300);
  ok(!p.errs.length, "no errors", p.errs);
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
