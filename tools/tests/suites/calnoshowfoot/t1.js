// カレンダー (the user's call, 2026-11-30; the words alone, as the user picked when asked): under the gear's 表示,
// 「記録のしるし：日記 運動 勉強 体重」 and 「週・日では、この時間帯を大きく出します。外の時間の予定は ↑ ↓ と件数で出ます。」
// taken out. What they told of kept: the switch 記録のしるし and the hours (空き時間, 週・日), the marks on the month (a day
// with 日記 and 運動), and in 週 (6時〜24時) a plan at 5:00 said as ↑1; no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-11-30", NOW = Date.parse(`${DAY}T09:00:00+09:00`);
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const DATA = {
  events: [{ id: "e1", title: "早朝ラン", date: "2026-12-01", time: "05:00", endTime: "05:30", createdAt: 1 }],
  journal: [{ id: "2026-11-28", date: "2026-11-28", text: "日記の本文", createdAt: T("2026-11-28", "21:00") }],
  workouts: [{ id: "w1", date: "2026-11-28", type: "エアロバイク", minutes: 30, createdAt: T("2026-11-28", "18:00") }],
};
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(NOW), { deviceScaleFactor: 1 });
  await seed(p, DATA, "calendar"); await p.waitForTimeout(900);
  // 2. the month: 11/28 with its two marks
  const mk = await p.evaluate(() => { const c = [...document.querySelectorAll(".cal-day")].find((x) => (x.getAttribute("aria-label") || "").startsWith("11月28日")); return c ? c.querySelectorAll(".marks i").length : -1; });
  ok(mk === 2, "2. the month: the marks of 日記 and 運動 on 11/28 (記録のしるし kept)", mk);
  // 1. the gear
  await p.click("#calSettings"); await p.waitForTimeout(900);
  const g = await p.evaluate(() => ({ text: document.body.innerText, legend: !!document.querySelector(".mark-legend, #calShowFoot, #cal3HourFoot"),
    kept: ["calMarks", "calFreeFrom", "calFreeTo", "cal3HourFrom", "cal3HourTo"].filter((id) => document.getElementById(id)) }));
  ok(!g.legend && !/記録のしるし：|この時間帯を大きく出します|↑ ↓ と件数/.test(g.text), "1. the gear: neither line under 表示", { legend: g.legend });
  ok(g.kept.length === 5, "1. the switch 記録のしるし, 空き時間の時間帯 and 週・日の時間帯 kept", g.kept);
  await p.locator("#calShowForm").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calnoshowfoot.png" });
  await p.click("#sheetDone").catch(() => {}); await p.waitForTimeout(700);
  // 3. 週: a plan at 5:00, out of 6時〜24時, said as ↑1
  await p.click('#calViews [data-view="week"]'); await p.waitForTimeout(900);
  const up = await p.evaluate(() => [...document.querySelectorAll("#tgBody .cal3-out.up")].map((x) => x.textContent));
  ok(up.includes("↑1"), "3. 週: the plan at 5:00 said as ↑1 (週・日の時間帯 kept)", up);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
