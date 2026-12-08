// 運動's 「運動カレンダー」 (the user's call, 2026-12-08, asked twice: 運動カレンダーの「この月は ○ 日運動・筋トレ ○ 日」の文言を
// 削除して, tools/REMOVED.md; its numbers as ○ here): under a month of 運動, no 「この月は ○ 日運動・ラン ○ km・筋トレ ○ 日」 in any
// of its forms (a month of runs, 筋トレ and else; a month of 筋トレ alone, as the user saw it), anywhere on the page: this
// month, after a day pressed, the month before, 320 wide. No room left: the card ends at the key (数字はランの km・筋トレ・
// そのほか). Kept: each day's km and marks, the days pressed, ‹ ›, and, for a month of none, 「この月の運動はまだありません」
// straight under the key, the card ending at it; the records as they were. No sideways scroll at 320 wide; no errors, the
// real notification server never asked. (The values here are made up)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const DAY = "2026-12-08", NOW = new Date(`${DAY}T20:00:00+09:00`);
const T = (d, h = 19) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
// December: a run today (5 km), スクワット the 5th, a walk the 3rd; November: ベンチプレス the 20th alone; October: none
const WO = [
  { id: "w1", date: DAY, type: "ランニング", km: 5, minutes: 30, createdAt: T(DAY, 7) },
  { id: "w2", date: "2026-12-05", type: "筋トレ", exercise: "スクワット", kg: 40, reps: 10, sets: 3, createdAt: T("2026-12-05") },
  { id: "w3", date: "2026-12-03", type: "ウォーキング", km: 3, minutes: 40, createdAt: T("2026-12-03") },
  { id: "w4", date: "2026-11-20", type: "筋トレ", exercise: "ベンチプレス", kg: 40, reps: 10, sets: 3, createdAt: T("2026-11-20") },
];
// the words, in any of their states, in the card; and 「この月は ○ 日運動」 anywhere on the page
const GONE = /この月は|日運動|ラン [\d.]+ km|筋トレ \d+ 日/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// the card (shown, its words, its month), what is shown after the key, whether the key is the last thing in it, how far the
// card goes on past its last thing, 「この月は ○ 日運動」 anywhere on the page, the days (did, km, 筋トレ, そのほか, picked),
// how far the page sticks out
const look = (p) => p.evaluate(() => {
  const box = document.getElementById("dt4WoCal");
  if (!box) return null;
  const cs = (e) => getComputedStyle(e), r = (e) => e.getBoundingClientRect(), t = (e) => e.innerText.replace(/\s+/g, " ").trim();
  const kids = [...box.children].filter((e) => cs(e).display !== "none"), last = kids[kids.length - 1], key = box.querySelector(".dt4-cal-key");
  const afterKey = []; for (let n = key.nextElementSibling; n; n = n.nextElementSibling) if (cs(n).display !== "none") afterKey.push(t(n));
  return { shown: !box.hidden && cs(box).display !== "none" && box.offsetHeight > 0, card: t(box), ym: t(box.querySelector(".bd2-cal-ym")), key: t(key), afterKey, lastIsKey: last === key,
    tail: Math.round((r(box).bottom - parseFloat(cs(box).paddingBottom) - parseFloat(cs(box).borderBottomWidth) - r(last).bottom) * 10) / 10,
    page: document.body.innerText.replace(/\s+/g, " ").match(/この月は \d+ 日運動/)?.[0] ?? null,
    days: Object.fromEntries([...box.querySelectorAll(".dt4-cal-day")].filter((b) => b.classList.contains("did") || b.classList.contains("sel"))
      .map((b) => [b.querySelector(".bd2-cal-n").textContent, [b.classList.contains("did"), b.querySelector(".bd2-cal-kg")?.textContent ?? null, !!b.querySelector("i.s"), !!b.querySelector("i.o"), b.classList.contains("sel")]])),
    side: document.documentElement.scrollWidth - innerWidth };
});
const none = (s) => !!s && s.shown && !s.page && !GONE.test(s.card);
const snug = (s) => !!s && s.lastIsKey && !s.afterKey.length && Math.abs(s.tail) < 0.6;
const step = async (p, label) => { await p.click(`#dt4WoCal button[aria-label="${label}"]`); await p.waitForTimeout(400); };
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, NOW, { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { workouts: WO, settings: [] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await p.waitForTimeout(1200);

  // 1. December (a run, 筋トレ, a walk): no 「この月は ○ 日運動・ラン ○ km・筋トレ ○ 日」; the card ends at the key
  let s = await look(p);
  ok(none(s) && s.ym === "2026年12月", "1. this month: no 「この月は ○ 日運動・ラン ○ km・筋トレ ○ 日」", s && { ym: s.ym, page: s.page, said: s.card.match(GONE)?.[0] });
  ok(snug(s), "1. no room left: the card ends at the key", s && { lastIsKey: s.lastIsKey, afterKey: s.afterKey, tail: s.tail });
  // 2. kept: the head, the key, each day's km and marks
  ok(/^運動カレンダー 2026年12月/.test(s?.card) && s.key === "数字はランの km・筋トレ・そのほか"
    && J(s.days) === J({ 3: [true, null, false, true, false], 5: [true, null, true, false, false], 8: [true, "5", false, false, true] }), "2. the head, the key and the days (km and marks) as before", s && { card: s.card, key: s.key, days: s.days });

  // 3. the 5th pressed: it is the day shown; none of it, no room left
  await p.click('#dt4WoCal .dt4-cal-day[aria-label^="12/5"]'); await p.waitForTimeout(600);
  s = await look(p);
  ok(s?.days["5"]?.[4] === true && none(s) && snug(s), "3. the 5th pressed: picked, none of it, no room left", s && { days: s.days, said: s.card.match(GONE)?.[0], afterKey: s.afterKey, tail: s.tail });

  // 4. ‹ November (筋トレ alone, as the user saw it): no 「この月は ○ 日運動・筋トレ ○ 日」, no room left
  await step(p, "前の月");
  s = await look(p);
  ok(s?.ym === "2026年11月" && none(s) && snug(s) && J(s.days["20"]) === J([true, null, true, false, false]), "4. November (筋トレ alone): none of it, no room left, the 20th's mark kept", s && { ym: s.ym, said: s.card.match(GONE)?.[0], afterKey: s.afterKey, tail: s.tail, days: s.days });

  // 5. ‹ October (none): 「この月の運動はまだありません」 as before, straight under the key, the card ending at it
  await step(p, "前の月");
  s = await look(p);
  ok(s?.ym === "2026年10月" && J(s.afterKey) === J(["この月の運動はまだありません"]) && !s.lastIsKey && Math.abs(s.tail) < 0.6 && !s.page, "5. October (none): 「この月の運動はまだありません」 as before, the card ending at it", s && { ym: s.ym, afterKey: s.afterKey, tail: s.tail });

  // 6. › › back to December, 320 wide: none of it, no room left, nothing out sideways
  await step(p, "次の月"); await step(p, "次の月");
  await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(400);
  s = await look(p);
  ok(s?.ym === "2026年12月" && none(s) && snug(s) && s.side <= 0, "6. December at 320 wide: none of it, no room left, nothing out sideways", s && { ym: s.ym, side: s.side, said: s.card.match(GONE)?.[0], afterKey: s.afterKey, tail: s.tail });

  // 7. the records kept as they were; no errors, the real notification server never asked
  ok(J(await ls(p, "workouts")) === J(WO), "7. the records kept as they were", await ls(p, "workouts"));
  ok(!p.errs.length && !p.real.length, "7. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
