// 運動 (the user's call, 2026-12-08, asked twice: 運動ページの「この日 筋トレ ○ セット / 消費 約 ○ kcal（○ 件） / この7日間 ○ 分、
// ○ 日 / この日の消費 約 ○ kcal は、ごはん（茶わん1杯）○ 杯・おにぎり ○ 個ぶん。この7日の ○ kcal は、体脂肪 約 ○ kg ぶんです。」
// の文言を削除して, tools/REMOVED.md; its numbers as ○ here): under the day's records none of it, whichever day (today, a run and
// a 筋トレ with no kg; a day before with a run alone, once 「○/○〜○/○ ○ 分、○ 日」; a day with no records), and its line takes
// no room (the next thing as far under the records as one thing is under another; 「この日の運動を文字でコピー」, which was
// next, taken out 2026-12-08 at the user's call: test wocopynote). A day with a weighted
// 筋トレ: 「総負荷量 ○ kg」 alone, straight under the records. Kept: each row's 「消費 約 ○ kcal（体重から計算）」, 「食事 ○ kcal
// − 運動 約 ○ kcal = ○ kcal」, the records as they were. No sideways scroll at 320 wide; no errors, the real notification server
// never asked. (The values here are made up)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const DAY = "2026-12-08", NOW = new Date(`${DAY}T19:00:00+09:00`), D3 = "2026-12-03", D5 = "2026-12-05", D6 = "2026-12-06";
const T = (d, h = 18) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
// today a run (5 km, 30 分) and スクワット with no kg (15 回 × 3 セット); the 5th, ベンチプレス 40 kg × 10 回 × 3 セット; the 3rd,
// a run alone; the 6th, nothing. 60 kg (so the kcal are worked out), 食事 1,200 kcal today
const WO = [
  { id: "w1", date: DAY, type: "ランニング", km: 5, minutes: 30, createdAt: T(DAY, 7) },
  { id: "w2", date: DAY, type: "筋トレ", exercise: "スクワット", reps: 15, sets: 3, createdAt: T(DAY, 8) },
  { id: "w3", date: D5, type: "筋トレ", exercise: "ベンチプレス", kg: 40, reps: 10, sets: 3, createdAt: T(D5) },
  { id: "w4", date: D3, type: "ランニング", km: 3, minutes: 20, createdAt: T(D3) },
];
const DATA = { settings: [], workouts: WO, weights: [{ id: "2026-12-01", date: "2026-12-01", kg: 60, createdAt: T("2026-12-01", 7) }],
  meals: [{ id: "m1", date: DAY, slot: "朝食", text: "パン", kcal: 500, createdAt: T(DAY, 7) }, { id: "m2", date: DAY, slot: "昼食", text: "定食", kcal: 700, createdAt: T(DAY, 12) }] };
