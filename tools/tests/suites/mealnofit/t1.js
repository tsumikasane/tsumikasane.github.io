// 食事 (the user's call, 2026-12-05: 「食事の記録の「あと ○ kcal で食べられるもの（たんぱく質の多い順） 鶏むね肉（皮なし 100g）
// 105 kcal サラダチキン（1個） 110 kcal プロテイン（1杯 30g） 115 kcal さけの塩焼き（1切れ） 130 kcal」機能を削除して」, sent
// twice, done once (the kcal left as ○)): ダイエット その6 ③, under きょうの食事's card on the day itself (the kcal left, and
// the 4 common dishes that fit it, the most たんぱく質 first, one pressed going in under the 区分 picked), gone: today with
// 食事 put in and plenty left, after one more put in from the 記録画面, and in the 記録画面 itself. Kept: the card's own
// (きょうの食事, ○ / ○ kcal, its bar; its あと ○ kcal taken out at the user's call too, 2026-12-10, mealnoleft has it), the 食事 as they were (one put in from it before too), ちょい足し (a like
// one, kept till the user says). No sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-05", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
// today: トースト at breakfast, and a サラダチキン put in from it before (as a 間食)
const MEALS = [
  { id: "m1", date: DAY, slot: "朝食", text: "トースト", kcal: 300, createdAt: T(DAY, "07:40") },
  { id: "m2", date: DAY, slot: "間食", text: "サラダチキン（1個）", kcal: 110, p: 24.1, f: 1.2, c: 0.3, createdAt: T(DAY, "09:30") },
];
const GONE = /で食べられるもの|たんぱく質の多い順/;
const DISHES = ["鶏むね肉（皮なし 100g）", "プロテイン（1杯 30g）", "さけの塩焼き（1切れ）"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// きょうの食事's card and the 食事 part: any of it, its words, its dishes, a dish's button in the card
const look = (p) => p.evaluate(({ re, dishes }) => {
  const r = new RegExp(re), card = document.getElementById("mealGoalCard"), t = card.innerText;
  return { own: document.querySelectorAll(".dt6-fit, .dt6-fit-row").length, card: t.replace(/\s+/g, " ").trim(), words: r.test(document.getElementById("part-meal").innerText),
    dishes: dishes.filter((d) => t.includes(d)), picks: card.querySelectorAll("button.meal-pick").length, bar: !!card.querySelector(".bar-track") };
}, { re: GONE.source, dishes: DISHES });
const recText = (p) => p.evaluate(() => (document.getElementById("mealRec").open ? document.getElementById("mealRec").innerText : null));
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { meals: MEALS }, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "meal"), P); await p.reload(); await wait(p, 1200);

  // 1. today, 410 kcal in and plenty left: none of it; the card's own as before
  let s = await look(p);
  ok(s.own === 0 && !s.words && !s.dishes.length && !s.picks, "1. today, plenty left: no 「あと ○ kcal で食べられるもの（たんぱく質の多い順）」, nor its dishes", s);
  ok(/きょうの食事/.test(s.card) && /410 \/ [\d,]+ kcal/.test(s.card) && !/あと [\d,]+ kcal/.test(s.card) && s.bar, "1. the card's own: きょうの食事, 410 / ○ kcal, its bar (no あと ○ kcal, 2026-12-10)", s);

  // 2. 昼食's 記録画面: none of it there; おにぎり put in from it, still none
  await p.click('#mealSlots button[data-slot="昼食"]'); await wait(p, 500);
  const rt = await recText(p);
  ok(rt !== null && !GONE.test(rt) && !DISHES.some((d) => rt.includes(d)), "2. the 記録画面 (昼食): none of it", rt && rt.slice(0, 200));
  await p.fill("#mealText", "おにぎり"); await p.fill("#mealKcal", "180"); await p.click("#mealRecAdd"); await wait(p, 700);
  if (await p.evaluate(() => document.getElementById("mealRec").open)) { await p.click("#mealRecClose"); await wait(p, 300); }
  s = await look(p);
  ok(s.own === 0 && !s.words && !s.dishes.length && !s.picks && /590 \/ [\d,]+ kcal/.test(s.card), "2. おにぎり put in (590 kcal): still none", s);

  // 3. the 食事 kept as they were (the サラダチキン put in from it before too), おにぎり added
  const ms = await ls(p, "meals"), oni = ms.find((m) => m.text === "おにぎり");
  ok(MEALS.every((m) => JSON.stringify(ms.find((x) => x.id === m.id)) === JSON.stringify(m)) && ms.length === 3 && oni?.kcal === 180 && oni?.slot === "昼食", "3. トースト and サラダチキン kept as they were, おにぎり added", ms);

  // 4. ちょい足し (調味料・飲みもの, in the 記録画面): a like one, kept
  const add = await p.evaluate(() => ({ sum: document.querySelector("#dt11Add summary")?.textContent, n: document.querySelectorAll("#dt11Add button.meal-pick").length }));
  ok(add.sum === "ちょい足し（調味料・飲みもの）" && add.n > 0, "4. ちょい足し kept", add);

  const wide = await p.evaluate(() => document.documentElement.scrollWidth);
  ok(wide <= 393, "no sideways scroll", wide);
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
