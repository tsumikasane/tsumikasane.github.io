// バイト: a shift's 予定 and 実際 (the user's call, 2026-12-12: 「バイトのシフトについて、シフト予定時間と実働時間の違いを記録する
// 機能を実装して」, 案A). The sheet's 実際 row (「実際 任意」): taken out at the user's call, 2026-12-18, tools/REMOVED.md: the sheet
// has 予定 alone. What 実際 kept before stays: the pay by the time worked, the plan beside it (勤務カレンダー's mark on the day, its dot and 「・予定とちがう勤務あり」: taken out at the user's call, 2026-12-19, 「84、85をお願い」: not there; its
// day list's 「予定 ○:○○〜○:○○（＋○ 分）」: taken out at the user's call, 2026-12-16: not said), the calendar's day list with the time
// worked and the pay (its 「予定 ○・実際 ○（＋○ 分）」: taken out at the user's call, 2026-12-19, 「72をお願い」: not said); the month's 予定より 長く・短く not said (taken out at the user's call, 2026-12-13). Saved as it is, all kept;
// the plan changed, 変更の記録 with the plan before and the time worked kept; the plan made the same as worked, none kept; 始まり
// the same as 終わり, not saved; a shift as planned follows its 予定; a new shift as planned; 320 dark; no errors
const { chromium } = require("playwright");
const { URL0, P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const at = (s) => new Date(s + "+09:00");
const T = Date.parse("2026-12-01T09:00:00+09:00");
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
const shiftsOf = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "shifts") || "[]"), P);
const DATA = {
  shifts: [{ id: "a", date: "2026-12-12", start: "17:00", end: "22:30", rest: 0, jobId: "j1", plan: { start: "17:00", end: "22:00" }, createdAt: T },
    { id: "b", date: "2026-12-05", start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T }],
  settings: [{ id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, fare: 0, night: true, cutoff: 0, payday: 25 }], updatedAt: T }],
};
async function open(b, o = {}, hash = "money") {
  const p = await phone(b, at("2026-12-12T23:00:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, hash);
  if (hash === "money") { await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(900); }
  return p;
}
const pickDay = async (p, d) => { if ((await p.getAttribute(`#bt6Cal button[data-day="${d}"]`, "aria-pressed")) !== "true") { await p.click(`#bt6Cal button[data-day="${d}"]`); await p.waitForTimeout(300); } };
const openShift = async (p, id, d) => { await pickDay(p, d); await p.click(`#bt6Cal [data-edit="${id}"]`); await p.waitForTimeout(500); };
const save = async (p) => { await p.click("#recSave"); await p.waitForTimeout(700); };
// the sheet's rows: labels, values, the 実際 boxes, and whether 予定's pair sits on one line inside the sheet
const rows = (p) => p.evaluate(() => {
  const v = (id) => document.getElementById(id)?.value ?? null, r = (id) => document.getElementById(id)?.getBoundingClientRect();
  const f = document.getElementById("recForm"), fr = f.getBoundingClientRect();
  const labels = [...f.querySelectorAll(".flabel")].map((l) => l.textContent.replace(/\s+/g, " ").trim());
  const x = r("reStart"), y = r("reEnd");
  return { labels, ps: v("reStart"), pe: v("reEnd"), act: ["reActStart", "reActEnd"].filter((id) => document.getElementById(id)).length,
    planLine: !!x && !!y && Math.abs(x.top - y.top) < 2 && x.right < y.left && x.left >= fr.left && y.right <= fr.right + 0.5 && x.width >= 60,
    names: ["reStart", "reEnd"].map((id) => document.getElementById(id)?.getAttribute("aria-label")), req: document.getElementById("reStart")?.required,
    sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth };
});
const cell = (p, d) => p.evaluate((d) => { const c = document.querySelector(`#bt6Cal button[data-day="${d}"]`); return { off: c.classList.contains("off"), label: c.getAttribute("aria-label"), dot: getComputedStyle(c, "::after").content, dotW: getComputedStyle(c, "::after").width }; }, d);
const dayRow = (p, id) => p.evaluate((id) => document.querySelector(`#bt6Cal li:has([data-edit="${id}"])`)?.innerText.replace(/\s+/g, " ").trim() || "", id);
(async () => {
  const b = await chromium.launch();
  let p = await open(b);
  // 1. 勤務カレンダー: 12/12 (実際 17:00〜22:30 put in before, 予定 17:00〜22:00) marked, its row by the time worked (5,000 + 30 分 night 625)
  await pickDay(p, "2026-12-12");
  let c = await cell(p, "2026-12-12"), row = await dayRow(p, "a");
  ok(!c.off && !/予定とちがう/.test(c.label) && c.dot === "none", "1. the day not marked: no dot, nothing said (taken out 2026-12-19)", c);
  ok(row.startsWith("17:00〜22:30") && !row.includes("予定") && !row.includes("（＋") && row.includes("5 時間 30 分") && row.includes("5,625 円"), "1. its row: 17:00〜22:30, 5 時間 30 分, 5,625 円; no 予定 17:00〜22:00（＋30 分） (taken out 2026-12-16)", row);
  c = await cell(p, "2026-12-05");
  ok(!c.off && !/予定とちがう/.test(c.label) && c.dot === "none", "1. a day as planned: no mark", c);
  ok(!/予定より|働きました/.test(await txt(p, "#jobSum")), "1. the month: no 予定より … 働きました (taken out 2026-12-13)", await txt(p, "#jobSum"));
  // 2. the sheet: 予定 17:00〜22:00 on one line, required, named; no 実際 row (taken out 2026-12-18)
  await openShift(p, "a", "2026-12-12");
  let r = await rows(p);
  ok(r.labels.includes("予定") && !r.labels.some((l) => l.startsWith("実際")) && r.act === 0 && !r.labels.includes("始まり") && !r.labels.includes("終わり"), "2. 予定 alone: no 実際 row, no 始まり・終わり rows", r);
  ok(r.ps === "17:00" && r.pe === "22:00" && r.planLine && r.req === true && JSON.stringify(r.names) === JSON.stringify(["予定の始まり", "予定の終わり"]), "2. 予定 17:00〜22:00 on one line, required, named for VoiceOver", r);
  // 3. saved as it is: the time worked and the plan kept, no 変更, still marked, 5,625 円
  await save(p);
  let a = (await shiftsOf(p)).find((x) => x.id === "a");
  ok(a.start === "17:00" && a.end === "22:30" && a.plan?.start === "17:00" && a.plan?.end === "22:00" && !a.changes, "3. saved as it is: 17:00〜22:30 worked, 予定 17:00〜22:00, no 変更", a);
  ok(!(await cell(p, "2026-12-12")).off && (await dayRow(p, "a")).includes("5,625 円"), "3. no mark (taken out 2026-12-19), 5,625 円");
  // 4. the plan changed (18:00〜22:00): the time worked kept, 変更の記録 with the plan before (17:00〜22:00)
  await openShift(p, "a", "2026-12-12"); await p.fill("#reStart", "18:00"); await save(p);
  a = (await shiftsOf(p)).find((x) => x.id === "a");
  const ch = (a.changes || [])[0] || {};
  ok(a.start === "17:00" && a.end === "22:30" && a.plan?.start === "18:00" && a.plan?.end === "22:00" && a.changes?.length === 1 && ch.start === "17:00" && ch.end === "22:00", "4. the plan changed: 17:00〜22:30 worked kept, 予定 18:00〜22:00, 変更の記録 with 17:00〜22:00 before", a);
  ok(!/予定より|働きました/.test(await txt(p, "#jobSum")), "4. the month: no 予定より … 働きました", await txt(p, "#jobSum"));
  // 5. the plan made the same as worked (17:00〜22:30): none kept, no mark, 5,625 円
  await openShift(p, "a", "2026-12-12"); r = await rows(p);
  ok(r.ps === "18:00" && r.pe === "22:00" && r.act === 0, "5. opened again: 予定 18:00〜22:00, no 実際", r);
  await p.fill("#reStart", "17:00"); await p.fill("#reEnd", "22:30"); await save(p);
  a = (await shiftsOf(p)).find((x) => x.id === "a"); c = await cell(p, "2026-12-12"); row = await dayRow(p, "a");
  ok(a.start === "17:00" && a.end === "22:30" && !a.plan && a.changes?.length === 2, "5. as worked: 17:00〜22:30, no plan, one more 変更", a);
  ok(!c.off && row.includes("5,625 円"), "5. no mark, 5,625 円", { c, row });
  // 6. 予定 始まり the same as 終わり: not saved, 予定の終わり to put right
  await openShift(p, "a", "2026-12-12"); await p.fill("#reStart", "20:00"); await p.fill("#reEnd", "20:00"); await p.click("#recSave"); await p.waitForTimeout(500);
  a = (await shiftsOf(p)).find((x) => x.id === "a");
  ok(a.start === "17:00" && a.end === "22:30" && (await p.evaluate(() => document.activeElement?.id)) === "reEnd", "6. 20:00〜20:00: not saved, 予定の終わり focused", { a, f: await p.evaluate(() => document.activeElement?.id) });
  await p.reload(); await p.waitForTimeout(900);
  // 7. a shift as planned (12/05) follows its 予定 (17:00〜21:30): 4,500 円, no plan, no mark
  await openShift(p, "b", "2026-12-05"); await p.fill("#reEnd", "21:30"); await save(p);
  const bb = (await shiftsOf(p)).find((x) => x.id === "b"); row = await dayRow(p, "b");
  ok(bb.start === "17:00" && bb.end === "21:30" && !bb.plan && row.includes("4,500 円") && !(await cell(p, "2026-12-05")).off, "7. as planned, 予定 17:00〜21:30: 4,500 円, no plan, no mark", { bb, row });
  // 8. a new shift (この日に勤務を入れる on 12/10): no 実際 row; 10:00〜14:00 as planned, no 変更, no mark
  await pickDay(p, "2026-12-10");
  await p.locator("#bt6Cal .bt6-cal-day button", { hasText: "この日に勤務を入れる" }).click(); await p.waitForTimeout(500);
  r = await rows(p);
  ok(r.act === 0 && !r.labels.some((l) => l.startsWith("実際")), "8. a new one: no 実際 row", r);
  await p.fill("#reStart", "10:00"); await p.fill("#reEnd", "14:00"); await save(p);
  const n = (await shiftsOf(p)).find((x) => x.date === "2026-12-10");
  ok(n && n.start === "10:00" && n.end === "14:00" && !n.plan && !n.changes && !(await cell(p, "2026-12-10")).off, "8. kept: 10:00〜14:00, no plan, no mark", n);
  ok(p.errs.length === 0 && p.real.length === 0, "8. no errors, the real server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 9. the calendar's day list: 5 時間 30 分・5,625 円, without 予定 ○・実際 ○（＋○ 分） (taken out 2026-12-19)
  p = await open(b, {}, "calendar");
  await p.locator('.cal-day[aria-label^="12月12日"]').first().click(); await p.waitForTimeout(600);
  const day = await txt(p, "#calDayList");
  ok(day.includes("5 時間 30 分・5,625 円") && !/予定|実際|（＋/.test(day), "9. the calendar's day: 5 時間 30 分・5,625 円, no 予定 ○・実際 ○（＋30 分）", day);
  ok(p.errs.length === 0 && p.real.length === 0, "9. no errors, the real server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 10. 320 dark: 予定's pair on one line inside the sheet, no 実際, no sideways scroll
  p = await open(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await openShift(p, "a", "2026-12-12"); r = await rows(p);
  ok(r.planLine && r.act === 0 && r.ps === "17:00" && r.pe === "22:00" && r.sw <= r.cw, "10. 320 dark: 予定 on one line, no 実際, no sideways scroll", r);
  ok(p.errs.length === 0 && p.real.length === 0, "10. no errors, the real server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
