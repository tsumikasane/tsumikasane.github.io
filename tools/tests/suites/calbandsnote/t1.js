// カレンダー (the user's call, 2026-11-30): under 新しい予定と表示 in the gear, 「時限の帯は、時間割の授業がある曜日に、学期の
// あいだ出ます。」 taken out. Kept: 新しい予定の長さ, 月のマスに時刻 and 週・日に時限の帯, and the bands themselves: turned on,
// 週 has them on a weekday the timetable's classes run (in its term), none on a Sunday; no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-11-16"; // (a Monday: 週 from 11/15)
const TT = { id: "timetable", from: "2026-10-01", to: "2027-02-10", items: [{ id: "c1", wd: 1, p: 1, name: "線形代数", room: "A101" }, { id: "c2", wd: 3, p: 2, name: "英語", room: "B202" }], updatedAt: 1 };
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T09:00:00+09:00`), { deviceScaleFactor: 1 });
  await seed(p, { settings: [TT] }, "calendar"); await p.waitForTimeout(900);
  await p.click("#calSettings"); await p.waitForTimeout(900);
  const g = await p.evaluate(() => ({ text: document.body.innerText, kept: ["cal17Len", "cal17BarTime", "cal17Bands"].filter((id) => document.getElementById(id)).length,
    head: [...document.querySelectorAll("h3.group-head")].some((h) => h.textContent === "新しい予定と表示") }));
  ok(!/時限の帯は、時間割の授業がある曜日に|学期のあいだ出ます/.test(g.text), "1. no 「時限の帯は、時間割の授業がある曜日に、学期のあいだ出ます。」");
  ok(g.head && g.kept === 3, "2. 新しい予定と表示 with 新しい予定の長さ・月のマスに時刻・週・日に時限の帯 kept", g.kept);
  // (the next heading as near as the others: よく使うに出さない予定, the box under the section (with no plan kept out of
  // よく使う, taking no room), taken out with the day's よく使う at the user's call, 2026-12-09, calnooften)
  const gap = await p.evaluate(() => { const f = document.getElementById("cal17Form").getBoundingClientRect(), n = document.getElementById("cal10Up").getBoundingClientRect(); return { back: !!document.getElementById("cal9OftenBack"), gap: Math.round(n.top - f.bottom) }; });
  ok(!gap.back && gap.gap <= 20, "2b. no extra room under it (よく使うに出さない予定: taken out, 2026-12-09)", gap);
  await p.locator("#cal17Form").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calbandsnote.png" });
  await p.check("#cal17Bands"); await p.waitForTimeout(500);
  ok((await ls(p, "settings")).find((x) => x.id === "calendar")?.bands17 === true, "3. 時限の帯 turned on, kept");
  await p.click("#sheetDone").catch(() => {}); await p.waitForTimeout(700);
  await p.click('#calViews [data-view="week"]'); await p.waitForTimeout(900);
  const bands = await p.evaluate(() => ({ mon: document.querySelectorAll('.tg-col[data-day="2026-11-16"] .cal17-band').length, sun: document.querySelectorAll('.tg-col[data-day="2026-11-15"] .cal17-band').length }));
  ok(bands.mon > 0 && bands.sun === 0, "4. 週: the bands on Monday 11/16, none on Sunday 11/15", bands);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
