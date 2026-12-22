// 食事 (the user's call, 2026-12-06, asked twice: 「ダイエットの食事ページの「この日の食事を文字でコピー / この日の食事を
// 画像にする」機能両方とも削除して」): under the day's total, 「この日の食事を文字でコピー」 (the day's 食事 as words, 区分 by
// 区分 with kcal and PFC, to paste) and 「この日の食事を画像にする」 (the day as a picture, looked at, then 共有・保存・閉じる)
// gone, both, the whole of them: on a day with 食事, another day picked on the wheels too, and 320 wide. The 食事 page's
// other cards the same ones in the same order (those that came after the two, カロリーを入れ忘れた食事・塩分の目安・揚げ物・
// 間食をよく食べる時間, straight under the day's total now). Those like them kept: からだ's 週のまとめ's 「文字でコピー」 and
// 記録's 「この日の記録を文字で送る」「この日の記録を画像で送る」 (運動's 「この日の運動を文字でコピー」, kept then, taken out
// 2026-12-08 at the user's call: test wocopynote). The 食事 as they were. No sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const DAY = "2026-12-06", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const M = (id, date, slot, text, kcal, hm) => ({ id, date, slot, text, ...(kcal === null ? {} : { kcal }), at: hm, createdAt: T(date, hm) });
// a week of 4 食事 a day (11/30〜12/6; salty ones, 間食 at 15:30, 揚げ物), 12/6's 間食 without its kcal
const DAYS = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", DAY];
const MEALS = DAYS.flatMap((d, i) => [M("b" + i, d, "朝食", "みそ汁", 40, "07:30"), M("l" + i, d, "昼食", i % 2 ? "ラーメン" : "うどん", 500, "12:30"),
  M("s" + i, d, "間食", "チョコ", i === 6 ? null : 100, "15:30"), M("d" + i, d, "夕食", i % 3 ? "唐揚げ定食" : "焼き魚定食", 700, "19:00")]);
// (a run on 12/3 too: the day stays where the wheels left it)
const WORKOUTS = [{ id: "w1", date: "2026-12-03", type: "ランニング", km: 5, minutes: 30, createdAt: T("2026-12-03", "07:00") }, { id: "w2", date: DAY, type: "ランニング", km: 5, minutes: 30, createdAt: T(DAY, "07:00") }];
const WEIGHTS = [{ id: "2026-12-01", date: "2026-12-01", kg: 60.4, createdAt: T("2026-12-01", "07:00") }, { id: DAY, date: DAY, kg: 60, createdAt: T(DAY, "07:00") }];
// the 食事 page's cards showing on 12/6, in order: as before, the two gone (they sat between dt12NoKcal and dt14Salt; dt14Salt,
// 塩分の目安, taken out itself at the user's call, 2026-12-19: test mealsaltstockgone)
const CARDS = ["mealGoalCard", "mealSlots", "mealList", "dt12NoKcal", "dt17Fry", "dt16Snack", "dt15Trend", "dt13Table",
  "dt5Rank", "dt12Swap", "dt5Slots", "dt15Kinds", "dt7MealCal", "dt10Split"];
