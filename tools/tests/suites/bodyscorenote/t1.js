// からだ: 「きょうのからだスコア」: its words under the 7 days (「睡眠7時間・歩数の目標・食事の目安・運動で、25点ずつです（半分で
// 13点）。」) taken out at the user's call, 2026-12-08, and the card itself, 機能ごと, 2026-12-23 (IMG_1623); and the tile
// ウエスト身長比 (IMG_1624) and the card これまでのあゆみ (IMG_1625), the same day (tools/REMOVED.md): none, nor their words, today, another day and at 320 wide and
// dark; no gap left where the card was (体重 after 睡眠). Kept: 睡眠's card, the other tiles (続けて記録 last), the ウエスト kept with
// its graph, the records. No sideways scroll, no errors, the real notification server never asked. (The values here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-08", Y1 = "2026-12-05", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const DATA = {
  weights: [{ id: Y1, date: Y1, kg: 60.4, waist: 90, createdAt: T(Y1, "07:30") }, { id: DAY, date: DAY, kg: 60.1, waist: 88, createdAt: T(DAY, "07:30") }],
  // today: 7時間30分, 9,000 歩 (of 8,000), 1,300 kcal (of 2,000), a run: 25 each. 12/5: 6時間30分, 4,500 歩, 2,100 kcal
  // (within 2,000 × 1.1), none: 13, 13, 13, 0
  bodyDays: [{ id: Y1, date: Y1, bed: "01:00", wake: "07:30", steps: 4500, createdAt: T(Y1, "08:00"), updatedAt: T(Y1, "08:00") },
    { id: DAY, date: DAY, bed: "23:00", wake: "06:30", steps: 9000, createdAt: T(DAY, "08:00"), updatedAt: T(DAY, "08:00") }],
  meals: [{ id: "m1", date: Y1, slot: "昼食", text: "定食", kcal: 2100, createdAt: T(Y1, "12:00") },
    { id: "m2", date: DAY, slot: "朝食", text: "トースト", kcal: 600, createdAt: T(DAY, "07:00") }, { id: "m3", date: DAY, slot: "昼食", text: "うどん", kcal: 700, createdAt: T(DAY, "12:00") }],
  workouts: [{ id: "w1", date: DAY, type: "ランニング", km: 3, minutes: 20, createdAt: T(DAY, "09:00") }],
  settings: [{ id: "body", height: 170, age: 21, sex: "m", updatedAt: T("2026-11-01", "09:00") }, { id: "kcalGoal", target: 2000, updatedAt: T("2026-11-01", "09:00") }],
};
const look = (p) => p.evaluate(() => {
  const part = document.getElementById("part-weight"), kids = [...part.children].filter((e) => !e.hidden && e.getClientRects().length > 0 && !e.classList.contains("sr-only"));
  const nap = document.querySelector("#part-sleep > #bd2Daily"), r = (e) => e.getBoundingClientRect(), t = (e) => e?.innerText.replace(/\s+/g, " ").trim() ?? null;
  return { card: !!document.querySelector("#dt6Score, .dt6-score, #dt19Story, .dt19-story"), words: (document.body.innerText.match(/からだスコア|\d+ ?点(?!検)|25点ずつ|半分で13点|ウエスト身長比|おなかまわりに気をつけて|0\.5 未満がめやす|これまでのあゆみ|ダイエットをはじめた|はじめて 3 km を走った/) || [])[0] ?? null,
    sleep: nap?.textContent.replace(/\s+/g, " ").trim().slice(0, 12) ?? null, onBody: !!part.querySelector("#bd2Daily"), gaps: kids.slice(1).map((e, i) => Math.round(r(e).top - r(kids[i]).bottom)), own: Math.round(parseFloat(getComputedStyle(part).rowGap)),
    tiles: [...document.querySelectorAll("#wtStats .stat")].map((e) => t(e).split(" ")[0]), size: /ウエスト/.test(part.innerText), end: kids[kids.length - 1].id || kids[kids.length - 1].className, side: document.documentElement.scrollWidth - innerWidth };
});
const gone = (s) => !s.card && !s.words && s.side <= 0;
const kept = (s) => /^睡眠/.test(s.sleep || "") && !s.onBody && s.gaps.length > 2 && s.gaps.every((g) => g === s.own) && s.tiles.length > 3 && s.tiles[s.tiles.length - 1] === "続けて記録" && s.size;
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: process.env.SHOTS ? 2 : 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);

  // 1. today
  let s = await look(p);
  ok(gone(s), "1. today: no からだスコア, no ウエスト身長比, no これまでのあゆみ, nor their words", s);
  ok(kept(s), "1. today: 睡眠 (its own part, 2026-12-28), the page's own gap between からだ's cards, the other tiles (続けて記録 last) and ウエスト kept", s);
  if (process.env.SHOTS) for (const [n, id] of [["score", "bd2Daily"], ["tiles", "wtStats"], ["end", "wtPhotos"]]) { await p.evaluate((id) => scrollBy(0, document.getElementById(id).getBoundingClientRect().top - 110), id); await wait(p, 500); await p.screenshot({ path: `${process.env.SHOTS}/body-${n}.png` }); }

  // 2. 12/5, picked on the wheels
  await goDay(p, Y1, "#sec-diet");
  s = await look(p);
  ok(gone(s) && kept(s), "2. 12/5: the same", s);

  // 3. 320 wide and dark
  await p.setViewportSize({ width: 320, height: 700 }); await p.emulateMedia({ colorScheme: "dark" }); await wait(p, 500);
  s = await look(p);
  ok(gone(s) && kept(s), "3. 320 wide, dark: the same, no sideways scroll", s);
  await p.setViewportSize({ width: 393, height: 852 }); await p.emulateMedia({ colorScheme: "light" }); await wait(p, 300);

  // 4. the records as they were; no errors; the real notification server never asked
  const recs = await p.evaluate((P) => ["bodyDays", "meals", "workouts", "weights"].map((k) => JSON.parse(localStorage.getItem(P + k) || "[]").length), P);
  const waist = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "weights") || "[]").map((x) => x.waist), P);
  ok(J(recs) === J([2, 3, 1, 2]) && J(waist) === J([90, 88]), "4. the records as they were, ウエスト too", { recs, waist });
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
