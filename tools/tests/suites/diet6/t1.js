// ダイエット その6 ①〜⑩, as a user would see and use them
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const day = async (p, d) => (await ls(p, "bodyDays")).find((x) => x.id === d);
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id);
const WHEN = new Date("2026-11-14T15:00:00+09:00");
const base = () => ({ weights: D.weights(), meals: D.meals(), workouts: D.workouts(), bodyDays: D.bodyDays(), settings: D.settings() });
async function part(p, k) { await p.evaluate(({ P, k }) => localStorage.setItem(P + "dietPart", k), { P, k }); await p.reload(); await p.waitForTimeout(900); }
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, WHEN, { deviceScaleFactor: 1 });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.goto(process.env.URL0 || "http://localhost:8765/");
  await seed(p, base(), "diet");
  await part(p, "meal");

  // ① 野菜: taken out at the user's call (2026-11-23, tools/REMOVED.md): no card, nor its もくじ's line; the 皿 put in kept
  const toc6 = await p.evaluate(() => document.getElementById("dt16Toc-meal")?.textContent || "");
  ok(!(await p.$("#dt6Veg")) && !(await p.$('button[aria-label="食べた野菜を1皿ふやす"]')) && !/野菜/.test(toc6) && (await day(p, D.DAY))?.veg === 2, "① 野菜 gone, the 2 皿 kept", [await day(p, D.DAY), toc6]);
  // ② お酒・カフェイン: taken out at the user's call (2026-11-24, tools/REMOVED.md): no card, nor its もくじ's line; the 杯 put in kept
  ok(!(await p.$("#dt6Drink")) && !(await p.$('button[aria-label="お酒を1杯ふやす"]')) && !/お酒|カフェイン/.test(toc6) && (await day(p, D.DAY))?.alc === 2 && (await day(p, D.DAY))?.caf === 5, "② お酒・カフェイン gone, the 杯 kept", [await day(p, D.DAY), toc6]);
  let r;
  // ③ 食べられるもの (「あと ○ kcal で食べられるもの（たんぱく質の多い順）」 and the dishes that fit, under きょうの食事's card):
  // taken out at the user's call (2026-12-05, tools/REMOVED.md): 2,000 − 1,200 = 800 left, none offered; the card's own
  // 「あと 800 kcal」 taken out too (2026-12-10; suites/mealnoleft), its 1,200 / 2,000 kcal kept, and the 食事 as they were
  r = await txt(p, "#mealGoalCard");
  ok(!(await p.$("#mealGoalCard .dt6-fit")) && !/で食べられるもの|たんぱく質の多い順/.test(r || "") && /1,200 \/ 2,000 kcal/.test(r || "") && !/あと [\d,]+ kcal/.test(r || ""), "③ 食べられるもの gone, the card's 1,200 / 2,000 kcal kept (no あと 800 kcal, 2026-12-10)", r);
  ok((await ls(p, "meals")).length === D.meals().length, "③ the 食事 kept as they were", (await ls(p, "meals")).length);

  await part(p, "workout");
  // ④ 心拍ゾーン: taken out at the user's call (2026-11-19, tools/REMOVED.md)
  ok(!(await p.$("#dt6Zone")), "④ gone");
  // ⑤ the year: 2026's 運動 days 6, ラン 590 km; the line under the bars (棒は、月ごとの運動した日数です。) taken out at
  // the user's call (2026-12-08, tools/REMOVED.md): not said
  r = await txt(p, "#dt6Year");
  ok(/2026年/.test(r) && /6 日/.test(r) && /590 km/.test(r) && /3 セット/.test(r), "⑤ the year", r);
  ok(!/月ごとの運動した日数/.test(r), "⑤ no 「棒は、月ごとの運動した日数です。」 under the bars", r);
  await p.click('#dt6Year [aria-label="前の年"]').catch(() => {}); await p.waitForTimeout(200);
  ok(/2026年/.test(await txt(p, "#dt6Year")), "⑤ no year before the first");
  // ⑥ 歩数 as km and kcal (「約 ○ km・約 ○ kcal・歩幅 ○ cm で計算」 under 歩数): its words taken out at the user's call
  // (2026-12-08, tools/REMOVED.md), the line with them; the day's 10,000 歩 kept
  r = await txt(p, "#dt4Steps");
  ok(!(await p.$("#dt6Walk")) && !/歩幅 \d+ cm|約 [\d.]+ km・/.test(r) && (await day(p, D.DAY))?.steps === 10000, "⑥ 歩数 as km and kcal gone, the 10,000 歩 kept", r);
  // ⑦ シューズの距離: taken out at the user's call (2026-11-22, tools/REMOVED.md), with its setting (ランニングシューズ); settings runShoes stays
  ok(!(await p.$("#dt6Shoes")), "⑦ gone");
  await p.click("#wtSettings"); await p.waitForTimeout(500);
  ok(await p.isVisible("#woSetGroup") && !(await p.$("#dt6ShoeForm")) && !(await p.$("#dt6ShoeList")) && !/ランニングシューズ/.test(await txt(p, "#woSetGroup")), "⑦ its setting gone", await txt(p, "#woSetGroup"));
  await p.keyboard.press("Escape"); await p.waitForTimeout(500);
  ok(JSON.stringify(await setting(p, "runShoes")) === JSON.stringify(D.settings().find((x) => x.id === "runShoes")), "⑦ the pairs kept as they were", await setting(p, "runShoes"));

  await part(p, "weight");
  // ⑧ スコア: 睡眠 7.5h 25, 歩数 25, 食事 (1,200+ ≤ 2,000) 25, 運動 25 (水分 taken off at the user's call (2026-12-08,
  // tools/REMOVED.md): the 4 left made 25 each, so a full day is still 100; today's 2,000 ml kept). The 7 days: a short
  // night 0, a 7.5h one 25, with a run 50
  r = await txt(p, "#dt6Score");
  ok(/きょうのからだスコア 100 点/.test(r), "⑧ 100", r);
  const scoreRows = await p.evaluate(() => [...document.querySelectorAll("#dt6Score .dt6-score-rows li")].map((li) => li.innerText.replace(/\s+/g, " ").trim()));
  ok(JSON.stringify(scoreRows) === JSON.stringify(["睡眠 7時間30分 25", "歩数 10,000 歩 25", "食事 1,200 kcal 25", "運動 した 25"]) && !/水分/.test(r), "⑧ 4 rows of 25, no 水分", scoreRows);
  // (its words under the 7 days, 「睡眠7時間・歩数の目標・食事の目安・運動で、25点ずつです（半分で13点）。」: taken out at the
  // user's call, 2026-12-08, tools/REMOVED.md; the card ends with the 7 days)
  ok(!/25点ずつ|半分で13点/.test(r) && (await p.evaluate(() => document.getElementById("dt6Score").lastElementChild?.className)) === "bd3-week" && (await day(p, D.DAY))?.water === 2000, "⑧ no words under the 7 days (taken out, 2026-12-08); today's 2,000 ml kept", r);
  const week6 = (p) => p.evaluate(() => [...document.querySelectorAll("#dt6Score .bd3-week .bd3-day b")].map((x) => x.textContent));
  ok(JSON.stringify(await week6(p)) === JSON.stringify(["0", "25", "50", "0", "50", "25", "100"]), "⑧ the 7 days", await week6(p));
  // ⑨ short nights' mornings up 0.4, the others down 0.2
  r = await txt(p, "#dt6Sleep");
  ok(/6時間未満の次の朝 \+0\.40 kg/.test(r) && /7時間以上の次の朝 −0\.(19|20|21) kg/.test(r), "⑨", r);
  // ⑩ ごほうび: taken out at the user's call (2026-11-24, tools/REMOVED.md): no card, nor its もくじ's line, nor its place in
  // からだ's settings; those set (settings dietRewards) kept
  await p.evaluate(({ P }) => { const k = P + "settings", l = JSON.parse(localStorage.getItem(k) || "[]").filter((x) => x.id !== "dietRewards"); l.push({ id: "dietRewards", list: [{ id: "r1", kg: 60, text: "服を買う" }], updatedAt: 1 }); localStorage.setItem(k, JSON.stringify(l)); }, { P });
  await part(p, "weight");
  // (its name looked for on the からだ part: からだ's もくじ taken out at the user's call, 2026-12-10, tools/REMOVED.md)
  const toc10 = await p.evaluate(() => document.getElementById("part-weight")?.innerText || "");
  ok(!(await p.$("#dt6Reward")) && !/ごほうび/.test(toc10) && toc10.length > 0 && ((await setting(p, "dietRewards"))?.list || []).length === 1, "⑩ ごほうび gone, those set kept", toc10);
  await p.click("#wtSettings"); await p.waitForTimeout(500);
  ok(!(await p.$("#dt6RewardForm")) && !(await p.$("#dt6RewardKg")), "⑩ nor in からだ's settings");
  await p.keyboard.press("Escape"); await p.waitForTimeout(500);

  // ⑧ again: a day with 水分 alone (put in before 水分 was taken out) is a day with nothing for the score (—); 5,000 歩 of
  // the 8,000 aim, half way: 13
  await p.evaluate(({ P }) => { const k = P + "bodyDays", l = JSON.parse(localStorage.getItem(k) || "[]").map((x) => x.id === "2026-11-09" ? { id: x.id, date: x.date, water: 1800, createdAt: x.createdAt, updatedAt: x.updatedAt } : x.id === "2026-11-13" ? { ...x, steps: 5000 } : x); localStorage.setItem(k, JSON.stringify(l)); }, { P });
  await part(p, "weight");
  ok(JSON.stringify(await week6(p)) === JSON.stringify(["0", "—", "50", "0", "50", "38", "100"]), "⑧ 水分 alone: —; 歩数 half way: 25 + 13", await week6(p));
  ok((await day(p, "2026-11-09"))?.water === 1800, "⑧ the 水分 alone kept", await day(p, "2026-11-09"));

  const wide = await p.evaluate(() => document.documentElement.scrollWidth);
  ok(wide <= 393, "no sideways scroll", wide);
  ok(!p.errs.length, "no errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
