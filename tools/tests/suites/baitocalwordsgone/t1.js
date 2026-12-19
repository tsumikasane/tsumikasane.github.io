// バイト, three taken out at the user's call, 2026-12-19 (「70、71、72をお願い」):
// 70. as a shift goes in right after a plan, closer than the way there: 「○○（〜○:○○）のあと ○ で、通勤の ○ より短いです」 no more
//     said; 勤務を記録しました said; the shift saved; the plan and the job's 通勤 as they were.
// 71. バイトの設定's 交通費: 円 without 「（1回）」 (時給's 円 as it was); the 交通費 put in saved, shown again; 1回ごと・1か月ごと
//     as it was.
// 72. the calendar's day list: a shift worked other than planned without 予定 ○・実際 ○（＋○ 分）, its time worked and pay kept;
//     one as planned keeps 17:00〜22:00; the shift's 予定 and 実際 kept; 記録's day page keeps 予定 ○・実際 ○（＋○ 分）.
// After a reload too; dark and 320 wide; no errors; the real notification server never asked. (Made-up job, plans and times)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-19";
const T0 = Date.parse("2026-12-01T09:00:00+09:00");
const DATA = {
  expenses: [{ id: "x1", date: "2026-12-14", kind: "out", category: "食費", amount: 300, memo: "パン", createdAt: T0 }],
  events: [{ id: "e2", title: "例の予定B", date: "2026-12-23", time: "15:00", endTime: "16:50", createdAt: T0 }],
  shifts: [
    { id: "s1", date: "2026-12-14", start: "17:00", end: "22:30", rest: 0, jobId: "j1", plan: { start: "17:00", end: "22:00" }, createdAt: T0 },
    { id: "s2", date: "2026-12-11", start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T0 + 1 },
  ],
  settings: [{ id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, fare: 400, fareMode: "month", night: true, cutoff: 0, payday: 25, commute: 30, color: "blue" }], updatedAt: T0 }],
};
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const job = async (p) => ((await ls(p, "settings")).find((s) => s.id === "jobs")?.items || []).find((j) => j.id === "j1") || {};
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? "", sel);
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
async function device(b, hash = "money", o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, hash);
  if (hash === "money") { await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); }
  await wait(p, 900);
  return p;
}
async function addShift(p, day) {
  await p.click(`#bt6Cal button[data-day="${day}"]`); await wait(p, 300);
  await p.locator("#bt6Cal .bt6-cal-day button", { hasText: "この日に勤務を入れる" }).click(); await wait(p, 500);
  await p.fill("#reStart", "17:00"); await p.fill("#reEnd", "22:00");
  if (await p.$("#reRest")) await p.fill("#reRest", "0");
  await p.click("#recSave"); await wait(p, 500);
  return p.evaluate(() => (document.querySelector("#status.show, #sheetStatus.show") || document.getElementById("status")).innerText.replace(/\s+/g, " ").trim());
}
// バイトの設定's 交通費 and 時給: the unit after each, the fare put in, its way of counting
const fareRow = (p) => p.evaluate(() => {
  const f = document.querySelector('#jobForms [data-job="j1"]'), unit = (sel) => f?.querySelector(sel)?.closest(".ffield")?.querySelector(".unit")?.textContent.trim() ?? null;
  return { fare: unit('[data-f="fare"]'), wage: unit('[data-f="wage"]'), value: f?.querySelector('[data-f="fare"]')?.value ?? null, mode: f?.querySelector('[data-f="fareMode"]')?.value ?? null, one: (f?.innerText || "").includes("（1回）") };
});
async function openCalDay(p, label) {
  if (await p.evaluate(() => document.getElementById("daySheet")?.open)) { await p.keyboard.press("Escape"); await wait(p, 500); }
  await p.locator(`.cal-day[aria-label^="${label}"]`).first().click(); await wait(p, 600);
  return txt(p, "#calDayList");
}
(async () => {
  const b = await chromium.launch();
  // ── 70. a shift right after 例の予定B (〜16:50), the way there 30 分: nothing said (勤務を記録しました: taken out 2026-12-19)
  let p = await device(b);
  let said = await addShift(p, "2026-12-23");
  ok(!/記録しました/.test(said), "70. 勤務を入れる（例の予定Bのすぐあと）：「勤務を記録しました」も出ない（2026-12-19「125の残りをお願い」で消した）", said);
  ok(!/より短いです|（〜16:50）のあと|通勤の/.test(said), "70. 「○○（〜○:○○）のあと ○ で、通勤の ○ より短いです」がない", said);
  const sh = (await ls(p, "shifts")).find((x) => x.date === "2026-12-23");
  ok(sh && sh.start === "17:00" && sh.end === "22:00" && sh.jobId === "j1", "70. 勤務は記録された", sh);
  const ev = (await ls(p, "events")).find((x) => x.id === "e2"), j0 = await job(p);
  ok(ev && ev.time === "15:00" && ev.endTime === "16:50" && j0.commute === 30, "70. 予定と通勤の時間はそのまま", { ev, commute: j0.commute });
  // ── 71. バイトの設定: 交通費 円, no （1回）; 時給 円 as it was; 1か月ごと as it was
  await p.click("#moneySettings"); await wait(p, 700);
  let r = await fareRow(p);
  ok(r.fare === "円" && !r.one, "71. 交通費の単位は「円」だけ（「（1回）」がない）", r);
  ok(r.wage === "円" && r.value === "400" && r.mode === "month", "71. 時給の「円」・交通費 400・1か月ごとはそのまま", r);
  await p.fill('#jobForms [data-job="j1"] [data-f="fare"]', "350"); await wait(p, 1100);
  let j1 = await job(p);
  ok(j1.fare === 350 && j1.fareMode === "month" && j1.commute === 30, "71. 交通費 350 は保存され、1か月ごと・通勤もそのまま", j1);
  ok(!p.errs.length && !p.real.length, "70・71. エラーなし・本物の通知サーバーに聞いていない", [p.errs, p.real]);
  // after a reload: the same
  await p.reload(); await wait(p, 900);
  await p.click("#moneySettings"); await wait(p, 700);
  r = await fareRow(p);
  ok(r.fare === "円" && !r.one && r.value === "350" && r.mode === "month", "読み込み直しても：交通費 350 円・（1回）なし・1か月ごと", r);
  await p.context().close();
  // ── 72. the calendar's day list
  p = await device(b, "calendar");
  let day = await openCalDay(p, "12月14日");
  ok(day.includes("5 時間 30 分・5,625 円") && !/予定|実際|（＋/.test(day), "72. 12/14（予定とちがう勤務）：5 時間 30 分・5,625 円、「予定 ○・実際 ○（＋30 分）」がない", day);
  day = await openCalDay(p, "12月11日");
  ok(day.includes("17:00〜22:00・5 時間・5,000 円") && !/予定|実際/.test(day), "72. 12/11（予定どおり）：17:00〜22:00・5 時間・5,000 円のまま", day);
  const s1 = (await ls(p, "shifts")).find((x) => x.id === "s1");
  ok(s1 && s1.start === "17:00" && s1.end === "22:30" && s1.plan?.start === "17:00" && s1.plan?.end === "22:00", "72. 勤務の予定と実際の記録はそのまま", s1);
  await p.reload(); await wait(p, 900);
  day = await openCalDay(p, "12月14日");
  ok(day.includes("5 時間 30 分・5,625 円") && !/予定|実際|（＋/.test(day), "読み込み直しても：12/14 に「予定 ○・実際 ○」がない", day);
  ok(!p.errs.length && !p.real.length, "72. エラーなし・本物の通知サーバーに聞いていない", [p.errs, p.real]);
  await p.context().close();
  // 記録's day page keeps the words (not asked to be taken out)
  p = await device(b, "records");
  await p.locator('#sumCards .sum-open[data-kind="money"]').click(); await wait(p, 800);
  await p.locator("#recList .rec-day-open").first().click(); await wait(p, 1200);
  const plans = await txt(p, "#recDayBody .rec4-plans");
  ok((await txt(p, "#recDayTitle")).startsWith("12月14日") && plans.includes("予定 17:00〜22:00・実際 17:00〜22:30（＋30 分）"), "記録の日のページの勤務の行は「予定 17:00〜22:00・実際 17:00〜22:30（＋30 分）」のまま", plans);
  ok(!p.errs.length && !p.real.length, "記録の日のページ：エラーなし・本物の通知サーバーに聞いていない", [p.errs, p.real]);
  await p.context().close();
  // ── 320 wide and dark: the calendar's day and バイトの設定, nothing going out sideways
  p = await device(b, "calendar", { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  day = await openCalDay(p, "12月14日");
  ok(day.includes("5,625 円") && !/予定|実際/.test(day) && !(await wide(p)), "320幅・ダーク：カレンダーの日の一覧に予定・実際なし、横にはみ出さない", day);
  await p.context().close();
  p = await device(b, "money", { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await p.click("#moneySettings"); await wait(p, 700);
  r = await fareRow(p);
  ok(r.fare === "円" && !r.one && !(await wide(p)), "320幅・ダーク：交通費は「円」、横にはみ出さない", r);
  ok(!p.errs.length && !p.real.length, "320幅・ダーク：エラーなし・本物の通知サーバーに聞いていない", [p.errs, p.real]);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
