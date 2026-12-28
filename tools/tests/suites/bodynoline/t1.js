// からだ (the user's call, 2026-12-05: 「運動ページのからだについて、「きょうのタイムライン ○ 件 ○:○○ 体重 ○ kg 体脂肪率
// ○% 体重と運動は、記録した時刻です。」機能を削除して」 (the numbers as ○)): ダイエット その10 ⑩, the day as a timeline on the からだ part
// (起きた, 体重, 食事, 運動, 寝た by the time; those without a time apart; its words under it), gone: today with records of
// each kind, a day with no time, and another day (○/○のタイムライン). Kept: the records it showed (睡眠, 体重 and its 体脂肪率,
// 食事, 運動) as they were, the からだ form's weight and 体脂肪率, 睡眠's card, 食事's and 運動's own lists. No errors; the real
// notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-05", Y = "2026-12-04", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
// today: up at 06:30, 体重 64.6 kg (23.4%) at 07:25, 朝食 at 07:30, a run at 18:00; the day before: 体重 recorded the next
// day (no time of its own), 夕食 with no time
const DATA = {
  weights: [{ id: Y, date: Y, kg: 64.9, fat: 23.6, createdAt: T(DAY, "07:10") }, { id: DAY, date: DAY, kg: 64.6, fat: 23.4, createdAt: T(DAY, "07:25") }],
  bodyDays: [{ id: Y, date: Y, wake: "06:40", bed: "23:30", createdAt: T(Y, "07:00"), updatedAt: T(Y, "07:00") }, { id: DAY, date: DAY, wake: "06:30", bed: "23:30", createdAt: T(DAY, "07:00"), updatedAt: T(DAY, "07:00") }],
  meals: [{ id: "m1", date: DAY, slot: "朝食", text: "トースト", kcal: 300, at: "07:30", createdAt: T(DAY, "07:40") }, { id: "m2", date: Y, slot: "夕食", text: "ごはん", kcal: 600, createdAt: T(Y, "20:00") }],
  workouts: [{ id: "w1", date: DAY, type: "ランニング", km: 5, minutes: 30, createdAt: T(DAY, "08:30") }],
};
const GONE = /のタイムライン|体重と運動は、記録した時刻です|時刻のないもの/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// the からだ part: any timeline card or its words, the form's weight and 体脂肪率, 睡眠's card (睡眠's part, 2026-12-28)
const look = (p) => p.evaluate((re) => {
  const r = new RegExp(re), part = document.getElementById("part-weight"), shown = (e) => !!e && !e.hidden && !!e.offsetParent;
  return { own: document.querySelectorAll("#dt10Line, .dt10-line, .dt10-l-list").length, cards: [...part.querySelectorAll(".card")].filter((c) => r.test(c.innerText || c.textContent)).map((c) => c.id || c.className),
    text: r.test(part.innerText), kg: document.getElementById("wtInput").value, fat: document.getElementById("wtFat").value, sleep: !!document.getElementById("bd2Daily")?.closest("#part-sleep") && /睡眠/.test(document.getElementById("bd2Daily").textContent) };
}, GONE.source);
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);

  // 1. today (起きた, 体重 at 07:25, 朝食, a run): no きょうのタイムライン, nor its words; the form's 64.6 kg and 23.4%, 睡眠's card
  let s = await look(p);
  ok(s.own === 0 && !s.cards.length && !s.text, "1. today: no きょうのタイムライン (07:25 体重 64.6 kg …), nor 「体重と運動は、記録した時刻です。」", s);
  ok(s.kg === "64.6" && s.fat === "23.4" && s.sleep, "1. the form's 64.6 kg and 23.4%, 睡眠's card there, as before", s);

  // 2. the day before (体重 with no time of its own, 夕食 with no time): no 12/4のタイムライン, nor 時刻のないもの
  await goDay(p, Y, "#sec-diet");
  s = await look(p);
  ok(s.own === 0 && !s.cards.length && !s.text && s.kg === "64.9", "2. 12/4: no 12/4のタイムライン, nor 時刻のないもの; its 64.9 kg there", s);

  // 3. the records it showed kept as they were (睡眠, 体重, 食事, 運動)
  const kept = {};
  for (const k of ["weights", "bodyDays", "meals", "workouts"]) kept[k] = JSON.stringify(await ls(p, k)) === JSON.stringify(DATA[k]);
  ok(Object.values(kept).every(Boolean), "3. 睡眠・体重・食事・運動 kept as they were", kept);

  // 4. 食事 and 運動 parts: today's トースト and run in their own lists, as before
  await goDay(p, DAY, "#sec-diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "meal"), P); await p.reload(); await wait(p, 1200);
  const meal = await p.evaluate(() => document.getElementById("part-meal").innerText);
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1200);
  const wo = await p.evaluate(() => document.getElementById("part-workout").innerText);
  ok(meal.includes("トースト") && !GONE.test(meal) && wo.includes("ランニング") && !GONE.test(wo), "4. 食事's トースト and 運動's ランニング in their own parts, no timeline there", { meal: meal.includes("トースト"), wo: wo.includes("ランニング") });
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
