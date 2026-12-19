// 食事's 食事カレンダー (the user's call, 2026-12-19, 保留中の修正案の46: 「46をお願い」, tools/REMOVED.md): under the days, no
// key (目安（○ kcal）以内・目安超え, with its little marks) and, for a month of none, no 「この月の食事はまだありません」. Here a
// December with days within the 目安 and over it, a November of none and an October of one day: neither in the card,
// which ends at the days with no room left. Kept: each day's kcal and its tint (within, over), ‹ ›, a day pressed (it is
// the day shown), the 目安 set, the 食事 as they were. Dark at 320 wide: nothing out sideways; no errors; the real
// notification server never asked. (All here made up)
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
  M("b1", "2026-12-02", "昼食", "ラーメン", 900, "12:30"), M("b2", "2026-12-02", "夕食", "カレー", 800, "19:00"), M("b3", "2026-12-02", "間食", "パン", 500, "15:00"),
  M("c1", "2026-12-03", "朝食", "トースト", 300, "07:30"), M("d1", DAY, "朝食", "トースト", 300, "07:30"),
  M("o1", "2026-10-15", "昼食", "ラーメン", 900, "12:30"), M("o2", "2026-10-15", "夕食", "カレー", 800, "19:00")];
const SETTINGS = [{ id: "kcalGoal", target: 2000, updatedAt: 1 }];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const look = (p) => p.evaluate(() => {
  const box = document.getElementById("dt7MealCal");
  if (!box) return null;
  const cs = (e) => getComputedStyle(e), r = (e) => e.getBoundingClientRect(), t = (e) => e.innerText.replace(/\s+/g, " ").trim();
  const kids = [...box.children].filter((e) => cs(e).display !== "none"), last = kids[kids.length - 1], grid = box.querySelector(".bd2-cal-grid");
  const after = []; for (let n = grid?.nextElementSibling; n; n = n.nextElementSibling) after.push(t(n) || n.className);
  return { shown: !box.hidden && box.offsetHeight > 0, card: t(box), ym: t(box.querySelector(".bd2-cal-ym")), after, lastIsGrid: last === grid,
    keys: document.querySelectorAll(".dt4-cal-key, .dt7-key").length,
    tail: Math.round((r(box).bottom - parseFloat(cs(box).paddingBottom) - parseFloat(cs(box).borderBottomWidth) - r(grid).bottom) * 10) / 10,
    side: document.documentElement.scrollWidth - innerWidth };
});
const gone = (s) => s && s.shown && s.keys === 0 && s.after.length === 0 && s.lastIsGrid && s.tail <= 1 && !/目安（[\d,]+ kcal）以内|目安超え|この月の食事はまだありません/.test(s.card);
const days = (p, mds) => p.evaluate(({ mds }) => mds.map((md) => { const b = document.querySelector(`#dt7MealCal .dt7-cal-day[aria-label^="${md}"]`); return b ? (b.classList.contains("in") ? "in" : b.classList.contains("over") ? "over" : "-") + "|" + (b.querySelector(".dt7-cal-k")?.textContent || "") : null; }), { mds });
const step = async (p, label) => { await p.click(`#dt7MealCal .bd2-cal-nav button[aria-label="${label}"]`); await p.waitForTimeout(400); };
async function open(b, width = 393, dark = false) {
  const p = await phone(b, at("12:00", DAY), { deviceScaleFactor: 1, viewport: { width, height: 852 }, colorScheme: dark ? "dark" : "light" });
  p.real = []; p.sent = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => { p.sent.push(r.request().url()); return r.fulfill({ status: 404, contentType: "application/json", body: "{}" }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { meals: MEALS, settings: SETTINGS }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "meal"), P); await p.reload(); await p.waitForTimeout(1200);
  return p;
}
(async () => {
  const b = await chromium.launch();
  // 1. December (within and over the 目安): no key; the card ends at the days; the days as they were
  let p = await open(b);
  let s = await look(p);
  ok(gone(s) && s.ym === "2026年12月", "1. December: no 目安（○ kcal）以内・目安超え; the card ends at the days", s);
  ok(J(await days(p, ["12/1", "12/2", "12/3", "12/5"])) === J(["in|2,000", "over|2,200", "-|300", "-|300"]), "1. each day's kcal and its tint (within, over) kept", await days(p, ["12/1", "12/2", "12/3", "12/5"]));
  // 2. a day pressed (12/2): it is the day shown; still no key
  await p.click('#dt7MealCal .dt7-cal-day[aria-label^="12/2"]'); await p.waitForTimeout(600);
  s = await look(p);
  ok(/12月2日/.test(await txt(p, "#mealGoalCard .card-head")) && s.ym === "2026年12月" && gone(s), "2. 12/2 pressed: shown; still no key", { head: await txt(p, "#mealGoalCard .card-head"), s });
  // 3. ‹ November (none): no 「この月の食事はまだありません」, no key; ‹ October: 10/15 within, no key; › back to December
  await step(p, "前の月"); s = await look(p);
  ok(s.ym === "2026年11月" && gone(s), "3. November, none: no 「この月の食事はまだありません」, no key", s);
  await step(p, "前の月"); s = await look(p);
  ok(s.ym === "2026年10月" && gone(s) && J(await days(p, ["10/15"])) === J(["in|1,700"]), "3. October: 10/15 within; no key", { s, oct: await days(p, ["10/15"]) });
  await step(p, "次の月"); await step(p, "次の月"); s = await look(p);
  ok(s.ym === "2026年12月" && gone(s), "3. › › December again: the same", s && { ym: s.ym, after: s.after });
  // 4. kept: the 食事, the 目安 set; nothing sent
  ok(J(await ls(p, "meals")) === J(MEALS), "4. the 食事 kept as they were");
  ok((await ls(p, "settings")).some((x) => x.id === "kcalGoal" && x.target === 2000), "4. the 目安 (kcalGoal) kept");
  ok(!p.errs.length && !p.real.length && s.side <= 0, "4. no errors, the real notification server never asked, nothing out sideways", { errs: p.errs, real: p.real, side: s.side });
  await p.context().close();
  // 5. dark, 320 wide: the same, nothing out sideways
  p = await open(b, 320, true);
  s = await look(p);
  ok(gone(s) && s.side <= 0, "5. dark at 320: no key, the card ends at the days, nothing out sideways", s && { after: s.after, tail: s.tail, side: s.side });
  await step(p, "前の月"); s = await look(p);
  ok(s.ym === "2026年11月" && gone(s) && s.side <= 0, "5. dark at 320, November: no 「この月の食事はまだありません」", s && { ym: s.ym, after: s.after });
  ok(!p.errs.length && !p.real.length, "5. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
