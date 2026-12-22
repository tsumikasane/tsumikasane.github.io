// 運動's page (the user's call, 2026-12-17, 保留中の修正案の126, tools/REMOVED.md): 「トレーニングの負荷」 (the 7 days' minutes
// against the 28 days' average week, on a scale with a word: 急に増えています… and the like) taken out, card and all. Here runs and
// 筋トレ from November, more of them this week (the card would have been there), the day 12/17: no card, nor its words, on 運動;
// 曜日のくせ followed by the card that came after it (メニュー); 今週のメニュー kept (休養日 too then: taken out 2026-12-23). A すきま運動 recorded (スクワット 10):
// in, still no card; the records as they were. After a reload the same. 393 light and 320 dark: no sideways scroll; no errors;
// the real notification server never asked. (All here made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-17";
const T = (d, hm = "19:00") => Date.parse(`${d}T${hm}:00+09:00`);
const WO = [];
let n = 0;
for (const d of ["2026-11-02", "2026-11-06", "2026-11-11", "2026-11-15", "2026-12-02", "2026-12-05", "2026-12-09", "2026-12-12", "2026-12-15"])
  WO.push({ id: "r" + ++n, date: d, type: "ランニング", km: 5, minutes: 32, createdAt: T(d, "07:00") });
for (const d of ["2026-11-04", "2026-11-13", "2026-12-03", "2026-12-10", "2026-12-14"]) {
  WO.push({ id: "l" + ++n, date: d, type: "筋トレ", exercise: "スクワット", kg: 40, reps: 10, sets: 3, minutes: 15, createdAt: T(d) });
  WO.push({ id: "l" + ++n, date: d, type: "筋トレ", exercise: "ベンチプレス", kg: 30, reps: 10, sets: 3, minutes: 15, createdAt: T(d) });
}
for (const d of ["2026-12-16", "2026-12-17"]) WO.push({ id: "x" + ++n, date: d, type: "ランニング", km: 8, minutes: 50, createdAt: T(d, "06:30") }); // this week more than usual
const M = (id, date, slot, text, kcal, hm) => ({ id, date, slot, text, kcal, at: hm, createdAt: T(date, hm) });
const MEALS = [M("m1", "2026-11-03", "昼食", "うどん", 600, "12:30"), M("m2", "2026-11-10", "夕食", "カレー", 800, "19:00"),
  M("m3", "2026-12-04", "昼食", "ラーメン", 900, "12:30"), M("m4", "2026-12-11", "朝食", "トースト", 300, "07:30"), M("m5", "2026-12-16", "夕食", "カレー", 800, "19:00")];
const GONE = /トレーニングの負荷|いつもの [\d.]+ 倍|急に増えています|やや多めです|ちょうどいい増え方です|いつもより少なめです|4週間の平均 1週間/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const errs = [], real = [];
async function device(b, o = {}) {
  const p = await phone(b, at("21:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [{ id: "kcalGoal", target: 2000, updatedAt: 1 }], workouts: WO, meals: MEALS }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1500);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
const part = async (p, k) => { await p.evaluate((k) => document.querySelector(`[data-diet-part="${k}"], #dietPart-${k}`)?.click(), k); await wait(p, 300);
  if (!(await p.evaluate((k) => { const e = document.getElementById("part-" + k); return !!e && !e.hidden && e.getClientRects().length > 0; }, k))) { await p.evaluate(({ P, k }) => localStorage.setItem(P + "dietPart", k), { P, k }); await p.reload(); await wait(p, 1500); } };
// 運動's page: its words, the card (by id or class), what comes after 曜日のくせ, 休養日, 今週のメニュー, how far it sticks out
const look = (p) => p.evaluate(() => {
  const part = document.getElementById("part-workout"), wd = document.getElementById("dt13Wd"), rest = document.getElementById("dt12Rest"), week = document.getElementById("woWeekCard");
  const shown = (e) => !!e && !e.hidden && e.getClientRects().length > 0;
  let next = wd?.nextElementSibling; while (next && !shown(next)) next = next.nextElementSibling;
  return { shown: shown(part), text: part ? part.innerText.replace(/\s+/g, " ") : "", card: !!document.querySelector("#dt11Load, #part-workout .dt11-load, #part-workout .dt11-load-scale"),
    wd: shown(wd), next: next?.id || null, rest: shown(rest) ? rest.innerText.replace(/\s+/g, " ") : null, week: shown(week) ? week.innerText.replace(/\s+/g, " ") : null,
    side: document.documentElement.scrollWidth - innerWidth };
});
const gone = (s) => s.shown && !s.card && !GONE.test(s.text) && s.text.length > 0 && s.side <= 0;

async function check(p, tag) {
  const s = await look(p);
  ok(gone(s), `${tag}: no トレーニングの負荷 on 運動, nor its words`, { card: s.card, m: (s.text.match(GONE) || [])[0], side: s.side });
  ok(s.wd && s.next === "woMenu", `${tag}: after 曜日のくせ, the card that came after トレーニングの負荷 (メニュー)`, { wd: s.wd, next: s.next });
  ok(s.rest === null && !/休養日/.test(s.text) && /今週のメニュー/.test(s.week || ""), `${tag}: 今週のメニュー kept (休養日: taken out itself, 2026-12-23)`, { rest: s.rest, week: s.week });
  return s;
}

async function run(b, tag, o) {
  const p = await device(b, o);
  await check(p, tag);

  // a すきま運動 recorded (スクワット 10): in; still no card
  const pill = '#dt13Quick .dt13-quick-pill[aria-label^="スクワットの回数、"]';
  await p.evaluate(() => document.getElementById("dt13Quick")?.scrollIntoView({ block: "start" })); await wait(p, 300);
  await p.click(pill); await wait(p, 300);
  await p.focus(`#${await p.getAttribute(pill, "aria-controls")} .wheel-col`); await p.keyboard.press("Home");
  for (let k = 0; k < 1; k++) await p.keyboard.press("PageDown");
  for (let k = 0; k < 4; k++) await p.keyboard.press("ArrowDown");
  await p.click('#dt13Quick button[aria-label="スクワットを記録する"]'); await wait(p, 800);
  const ws = await ls(p, "workouts"), mine = ws.filter((w) => !WO.some((x) => x.id === w.id));
  ok(mine.length === 1 && mine[0].exercise === "スクワット" && mine[0].reps === 10 && J(ws.filter((w) => WO.some((x) => x.id === w.id))) === J(WO), `${tag}: a すきま運動 recorded (スクワット 10), the records from before as they were`, mine);
  await check(p, `${tag} (after recording)`);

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
