// 運動's form (the user's call, 2026-12-17, 保留中の修正案の112, tools/REMOVED.md): under 種目, for a move of the menu done
// last time at its sets and 回数 or more, 「前回は○セットとも○回できたので、1段階上げる目安です」, taken out. Here the day's menu
// (Thursday's, the one made at the start) with シーテッドロー done a week before at 3 × 20 回: typing it, nothing under the
// form, #woLast hidden and empty, メモ where it is for a move never done (no room left). Kept: the menu's row for it still saying
// 「・1段階上げどき」 (and not a move not done), a 筋トレ recorded as before, the records from before as they were; after a reload
// the same. 393 light and 320 dark: no sideways scroll; no errors; the real notification server never asked. (All here made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-17", WEEK = "2026-12-10";
const T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const WO = [
  { id: "w1", date: WEEK, type: "筋トレ", exercise: "シーテッドロー", kg: 30, reps: 20, sets: 3, createdAt: T(WEEK, "19:00") },
  { id: "w2", date: WEEK, type: "ランニング", km: 4, minutes: 25, createdAt: T(WEEK, "07:00") },
];
const WORDS = /1段階上げる目安|前回は\d+セットとも/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const errs = [], real = [];
async function device(b, data, o = {}) {
  const p = await phone(b, at("19:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [], ...data }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1500);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
// the form under 種目: #woLast, the words anywhere in the form, the room between what shows before #woLast and what shows after it
const look = (p) => p.evaluate(() => {
  const f = document.getElementById("workoutForm"), box = document.getElementById("woLast");
  let next = box.nextElementSibling;
  while (next && !next.getClientRects().length) next = next.nextElementSibling;
  let low = 0;
  for (const e of f.querySelectorAll("*")) {
    if (e === box || box.contains(e) || !(box.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_PRECEDING) || !e.getClientRects().length) continue;
    low = Math.max(low, e.getBoundingClientRect().bottom);
  }
  return { hidden: box.hidden, text: box.textContent.trim(), h: box.offsetHeight, form: f.innerText.replace(/\s+/g, " "),
    gap: Math.round(next.getBoundingClientRect().top - low), side: document.documentElement.scrollWidth - innerWidth };
});
const move = async (p, name) => {
  await p.selectOption("#woType", "筋トレ"); await wait(p, 150);
  await p.fill("#woExercise", name); await p.dispatchEvent("#woExercise", "change"); await wait(p, 300);
  return look(p);
};
const none = (s) => s.hidden && !s.text && s.h === 0 && !WORDS.test(s.form) && s.side <= 0;
const rows = (p) => p.evaluate(() => [...document.querySelectorAll("#woMenu li")].map((li) => li.innerText.replace(/\s+/g, " ").trim()));

async function check(p, tag) {
  const empty = await move(p, "");
  ok(none(empty), `${tag}: an empty 種目: nothing under it`, empty);
  const fresh = await move(p, "例の種目");
  ok(none(fresh) && Math.abs(fresh.gap - empty.gap) <= 1, `${tag}: a move never done: nothing under it`, { fresh, was: empty.gap });
  const row = await move(p, "シーテッドロー");
  ok(none(row), `${tag}: シーテッドロー, done at 3 × 20 回: no 「…1段階上げる目安です」 under the form`, row);
  ok(Math.abs(row.gap - fresh.gap) <= 1, `${tag}: メモ where it is for a move never done (no room left)`, { row: row.gap, was: fresh.gap });
  const r = await rows(p);
  const ro = r.find((x) => x.includes("シーテッドロー")) || "", rt = r.find((x) => x.includes("ロータリートルソー")) || "";
  ok(ro.includes("1段階上げどき") && rt && !rt.includes("上げどき"), `${tag}: the menu: シーテッドロー still 「・1段階上げどき」, ロータリートルソー (not done) not`, r);
}

async function run(b, tag, o) {
  const p = await device(b, { workouts: WO }, o);
  await check(p, tag);
  // a 筋トレ recorded as before; nothing under the form after it
  await move(p, "シーテッドロー");
  await p.fill("#woWeight", "32.5"); await p.fill("#woReps", "20"); await p.fill("#woSets", "3");
  await p.evaluate(() => document.getElementById("workoutForm").requestSubmit()); await wait(p, 600);
  const ws = await ls(p, "workouts"), rec = ws.filter((w) => w.date === DAY && w.exercise === "シーテッドロー");
  ok(rec.length === 1 && rec[0].kg === 32.5 && rec[0].reps === 20 && rec[0].sets === 3 && J(ws.filter((w) => w.date !== DAY)) === J(WO), `${tag}: a 筋トレ recorded as before, the records from before as they were`, { rec, n: ws.length });
  ok(none(await look(p)), `${tag}: after recording: nothing under the form`);
  // after a reload: the same
  await p.reload(); await wait(p, 1500);
  await check(p, `${tag} (reload)`);
  await done(p);
}

(async () => {
  const b = await chromium.launch();
  await run(b, "393");
  await run(b, "320 dark", { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
