// 運動 (the user's call, 2026-12-10: the day's records under the form, 「○○・○ kg × ○ 回、… ランニング ○ km・○ 分 ○ 秒・
// ○/km・○ kcal」, and 「総負荷量 ○ kg」 under them, taken out, the feature with them, tools/REMOVED.md; its numbers as ○
// here): on the 運動 page no list under the form (no row, its kind, what it was, its メモ, its 消費 約 ○ kcal（体重から計算）
// nor its ×; no 「この日の運動はまだ記録していません。」 on a day with none) and no 「総負荷量 ○ kg」, on a day with a run and a
// weighted 筋トレ and on a day with no records; no room left (the next thing as far under the form as one thing is under
// another). Kept: the records as they were; 追加 as before (one more kept, still no list); a record opened from 記録's 運動
// to put right, as before (食事 − 運動: taken out itself at the user's call, 2026-12-17, wonobalance). Opened again, the same. 320 wide and dark: the same, no sideways scroll; no errors,
// the real notification server never asked. (The values here are made up)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const DAY = "2026-12-10", NOW = new Date(`${DAY}T19:00:00+09:00`), D6 = "2026-12-06", D8 = "2026-12-08";
const T = (d, h = 18) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
// today a run (3 km, 20 分, its メモ) and 例の種目 at 40 kg × 10 回 × 3 セット (総負荷量 1,200 kg, before); the 8th a walk; the
// 6th nothing. 60 kg, 食事 1,000 kcal today
const WO = [
  { id: "w1", date: DAY, type: "ランニング", km: 3, minutes: 20, note: "例のメモ", createdAt: T(DAY, 7) },
  { id: "w2", date: DAY, type: "筋トレ", exercise: "例の種目", kg: 40, reps: 10, sets: 3, createdAt: T(DAY, 8) },
  { id: "w3", date: D8, type: "ウォーキング", km: 2, minutes: 25, createdAt: T(D8, 7) },
];
const WT = [{ id: "2026-12-01", date: "2026-12-01", kg: 60, createdAt: T("2026-12-01", 7) }];
const MEALS = [{ id: "m1", date: DAY, slot: "昼食", text: "例の定食", kcal: 1000, createdAt: T(DAY, 12) }];
// what the list and the line said, in any of their states
const GONE = /総負荷量 [\d,]+ kg|この日の運動はまだ記録していません|例の種目・40 kg × 10 回 × 3 セット|3 km・20 分・6:40\/km|（体重から計算）|例のメモ/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
// the 運動 page: the list and the line (there or not), the records' own buttons there (to open, ×), the words anywhere on
// it, the next thing shown after the form (after すきま運動, when it shows: it comes straight after the form, and the list
// came after it) (any shown with no height on the way), how far under it it is and how far it
// would be with nothing between, 食事 − 運動, how far the page sticks out
const look = (p) => p.evaluate((src) => {
  const r = (e) => e.getBoundingClientRect(), cs = (e) => getComputedStyle(e), part = document.getElementById("part-workout"), form = ((q) => (q && q.offsetHeight ? q : document.getElementById("workoutForm")))(document.getElementById("dt13Quick")), flat = [];
  let nx = form.nextElementSibling;
  while (nx && (cs(nx).display === "none" || !nx.offsetHeight)) { if (cs(nx).display !== "none") flat.push(nx.id || nx.className); nx = nx.nextElementSibling; }
  const gap = nx ? r(nx).top - r(form).bottom : null, want = nx ? (parseFloat(cs(form.parentElement).rowGap) || 0) + parseFloat(cs(form).marginBottom) + parseFloat(cs(nx).marginTop) : null;
  return { list: !!document.getElementById("workoutList"), total: !!document.getElementById("workoutTotal"),
    own: [...part.querySelectorAll('[data-edit="w1"], [data-edit="w2"], [data-edit="w3"], .del[aria-label*="ランニング"], .del[aria-label*="例の種目"]')].length,
    said: part.innerText.replace(/\s+/g, " ").match(new RegExp(src))?.[0] ?? null,
    next: nx?.id ?? null, flat, gap: gap === null ? null : Math.round(gap * 10) / 10, want, snug: nx ? Math.abs(gap - want) < 0.6 : false,
    bal: document.getElementById("woBalance").hidden ? null : document.getElementById("woBalance").textContent.replace(/\s+/g, " ").trim(),
    side: document.documentElement.scrollWidth - innerWidth };
}, GONE.source);
const gone = (s) => !s.list && !s.total && !s.own && !s.said;
async function device(b, opts = {}) {
  const p = await phone(b, NOW, { deviceScaleFactor: 1, ...opts });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [], workouts: WO, weights: WT, meals: MEALS }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1200);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. today (a run with its メモ, a weighted 筋トレ): no list under the form, no 総負荷量; no 食事 − 運動 (2026-12-17)
  let s = await look(p);
  ok(gone(s), "1. today: no list under the form (no row, its メモ, its 消費, its ×), no 「総負荷量 ○ kg」", s);
  ok(s.next && s.next !== "woBalance" && s.snug && !s.flat.length && s.bal === null,
    "1. no room left: the next thing as far under the form as one thing is under another, no 「食事 ○ kcal − 運動 約 ○ kcal = ○ kcal」", { next: s.next, gap: s.gap, want: s.want, flat: s.flat, bal: s.bal });

  // 2. the 8th (a walk alone, no 食事) and the 6th (no records): none of it, no 「この日の運動はまだ記録していません。」, no room left
  for (const [d, name] of [[D8, "the 8th, a walk alone"], [D6, "the 6th, no records"]]) {
    await goDay(p, d, "#sec-diet");
    s = await look(p);
    ok(gone(s) && s.bal === null && s.snug && !s.flat.length, `2. ${name}: none of it, no room left`, s);
  }
  await goDay(p, DAY, "#sec-diet");

  // 3. 追加 (例の種目 again, 30 kg × 8 回 × 2 セット): kept, one more; still no list nor 総負荷量
  await p.selectOption("#woType", "筋トレ"); await wait(p, 200);
  await p.fill("#woExercise", "例の種目"); await p.fill("#woWeight", "30"); await p.fill("#woReps", "8"); await p.fill("#woSets", "2");
  await p.evaluate(() => document.querySelector('#workoutForm button[type="submit"]').click()); await wait(p, 900);
  let ws = await ls(p, "workouts");
  const added = ws.find((w) => !WO.some((x) => x.id === w.id));
  s = await look(p);
  ok(ws.length === WO.length + 1 && added?.exercise === "例の種目" && added.kg === 30 && added.reps === 8 && added.sets === 2 && added.date === DAY, "3. 追加: kept, one more", added);
  ok(gone(s) && s.snug, "3. then: still no list nor 総負荷量, no room left", s);

  // 4. 記録's 運動 (つみかさね › 運動's card): today's run there, opened to put right as before; shut, nothing changed
  await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 900);
  await p.locator('#sumCards .sum-open[data-kind="workout"]').click(); await wait(p, 800);
  const row = await p.evaluate(() => document.querySelector('#recList .rec-what[data-edit="w1"]')?.textContent.replace(/\s+/g, " ").trim() ?? null);
  ok(/3 km・20 分・6:40\/km/.test(row || "") && /例のメモ/.test(row || ""), "4. 記録's 運動: the run there, with its メモ", row);
  await p.click('#recList .rec-what[data-edit="w1"]'); await wait(p, 800);
  const ed = await p.evaluate(() => ({ open: document.getElementById("daySheet").open, type: document.getElementById("reType")?.value, min: document.getElementById("reMin")?.value }));
  ok(ed.open && ed.type === "ランニング" && ed.min === "20", "4. opened: its edit form (ランニング, 20 分)", ed);
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
  await p.click("#recListPage"); await wait(p, 900);
  s = await look(p);
  ok(await p.isVisible("#part-workout") && gone(s), "4. back on 運動 (ダイエットの運動を開く): no list", s);

  // 5. opened again: the same; the records as they were
  await p.reload(); await wait(p, 1200);
  s = await look(p);
  ws = await ls(p, "workouts");
  ok(gone(s) && s.next !== "woBalance" && s.bal === null && s.snug, "5. opened again: no list nor 総負荷量 (nor 食事 − 運動), no room left", s);
  ok(WO.every((w) => J(ws.find((x) => x.id === w.id)) === J(w)) && J(await ls(p, "meals")) === J(MEALS) && J(await ls(p, "weights")) === J(WT), "5. the records kept as they were", ws);
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 6. 320 wide and dark: the same, nothing out sideways
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  s = await look(q);
  ok(gone(s) && s.snug && s.side <= 0, "6. 320 wide, dark: no list nor 総負荷量, no room left, nothing out sideways", s);
  ok(!q.errs.length && !q.real.length, "6. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
