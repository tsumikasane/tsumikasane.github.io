// 食事 (the user's call, 2026-12-05, asked twice: 「食事ページの食事カレンダーの「この月は ○ 日記録」機能を削除して」; the
// figure is the user's own, written ○ here): under 食事カレンダー (ダイエット その7 ①), the month's line, この月は ○ 日記録・
// 目安以内 ○ / ○ 日・平均 ○ kcal, gone: not in a month with records (one with days within the 目安 and over it, nor one
// with a day alone); the calendar ends with its days (its key, 目安以内・目安超え, and, for a month of none, この月の食事は
// まだありません: taken out at the user's call, 2026-12-19, tools/REMOVED.md, mealcalnokey). Kept: the calendar (each day's
// kcal, tinted within the 目安 or over it, ‹ › for the months, a day pressed shows it), the 食事 as they were, 食事の先月と
// くらべる. No sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const DAY = "2026-12-05", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const M = (id, date, slot, text, kcal, hm) => ({ id, date, slot, text, kcal, at: hm, createdAt: T(date, hm) });
// December: the 1st within the 目安 (2,000), the 2nd over it, the 3rd not all recorded (under 800), today one; November
// none; October one day, within
const MEALS = [M("a1", "2026-12-01", "朝食", "トースト", 300, "07:30"), M("a2", "2026-12-01", "昼食", "ラーメン", 900, "12:30"), M("a3", "2026-12-01", "夕食", "カレー", 800, "19:00"),
  M("b1", "2026-12-02", "昼食", "ラーメン", 900, "12:30"), M("b2", "2026-12-02", "夕食", "カレー", 800, "19:00"), M("b3", "2026-12-02", "間食", "ケーキ", 500, "15:00"),
  M("c1", "2026-12-03", "朝食", "トースト", 300, "07:30"), M("d1", DAY, "朝食", "トースト", 300, "07:30"),
  M("o1", "2026-10-15", "昼食", "ラーメン", 900, "12:30"), M("o2", "2026-10-15", "夕食", "カレー", 800, "19:00")];
const meals = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "meals") || "[]"), P);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
// the calendar: shown, its month, what follows the grid, and whether the month's line is said (days: a day's tint and kcal)
const cal = (p) => p.evaluate(() => {
  const box = document.getElementById("dt7MealCal"), t = box.innerText.replace(/\s+/g, " ");
  const after = []; for (let n = box.querySelector(".bd2-cal-grid")?.nextElementSibling; n; n = n.nextElementSibling) after.push(n.classList.contains("dt4-cal-key") ? "key" : n.textContent.trim());
  return { shown: !box.hidden, ym: box.querySelector(".bd2-cal-ym")?.textContent, after, said: /この月は|日記録|目安以内 \d+ \/|平均 [\d,]+ kcal/.test(t) };
});
const days = (p, mds) => p.evaluate(({ mds }) => mds.map((md) => { const b = document.querySelector(`#dt7MealCal .dt7-cal-day[aria-label^="${md}"]`); return b ? (b.classList.contains("in") ? "in" : b.classList.contains("over") ? "over" : "-") + "|" + (b.querySelector(".dt7-cal-k")?.textContent || "") : null; }), { mds });
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const prev = async (p) => { await p.click('#dt7MealCal .bd2-cal-nav button[aria-label="前の月"]'); await p.waitForTimeout(400); };
async function open(b, o = {}) {
  const p = await phone(b, at("12:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { meals: MEALS, settings: [{ id: "kcalGoal", target: 2000, updatedAt: 1 }] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "meal"), P); await p.reload(); await p.waitForTimeout(1200);
  return p;
}
(async () => {
  const b = await chromium.launch();
  // 1. December (records, within and over the 目安): the calendar as it was; no month's line, nothing after the days
  let p = await open(b);
  let c = await cal(p);
  const dec = await days(p, ["12/1", "12/2", "12/3", "12/5"]);
  ok(c.shown && c.ym === "2026年12月" && J(dec) === J(["in|2,000", "over|2,200", "-|300", "-|300"]), "1. December: each day's kcal, within and over the 目安", { ym: c.ym, dec });
  ok(!c.said && J(c.after) === J([]), "1. この月は ○ 日記録・目安以内 ○ / ○ 日・平均 ○ kcal not said; nothing after the days", { after: c.after, text: await txt(p, "#dt7MealCal") });
  // 食事の先月とくらべる kept
  ok(/食事の先月とくらべる/.test(await txt(p, "#dt9MealMonth") || "") && /記録した日/.test(await txt(p, "#dt9MealMonth") || ""), "1. 食事の先月とくらべる kept", await txt(p, "#dt9MealMonth"));

  // 2. a day pressed (12/2): shown, the calendar still December, nothing said under it
  await p.click('#dt7MealCal .dt7-cal-day[aria-label^="12/2"]'); await p.waitForTimeout(600);
  c = await cal(p);
  ok(/12月2日/.test(await txt(p, "#mealGoalCard .card-head")) && c.ym === "2026年12月" && !c.said && J(c.after) === J([]), "2. 12/2 pressed: shown; still no month's line", { head: await txt(p, "#mealGoalCard .card-head"), c: { ym: c.ym, after: c.after } });

  // 3. ‹ November (no records): この月の食事はまだありません taken out too (2026-12-19); ‹ October (one day within): no line
  await prev(p); c = await cal(p);
  ok(c.ym === "2026年11月" && J(c.after) === J([]) && !c.said, "3. November, none: nothing after the days (この月の食事はまだありません taken out, 2026-12-19)", c);
  await prev(p); c = await cal(p);
  const oct = await days(p, ["10/15"]);
  ok(c.ym === "2026年10月" && J(oct) === J(["in|1,700"]) && !c.said && J(c.after) === J([]), "3. October: 10/15 within; no month's line, nothing after the days", { ym: c.ym, oct, after: c.after });
  ok(J(await meals(p)) === J(MEALS), "3. the 食事 kept as they were");
  ok(!p.errs.length && !p.real.length && (await side(p)) <= 0, "3. no errors, the real notification server never asked, no sideways scroll", { errs: p.errs, real: p.real });
  await p.context().close();

  // 4. 320 wide: December, no month's line, no sideways scroll
  p = await open(b, { viewport: { width: 320, height: 700 } });
  c = await cal(p);
  ok(c.shown && !c.said && J(c.after) === J([]) && (await side(p)) <= 0 && !p.errs.length && !p.real.length, "4. 320 wide: no month's line; no sideways scroll; no errors; the real notification server never asked", { c: { after: c.after, said: c.said }, side: await side(p), errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