// the words, in any of their states (「筋トレ ○ セット」 as the line's: after 「この日」 or 「この日 ○ 分・」; 週のまとめ's own kept)
const GONE = /この日 [\d筋]|kcal（\d+ 件）|この7日間 \d|\d+\/\d+〜\d+\/\d+ \d|この日の消費|ごはん（茶わん1杯）|個ぶん|この7日の [\d,]+ kcal|体脂肪 約 [\d.]+ kg/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// the line under the records (shown, its parts), what is straight after the records, the next thing shown after them, how far
// under them it is and how far it would be with nothing between, the rows, 食事 − 運動, the part's words, how far the page
// sticks out
const look = (p) => p.evaluate(() => {
  const t = (e) => e?.innerText.replace(/\s+/g, " ").trim() ?? null, r = (e) => e.getBoundingClientRect();
  const tot = document.getElementById("workoutTotal"), list = document.getElementById("workoutList");
  let nx = list.nextElementSibling; while (nx && getComputedStyle(nx).display === "none") nx = nx.nextElementSibling;
  const want = nx ? (parseFloat(getComputedStyle(list.parentElement).rowGap) || 0) + parseFloat(getComputedStyle(list).marginBottom) + parseFloat(getComputedStyle(nx).marginTop) : null;
  return { shown: getComputedStyle(tot).display !== "none" && tot.offsetHeight > 0, text: tot.textContent.replace(/\s+/g, " ").trim(), parts: [...tot.querySelectorAll(".part")].map(t),
    after: list.nextElementSibling?.id ?? null, next: nx?.id ?? null, gap: nx ? Math.round((r(nx).top - r(list).bottom) * 10) / 10 : null, want,
    snug: nx ? Math.abs(r(nx).top - r(list).bottom - want) < 0.6 : false,
    burn: !!document.getElementById("dt9Burn"), rows: [...list.querySelectorAll("li")].map(t), balance: t(document.getElementById("woBalance")),
    part: t(document.getElementById("part-workout")), side: document.documentElement.scrollWidth - innerWidth };
});
const none = (s) => !s.shown && s.text === "" && !s.burn && !GONE.test(s.part);
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, NOW, { deviceScaleFactor: 1 });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  const real = [];
  await p.context().route("https://push.example.test/**", (route) => route.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (route) => { real.push(route.request().url()); return route.abort(); });
  await seed(p, DATA, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P);
  await p.reload(); await p.waitForTimeout(1200);

  // 1. today (a run and スクワット with no kg): under the records none of it, no line; 食事 − 運動 straight under them
  const s1 = await look(p);
  ok(s1.rows.length === 2 && none(s1), "1. today: no 「この日 ○ 分・筋トレ ○ セット・消費 約 ○ kcal（○ 件）・この7日間 ○ 分、○ 日」 nor 「この日の消費 約 … ぶんです。」, no line", { shown: s1.shown, text: s1.text, burn: s1.burn, said: s1.part.match(GONE)?.[0] });
  ok(s1.next === "woBalance" && s1.snug, "1. the next thing under the records: 「食事 ○ kcal − 運動 約 ○ kcal = ○ kcal」, as far under them as one thing is under another", { next: s1.next, gap: s1.gap, want: s1.want });
  // 2. kept: each row's 消費 約 ○ kcal（体重から計算）, 食事 − 運動
  ok(s1.rows[0].includes("5 km・30 分") && s1.rows[0].includes("消費 約 300 kcal（体重から計算）") && s1.rows[1].includes("スクワット") && s1.rows[1].includes("消費 約 28 kcal（体重から計算）"), "2. the rows' 「消費 約 ○ kcal（体重から計算）」 as before", s1.rows);
  ok(s1.balance === "食事 1,200 kcal − 運動 約 328 kcal = 872 kcal", "2. 「食事 ○ kcal − 運動 約 ○ kcal = ○ kcal」 as before", s1.balance);

  // 3. the 5th (ベンチプレス 40 kg × 10 回 × 3 セット): 「総負荷量 1,200 kg」 alone, straight under the records
  await goDay(p, D5, "#sec-diet");
  const s3 = await look(p);
  ok(s3.rows.length === 1 && s3.shown && J(s3.parts) === J(["総負荷量 1,200 kg"]) && s3.after === "workoutTotal" && s3.next === "workoutTotal" && !s3.burn && !GONE.test(s3.part), "3. a weighted 筋トレ: 「総負荷量 1,200 kg」 alone, straight under the records", { parts: s3.parts, next: s3.next, said: s3.part.match(GONE)?.[0] });
  // 4. no room left: the next thing as far under the records as one thing is under another, today and here
  ok(s1.snug && s3.snug, "4. no room left: the next thing as far under the records as one thing is under another, today and on a day the line shows", { today: [s1.gap, s1.want], fifth: [s3.gap, s3.want] });

  // 5. the 3rd (a run alone; once 「○/○〜○/○ ○ 分、○ 日」), the 6th (no records): none of it, no line
  await goDay(p, D3, "#sec-diet");
  const s5 = await look(p);
  ok(s5.rows.length === 1 && s5.rows[0].includes("消費 約 180 kcal（体重から計算）") && none(s5), "5. the 3rd, a run alone: none of it, no line; the row's 消費 as before", { text: s5.text, row: s5.rows[0], said: s5.part.match(GONE)?.[0] });
  await goDay(p, D6, "#sec-diet");
  const s6 = await look(p);
  ok(s6.rows.length === 1 && s6.rows[0] === "この日の運動はまだ記録していません。" && none(s6), "5. the 6th, no records: none of it, no line", { text: s6.text, rows: s6.rows, said: s6.part.match(GONE)?.[0] });

  // 6. at 320px (back on the 5th): nothing out sideways; 総負荷量 alone
  await goDay(p, D5, "#sec-diet");
  await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(400);
  const s7 = await look(p);
  ok(s7.side <= 0 && J(s7.parts) === J(["総負荷量 1,200 kg"]) && !GONE.test(s7.part), "6. 320px: nothing out sideways, 総負荷量 alone", { side: s7.side, parts: s7.parts });

  // 7. the records kept as they were; no errors, the real notification server never asked
  ok(J(await ls(p, "workouts")) === J(WO), "7. the records kept as they were", await ls(p, "workouts"));
  ok(!p.errs.length && !real.length, "7. no page errors, the real notification server never asked", { errs: p.errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
