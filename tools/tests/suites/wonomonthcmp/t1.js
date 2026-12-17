// 運動's page (the user's call, 2026-12-17, 保留中の修正案の121, tools/REMOVED.md): 「先月とくらべる」 (the month of the day
// shown against the month before to the same day: 運動した日, ラン, 筋トレ, 時間 and 消費カロリー, each with its +/−) taken out,
// card and all. Here runs and 筋トレ in November and December, the day 12/17: no card, nor its words, on 運動; the card after
// it (トレーニングの負荷, itself taken out 2026-12-17: メニュー now) where it came before; 運動の1年 kept. A すきま運動 recorded (スクワット 10): in, still
// no card. Kept: the records as they were; 食事's 食事の先月とくらべる (食事 in both months) as it was. After a reload the same.
// 393 light and 320 dark: no sideways scroll; no errors; the real notification server never asked. (All here made up)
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
const M = (id, date, slot, text, kcal, hm) => ({ id, date, slot, text, kcal, at: hm, createdAt: T(date, hm) });
const MEALS = [M("m1", "2026-11-03", "昼食", "うどん", 600, "12:30"), M("m2", "2026-11-10", "夕食", "カレー", 800, "19:00"),
  M("m3", "2026-12-04", "昼食", "ラーメン", 900, "12:30"), M("m4", "2026-12-11", "朝食", "トースト", 300, "07:30"), M("m5", "2026-12-16", "夕食", "カレー", 800, "19:00")];
const GONE = /先月とくらべる|\d+月1〜\d+日と、\d+月1〜\d+日/; // (消費カロリー stays: another card on 運動 has it)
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
// 運動's page: its words, the card (by id or class), what comes after 曜日のくせ (the card above the one taken out), 運動の1年, how far it sticks out
const look = (p) => p.evaluate(() => {
  const part = document.getElementById("part-workout"), wd = document.getElementById("dt13Wd"), year = document.getElementById("dt6Year");
  const shown = (e) => !!e && !e.hidden && e.getClientRects().length > 0;
  let next = wd?.nextElementSibling; while (next && !shown(next)) next = next.nextElementSibling;
  return { shown: shown(part), text: part ? part.innerText.replace(/\s+/g, " ") : "", card: !!document.querySelector("#dt8Month, #part-workout .dt8-month, #part-workout .dt8-month-row"),
    wd: shown(wd), next: next?.id || null, year: shown(year) ? year.innerText.replace(/\s+/g, " ") : null,
    side: document.documentElement.scrollWidth - innerWidth };
});
const gone = (s) => s.shown && !s.card && !GONE.test(s.text) && s.text.length > 0 && s.side <= 0;

async function check(p, tag) {
  const s = await look(p);
  ok(gone(s), `${tag}: no 先月とくらべる on 運動, nor its words`, { card: s.card, m: (s.text.match(GONE) || [])[0], side: s.side });
  ok(s.wd && s.next === "woMenu", `${tag}: nothing left between 曜日のくせ and メニュー (トレーニングの負荷, after it, taken out too, 2026-12-17)`, { wd: s.wd, next: s.next });
  ok(/運動の1年/.test(s.year || "") && /運動した日/.test(s.year || ""), `${tag}: 運動の1年 kept`, s.year);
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
  const ws = await ls(p, "workouts"), mine = ws.filter((w) => w.date === DAY);
  ok(mine.length === 1 && mine[0].exercise === "スクワット" && mine[0].reps === 10 && J(ws.filter((w) => w.date !== DAY)) === J(WO), `${tag}: a すきま運動 recorded (スクワット 10), the records from before as they were`, mine);
  await check(p, `${tag} (after recording)`);

  // 食事's 食事の先月とくらべる kept
  await part(p, "meal");
  const mm = await p.evaluate(() => { const e = document.getElementById("dt9MealMonth"); return e && !e.hidden ? e.innerText.replace(/\s+/g, " ") : null; });
  ok(/食事の先月とくらべる/.test(mm || "") && /12月1〜17日と、11月1〜17日/.test(mm || "") && /記録した日/.test(mm || ""), `${tag}: 食事の先月とくらべる kept`, mm);
  ok(J(await ls(p, "meals")) === J(MEALS), `${tag}: the 食事 as they were`);

  // after a reload: the same
  await part(p, "workout");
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
