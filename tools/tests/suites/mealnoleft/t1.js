// 食事 (the user's call, 2026-12-10: 「食事の「あと ○ kcal」の文言を削除して」, the figure written ○ here): under 「きょうの食事」's
// bar, あと ○ kcal (the kcal left to the 目安) gone, the words only: today with nothing in, with 食事 under the 目安, with one
// with no kcal, with たんぱく質; 320 wide and dark too. With nothing under the bar, the card ends at it, no gap left under it
// (the same as above its head). Kept: きょうの食事, ○ / ○ kcal, its bar; past the 目安, the bar red (「目安を ○ kcal 超えています」
// under it: taken out at the user's call too, 2026-12-17, tools/REMOVED.md (mealnoover)); 「（カロリー未入力 ○ 件）」; たんぱく質 and 脂質・炭水化物 (and what follows them) under it. Nothing out sideways; no errors; the real
// notification server never asked. (The 食事 and the 目安 here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-05", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const GOAL = { id: "kcalGoal", target: 1800, updatedAt: 1 };
const meal = (id, slot, text, kcal, hm, more = {}) => ({ id, date: DAY, slot, text, ...(kcal === null ? {} : { kcal }), createdAt: T(DAY, hm), ...more });
const UNDER = [meal("m1", "朝食", "トースト", 300, "07:40"), meal("m2", "昼食", "うどん", 450, "12:10")];
const LEFT = /あと\s*[\d,]+\s*kcal/;
// きょうの食事's card: its words, what it holds (in order), whether it says あと ○ kcal (the 食事 part too), its bar's width
// and red, the gap above its head and under the last thing in it, how far the page sticks out
const look = (p) => p.evaluate((re) => {
  const c = document.getElementById("mealGoalCard"), kids = [...c.children], last = kids[kids.length - 1], cb = c.getBoundingClientRect();
  const head = c.querySelector(".card-head"), bar = c.querySelector(".bar-track"), r = new RegExp(re);
  return { text: c.innerText.replace(/\s+/g, " ").trim(), kids: kids.map((k) => k.className.split(" ")[0] || k.tagName.toLowerCase()),
    left: r.test(c.innerText) || r.test(document.getElementById("part-meal").innerText), pct: bar?.querySelector("i")?.style.width ?? null,
    over: !!bar?.querySelector("i.over"), top: Math.round(head.getBoundingClientRect().top - cb.top), bottom: Math.round(cb.bottom - last.getBoundingClientRect().bottom),
    side: document.documentElement.scrollWidth - innerWidth };
}, LEFT.source);
const errs = [], real = [];
async function device(b, meals, settings = [GOAL], o = {}) {
  const p = await phone(b, at("15:00", DAY), { deviceScaleFactor: 1, ...o });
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

  // 1. nothing in today: きょうの食事 0 / 1,800 kcal and its bar; no あと 1,800 kcal; the card ending at the bar, no gap
  let p = await device(b, []);
  let g = await look(p);
  ok(g.text === "きょうの食事 0 / 1,800 kcal" && !g.left && g.pct === "0%", "1. nothing in: きょうの食事 0 / 1,800 kcal, its bar; no 「あと 1,800 kcal」", g);
  ok(JSON.stringify(g.kids) === JSON.stringify(["card-head", "bar-track"]) && g.bottom === g.top && g.side <= 0, "1. the card ending at the bar, no gap under it (as above its head)", g);
  await done(p);

  // 2. 750 kcal in, under the 目安: 750 / 1,800 kcal, its bar at 42%; no あと 1,050 kcal; no gap
  p = await device(b, UNDER);
  g = await look(p);
  ok(g.text === "きょうの食事 750 / 1,800 kcal" && !g.left && g.pct === "42%" && !g.over, "2. under the 目安: 750 / 1,800 kcal, its bar at 42%; no 「あと 1,050 kcal」", g);
  ok(JSON.stringify(g.kids) === JSON.stringify(["card-head", "bar-track"]) && g.bottom === g.top, "2. the card ending at the bar, no gap", g);
  await done(p);

  // 3. one with no kcal too: 「（カロリー未入力 1 件）」 under the bar, as before; no あと
  p = await device(b, [...UNDER, meal("m3", "間食", "りんご", null, "15:00")]);
  g = await look(p);
  ok(g.text === "きょうの食事 750 / 1,800 kcal （カロリー未入力 1 件）" && !g.left && g.kids[g.kids.length - 1] === "sub", "3. one with no kcal: 「（カロリー未入力 1 件）」 kept; no あと", g);
  await done(p);

  // 4. past the 目安 (2,000 in): the bar full and red, as before; no words under it (「目安を 200 kcal 超えています」: taken out
  // at the user's call, 2026-12-17)
  p = await device(b, [...UNDER, meal("m4", "夕食", "カレーライス", 1250, "19:00")]);
  g = await look(p);
  ok(g.text === "きょうの食事 2,000 / 1,800 kcal" && g.over && g.pct === "100%" && !g.left && g.bottom === g.top, "4. past the 目安: the bar red, as before; no 「目安を 200 kcal 超えています」 (2026-12-17), the card ending at the bar", g);
  await done(p);

  // 5. たんぱく質 in, a protein goal: たんぱく質 ○ / ○ g and 脂質・炭水化物 under the bar, as before; no あと
  p = await device(b, [meal("m5", "朝食", "ヨーグルト", 200, "07:40", { p: 10, f: 3, c: 30 })], [GOAL, { id: "pfcGoal", p: 80, updatedAt: 1 }]);
  g = await look(p);
  ok(g.text.startsWith("きょうの食事 200 / 1,800 kcal たんぱく質 10 g / 80 g PFCバランス") && !g.left && g.kids.indexOf("meal-pfc") === 2, "5. たんぱく質: straight under the bar, 10 g / 80 g (脂質・炭水化物 under it: taken out 2026-12-23); no あと", g);
  await done(p);

  // 6. 320 wide, dark: no あと, the card ending at the bar, nothing out sideways
  p = await device(b, UNDER, [GOAL], { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  g = await look(p);
  ok(g.text === "きょうの食事 750 / 1,800 kcal" && !g.left && g.bottom === g.top && g.side <= 0, "6. 320 wide, dark: no あと, no gap, nothing out sideways", g);
  await done(p);

  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})();
