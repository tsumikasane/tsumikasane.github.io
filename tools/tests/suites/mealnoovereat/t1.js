// 食事 (the user's call, 2026-12-17, 保留中の修正案の101, tools/REMOVED.md): the three 食べすぎ cards taken out, each with what
// it did: 食べすぎのリセットプラン (after a day over the 目安, a plan for the next days), 食べすぎやすい日 (the days you eat more on)
// and 食べすぎたあとの戻り (how the weight came back after a day over). Here 16 days of 食事 with three days well over the 目安,
// the weights up after them and back, and runs on some days: none of the three, nor their words, on the 食事 page, 393 light
// and 320 dark. Kept: きょうの食事 and the 食事 list as before; the 食事, weights and runs as they were. No sideways scroll; no
// errors; the real notification server never asked. (All here made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-17";
const T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const S = (id, v) => ({ id, ...v, updatedAt: T("2026-11-01") });
const SET = [S("body", { height: 170, age: 30, sex: "m" }), S("activity", { level: "mid" }), S("weight", { target: 66 }), S("kcalGoal", { target: 1800 })];
const WUP = { "2026-12-06": 70.6, "2026-12-07": 70.3, "2026-12-11": 70.5, "2026-12-12": 70.1 };
const WEIGHTS = Array.from({ length: 21 }, (_, k) => { const d = addDays(DAY, -(20 - k)); return { id: d, date: d, kg: WUP[d] || 70.0, createdAt: T(d, "07:30") }; });
const RUN = ["2026-12-02", "2026-12-04", "2026-12-07", "2026-12-09", "2026-12-12", "2026-12-14", "2026-12-16"];
const RUNS = RUN.map((d, i) => ({ id: "w" + i, date: d, type: "ランニング", km: 3, minutes: 20, createdAt: T(d, "18:00") }));
const BIG = { "2026-12-05": 2500, "2026-12-10": 2500, "2026-12-15": 2200 };
const MEALS = [];
for (let i = 16; i >= 1; i--) {
  const d = addDays(DAY, -i), tot = BIG[d] || (RUN.includes(d) ? 1700 : 2100);
  MEALS.push({ id: "a" + i, date: d, slot: "朝食", text: "トースト", kcal: 400, at: "07:30", createdAt: T(d, "07:30") },
    { id: "b" + i, date: d, slot: "昼食", text: "うどん", kcal: 600, at: "12:30", createdAt: T(d, "12:30") },
    { id: "c" + i, date: d, slot: "夕食", text: tot >= 2200 ? "ラーメン" : "カレー", kcal: tot - 1000, at: "19:00", createdAt: T(d, "19:00") });
}
MEALS.push({ id: "t1", date: DAY, slot: "朝食", text: "トースト", kcal: 400, at: "07:30", createdAt: T(DAY, "07:30") });
const WORDS = /食べすぎのリセットプラン|少なめにすると戻せます|食べすぎやすい日|ほかの日より 1日|食べすぎたあとの戻り|ふえた分の多くは|3日以内に戻った|その朝の体重に戻っています/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const errs = [], real = [];
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { meals: MEALS, weights: WEIGHTS, workouts: RUNS, settings: SET }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "meal"), P); await p.reload(); await wait(p, 1500);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
const look = (p) => p.evaluate(() => {
  const m = document.getElementById("part-meal");
  return { shown: !m.hidden, ids: ["dt14Reset", "dt14Over", "dt19Back"].filter((id) => document.getElementById(id)),
    cls: !!m.querySelector(".dt14-reset, .dt14-over, .dt19-back, .dt14-reset-days, .dt19-bk-rows"), text: m.innerText.replace(/\s+/g, " "),
    goal: document.getElementById("mealGoalCard")?.innerText.replace(/\s+/g, " ").trim(), list: document.querySelectorAll("#mealList li").length,
    side: document.documentElement.scrollWidth - innerWidth };
});

async function run(b, tag, o) {
  const p = await device(b, o);
  const g = await look(p);
  ok(g.shown && !g.ids.length && !g.cls, `${tag}: no リセットプラン, 食べすぎやすい日 nor 食べすぎたあとの戻り card`, g.ids);
  ok(!WORDS.test(g.text), `${tag}: none of their words on the 食事 page`, (g.text.match(WORDS) || [])[0]);
  ok(/^きょうの食事 400 \/ 1,800 kcal/.test(g.goal || "") && g.list === 1 && g.side <= 0, `${tag}: きょうの食事 and the 食事 list as before; nothing out sideways`, { goal: g.goal, list: g.list, side: g.side });
  // からだ and back: still none
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "body"), P); await p.reload(); await wait(p, 800);
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "meal"), P); await p.reload(); await wait(p, 1000);
  ok(!WORDS.test(await p.evaluate(() => document.body.innerText)), `${tag}: none anywhere after going round`);
  ok(JSON.stringify(await ls(p, "meals")) === JSON.stringify(MEALS) && JSON.stringify(await ls(p, "weights")) === JSON.stringify(WEIGHTS)
    && JSON.stringify(await ls(p, "workouts")) === JSON.stringify(RUNS), `${tag}: the 食事, weights and runs as they were`);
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
