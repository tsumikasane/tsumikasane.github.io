// 運動 (the user's call, 2026-12-10: 「ランの距離の増やし方」, its 「○ km」 or 「○ / ○ km まで」, the 5 weeks' km with their
// bars, 「前の4週に走った記録がありません。はじめは短めの距離から、少しずつ増やしましょう。」 or 「今週は ○ km までが目安・あと
// ○ km」 or 「目安の ○ km を超えています。…」, and 「1週間の距離は、前の週（か4週の平均の多いほう）の1割増しまでにすると、
// けがをしにくいと言われています。」, taken out, the feature with them, tools/REMOVED.md; its numbers as ○ here): on the 運動
// page no such card, today (runs in the weeks before, this week over the 目安), on a past day with runs the weeks before and
// on one with none the 4 weeks before; no room left (under 「○月のラン」 the next card as far as one card is under another).
// Kept: 「○月のラン」 as it was, 「ランの強さの配分」 straight under it (「ロング走の推移」 there till it was taken out at the
// user's call, 2026-12-17); the runs as they were; a run put in as before (kept,
// still no card). Opened again, the same. 320 wide and dark: the same, no sideways scroll; no errors, the real
// notification server never asked. (The values here are made up)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const DAY = "2026-12-10", NOW = new Date(`${DAY}T19:00:00+09:00`);
const T = (d, h = 7) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
// runs: one a week in the 4 weeks before this one (4, 5, 5, 6 km), this week 3 and 9 km (12 km, over the 目安 of 6.6);
// 例の種目 on the 8th. 60 kg. 月の目標 50 km
const RUN = (id, date, km, minutes) => ({ id, date, type: "ランニング", km, minutes, createdAt: T(date) });
const WO = [
  RUN("r1", "2026-11-10", 4, 26), RUN("r2", "2026-11-17", 5, 32), RUN("r3", "2026-11-24", 5, 31), RUN("r4", "2026-12-01", 6, 38),
  RUN("r5", "2026-12-07", 3, 19), RUN("r6", "2026-12-09", 9, 58),
  { id: "s1", date: "2026-12-08", type: "筋トレ", exercise: "例の種目", kg: 40, reps: 10, sets: 3, createdAt: T("2026-12-08", 8) },
];
const WT = [{ id: "2026-12-01", date: "2026-12-01", kg: 60, createdAt: T("2026-12-01") }];
const GOAL = { id: "runGoal", km: 50, updatedAt: T("2026-11-20") };
// what the card said, in any of its states
const GONE = /ランの距離の増やし方|km までが目安|前の4週に走った記録|短めの距離から|1割増しまで|目安の [\d.,]+ km を超えています|ひざや足首を痛め|からの週 [\d.,]+ km/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
// the 運動 page: the card (there or not), the words anywhere on it (and in what is read out), 「○月のラン」, the next card
// shown under it (any shown with no height on the way), how far under it it is and how far it would be with nothing
// between, how far the page sticks out
const look = (p) => p.evaluate((src) => {
  const r = (e) => e.getBoundingClientRect(), cs = (e) => getComputedStyle(e), part = document.getElementById("part-workout"), month = document.getElementById("runMonthCard"), flat = [];
  let nx = month.nextElementSibling;
  while (nx && (cs(nx).display === "none" || !nx.offsetHeight)) { if (cs(nx).display !== "none") flat.push(nx.id || nx.className); nx = nx.nextElementSibling; }
  const gap = nx ? r(nx).top - r(month).bottom : null, want = nx ? (parseFloat(cs(month.parentElement).rowGap) || 0) + parseFloat(cs(month).marginBottom) + parseFloat(cs(nx).marginTop) : null;
  const read = [...part.querySelectorAll("[aria-label], [title]")].map((e) => (e.getAttribute("aria-label") || "") + " " + (e.getAttribute("title") || "")).join(" ");
  return { card: !!document.getElementById("dt12Run") || !!part.querySelector(".dt12-run, .dt12-run-list, .dt12-run-bar"),
    said: (part.innerText.replace(/\s+/g, " ") + " " + read).match(new RegExp(src))?.[0] ?? null,
    month: month.offsetHeight ? month.innerText.replace(/\s+/g, " ").trim() : null,
    next: nx?.id ?? null, nextHead: nx ? nx.innerText.trim().split("\n")[0] : null, flat, gap: gap === null ? null : Math.round(gap * 10) / 10, want, snug: nx ? Math.abs(gap - want) < 0.6 : false,
    side: document.documentElement.scrollWidth - innerWidth };
}, GONE.source);
const gone = (s) => !s.card && !s.said;
async function device(b, opts = {}) {
  const p = await phone(b, NOW, { deviceScaleFactor: 1, ...opts });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [GOAL], workouts: WO, weights: WT }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1200);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. today (runs the 4 weeks before, this week over the 目安): no card, none of its words; 「12月のラン」 as it was, and
  // 「ランの強さの配分」 straight under it, as far as one card is under another
  let s = await look(p);
  ok(gone(s), "1. today: no 「ランの距離の増やし方」 (no weeks, no 目安, no 「目安の ○ km を超えています」, no 1割増し)", s);
  ok(s.month === "12月のラン 18 / 50 km" && s.next === "dt17Zones" && s.nextHead === "ランの強さの配分" && s.snug && !s.flat.length,
    "1. no room left: 「12月のラン 18 / 50 km」, then 「ランの強さの配分」 as far under it as one card is under another", s);

  // 2. a past day with runs the weeks before (11/20) and one with none the 4 weeks before (11/12): none of it, no room left
  for (const [d, name] of [["2026-11-20", "11/20, runs the weeks before"], ["2026-11-12", "11/12, none the 4 weeks before"]]) {
    await goDay(p, d, "#sec-diet");
    s = await look(p);
    ok(gone(s) && /^11月のラン /.test(s.month || "") && s.next === "dt17Zones" && s.snug && !s.flat.length, `2. ${name}: none of it, no room left`, s);
  }
  await goDay(p, DAY, "#sec-diet");

  // 3. a run put in today (5 km, 30 分, on its wheels as a turn of them does): kept, one more; still no card
  await p.selectOption("#woType", "ランニング"); await wait(p, 200);
  await p.evaluate(() => { for (const [id, v] of [["woDist", "5"], ["woMin", "30"]]) { const x = document.getElementById(id); x.value = v; for (const t of ["input", "change"]) x.dispatchEvent(new Event(t, { bubbles: true })); } });
  await p.evaluate(() => document.querySelector('#workoutForm button[type="submit"]').click()); await wait(p, 900);
  let ws = await ls(p, "workouts");
  const added = ws.find((w) => !WO.some((x) => x.id === w.id));
  s = await look(p);
  ok(ws.length === WO.length + 1 && added?.type === "ランニング" && added.km === 5 && added.minutes === 30 && added.date === DAY, "3. a run put in: kept, one more", added);
  ok(gone(s) && s.month === "12月のラン 23 / 50 km" && s.next === "dt17Zones" && s.snug, "3. then: still no card, 「12月のラン 23 / 50 km」, no room left", s);

  // 4. opened again: the same; the runs as they were
  await p.reload(); await wait(p, 1200);
  s = await look(p);
  ws = await ls(p, "workouts");
  ok(gone(s) && s.next === "dt17Zones" && s.snug, "4. opened again: no card, no room left", s);
  ok(WO.every((w) => J(ws.find((x) => x.id === w.id)) === J(w)) && J(await ls(p, "weights")) === J(WT) && (await ls(p, "settings")).some((x) => x.id === "runGoal" && x.km === 50),
    "4. the runs, the weights and 月の目標 kept as they were", ws);
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. 320 wide and dark: the same, nothing out sideways
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  s = await look(q);
  ok(gone(s) && s.next === "dt17Zones" && s.snug && s.side <= 0, "5. 320 wide, dark: no card, no room left, nothing out sideways", s);
  ok(!q.errs.length && !q.real.length, "5. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
