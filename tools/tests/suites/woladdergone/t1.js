// 運動's 「自重トレのステップアップ」 (the user's call, 2026-12-08: 運動ページの「自重トレのステップアップ / … / この8週の記録
// から。ステップを押すと、その種目を記録に入れられます。」機能を削除して, tools/REMOVED.md; its numbers as ○ here): with 自重
// moves done these 8 weeks (腕立て伏せ, スクワット, 懸垂 and プランク each on its ladder), no card, nor any of its words (its
// head, 「いまは ○（ベスト ○ 回）」, 「○で ○ 回できたら、次は「○」へ（あと ○ 回）。」 and its other forms, 「この8週の記録から。
// ステップを押すと、その種目を記録に入れられます。」), nor its step buttons (a step pressed put it in the form), anywhere on the
// page: today, a day picked on the wheels, 320 wide. No room left: under すきま運動 the next card, as far under it as one card
// is under another. Kept: the form (筋トレ and its 種目); the 筋トレ put in as they were. No sideways scroll at 320 wide; no
// errors, the real notification server never asked. (The values here are made up)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const DAY = "2026-12-08", NOW = new Date(`${DAY}T20:00:00+09:00`), D1 = "2026-12-01";
const T = (d, h = 19) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
// 自重 moves these 8 weeks, one on each ladder: 膝つき腕立て伏せ 12 回 the 7th, スクワット 30 回 the 5th (its step's aim, once
// 「…できたので、次は「…」へ進めます。」), 斜め懸垂 9 回 the 1st, プランク 40 秒 the 30th of November
const WO = [
  { id: "w1", date: "2026-12-07", type: "筋トレ", exercise: "膝つき腕立て伏せ", reps: 12, sets: 3, createdAt: T("2026-12-07") },
  { id: "w2", date: "2026-12-05", type: "筋トレ", exercise: "スクワット", reps: 30, sets: 2, createdAt: T("2026-12-05") },
  { id: "w3", date: D1, type: "筋トレ", exercise: "斜め懸垂", reps: 9, sets: 3, createdAt: T(D1) },
  { id: "w4", date: "2026-11-30", type: "筋トレ", exercise: "プランク", reps: 40, sets: 1, per: "sec", createdAt: T("2026-11-30") },
];
// the ladders' steps (each was a button, 「○を記録に入れる」)
const STEPS = ["壁腕立て伏せ", "膝つき腕立て伏せ", "腕立て伏せ", "足上げ腕立て伏せ", "椅子スクワット", "スクワット", "ブルガリアンスクワット", "ピストルスクワット",
  "斜め懸垂", "ネガティブ懸垂", "懸垂", "膝つきプランク", "プランク", "片足プランク"];
// its words, in any of their forms, anywhere on the page
const GONE = /自重トレのステップアップ|この8週の記録から|ステップを押すと|その種目を記録に入れられます|（ベスト \d+ (回|秒)）|できたら、次は「|できたので、次は「|へ進めます。|いちばん上のステップができています|\d+ (回|秒)が目標です。/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// the card and its step buttons (there or not), the words anywhere on the page, すきま運動 (shown), the next card shown under it
// and the one under that, how far each is under the one before, how far the page sticks out
const look = (p) => p.evaluate(({ src, steps }) => {
  const cs = (e) => getComputedStyle(e), r = (e) => e.getBoundingClientRect();
  const shown = (e) => !!e && !e.hidden && cs(e).display !== "none" && e.offsetHeight > 0;
  const nextShown = (e) => { let n = e.nextElementSibling; while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const quick = document.getElementById("dt13Quick"), nx = quick && nextShown(quick), nx2 = nx && nextShown(nx);
  const r1 = (v) => Math.round(v * 10) / 10;
  return { card: !!document.getElementById("dt17Ladder"), btns: document.querySelectorAll(".dt17-lad-btn").length,
    put: steps.filter((n) => document.querySelector(`[aria-label="${n}を記録に入れる"]`)),
    said: document.body.innerText.replace(/\s+/g, " ").match(new RegExp(src))?.[0] ?? null, quick: shown(quick),
    next: nx ? nx.id || nx.className : null, isCard: !!nx && nx.classList.contains("card"),
    gap: nx ? r1(r(nx).top - r(quick).bottom) : null, gap2: nx2 ? r1(r(nx2).top - r(nx).bottom) : null,
    side: document.documentElement.scrollWidth - innerWidth };
}, { src: GONE.source, steps: STEPS });
const none = (s) => !s.card && !s.btns && !s.put.length && !s.said;
const snug = (s) => s.quick && s.isCard && s.next !== "dt17Ladder" && s.gap !== null && s.gap2 !== null && Math.abs(s.gap - s.gap2) < 0.6;
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, NOW, { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { workouts: WO, settings: [] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await p.waitForTimeout(1200);

  // 1. today (自重 moves these 8 weeks): no 「自重トレのステップアップ」, none of its words, no step buttons
  let s = await look(p);
  ok(none(s), "1. today: no 「自重トレのステップアップ」 (its card, its words, its step buttons)", { card: s.card, btns: s.btns, put: s.put, said: s.said });
  // 2. no room left: under すきま運動 the next card, as far under it as one card is under another
  ok(snug(s), "2. no room left: under すきま運動 the next card, as far under it as one card is under another", { quick: s.quick, next: s.next, gap: s.gap, gap2: s.gap2 });
  // 3. kept: the form, 筋トレ and its 種目
  const form = await p.evaluate(() => ({ type: [...(document.getElementById("woType")?.options || [])].some((o) => o.value === "筋トレ"), ex: !!document.getElementById("woExercise") }));
  ok(form.type && form.ex, "3. the form kept: 筋トレ and its 種目", form);

  // 4. the 1st, picked on the wheels: none of it, no room left
  await goDay(p, D1, "#sec-diet");
  s = await look(p);
  ok(none(s) && snug(s), "4. the 1st (picked on the wheels): none of it, no room left", { card: s.card, btns: s.btns, said: s.said, next: s.next, gap: s.gap, gap2: s.gap2 });

  // 5. back on today, 320 wide: none of it, no room left, nothing out sideways
  await goDay(p, DAY, "#sec-diet");
  await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(400);
  s = await look(p);
  ok(none(s) && snug(s) && s.side <= 0, "5. 320 wide (back on today): none of it, no room left, nothing out sideways", { side: s.side, card: s.card, said: s.said, gap: s.gap, gap2: s.gap2 });

  // 6. the 筋トレ put in kept as they were; no errors, the real notification server never asked
  ok(J(await ls(p, "workouts")) === J(WO), "6. the 筋トレ put in kept as they were", await ls(p, "workouts"));
  ok(!p.errs.length && !p.real.length, "6. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
