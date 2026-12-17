// 運動's form: under it, 「前回 きょう：…」 (the last time of the move or kind) with 「前回と同じ」 (putting it in the fields):
// taken out at the user's call, 2026-12-10. With a 筋トレ, a run and a walk done before: neither the line nor the button, for a
// move done before, a run or a walk; メモ (a run's 追加) where it is with nothing done before (no gap left); the menu's
// move ready to go up: nothing under the form either (「1段階上げる目安です」 there: taken out at the user's call, 2026-12-17,
// tools/REMOVED.md), its 「1段階上げどき」 in the menu kept; the records as they were, a 筋トレ recorded as before; after a reload too. 320 wide and dark: the same.
// No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const WOS = [
  { id: "w1", date: "2026-12-08", type: "筋トレ", exercise: "ベンチプレス", kg: 40, reps: 10, sets: 3, createdAt: T("2026-12-08", "19:00") },
  { id: "w2", date: "2026-12-08", type: "筋トレ", exercise: "スクワット", reps: 10, sets: 3, createdAt: T("2026-12-08", "19:30") },
  { id: "w3", date: "2026-12-07", type: "ランニング", km: 3, minutes: 18, createdAt: T("2026-12-07", "07:00") },
  { id: "w4", date: "2026-12-06", type: "ウォーキング", km: 2, minutes: 25, createdAt: T("2026-12-06", "18:00") },
];
const MENU = { id: "woMenu", days: Array.from({ length: 7 }, () => ({ km: 0, moves: [["脚", "スクワット", 3, "10回"]] })), notes: [], updatedAt: T("2026-12-01", "10:00") };
const look = (p) => p.evaluate(() => {
  const f = document.getElementById("workoutForm"), box = document.getElementById("woLast");
  // the lowest bottom of what shows in the form before the line, and the top of the first after it (メモ; a run's, 追加)
  let next = box.nextElementSibling;
  while (next && !next.getClientRects().length) next = next.nextElementSibling;
  let low = 0;
  for (const e of f.querySelectorAll("*")) {
    if (e === box || box.contains(e) || !(box.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_PRECEDING) || !e.getClientRects().length) continue;
    low = Math.max(low, e.getBoundingClientRect().bottom);
  }
  const part = document.getElementById("part-workout") || f;
  return { line: box.hidden ? "" : box.innerText.replace(/\s+/g, " ").trim(), btn: !!box.querySelector("button"),
    words: /前回 \S+：|前回と同じ/.test(f.innerText) || part.innerText.includes("前回と同じ"),
    gap: Math.round(next.getBoundingClientRect().top - low), side: document.documentElement.scrollWidth - innerWidth };
});
const none = (g) => !g.line && !g.btn && !g.words && g.side <= 0;
async function device(b, o = {}, wos = WOS) {
  const p = await phone(b, new Date("2026-12-10T10:00:00+09:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { workouts: wos, settings: [MENU] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P);
  await p.reload(); await wait(p, 1300);
  return p;
}
async function kind(p, type, name = "") {
  await p.selectOption("#woType", type); await wait(p, 150);
  if (type === "筋トレ") { await p.fill("#woExercise", name); await wait(p, 250); }
  return look(p);
}
const recs = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "workouts") || "[]"), P);
const sig = (ws) => JSON.stringify(ws.filter((w) => w.date < "2026-12-10").map((w) => [w.id, w.date, w.type, w.exercise || "", w.kg || 0, w.reps || 0, w.sets || 0, w.km || 0, w.minutes || 0]).sort());
async function round(p, tag, runBase) {
  const empty = await kind(p, "筋トレ", "");
  ok(none(empty), `${tag}: nothing under an empty 種目`, empty);
  const bench = await kind(p, "筋トレ", "ベンチプレス");
  ok(none(bench) && Math.abs(bench.gap - empty.gap) <= 1, `${tag}: ベンチプレス done before: no 前回 nor 前回と同じ, メモ where it was`, { bench, was: empty.gap });
  const squat = await kind(p, "筋トレ", "スクワット");
  const row = await p.evaluate(() => [...document.querySelectorAll("#woMenu li")].map((li) => li.innerText.replace(/\s+/g, " ").trim()).find((x) => x.includes("スクワット")) || "");
  ok(none(squat) && Math.abs(squat.gap - empty.gap) <= 1 && row.includes("1段階上げどき"), `${tag}: the menu's スクワット, ready: no 1段階上げる目安 under the form (taken out), メモ where it was; 1段階上げどき in the menu`, { squat, was: empty.gap, row });
  const bike = await kind(p, "エアロバイク");
  const run = await kind(p, "ランニング");
  ok(none(bike) && none(run) && Math.abs(run.gap - runBase) <= 1, `${tag}: a run done before: nothing under the form, 追加 where it is with no run done`, { run, was: runBase });
  const walk = await kind(p, "ウォーキング");
  ok(none(walk) && Math.abs(walk.gap - bike.gap) <= 1, `${tag}: a walk done before: the same`, { walk, was: bike.gap });
}
(async () => {
  const b = await chromium.launch(), all = [];
  // with nothing done before, a run's 追加 under its fields (メモ not for a run)
  const base = async (o) => { const x = await device(b, o, []); all.push(x); const g = await kind(x, "ランニング"); ok(none(g), "0. nothing done before: nothing under a run's form", g); return g.gap; };
  const runBase = await base({});
  const p = await device(b); all.push(p);
  const was = sig(await recs(p));

  // 1. 筋トレ, a run, a walk: nothing under the form (the menu's 1段階上げる目安 neither, taken out); 1段階上げどき in the menu
  await round(p, "1", runBase);
  // 2. a 筋トレ recorded as before; the records from before as they were
  await kind(p, "筋トレ", "例の種目"); await p.fill("#woWeight", "20"); await p.fill("#woReps", "10"); await p.fill("#woSets", "3");
  await p.evaluate(() => document.getElementById("workoutForm").requestSubmit()); await wait(p, 600);
  let ws = await recs(p);
  const rec = ws.filter((w) => w.exercise === "例の種目" && w.date === "2026-12-10");
  ok(rec.length === 1 && ws.length === WOS.length + 1 && sig(ws) === was && none(await look(p)), "2. a 筋トレ recorded; the records from before kept; nothing under the form", { rec, n: ws.length });
  // 3. after a reload: the same
  await p.reload(); await wait(p, 1300);
  ws = await recs(p);
  ok(sig(ws) === was && ws.length === WOS.length + 1, "3. after a reload: the records kept");
  await round(p, "3", runBase);

  // 4. 320 wide and dark: the same
  const small = { viewport: { width: 320, height: 700 }, colorScheme: "dark" };
  const runBase2 = await base(small);
  const s = await device(b, small); all.push(s);
  await round(s, "4 (320, dark)", runBase2);

  for (const x of all) ok(!x.errs.length && !x.real.length, "no errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})();
