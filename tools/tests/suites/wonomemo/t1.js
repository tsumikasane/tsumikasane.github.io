// 運動's 筋トレ form: under 種目, 「この種目のメモを書く」 (a move's own memo: written there with 保存, shown there and under
// the move in the menu) and 「ウォームアップ ○ kg×8・○ kg×5・○ kg×3（○ kg の前に）」: taken out at the user's call, 2026-12-10.
// With memos written before (settings woMoveNotes), a bar's weight set before (settings barKg) and a ベンチプレス done before:
// neither in the menu nor under 種目, a move typed with its weight or with none (the last time's); 重さ・回数 just under 種目 as
// with no move typed (no gap left); 推定1RM's line under 種目 gone too (taken out 2026-12-17); a 筋トレ recorded as before; the memos and the bar as they were, after a
// reload too. 320 wide and dark: the same. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const WOS = [
  { id: "w1", date: "2026-12-03", type: "筋トレ", exercise: "ベンチプレス", kg: 60, reps: 8, sets: 3, createdAt: T("2026-12-03", "19:00") },
  { id: "w2", date: "2026-12-07", type: "ランニング", km: 5, minutes: 30, createdAt: T("2026-12-07", "07:00") },
];
const NOTES = { id: "woMoveNotes", notes: { "ベンチプレス": { name: "ベンチプレス", text: "例のメモ" }, "例の種目": { name: "例の種目", text: "例のメモその2" } }, updatedAt: T("2026-12-01", "10:00") };
const BAR = { id: "barKg", kg: 15, updatedAt: T("2026-12-01", "10:00") };
const MENU = { id: "woMenu", days: Array.from({ length: 7 }, () => ({ km: 0, moves: [["胸", "ベンチプレス", 3, "10回"]] })), notes: [], updatedAt: T("2026-12-01", "10:00") };
const WORDS = /この種目のメモ|例のメモ|メモを直す|ウォームアップ|の前に）|kg×8/;
const look = (p) => p.evaluate(() => {
  const f = document.getElementById("workoutForm"), menu = document.getElementById("woMenu"), same = document.querySelector('label[for="woWeight"]');
  const ex = document.getElementById("woExercise").parentNode, rm = document.getElementById("dt5RmLine");
  const shown = (e) => !!e && !e.hidden && e.getClientRects().length > 0;
  return { form: f.innerText.replace(/\s+/g, " "), menu: menu ? menu.innerText.replace(/\s+/g, " ") : "", menuMove: !!menu && /ベンチプレス/.test(menu.innerText),
    boxes: !!document.querySelector("#dt4MoveNote, #dt4MoveNoteIn, .dt4-move-note, .dt4-menu-note, #dt7Lift, .dt7-lift"),
    sameTop: Math.round(same.getBoundingClientRect().top - ex.getBoundingClientRect().bottom), rm: shown(rm) ? rm.innerText : "",
    side: document.documentElement.scrollWidth - innerWidth };
});
const none = (g) => !g.boxes && !WORDS.test(g.form) && !WORDS.test(g.menu) && g.menuMove && g.side <= 0;
async function device(b, o = {}) {
  const p = await phone(b, new Date("2026-12-10T10:00:00+09:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { workouts: WOS, settings: [NOTES, BAR, MENU] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P);
  await p.reload(); await wait(p, 1300);
  return p;
}
async function typed(p, name, kg) {
  await p.selectOption("#woType", "筋トレ"); await wait(p, 150);
  await p.fill("#woExercise", name); await p.fill("#woWeight", kg); await wait(p, 250);
  return look(p);
}
const kept = (p) => p.evaluate((P) => { const s = JSON.parse(localStorage.getItem(P + "settings") || "[]"); return [s.find((x) => x.id === "woMoveNotes"), s.find((x) => x.id === "barKg")]; }, P);
(async () => {
  const b = await chromium.launch(), all = [];
  const p = await device(b); all.push(p);

  // 1. the menu: ベンチプレス there, its memo not
  await p.selectOption("#woType", "筋トレ"); await wait(p, 200);
  const empty = await look(p);
  ok(none(empty), "1. the menu's ベンチプレス without its memo; nothing under an empty 種目", empty);
  // 2. a move with a memo written before, 40 kg typed: no memo, no 書く, no ウォームアップ; 重さ just under 種目 as when empty
  let g = await typed(p, "例の種目", "40");
  ok(none(g) && Math.abs(g.sameTop - empty.sameTop) <= 1, "2. a move with its memo, 40 kg: none of it, no gap", { g, was: empty.sameTop });
  // 3. ベンチプレス with no weight (the last time's 60 kg, the bar of 15 kg set): none; 推定1RM's line gone too (2026-12-17)
  g = await typed(p, "ベンチプレス", "");
  ok(none(g) && !g.rm && !/推定1RM/.test(g.form), "3. ベンチプレス from the last time: none of it; 推定1RM's line gone (2026-12-17)", g);
  // 4. a 筋トレ recorded as before
  await typed(p, "例の種目", "40"); await p.fill("#woReps", "10"); await p.fill("#woSets", "3");
  await p.evaluate(() => document.getElementById("workoutForm").requestSubmit()); await wait(p, 600);
  const rec = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "workouts") || "[]").filter((w) => w.exercise === "例の種目" && w.date === "2026-12-10"), P);
  ok(rec.length === 1 && none(await look(p)), "4. a 筋トレ recorded, nothing under 種目 after", rec);
  // 5. the memos and the bar as they were, after a reload too
  await p.reload(); await wait(p, 1300);
  const [n, bar] = await kept(p);
  ok(JSON.stringify(n) === JSON.stringify(NOTES) && JSON.stringify(bar) === JSON.stringify(BAR) && none(await typed(p, "ベンチプレス", "60")), "5. after a reload: none of it; the memos and the bar kept", [n, bar]);

  // 6. 320 wide and dark: the same
  const s = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(s);
  await s.selectOption("#woType", "筋トレ"); await wait(s, 200);
  const e2 = await look(s);
  g = await typed(s, "例の種目", "40");
  ok(none(e2) && none(g) && Math.abs(g.sameTop - e2.sameTop) <= 1, "6. 320 wide and dark: the same, no sideways scroll", { g, was: e2.sameTop });

  for (const x of all) ok(!x.errs.length && !x.real.length, "no errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})();
