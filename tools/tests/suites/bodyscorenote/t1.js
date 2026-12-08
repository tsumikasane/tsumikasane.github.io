// からだ (the user's call, 2026-12-08: 「きょうのカラダスコアの「睡眠7時間・歩数の目標・食事の目安・運動で、25点ずつです
// （半分で13点）。」の文言を削除して」, tools/REMOVED.md): the からだスコア card has no words under its 7 days, nowhere on
// the page; the card ends right under the 7 days (no room left there), today and another day, and at 320 wide (no sideways
// scroll). Kept: its name and points, the four rows (睡眠, 歩数, 食事, 運動 with their 25 or 13) and the 7 days. No
// errors, the real notification server never asked. (The values here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-08", Y1 = "2026-12-05", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const DATA = {
  weights: [{ id: Y1, date: Y1, kg: 60.4, createdAt: T(Y1, "07:30") }, { id: DAY, date: DAY, kg: 60.1, createdAt: T(DAY, "07:30") }],
  // today: 7時間30分, 9,000 歩 (of 8,000), 1,300 kcal (of 2,000), a run: 25 each. 12/5: 6時間30分, 4,500 歩, 2,100 kcal
  // (within 2,000 × 1.1), none: 13, 13, 13, 0
  bodyDays: [{ id: Y1, date: Y1, bed: "01:00", wake: "07:30", steps: 4500, createdAt: T(Y1, "08:00"), updatedAt: T(Y1, "08:00") },
    { id: DAY, date: DAY, bed: "23:00", wake: "06:30", steps: 9000, createdAt: T(DAY, "08:00"), updatedAt: T(DAY, "08:00") }],
  meals: [{ id: "m1", date: Y1, slot: "昼食", text: "定食", kcal: 2100, createdAt: T(Y1, "12:00") },
    { id: "m2", date: DAY, slot: "朝食", text: "トースト", kcal: 600, createdAt: T(DAY, "07:00") }, { id: "m3", date: DAY, slot: "昼食", text: "うどん", kcal: 700, createdAt: T(DAY, "12:00") }],
  workouts: [{ id: "w1", date: DAY, type: "ランニング", km: 3, minutes: 20, createdAt: T(DAY, "09:00") }],
  settings: [{ id: "body", height: 170, age: 21, sex: "m", updatedAt: T("2026-11-01", "09:00") }, { id: "kcalGoal", target: 2000, updatedAt: T("2026-11-01", "09:00") }],
};
// the card: its head, its rows, its 7 days, what comes last in it, and how far below the 7 days it ends (beyond its own
// padding and border); the page: the words anywhere, how far it sticks out
const look = (p) => p.evaluate(() => {
  const c = document.getElementById("dt6Score"), w = c?.querySelector(".bd3-week"), cs = c && getComputedStyle(c), t = (e) => e?.innerText.replace(/\s+/g, " ").trim() ?? null;
  return { head: t(c?.querySelector(".card-head")), rows: [...(c?.querySelectorAll(".dt6-score-rows li") || [])].map(t), week: [...(c?.querySelectorAll(".bd3-week .bd3-day b") || [])].map((b) => b.textContent),
    last: c?.lastElementChild?.className ?? null, p: c ? c.querySelectorAll(":scope > p").length : -1,
    below: c && w ? Math.round(c.getBoundingClientRect().bottom - w.getBoundingClientRect().bottom - parseFloat(cs.paddingBottom) - parseFloat(cs.borderBottomWidth)) : null,
    words: /25点ずつ|半分で13点|睡眠7時間・歩数の目標/.test(document.body.innerText), side: document.documentElement.scrollWidth - innerWidth };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);

  // 1. today: the card as before (100, its four rows of 25, the 7 days); no words under the 7 days, nowhere on the page; the
  // card ends right under the 7 days
  let s = await look(p);
  ok(s.head === "きょうのからだスコア 100 点", "1. today: きょうのからだスコア 100 点", s.head);
  ok(J(s.rows) === J(["睡眠 7時間30分 25", "歩数 9,000 歩 25", "食事 1,300 kcal 25", "運動 した 25"]), "1. its four rows (25 each), as before", s.rows);
  ok(J(s.week) === J(["—", "—", "—", "39", "—", "—", "100"]), "1. its 7 days, as before", s.week);
  ok(!s.words && s.p === 0, "1. no 「睡眠7時間・歩数の目標・食事の目安・運動で、25点ずつです（半分で13点）。」, nowhere on the page", s);
  ok(s.last === "bd3-week" && Math.abs(s.below) <= 1, "1. the card ends right under the 7 days (no room left)", { last: s.last, below: s.below });

  // 2. 12/5: its own name and points (13, 13, 13, 0: 39); no words, the card ending under the 7 days
  await goDay(p, Y1, "#sec-diet");
  s = await look(p);
  ok(s.head === "12/5のからだスコア 39 点" && J(s.rows) === J(["睡眠 6時間30分 13", "歩数 4,500 歩 13", "食事 2,100 kcal 13", "運動 なし 0"]), "2. 12/5: 39 点, its rows (half way: 13)", { head: s.head, rows: s.rows });
  ok(!s.words && s.p === 0 && s.last === "bd3-week" && Math.abs(s.below) <= 1, "2. 12/5: no words, the card ends under the 7 days", s);

  // 3. 320 wide: no words, the card ending under the 7 days, no sideways scroll
  await p.setViewportSize({ width: 320, height: 700 }); await wait(p, 500);
  s = await look(p);
  ok(!s.words && s.last === "bd3-week" && Math.abs(s.below) <= 1 && s.side <= 0, "3. 320 wide: no words, the card ends under the 7 days, no sideways scroll", { words: s.words, last: s.last, below: s.below, side: s.side });
  await p.setViewportSize({ width: 393, height: 852 }); await wait(p, 300);

  // 4. the records as they were; no errors; the real notification server never asked
  const kept = await p.evaluate((P) => ["bodyDays", "meals", "workouts"].map((k) => JSON.parse(localStorage.getItem(P + k) || "[]").length), P);
  ok(J(kept) === J([2, 3, 1]), "4. the records as they were", kept);
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
