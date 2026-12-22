// 食事 (the user's call, 2026-12-17, 保留中の修正案の99, tools/REMOVED.md): under 「きょうの食事」's bar, 「目安を ○ kcal
// 超えています」 (said past the 目安) taken out, the words only. Past the 目安 no such words in the card nor anywhere on the
// page, 393 light and 320 dark, and no room left for them (the card ending at its bar). Kept: きょうの食事, ○ / ○ kcal, the
// bar full and marked past it (.over), its colour as before (.meal-goal's own colour, the 食事 orange, over the red
// .over gives other bars); 「（カロリー未入力 ○ 件）」 under it when a 食事 has no kcal; たんぱく質 and 脂質・炭水化物
// straight under the bar. Under the 目安 as before. The 食事 as they were. No sideways scroll; no errors; the real
// notification server never asked. (The 食事 and the 目安 here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-05", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const GOAL = { id: "kcalGoal", target: 1800, updatedAt: 1 };
const meal = (id, slot, text, kcal, hm, more = {}) => ({ id, date: DAY, slot, text, ...(kcal === null ? {} : { kcal }), createdAt: T(DAY, hm), ...more });
const OVER = [meal("m1", "朝食", "トースト", 300, "07:40"), meal("m2", "昼食", "うどん", 450, "12:10"), meal("m3", "夕食", "カレー", 1250, "19:00")];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// きょうの食事's card: its words, what it holds (in order), its bar's width, whether it is marked past the 目安 (.over), its
// colour, 超え
// anywhere on the page, the gap above its head and under the last thing in it, how far the page sticks out
const look = (p) => p.evaluate(() => {
  const c = document.getElementById("mealGoalCard"), kids = [...c.children].filter((k) => k.getClientRects().length), last = kids[kids.length - 1], cb = c.getBoundingClientRect();
  const head = c.querySelector(".card-head"), i = c.querySelector(".bar-track i");
  return { text: c.innerText.replace(/\s+/g, " ").trim(), kids: kids.map((k) => k.className.split(" ")[0] || k.tagName.toLowerCase()),
    pct: i?.style.width ?? null, over: !!i?.classList.contains("over"), fill: i ? getComputedStyle(i).backgroundColor : null,
    said: /超えて/.test(document.body.innerText) || /超えています/.test(document.getElementById("part-meal").textContent),
    top: Math.round(head.getBoundingClientRect().top - cb.top), bottom: Math.round(cb.bottom - last.getBoundingClientRect().bottom),
    inside: cb.left >= 0 && cb.right <= innerWidth, side: document.documentElement.scrollWidth - innerWidth };
});
const errs = [], real = [];
async function device(b, meals, settings = [GOAL], o = {}) {
  const p = await phone(b, at("20:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { meals, settings }, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "meal"), P); await p.reload(); await wait(p, 1200);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };

(async () => {
  const b = await chromium.launch();

  // 1. past the 目安 (2,000 in, 1,800 the 目安), 393 light: no 「目安を 200 kcal 超えています」 anywhere; ○ / ○ kcal and the bar,
  // full and marked past it (.over), kept; the card ending at the bar (no gap under it, as above its head)
  let p = await device(b, OVER);
  let g = await look(p);
  ok(g.text === "きょうの食事 2,000 / 1,800 kcal" && !g.said, "1. 393, past the 目安: no 「目安を 200 kcal 超えています」 (the card nor the page); 2,000 / 1,800 kcal kept", g);
  ok(g.over && g.pct === "100%", "1. the bar full and marked past the 目安 (.over), kept", g);
  ok(JSON.stringify(g.kids) === JSON.stringify(["card-head", "bar-track"]) && g.bottom === g.top && g.inside && g.side <= 0, "1. no room left for it: the card ending at the bar; nothing out sideways", g);
  ok(JSON.stringify(await ls(p, "meals")) === JSON.stringify(OVER), "1. the 食事 as they were");
  await done(p);

  // 2. past the 目安 with one with no kcal: 「（カロリー未入力 1 件）」 under the bar, kept; no 超えています
  const NOK = [...OVER, meal("m4", "間食", "りんご", null, "15:00")];
  p = await device(b, NOK);
  g = await look(p);
  ok(g.text === "きょうの食事 2,000 / 1,800 kcal （カロリー未入力 1 件）" && !g.said && g.over && g.kids[g.kids.length - 1] === "sub", "2. one with no kcal: 「（カロリー未入力 1 件）」 kept, the bar marked past it (.over); no 超えています", g);
  ok(JSON.stringify(await ls(p, "meals")) === JSON.stringify(NOK), "2. the 食事 as they were");
  await done(p);

  // 3. past the 目安 with たんぱく質 and a protein goal: たんぱく質 and 脂質・炭水化物 straight under the bar, kept; no 超えています
  const PFC = [meal("m5", "夕食", "ラーメン", 2100, "19:00", { p: 30, f: 40, c: 250 })];
  p = await device(b, PFC, [GOAL, { id: "pfcGoal", p: 80, updatedAt: 1 }]);
  g = await look(p);
  ok(g.text.startsWith("きょうの食事 2,100 / 1,800 kcal たんぱく質 30 g / 80 g PFCバランス") && !g.said && g.over && g.kids.indexOf("meal-pfc") === 2,
    "3. たんぱく質: straight under the bar (marked past the 目安), 30 g / 80 g (脂質・炭水化物 under it: taken out 2026-12-23); no 超えています", g);
  await done(p);

  // 4. under the 目安, as before: no words under the bar, the bar not marked
  const UNDER = OVER.slice(0, 2);
  p = await device(b, UNDER);
  g = await look(p);
  ok(g.text === "きょうの食事 750 / 1,800 kcal" && !g.over && g.pct === "42%" && !g.said, "4. under the 目安: 750 / 1,800 kcal, the bar at 42%, not marked, as before", g);
  await done(p);

  // 5. 320 dark, past the 目安: the same; nothing out sideways
  p = await device(b, OVER, [GOAL], { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  g = await look(p);
  ok(g.text === "きょうの食事 2,000 / 1,800 kcal" && !g.said && g.over && g.bottom === g.top && g.inside && g.side <= 0,
    "5. 320 dark, past the 目安: no 超えています, the bar marked past it (.over), the card ending at it, nothing out sideways", g);
  await done(p);

  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
