// 運動's 「運動の1年」 (the user's call, 2026-12-08: 運動の1年の「棒は、月ごとの運動した日数です。」の文言を削除して,
// tools/REMOVED.md): 「棒は、月ごとの運動した日数です。」 said nowhere on the page, whichever year is shown: this year, the year
// before (‹), back (›), a day of that year picked on the wheels, 320 wide. No room left: the card ends at the bars (their months'
// numbers), nothing after them. Kept: the head and the year, the year's 運動した日・ラン・筋トレ・時間, each month's bar (and what
// they say to a screen reader, 「○月 ○日」), ‹ › (none before the first year, none after this one); the records as they were.
// No sideways scroll at 320 wide; no errors, the real notification server never asked. (The values here are made up)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const DAY = "2026-12-08", NOW = new Date(`${DAY}T20:00:00+09:00`), D25 = "2025-10-10";
const T = (d, h = 19) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
// 2026: a run today (5 km, 30 分), スクワット the 5th (3 セット), a walk the 3rd of November (40 分), ベンチプレス the 20th of
// June (3 セット); 2025: a run the 10th of October (4 km, 25 分), the first
const WO = [
  { id: "w1", date: DAY, type: "ランニング", km: 5, minutes: 30, createdAt: T(DAY, 7) },
  { id: "w2", date: "2026-12-05", type: "筋トレ", exercise: "スクワット", kg: 40, reps: 10, sets: 3, createdAt: T("2026-12-05") },
  { id: "w3", date: "2026-11-03", type: "ウォーキング", km: 3, minutes: 40, createdAt: T("2026-11-03") },
  { id: "w4", date: "2026-06-20", type: "筋トレ", exercise: "ベンチプレス", kg: 40, reps: 10, sets: 3, createdAt: T("2026-06-20") },
  { id: "w5", date: D25, type: "ランニング", km: 4, minutes: 25, createdAt: T(D25) },
];
// the words, anywhere on the page
const GONE = /月ごとの運動した日数/;
const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1));
const aria = (o) => MONTHS.map((m) => `${m}月 ${o[m] || 0}日`).join("、"), hts = (o) => MONTHS.map((m) => `${o[m] || 0}%`);
// each year as it was: its cells, its bars as read out and their heights
const Y26 = { cells: ["運動した日 4 日", "ラン 5 km", "筋トレ 6 セット", "時間 1 時間 10 分"], aria: aria({ 6: 1, 11: 1, 12: 2 }), heights: hts({ 6: 50, 11: 50, 12: 100 }) };
const Y25 = { cells: ["運動した日 1 日", "ラン 4 km", "筋トレ 0 セット", "時間 25 分"], aria: aria({ 10: 1 }), heights: hts({ 10: 100 }) };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// the card (shown, its words, its year, its cells, its bars: read out, heights, numbers), what is shown after the bars, whether
// the bars are the last thing in it, how far the card goes on past its last thing, the words anywhere on the page, ‹ ›
// (disabled), how far the page sticks out
const look = (p) => p.evaluate((src) => {
  const box = document.getElementById("dt6Year");
  if (!box) return null;
  const cs = (e) => getComputedStyle(e), r = (e) => e.getBoundingClientRect(), t = (e) => e.innerText.replace(/\s+/g, " ").trim();
  const kids = [...box.children].filter((e) => cs(e).display !== "none"), last = kids[kids.length - 1], bars = box.querySelector(".dt6-months");
  const after = []; for (let n = bars.nextElementSibling; n; n = n.nextElementSibling) if (cs(n).display !== "none") after.push(t(n) || n.className);
  return { shown: !box.hidden && cs(box).display !== "none" && box.offsetHeight > 0, card: t(box), ym: t(box.querySelector(".bd2-cal-ym")),
    cells: [...box.querySelectorAll(".dt6-year-cell")].map(t), aria: bars.getAttribute("aria-label"),
    heights: [...bars.querySelectorAll(".dt6-month-track i")].map((i) => i.style.height), nums: [...bars.querySelectorAll(".dt6-month small")].map((s) => s.textContent),
    after, lastIsBars: last === bars, tail: Math.round((r(box).bottom - parseFloat(cs(box).paddingBottom) - parseFloat(cs(box).borderBottomWidth) - r(last).bottom) * 10) / 10,
    said: document.body.innerText.replace(/\s+/g, " ").match(new RegExp(src))?.[0] ?? null,
    prev: box.querySelector('button[aria-label="前の年"]').disabled, next: box.querySelector('button[aria-label="次の年"]').disabled,
    side: document.documentElement.scrollWidth - innerWidth };
}, GONE.source);
const none = (s) => !!s && s.shown && !s.said && !GONE.test(s.card);
const snug = (s) => !!s && s.lastIsBars && !s.after.length && Math.abs(s.tail) < 0.6 && /1 2 3 4 5 6 7 8 9 10 11 12$/.test(s.card);
const step = async (p, label) => { await p.click(`#dt6Year button[aria-label="${label}"]`); await p.waitForTimeout(400); };
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, NOW, { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { workouts: WO, settings: [] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await p.waitForTimeout(1200);

  // 1. this year (2026): no 「棒は、月ごとの運動した日数です。」; the card ends at the bars
  let s = await look(p);
  ok(none(s) && s.ym === "2026年", "1. this year: no 「棒は、月ごとの運動した日数です。」", s && { ym: s.ym, said: s.said, card: s.card });
  ok(snug(s), "1. no room left: the card ends at the bars (their months' numbers)", s && { lastIsBars: s.lastIsBars, after: s.after, tail: s.tail, card: s.card });
  // 2. kept: the head, the year, its 運動した日・ラン・筋トレ・時間, each month's bar (read out as 「○月 ○日」), ‹ (none after this year)
  ok(/^運動の1年 2026年/.test(s?.card) && J(s.cells) === J(Y26.cells), "2. the head, the year and its 運動した日・ラン・筋トレ・時間 as before", s && { card: s.card, cells: s.cells });
  ok(s?.aria === Y26.aria && J(s.heights) === J(Y26.heights) && J(s.nums) === J(MONTHS), "2. each month's bar (and its 「○月 ○日」 read out) as before", s && { aria: s.aria, heights: s.heights, nums: s.nums });
  ok(s?.prev === false && s.next === true, "2. ‹ for the year before; none after this year", s && { prev: s.prev, next: s.next });

  // 3. ‹ 2025 (a run alone; the first year): none of it, no room left; its 運動 and bars as before, none before it
  await step(p, "前の年");
  s = await look(p);
  ok(s?.ym === "2025年" && none(s) && snug(s), "3. ‹ 2025: none of it, no room left", s && { ym: s.ym, said: s.said, after: s.after, tail: s.tail });
  ok(J(s?.cells) === J(Y25.cells) && s.aria === Y25.aria && J(s.heights) === J(Y25.heights) && s.prev === true && s.next === false, "3. 2025's 運動 and bars as before; none before the first year", s && { cells: s.cells, aria: s.aria, heights: s.heights, prev: s.prev, next: s.next });

  // 4. › back to 2026: none of it, no room left
  await step(p, "次の年");
  s = await look(p);
  ok(s?.ym === "2026年" && none(s) && snug(s) && J(s.cells) === J(Y26.cells) && s.next === true, "4. › back to 2026: none of it, no room left", s && { ym: s.ym, said: s.said, after: s.after, tail: s.tail, cells: s.cells });

  // 5. a day of 2025 picked on the wheels: its year shown, none of it, no room left
  await goDay(p, D25, "#sec-diet");
  s = await look(p);
  ok(s?.ym === "2025年" && none(s) && snug(s) && J(s.cells) === J(Y25.cells), "5. a day of 2025 picked on the wheels: its year, none of it, no room left", s && { ym: s.ym, said: s.said, after: s.after, tail: s.tail, cells: s.cells });

  // 6. back on today, 320 wide: none of it, no room left, nothing out sideways
  await goDay(p, DAY, "#sec-diet");
  await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(400);
  s = await look(p);
  ok(s?.ym === "2026年" && none(s) && snug(s) && s.side <= 0, "6. 320 wide (back on today): none of it, no room left, nothing out sideways", s && { ym: s.ym, side: s.side, said: s.said, after: s.after, tail: s.tail });

  // 7. the records kept as they were; no errors, the real notification server never asked
  ok(J(await ls(p, "workouts")) === J(WO), "7. the records kept as they were", await ls(p, "workouts"));
  ok(!p.errs.length && !p.real.length, "7. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
