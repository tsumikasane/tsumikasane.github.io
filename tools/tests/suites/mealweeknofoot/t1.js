// 食事 (the user's call, 2026-12-05, asked twice: 「食事ページの1週間の食事の表の「目安（○ kcal）を超えた日は赤・「+」は
// カロリーのない食事があるもの・日付を押すと、その日へ」の文言を削除して」; the figure is the user's own, written ○ here):
// under 1週間の食事の表 (ダイエット その13 ②), the line saying what the red, the + and the days do, gone, the words alone:
// the card ends with the table (its room under it as before). Kept: a day over the 目安 in red, the + of a day with a
// 食事 without kcal, a day pressed going to it, the 食事 as they were, 食事カレンダー's key. No sideways scroll; no errors;
// the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const DAY = "2026-12-05", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const M = (id, date, slot, text, kcal, hm) => ({ id, date, slot, text, ...(kcal === null ? {} : { kcal }), at: hm, createdAt: T(date, hm) });
// 12/1 at the 目安 (2,000), 12/2 over it (2,200), 12/3 with a 食事 without kcal (300+), today one
const MEALS = [M("a1", "2026-12-01", "朝食", "トースト", 300, "07:30"), M("a2", "2026-12-01", "昼食", "ラーメン", 900, "12:30"), M("a3", "2026-12-01", "夕食", "カレー", 800, "19:00"),
  M("b1", "2026-12-02", "昼食", "ラーメン", 900, "12:30"), M("b2", "2026-12-02", "夕食", "カレー", 800, "19:00"), M("b3", "2026-12-02", "間食", "ケーキ", 500, "15:00"),
  M("c1", "2026-12-03", "朝食", "トースト", 300, "07:30"), M("c2", "2026-12-03", "間食", "おやつ", null, "15:00"), M("d1", DAY, "朝食", "トースト", 300, "07:30")];
const meals = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "meals") || "[]"), P);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
// the table's card: shown, its days, the 合計 row (its words, red or not), the line under it said or not, what it ends
// with, and the room under the table
const table = (p) => p.evaluate(() => {
  const box = document.getElementById("dt13Table"), t = box.innerText.replace(/\s+/g, " "), tds = [...box.querySelectorAll("tfoot td")], plain = getComputedStyle(tds.find((x) => !x.classList.contains("over")) || box).color;
  return { shown: !box.hidden && box.offsetHeight > 0, days: [...box.querySelectorAll("thead .dt13-t-day")].map((b) => b.getAttribute("aria-label").replace("の食事を見る", "")),
    sums: tds.map((x) => x.innerText.replace(/\s+/g, "") + (x.classList.contains("over") ? "(over)" : "")), red: tds.filter((x) => x.classList.contains("over")).every((x) => getComputedStyle(x).color !== plain),
    plus: [...box.querySelectorAll('tfoot small[aria-label="ほかにカロリーのない食事あり"]')].map((x) => x.textContent),
    said: /超えた日は赤|カロリーのない食事があるもの|日付を押すと、その日へ/.test(t) || !!box.querySelector(".dt12-card-foot"), last: box.lastElementChild?.className,
    room: Math.round(box.getBoundingClientRect().bottom - box.querySelector("table").getBoundingClientRect().bottom) };
});
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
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
  // 1. the week to today: the table as it was (12/2 over, red; 12/3 300+); no line under it, the card ending with the table
  let p = await open(b);
  let t = await table(p);
  ok(t.shown && J(t.days) === J(["11/29（日）", "11/30（月）", "12/1（火）", "12/2（水）", "12/3（木）", "12/4（金）", "12/5（土）"]) && J(t.sums) === J(["", "", "2000", "2200(over)", "300+", "", "300"]) && t.red && J(t.plus) === J(["+"]),
    "1. the table: 12/2 over the 目安 in red, 12/3's +", t);
  ok(!t.said && t.last === "dt13-t-wrap" && t.room >= 10 && t.room <= 20, "1. 目安（○ kcal）を超えた日は赤・… not said; the card ends with the table, room under it", { said: t.said, last: t.last, room: t.room, text: await txt(p, "#dt13Table") });
  // 食事カレンダー kept; its key (目安（○ kcal）以内・目安超え) taken out at the user's call (2026-12-19, mealcalnokey)
  ok(await p.evaluate(() => { const b = document.getElementById("dt7MealCal"); return !!b && !b.hidden && !!b.querySelector(".bd2-cal-grid") && !b.querySelector(".dt4-cal-key") && !/目安超え/.test(b.innerText); }), "1. 食事カレンダー kept; its key taken out (2026-12-19)", await txt(p, "#dt7MealCal"));

  // 2. a day pressed (12/2): shown; the table to it; still no line
  await p.click('#dt13Table button[aria-label="12/2（水）の食事を見る"]'); await p.waitForTimeout(600);
  t = await table(p);
  ok(/12月2日/.test(await txt(p, "#mealGoalCard .card-head")) && t.days[6] === "12/2（水）" && !t.said && t.last === "dt13-t-wrap", "2. 12/2 pressed: shown, the table to it; no line", { head: await txt(p, "#mealGoalCard .card-head"), days: t.days, said: t.said });
  ok(J(await meals(p)) === J(MEALS), "2. the 食事 kept as they were");
  ok(!p.errs.length && !p.real.length && (await side(p)) <= 0, "2. no errors, the real notification server never asked, no sideways scroll", { errs: p.errs, real: p.real });
  await p.context().close();

  // 3. 320 wide: no line; no sideways scroll
  p = await open(b, { viewport: { width: 320, height: 700 } });
  t = await table(p);
  ok(t.shown && !t.said && t.last === "dt13-t-wrap" && (await side(p)) <= 0 && !p.errs.length && !p.real.length, "3. 320 wide: no line; no sideways scroll; no errors; the real notification server never asked", { said: t.said, last: t.last, side: await side(p), errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
