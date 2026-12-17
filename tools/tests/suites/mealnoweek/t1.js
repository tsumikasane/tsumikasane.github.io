// 食事 (the user's call, 2026-12-06, asked twice: 「食事ページの「この1週間 … 数字で見る …」機能を削除して」; its figures
// the user's own, written ○ in suite.txt): この1週間, the week's bars against the 目安's line, the line under them (平均 ○
// kcal・目安超え ○ 日・21時以降の食事 ○ 回・たんぱく質 平均 ○ g) and 数字で見る's table a day a row, gone, the whole of
// it: its card kept in the page, empty and hidden, as the place the cards after it go. The 食事 page's other cards the
// same ones in the same order (those like it kept: 1週間の食事の表, 食事の推移, 食事カレンダー); another day picked on the
// wheels, the same; the 食事 and the 目安 as they were. No sideways scroll at 320 wide; no errors; the real notification
// server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const DAY = "2026-12-06", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const M = (id, date, slot, text, kcal, hm, x = {}) => ({ id, date, slot, text, kcal, at: hm, createdAt: T(date, hm), ...x });
// the week to 12/6: 12/2's eaten after 21時, 12/5's over the 目安 (1,800 here), PFC on most
const MEALS = [M("a1", "2026-11-30", "朝食", "トースト", 300, "07:30"), M("a2", "2026-12-01", "昼食", "ラーメン", 900, "12:30", { p: 20, f: 30, c: 100 }),
  M("a3", "2026-12-02", "夕食", "カレー", 800, "21:30", { p: 18, f: 25, c: 110 }), M("a4", "2026-12-04", "間食", "おにぎり", 180, "16:00", { p: 4, f: 1, c: 39 }),
  M("a5", "2026-12-05", "夕食", "焼肉", 2150, "19:00", { p: 45, f: 120, c: 150 }), M("a6", DAY, "朝食", "ヨーグルト", 60, "07:30", { p: 4, f: 0, c: 5 })];
const SETTINGS = [{ id: "kcalGoal", target: 1800, updatedAt: 1 }];
// the 食事 page's cards showing, in order, as before この1週間 was taken out (it sat between dt17Fry and dt15Trend); this
// day's 「この日の食事を文字でコピー」 and 「この日の食事を画像にする」 (dt5Copy, dt9DayImg) taken out after it (2026-12-06);
// 食べすぎのリセットプラン (dt14Reset, under the 目安) taken out after it too (2026-12-17)
const CARDS = ["mealGoalCard", "mealSlots", "mealList", "mealTotal", "dt17Fry",
  "dt15Trend", "dt13Table", "dt5Rank", "dt5Slots", "dt13ProtSrc", "dt7MealCal", "dt9MealMonth", "dt10Split"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
// この1週間: its card (there, hidden, empty, no height), its parts, its words and its graph on the page
const week = (p) => p.evaluate(() => {
  const c = document.getElementById("mealWeekCard"), t = document.getElementById("part-meal").innerText.replace(/\s+/g, " ");
  return { card: !!c, hidden: !!c?.hidden, empty: c ? !c.children.length && !c.textContent.trim() : null, h: c?.offsetHeight ?? null,
    parts: ["mealWeekWrap", "mealWeekChart", "mealWeekTip", "mealWeekNote", "mealWeekTable"].filter((id) => document.getElementById(id)),
    said: ["この1週間", /目安超え [\d,]+ 日/, /21時以降の食事 [\d,]+ 回/, /たんぱく質 平均 [\d.,]+ g/].filter((w) => typeof w === "string" ? t.includes(w) : w.test(t)).map(String),
    graph: !!document.querySelector('#part-meal svg[aria-label*="摂取カロリーのグラフ"]'), next: c?.nextElementSibling?.id ?? null };
});
const gone = (w) => w.card && w.hidden && w.empty && w.h === 0 && !w.parts.length && !w.said.length && !w.graph;
// the cards showing on the 食事 page, in order
const cards = (p) => p.evaluate(() => [...document.getElementById("part-meal").children].filter((c) => c.id && c.offsetHeight > 0).map((c) => c.id));
async function open(b, o = {}) {
  const p = await phone(b, at("12:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { meals: MEALS, weights: [{ id: "2026-12-01", date: "2026-12-01", kg: 60, createdAt: T("2026-12-01", "08:00") }], settings: SETTINGS }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "meal"), P); await p.reload(); await p.waitForTimeout(1500);
  return p;
}
(async () => {
  const b = await chromium.launch();
  // 1. today, the week full of 食事: no この1週間 (no graph, no 平均・目安超え・21時以降の食事・たんぱく質 line, no 数字で見る);
  // its card there, empty and hidden, the cards after it still after it; the other cards the same ones, in order
  let p = await open(b);
  let w = await week(p);
  ok(gone(w), "1. no この1週間: no graph, no 平均・目安超え・21時以降の食事 line, no 数字で見る (its card kept, empty and hidden)", w);
  ok(w.next === "dt15Trend", "1. the cards placed after it still after it (食事の推移 next)", w.next);
  ok(J(await cards(p)) === J(CARDS), "1. the 食事 page's other cards, the same ones in the same order", await cards(p));
  ok((await txt(p, "#dt13Table .card-head"))?.includes("1週間の食事の表") && (await txt(p, "#dt15Trend .card-head"))?.includes("食事の推移") && (await txt(p, "#dt7MealCal .card-head"))?.includes("食事カレンダー"),
    "1. those like it kept: 1週間の食事の表, 食事の推移, 食事カレンダー", [await txt(p, "#dt13Table .card-head"), await txt(p, "#dt15Trend .card-head"), await txt(p, "#dt7MealCal .card-head")]);
  ok((await txt(p, "#mealGoalCard .card-head"))?.includes("60 / 1,800 kcal"), "1. the day against the 目安 as it was", await txt(p, "#mealGoalCard .card-head"));

  // 2. another day on the wheels (12/2, its 食事 after 21時): the page at it, still no この1週間; the 食事 and 目安 kept
  await goDay(p, "2026-12-02", "#sec-diet");
  const days = await p.evaluate(() => [...document.querySelectorAll("#dt13Table thead .dt13-t-day")].map((x) => x.getAttribute("aria-label")));
  ok(/12月2日/.test(await txt(p, "#mealGoalCard .card-head")) && days[days.length - 1] === "12/2（水）の食事を見る", "2. 12/2 picked: the page at it", { head: await txt(p, "#mealGoalCard .card-head"), days });
  w = await week(p);
  ok(gone(w) && w.next === "dt15Trend", "2. 12/2: still no この1週間", w);
  // (the 目安's entry alone: the app puts its own in settings as it opens, todoLabelSplit and the like)
  const goal = (await ls(p, "settings")).find((x) => x.id === "kcalGoal");
  ok(J(await ls(p, "meals")) === J(MEALS) && J(goal) === J(SETTINGS[0]), "2. the 食事 and the 目安 as they were", goal);
  ok(!p.errs.length && !p.real.length && (await side(p)) <= 0, "2. no errors, the real notification server never asked, no sideways scroll", { errs: p.errs, real: p.real, side: await side(p) });
  await p.context().close();

  // 3. 320 wide: no この1週間; the other cards in order; no sideways scroll
  p = await open(b, { viewport: { width: 320, height: 700 } });
  w = await week(p);
  ok(gone(w) && J(await cards(p)) === J(CARDS) && (await side(p)) <= 0, "3. 320 wide: no この1週間, the other cards in order, no sideways scroll", { w, cards: await cards(p), side: await side(p) });
  ok(!p.errs.length && !p.real.length, "3. no errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
