// 運動 (the user's call, 2026-12-04, asked twice: 「運動ページのランニングについて、メモの欄を削除して」): in the 運動 page's
// add form, ランニング without its メモ (the name and the field; 距離・時間・消費カロリー・追加 in that order); the other kinds
// (ウォーキング・エアロバイク・筋トレ・その他) with it as before. A run added without one; one typed for another kind let go as
// it turns to ランニング, never in the run; ウォーキング's put in as before. A run's メモ from before kept: in its row and the
// edit form (記録's 運動 since the day's list under the form was taken out, 2026-12-10, wolistgone), the data as it was. 同じコースのラン's このコースで記録: the run added has the course's name, as before, and
// counts in the course. 320 wide, no sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-04";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const RUNS = [
  { id: "w1", date: "2026-11-28", type: "ランニング", km: 5, minutes: 31, note: "川沿い", createdAt: T("2026-11-28", 7) },
  { id: "w2", date: "2026-12-01", type: "ランニング", km: 5, minutes: 30, note: "川沿い", createdAt: T("2026-12-01", 7) },
  { id: "w3", date: today, type: "ランニング", km: 5, minutes: 29, note: "川沿い", createdAt: T(today, 7) },
];
const DATA = { weights: [{ id: "2026-12-01", date: "2026-12-01", kg: 60, createdAt: T("2026-12-01", 7) }], workouts: RUNS };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const J = JSON.stringify;
// the form as it shows: the kind, メモ's name and field shown or not and what the field holds, and the names of the rows in
// sight, in order
const form = (p) => p.evaluate(() => {
  const vis = (x) => !!x && x.getClientRects().length > 0, n = document.getElementById("woNote");
  return { type: document.getElementById("woType").value, label: vis(document.querySelector('label[for="woNote"]')), field: vis(n), note: n.value,
    rows: [...document.querySelectorAll("#workoutForm label.flabel")].filter(vis).map((l) => l.firstChild.textContent.trim()) };
});
// 距離 and 時間 put in as a turn of their wheels does (ランニング's, since 2026-12-04)
const runIn = (p, km, min) => p.evaluate(([km, min]) => { for (const [id, v] of [["woDist", km], ["woMin", min]]) { const x = document.getElementById(id); x.value = v; for (const t of ["input", "change"]) x.dispatchEvent(new Event(t, { bubbles: true })); } }, [String(km), String(min)]);
// a record opened from 記録's 運動 (つみかさね › 運動's card), and back to ダイエットの運動 (its button there)
const openRec = async (p, id) => { await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 900); await p.locator('#sumCards .sum-open[data-kind="workout"]').click(); await wait(p, 800); };
const add = async (p) => { await p.evaluate(() => document.querySelector('#workoutForm button[type="submit"]').click()); await wait(p, 900); };
async function device(b, o = {}) {
  const p = await phone(b, at("18:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 900);
  await p.evaluate(() => document.getElementById("workoutForm").scrollIntoView({ block: "start" })); await wait(p, 300);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. ランニング: no メモ, 距離・時間・消費カロリー and 追加
  let f = await form(p);
  const after = await p.evaluate(() => { const rows = [...document.getElementById("workoutForm").children].filter((x) => x.getClientRects().length); return rows[rows.length - 1].className; });
  ok(f.type === "ランニング" && !f.label && !f.field && J(f.rows) === J(["距離", "時間", "消費カロリー"]) && after === "actions", "1. ランニング: no メモ; 距離・時間・消費カロリー, then 追加", { f, after });

  // 2. the other kinds: メモ as before
  for (const k of ["ウォーキング", "エアロバイク", "筋トレ", "その他"]) {
    await p.selectOption("#woType", k); await wait(p, 200);
    f = await form(p);
    ok(f.label && f.field && f.rows[f.rows.length - 1] === "メモ", `2. ${k}: メモ there`, f);
  }

  // 3. メモ typed for ウォーキング, then ランニング: let go (none unseen), and gone when back to ウォーキング
  await p.selectOption("#woType", "ウォーキング"); await wait(p, 200);
  await p.fill("#woNote", "朝の散歩");
  await p.selectOption("#woType", "ランニング"); await wait(p, 200);
  f = await form(p);
  ok(!f.field && f.note === "", "3. ランニング: the メモ typed for ウォーキング let go", f);
  await p.selectOption("#woType", "ウォーキング"); await wait(p, 200);
  ok((await form(p)).note === "", "3. back to ウォーキング: no メモ");

  // 4. a run added (after a メモ typed for ウォーキング): no メモ in it
  await p.fill("#woNote", "公園の周り");
  await p.selectOption("#woType", "ランニング"); await wait(p, 200);
  await runIn(p, 4, 24); await add(p);
  let ws = await ls(p, "workouts");
  const run = ws.find((w) => !RUNS.some((r) => r.id === w.id) && w.type === "ランニング");
  ok(run && run.km === 4 && run.minutes === 24 && !("note" in run), "4. the run added: 4 km 24 分, no メモ", run);

  // 5. ウォーキング's メモ as before
  await p.selectOption("#woType", "ウォーキング"); await wait(p, 200);
  await p.fill("#woDist", "3"); await p.fill("#woMin", "30"); await p.fill("#woNote", "公園"); await add(p);
  ws = await ls(p, "workouts");
  const walk = ws.find((w) => w.type === "ウォーキング");
  ok(walk && walk.note === "公園" && walk.km === 3 && walk.minutes === 30, "5. ウォーキング: its メモ in", walk);
  await p.selectOption("#woType", "ランニング"); await wait(p, 200);

  // 6. a run's メモ from before: in its row in 記録's 運動, and in its edit form
  await openRec(p);
  const row = await p.evaluate(() => document.querySelector('#recList button[data-edit="w3"]')?.closest("li")?.innerText.replace(/\s+/g, " ").trim());
  ok(/川沿い/.test(row || ""), "6. the run from before: 川沿い in its row (記録's 運動)", row);
  await p.click('#recList button[data-edit="w3"]'); await wait(p, 800);
  const ed = await p.evaluate(() => ({ open: document.getElementById("daySheet").open, note: document.getElementById("reNote")?.value, shown: !!document.getElementById("reNote")?.getClientRects().length }));
  ok(ed.open && ed.shown && ed.note === "川沿い", "6. its edit form: メモ 川沿い", ed);
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
  await p.click("#recListPage"); await wait(p, 900);

  // 7. 同じコースのラン: このコースで記録, 時間 turned, 追加: the run of the course (its name in), counted (3 → 4)
  let course = await txt(p, "#dt18Course");
  ok(/川沿い（5 km） 3 回/.test(course || ""), "7. 同じコースのラン: 川沿い（5 km） 3 回", course);
  await p.click('#dt18Course button[aria-label="「川沿い」のランを記録に入れる"]'); await wait(p, 900);
  f = await form(p);
  ok(f.type === "ランニング" && !f.field && f.note === "川沿い" && (await p.inputValue("#woDist")) === "5", "7. put in: ランニング 5 km, its course's name kept unseen", f);
  await p.evaluate(() => { const col = document.querySelectorAll("#woMinPick .wheel-col")[1]; col.scrollTop = (2 * 60 + 28) * 40; }); await wait(p, 500);
  ok((await p.inputValue("#woMin")) === "28", "7. 時間 turned to 28 分");
  await add(p);
  ws = await ls(p, "workouts");
  const ran = ws.find((w) => w.type === "ランニング" && w.minutes === 28);
  course = await txt(p, "#dt18Course");
  f = await form(p);
  ok(ran && ran.note === "川沿い" && ran.km === 5 && /川沿い（5 km） 4 回/.test(course || "") && f.note === "" && !f.label && !f.field, "7. added: 川沿い in it, 4 回 now, the form's メモ empty again (and still not shown)", { ran, course, f });

  // 8. the runs from before as they were; no errors; the real notification server never asked
  ws = await ls(p, "workouts");
  ok(RUNS.every((r) => J(ws.find((w) => w.id === r.id)) === J(r)), "8. the runs from before as they were (their メモ too)");
  ok(!p.errs.length && !p.real.length, "8. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 9. 320 wide: no メモ for ランニング, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  f = await form(q);
  const side = await q.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  ok(!f.label && !f.field && J(f.rows) === J(["距離", "時間", "消費カロリー"]) && side <= 0, "9. 320 wide: no メモ, no sideways scroll", { f, side });
  ok(!q.errs.length && !q.real.length, "9. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
