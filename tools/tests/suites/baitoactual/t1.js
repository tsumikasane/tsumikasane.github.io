// バイト: a shift's 予定 and 実際 (the user's call, 2026-12-12: 「バイトのシフトについて、シフト予定時間と実働時間の違いを記録する
// 機能を実装して」, 案A). The sheet: 予定 始まり〜終わり, 実際 (任意; empty, as planned). 実際 put in: the pay by it, the plan kept
// beside it, no 変更 said; the calendar's day list says the plan and the difference, 勤務カレンダー marks the day (its
// day list's 「予定 ○:○○〜○:○○（＋○ 分）」: taken out at the user's call, 2026-12-16, tools/REMOVED.md: not said); the month's 予定より 長く・短く not said (taken out at the user's call, 2026-12-13); emptied, back as planned; the plan changed, 変更の記録 with the plan before; one side
// alone; the same as planned, none kept; 始まり the same as 終わり, not saved; a new shift with 実際; 320 dark; no errors
const { chromium } = require("playwright");
const { URL0, P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const at = (s) => new Date(s + "+09:00");
const T = Date.parse("2026-12-01T09:00:00+09:00");
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
const shiftsOf = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "shifts") || "[]"), P);
const DATA = {
  shifts: [{ id: "a", date: "2026-12-12", start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T },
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
// the sheet's rows: labels, values, and whether each pair sits on one line inside the sheet
const rows = (p) => p.evaluate(() => {
  const v = (id) => document.getElementById(id)?.value ?? null, r = (id) => document.getElementById(id)?.getBoundingClientRect();
  const f = document.getElementById("recForm"), fr = f.getBoundingClientRect();
  const labels = [...f.querySelectorAll(".flabel")].map((l) => l.textContent.replace(/\s+/g, " ").trim());
  const line = (a, b) => { const x = r(a), y = r(b); return !!x && !!y && Math.abs(x.top - y.top) < 2 && x.right < y.left && x.left >= fr.left && y.right <= fr.right + 0.5 && x.width >= 60; };
  return { labels, ps: v("reStart"), pe: v("reEnd"), as: v("reActStart"), ae: v("reActEnd"), planLine: line("reStart", "reEnd"), actLine: line("reActStart", "reActEnd"),
    actBelow: r("reActStart") && r("reStart") ? r("reActStart").top > r("reStart").bottom : false,
    names: ["reStart", "reEnd", "reActStart", "reActEnd"].map((id) => document.getElementById(id)?.getAttribute("aria-label")),
    req: [document.getElementById("reStart")?.required, document.getElementById("reActStart")?.required],
    sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth };
});
const cell = (p, d) => p.evaluate((d) => { const c = document.querySelector(`#bt6Cal button[data-day="${d}"]`); return { off: c.classList.contains("off"), label: c.getAttribute("aria-label"), dot: getComputedStyle(c, "::after").content, dotW: getComputedStyle(c, "::after").width }; }, d);
const dayRow = (p, id) => p.evaluate((id) => document.querySelector(`#bt6Cal li:has([data-edit="${id}"])`)?.innerText.replace(/\s+/g, " ").trim() || "", id);
(async () => {
  const b = await chromium.launch();
  let p = await open(b);
  // 1. the sheet: 予定 17:00〜22:00 on one line, 実際 (任意) empty under it
  await openShift(p, "a", "2026-12-12");
  let r = await rows(p);
  ok(r.labels.includes("予定") && r.labels.includes("実際 任意") && !r.labels.includes("始まり") && !r.labels.includes("終わり"), "1. 予定 and 実際（任意）, no 始まり・終わり rows", r.labels);
  ok(r.ps === "17:00" && r.pe === "22:00" && r.as === "" && r.ae === "", "1. 予定 17:00〜22:00, 実際 empty", r);
  ok(r.planLine && r.actLine && r.actBelow && r.req[0] === true && r.req[1] === false, "1. each pair on one line, 実際 under 予定; 予定 required, 実際 not", r);
  ok(JSON.stringify(r.names) === JSON.stringify(["予定の始まり", "予定の終わり", "実際の始まり", "実際の終わり"]), "1. each field named for VoiceOver", r.names);
  // 2. 実際 〜22:30: kept as worked, the plan beside it; no 変更
  await p.fill("#reActEnd", "22:30"); await save(p);
  let a = (await shiftsOf(p)).find((x) => x.id === "a");
  ok(a.start === "17:00" && a.end === "22:30" && a.plan && a.plan.start === "17:00" && a.plan.end === "22:00" && !a.changes, "2. kept: 17:00〜22:30 worked, 予定 17:00〜22:00, no 変更", a);
  // 3. 勤務カレンダー: the day marked, its list with the plan and +30 分, the pay by the time worked (5,000 + 30 分 night 625)
  let c = await cell(p, "2026-12-12"), row = await dayRow(p, "a");
  ok(c.off && /予定とちがう勤務あり/.test(c.label) && c.dot === '""' && parseFloat(c.dotW) >= 4, "3. the day marked (a dot, and said)", c);
  ok(row.startsWith("17:00〜22:30") && !row.includes("予定") && !row.includes("（＋") && row.includes("5 時間 30 分") && row.includes("5,625 円"), "3. its row: 17:00〜22:30, 5 時間 30 分, 5,625 円; no 予定 17:00〜22:00（＋30 分） (taken out 2026-12-16)", row);
  c = await cell(p, "2026-12-05");
  ok(!c.off && !/予定とちがう/.test(c.label) && c.dot === "none", "3. a day as planned: no mark", c);
  // 4. the month: 予定より 長く ○ 分（○ 回） 働きました, taken out at the user's call (2026-12-13, tools/REMOVED.md): not said
  ok(!/予定より|働きました/.test(await txt(p, "#jobSum")), "4. the month: no 予定より … 働きました", await txt(p, "#jobSum"));
  // 5. opened again: 予定 17:00〜22:00, 実際 17:00〜22:30
  await openShift(p, "a", "2026-12-12"); r = await rows(p);
  ok(r.ps === "17:00" && r.pe === "22:00" && r.as === "17:00" && r.ae === "22:30", "5. opened again: 予定 17:00〜22:00, 実際 17:00〜22:30", r);
  // 6. 実際 emptied: back as planned, no plan kept, no mark
  await p.fill("#reActStart", ""); await p.fill("#reActEnd", ""); await save(p);
  a = (await shiftsOf(p)).find((x) => x.id === "a");
  ok(a.start === "17:00" && a.end === "22:00" && !a.plan && !a.changes, "6. emptied: 17:00〜22:00, no plan, no 変更", a);
  c = await cell(p, "2026-12-12"); row = await dayRow(p, "a");
  ok(!c.off && !row.includes("予定") && row.includes("5,000 円"), "6. no mark, no 予定 said, 5,000 円", { c, row });
  // 7. 早上がり: 実際 〜21:30 alone, −30 分
  await openShift(p, "a", "2026-12-12"); await p.fill("#reActEnd", "21:30"); await save(p);
  a = (await shiftsOf(p)).find((x) => x.id === "a"); row = await dayRow(p, "a");
  ok(a.start === "17:00" && a.end === "21:30" && a.plan?.end === "22:00" && !row.includes("予定") && !row.includes("（−") && row.includes("4,500 円"), "7. 実際 〜21:30 alone: 17:00〜21:30, 4,500 円 (no 予定 …（−30 分） said)", { a, row });
  ok(!/予定より|働きました/.test(await txt(p, "#jobSum")), "7. the month: no 予定より … 働きました", await txt(p, "#jobSum"));
  // 8. the plan changed (18:00〜22:00) with 実際 17:30〜21:30: 変更の記録 with the plan before (17:00〜22:00)
  await openShift(p, "a", "2026-12-12"); await p.fill("#reStart", "18:00"); await p.fill("#reActStart", "17:30"); await save(p);
  a = (await shiftsOf(p)).find((x) => x.id === "a");
  const ch = (a.changes || [])[0] || {};
  ok(a.start === "17:30" && a.end === "21:30" && a.plan?.start === "18:00" && a.plan?.end === "22:00" && a.changes?.length === 1 && ch.start === "17:00" && ch.end === "22:00", "8. the plan changed: 変更の記録 with 17:00〜22:00 before; 実際 17:30〜21:30", a);
  row = await dayRow(p, "a");
  ok(row.startsWith("17:30〜21:30") && !row.includes("予定") && !row.includes("（＋") && !row.includes("（−"), "8. the same length (4 時間): 17:30〜21:30, no 予定 nor ± said", row);
  // 9. 実際 the same as 予定: none kept
  await openShift(p, "a", "2026-12-12"); await p.fill("#reActStart", "18:00"); await p.fill("#reActEnd", "22:00"); await save(p);
  a = (await shiftsOf(p)).find((x) => x.id === "a");
  ok(a.start === "18:00" && a.end === "22:00" && !a.plan && a.changes?.length === 1, "9. 実際 as planned: 18:00〜22:00, no plan, no more 変更", a);
  // 10. 実際 始まり the same as 終わり: not saved, 実際の終わり to put right
  await openShift(p, "a", "2026-12-12"); await p.fill("#reActStart", "20:00"); await p.fill("#reActEnd", "20:00"); await p.click("#recSave"); await p.waitForTimeout(500);
  a = (await shiftsOf(p)).find((x) => x.id === "a");
  ok(a.start === "18:00" && !a.plan && (await p.evaluate(() => document.activeElement?.id)) === "reActEnd", "10. 20:00〜20:00: not saved, 実際の終わり focused", { a, f: await p.evaluate(() => document.activeElement?.id) });
  await p.reload(); await p.waitForTimeout(900);
  // 11. a new shift with 実際 (この日に勤務を入れる on 12/10): 予定 10:00〜14:00, 実際 09:45〜14:00
  await pickDay(p, "2026-12-10");
  await p.locator("#bt6Cal .bt6-cal-day button", { hasText: "この日に勤務を入れる" }).click(); await p.waitForTimeout(500);
  r = await rows(p);
  ok(r.as === "" && r.ae === "", "11. a new one: 実際 empty", r);
  await p.fill("#reStart", "10:00"); await p.fill("#reEnd", "14:00"); await p.fill("#reActStart", "09:45"); await save(p);
  const n = (await shiftsOf(p)).find((x) => x.date === "2026-12-10");
  ok(n && n.start === "09:45" && n.end === "14:00" && n.plan?.start === "10:00" && n.plan?.end === "14:00" && !n.changes, "11. kept: 09:45〜14:00 worked, 予定 10:00〜14:00", n);
  ok((await cell(p, "2026-12-10")).off, "11. its day marked");
  ok(p.errs.length === 0 && p.real.length === 0, "11. no errors, the real server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 12. the calendar's day list: 予定 17:00〜22:00・実際 17:00〜22:30（＋30 分）
  DATA.shifts[0] = { ...DATA.shifts[0], end: "22:30", plan: { start: "17:00", end: "22:00" } };
  p = await open(b, {}, "calendar");
  await p.locator('.cal-day[aria-label^="12月12日"]').first().click(); await p.waitForTimeout(600);
  const day = await txt(p, "#calDayList");
  ok(day.includes("予定 17:00〜22:00・実際 17:00〜22:30（＋30 分）・5 時間 30 分"), "12. the calendar's day: 予定 17:00〜22:00・実際 17:00〜22:30（＋30 分）・5 時間 30 分", day);
  ok(p.errs.length === 0 && p.real.length === 0, "12. no errors, the real server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 13. 320 dark: the sheet's pairs on one line inside it, no sideways scroll
  p = await open(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await openShift(p, "a", "2026-12-12"); r = await rows(p);
  ok(r.planLine && r.actLine && r.ps === "17:00" && r.ae === "22:30" && r.sw <= r.cw, "13. 320 dark: each pair on one line, no sideways scroll", r);
  ok(p.errs.length === 0 && p.real.length === 0, "13. no errors, the real server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