const GONE = ["この日の食事を文字でコピー", "この日の食事を画像にする"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
// the two: their places, their buttons' words anywhere in the page, the picture's view
const two = (p, gone) => p.evaluate((gone) => ({ ids: ["dt5Copy", "dt9DayImg", "dt9ImgView", "dt9ImgPic"].filter((id) => document.getElementById(id)),
  said: gone.filter((w) => document.body.innerText.includes(w)), buttons: [...document.querySelectorAll("#part-meal button")].map((b) => b.textContent.trim()).filter((t) => /文字でコピー|画像にする/.test(t)) }), gone);
const none = (t) => !t.ids.length && !t.said.length && !t.buttons.length;
// the cards showing on the 食事 page, in order
const cards = (p) => p.evaluate(() => [...document.getElementById("part-meal").children].filter((c) => c.id && c.offsetHeight > 0).map((c) => c.id));
async function part(p, k) { await p.evaluate(({ P, k }) => localStorage.setItem(P + "dietPart", k), { P, k }); await p.reload(); await p.waitForTimeout(1500); }
async function open(b, o = {}) {
  const p = await phone(b, at("20:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { meals: MEALS, workouts: WORKOUTS, weights: WEIGHTS, settings: [{ id: "kcalGoal", target: 1800, updatedAt: 1 }] }, "diet");
  await part(p, "meal");
  return p;
}
(async () => {
  const b = await chromium.launch();
  // 1. 12/6, its 食事 there: no 「この日の食事を文字でコピー」, no 「この日の食事を画像にする」 (no button, no picture's view);
  // the day's total as it was; the other cards the same ones in the same order, カロリーを入れ忘れた食事 straight under the
  // list (its ○ 回・合計 ○ kcal, under it before: taken out 2026-12-23)
  let p = await open(b);
  let t = await two(p, GONE);
  ok(none(t), "1. no 「この日の食事を文字でコピー」, no 「この日の食事を画像にする」, no picture's view", t);
  ok(/1,240 \/ 1,800 kcal/.test(await txt(p, "#mealGoalCard")) && /カロリー未入力 1 件/.test(await txt(p, "#mealGoalCard")), "1. the day's total as it was, in the 目安's card (the line under the list: taken out 2026-12-23)", await txt(p, "#mealGoalCard"));
  ok(J(await cards(p)) === J(CARDS), "1. the 食事 page's other cards, the same ones in the same order", await cards(p));
  ok((await txt(p, "#dt12NoKcal summary"))?.includes("カロリーを入れ忘れた食事") && (await txt(p, "#dt17Fry .card-head"))?.length > 0 && !(await p.$("#dt14Salt")),
    "1. those after them (カロリーを入れ忘れた食事・揚げ物) as they were (塩分の目安: taken out 2026-12-19)", [await txt(p, "#dt12NoKcal summary"), await txt(p, "#dt17Fry .card-head")]);

  // 2. 12/3 picked on the wheels: still none
  await goDay(p, "2026-12-03", "#sec-diet"); await p.waitForTimeout(500);
  t = await two(p, GONE);
  ok((await p.locator("#mealList > li:not(.empty)").count()) === 4 && !/未入力/.test(await txt(p, "#mealGoalCard") || "未入力"), "2. 12/3 shown (its 4 食事, all with kcal)", await txt(p, "#mealGoalCard"));
  ok(none(t), "2. 12/3: still none", t);

  // 3. those like them kept: からだ's 週のまとめ's 「文字でコピー」 (kept then, taken out 2026-12-17 at the user's call: test
  // bodynoweekcopy), 記録's 「この日の記録を文字で送る」「この日の記録を画像で送る」
  // (運動's 「この日の運動を文字でコピー」, kept then, taken out 2026-12-08 at the user's call: test wocopynote)
  await part(p, "workout");
  ok(!(await p.$("#dt7WoCopy")) && !(await p.locator('button:has-text("この日の運動を文字でコピー")').count()), "3. 運動's 「この日の運動を文字でコピー」: taken out since (2026-12-08)", await txt(p, "#part-workout"));
  await part(p, "weight");
  ok(await p.locator('#dt8Week button:has-text("文字でコピー")').count() === 0 && /のダイエット/.test(await txt(p, "#dt8Week")), "3. からだ's 週のまとめ's 「文字でコピー」: taken out since (2026-12-17); the card kept", await txt(p, "#dt8Week"));
  ok(await p.evaluate(() => ["rec2DayShare", "rec9DayPic"].every((id) => !document.getElementById(id))),
    "3. 記録's 「この日の記録を文字で送る」「この日の記録を画像で送る」: taken out since (2026-12-15)");
  ok(J(await ls(p, "meals")) === J(MEALS), "3. the 食事 as they were");
  ok(!p.errs.length && !p.real.length, "3. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 4. 320 wide: none, the cards in order, no sideways scroll
  const q = await open(b, { viewport: { width: 320, height: 700 } });
  t = await two(q, GONE);
  ok(none(t) && J(await cards(q)) === J(CARDS) && (await side(q)) <= 0, "4. 320 wide: none, the other cards in order, no sideways scroll", { t, cards: await cards(q), side: await side(q) });
  ok(!q.errs.length && !q.real.length, "4. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
