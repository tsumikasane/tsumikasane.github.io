// バイト (the user's call, 2026-12-16, 保留中の修正案の43: 勤務カレンダーの日の一覧の「予定 17:00〜22:00（＋30 分）」を機能ごと
// 削除): a day pressed in 勤務カレンダー lists its shifts without the plan nor the difference (longer: （＋○ 分）, shorter:
// （−○ 分）); the time worked and the pay kept. Kept too (the day's mark, 予定とちがう勤務あり: taken out at the user's call, 2026-12-19, 「84、85をお願い」): the shift opened (予定; its 実際 row taken out 2026-12-18),
// and each shift's plan as it was. (The calendar's own day list's 予定 ○・実際 ○（＋○ 分）: taken out too at the user's call,
// 2026-12-19, 「72をお願い」: the time worked and the pay there.) Dark at 320 wide, nothing going out
// sideways. No page errors; the real notification server never asked. (The job and its times are made up)
const { chromium } = require("playwright");
const { URL0, P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const at = (s) => new Date(s + "+09:00");
const T = Date.parse("2026-12-01T09:00:00+09:00");
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
const shiftsOf = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "shifts") || "[]"), P);
const DATA = {
  shifts: [
    { id: "s1", date: "2026-12-14", start: "17:00", end: "22:30", rest: 0, jobId: "j1", plan: { start: "17:00", end: "22:00" }, createdAt: T },
    { id: "s2", date: "2026-12-11", start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T + 1 },
    { id: "s4", date: "2026-12-10", start: "17:00", end: "21:30", rest: 0, jobId: "j1", plan: { start: "17:00", end: "22:00" }, createdAt: T + 2 },
  ],
  settings: [{ id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, fare: 0, night: true, cutoff: 0, payday: 25 }], updatedAt: T }],
};
async function open(b, o = {}, hash = "money") {
  const p = await phone(b, at("2026-12-16T10:00:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, hash);
  if (hash === "money") { await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(900); }
  return p;
}
const pickDay = async (p, d) => { if ((await p.getAttribute(`#bt6Cal button[data-day="${d}"]`, "aria-pressed")) !== "true") { await p.click(`#bt6Cal button[data-day="${d}"]`); await p.waitForTimeout(300); } };
const dayRow = (p, id) => p.evaluate((id) => document.querySelector(`#bt6Cal li:has([data-edit="${id}"])`)?.innerText.replace(/\s+/g, " ").trim() || "", id);
const cell = (p, d) => p.evaluate((d) => { const c = document.querySelector(`#bt6Cal button[data-day="${d}"]`); return { off: c.classList.contains("off"), label: c.getAttribute("aria-label") }; }, d);
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
const noPlan = (row) => !row.includes("予定") && !row.includes("（＋") && !row.includes("（−");
(async () => {
  const b = await chromium.launch();
  let p = await open(b);
  // 1. 12/14 (worked 30 分 longer): 17:00〜22:30, 5 時間 30 分, 5,625 円; no 予定 17:00〜22:00（＋30 分）
  await pickDay(p, "2026-12-14");
  let row = await dayRow(p, "s1");
  ok(row.startsWith("17:00〜22:30") && noPlan(row) && row.includes("5 時間 30 分") && row.includes("5,625 円"), "1. 12/14: 17:00〜22:30・5 時間 30 分・5,625 円, no 予定 …（＋30 分）", row);
  // 2. its day: no mark (taken out 2026-12-19)
  let c = await cell(p, "2026-12-14");
  ok(!c.off && !/予定とちがう/.test(c.label || ""), "2. 12/14 not marked: no dot, no 予定とちがう勤務あり (taken out 2026-12-19)", c);
  // 3. 12/10 (worked 30 分 shorter): 17:00〜21:30, 4,500 円; no 予定 …（−30 分）. 12/11 (as planned): nothing about a plan, no mark
  await pickDay(p, "2026-12-10");
  row = await dayRow(p, "s4");
  ok(row.startsWith("17:00〜21:30") && noPlan(row) && row.includes("4,500 円"), "3. 12/10: 17:00〜21:30・4,500 円, no 予定 …（−30 分）", row);
  await pickDay(p, "2026-12-11");
  row = await dayRow(p, "s2"); c = await cell(p, "2026-12-11");
  ok(row.startsWith("17:00〜22:00") && noPlan(row) && row.includes("5,000 円") && !c.off, "3. 12/11 as planned: 17:00〜22:00・5,000 円, no mark", { row, c });
  // 4. 12/14's shift opened: 予定 17:00〜22:00 (its 実際 row, 「実際 任意」: taken out at the user's call, 2026-12-18, tools/REMOVED.md: none)
  await pickDay(p, "2026-12-14");
  await p.click('#bt6Cal [data-edit="s1"]'); await p.waitForTimeout(500);
  const v = await p.evaluate(() => ["reStart", "reEnd", "reActStart", "reActEnd"].map((id) => document.getElementById(id)?.value ?? null));
  ok(JSON.stringify(v) === JSON.stringify(["17:00", "22:00", null, null]), "4. opened: 予定 17:00〜22:00, no 実際 row (taken out 2026-12-18)", v);
  await p.reload(); await p.waitForTimeout(900);
  // 5. kept as they were: each shift's plan
  const s = await shiftsOf(p), s1 = s.find((x) => x.id === "s1"), s4 = s.find((x) => x.id === "s4");
  ok(s1?.plan?.start === "17:00" && s1?.plan?.end === "22:00" && s1?.end === "22:30" && s4?.plan?.end === "22:00" && s4?.end === "21:30", "5. the plans kept as they were", { s1, s4 });
  ok(p.errs.length === 0 && p.real.length === 0, "5. no errors, the real server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 6. the calendar's own day list: no 予定 ○・実際 ○（＋○ 分） either (taken out 2026-12-19); 5 時間 30 分 kept
  p = await open(b, {}, "calendar");
  await p.locator('.cal-day[aria-label^="12月14日"]').first().click(); await p.waitForTimeout(600);
  const day = await txt(p, "#calDayList");
  ok(day.includes("5 時間 30 分") && !/予定|実際|（＋/.test(day), "6. the calendar's day list: 5 時間 30 分, no 予定 17:00〜22:00・実際 17:00〜22:30（＋30 分）", day);
  ok(p.errs.length === 0 && p.real.length === 0, "6. no errors, the real server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 7. dark at 320 wide: the same, no sideways scroll
  p = await open(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await pickDay(p, "2026-12-14");
  row = await dayRow(p, "s1");
  ok(row.startsWith("17:00〜22:30") && noPlan(row) && row.includes("5,625 円") && !(await wide(p)), "7. dark at 320 wide: the same, no sideways scroll", row);
  ok(p.errs.length === 0 && p.real.length === 0, "7. no errors, the real server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
