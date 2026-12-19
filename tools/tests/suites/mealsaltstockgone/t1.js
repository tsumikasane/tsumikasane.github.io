// 食事 and 運動 (the user's call, 2026-12-19, 保留中の修正案の48〜50: 「48、49、50をお願い」), each taken out:
// 48: 食事's 「塩分の目安（この7日）」 card, and in 食事の記録's 手作り料理 panel the 「作りおきの残り」 card (with its
// 「レシピで作ったら：」, 「1人分 食べた」, 冷凍した, なくなった). 49: メニューの達成率's 「8週」 by its head and the key
// 「筋トレ（セット）・ラン（km）」 under it. 50: under 消費カロリー（週ごと）, 「時間の書いていない筋トレは、1セット2.5分として
// 数えています。」. Kept: 手作り料理のカロリー with its レシピ, 揚げ物・甘い飲みもの, the 達成率's bars and %, 消費カロリー's bars,
// and what was put in (the 食事, settings mealStock and recipes), after a reload too. 393 light and 320 dark: no sideways
// scroll; no errors; the real notification server never asked. (All here made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-19";
const T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const add = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
// a week of 食事 (トースト, うどん or ラーメン, カレー or 唐揚げ), all with kcal
const MEALS = [];
for (let i = 6; i >= 0; i--) {
  const d = add(DAY, -i);
  MEALS.push({ id: `b${i}`, date: d, slot: "朝食", text: "トースト", kcal: 250, at: "07:30", createdAt: T(d, "07:30") },
    { id: `l${i}`, date: d, slot: "昼食", text: i % 2 ? "ラーメン" : "うどん", kcal: 500, at: "12:30", createdAt: T(d, "12:30") },
    { id: `d${i}`, date: d, slot: "夕食", text: i % 3 ? "カレー" : "唐揚げ", kcal: 750, at: "19:00", createdAt: T(d, "19:00") });
}
// a run every 3rd day and スクワット (4 sets, no time written) every 7th day, for 12 weeks; a weight (for 消費カロリー)
const WO = [];
for (let i = 80; i >= 0; i -= 3) { const d = add(DAY, -i); WO.push({ id: `r${i}`, date: d, type: "ランニング", km: 4, minutes: 25, createdAt: T(d, "07:00") }); }
for (let i = 77; i >= 0; i -= 7) { const d = add(DAY, -i); WO.push({ id: `s${i}`, date: d, type: "筋トレ", exercise: "スクワット", reps: 10, sets: 4, createdAt: T(d, "20:00") }); }
const WEIGHTS = [{ id: DAY, date: DAY, kg: 60, createdAt: T(DAY, "07:00") }];
const MENU = { id: "woMenu", days: Array.from({ length: 7 }, (_, i) => ({ km: i === 3 ? 4 : 0, moves: i === 1 ? [["脚", "スクワット", 4, "10回"]] : [] })), notes: [], updatedAt: T("2026-12-01", "10:00") };
const RECIPES = { id: "recipes", list: [{ id: "r1", name: "カレー", serv: 4, text: "豚こま肉 300g 690\nじゃがいも 2個 150\nにんじん 1本 30\n玉ねぎ 2個 130\nカレールー 4皿分 400", kcal: 1400, one: 350, at: T("2026-12-10") }], updatedAt: T("2026-12-10") };
const STOCK = { id: "mealStock", list: [{ id: "s1", rid: "r1", name: "カレー", one: 350, serv: 4, left: 2, made: "2026-12-17", at: T("2026-12-17") }], updatedAt: T("2026-12-17") };
const SETTINGS = [{ id: "kcalGoal", target: 1800, updatedAt: 1 }, MENU, RECIPES, STOCK];
const GONE48 = /塩分の目安|目安のわかった食事|作りおきの残り|レシピで作ったら|1人分 食べた|冷凍した|なくなった|冷凍中|作って\d+日目/;
const NOTE = "時間の書いていない筋トレは、1セット2.5分として数えています。";
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const errs = [], real = [];
async function part(p, k) { await p.evaluate(({ P, k }) => localStorage.setItem(P + "dietPart", k), { P, k }); await p.reload(); await wait(p, 1500); }
async function device(b, o = {}) {
  const p = await phone(b, at("12:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { meals: MEALS, workouts: WO, weights: WEIGHTS, settings: SETTINGS }, "diet");
  await part(p, "meal");
  return p;
}
// what was put in: the 食事, the 作りおき and the レシピ, as seeded
const kept = async (p) => J([(await ls(p, "meals")).map((m) => [m.id, m.date, m.text, m.kcal]), (await setting(p, "mealStock"))?.list, (await setting(p, "recipes"))?.list])
  === J([MEALS.map((m) => [m.id, m.date, m.text, m.kcal]), STOCK.list, RECIPES.list]);
// the 達成率's card: its head, the bars and the rows, the keys
const menu = (p) => p.evaluate(() => {
  const c = document.getElementById("dt14Menu");
  if (!c || c.hidden) return null;
  return { head: c.querySelector(".card-head")?.innerText.replace(/\s+/g, " ").trim(), text: c.innerText.replace(/\s+/g, " ").trim(),
    rows: c.querySelectorAll(".dt14-m-list li").length, bars: c.querySelectorAll(".dt14-m-bar").length, keys: c.querySelectorAll(".dt14-m-keys").length };
});
const chart = (p) => p.evaluate(() => { const n = document.getElementById("woChartNote"); return { pick: document.getElementById("woChartPick")?.value, note: n?.textContent ?? null, h: n?.offsetHeight ?? null,
  bars: document.querySelectorAll("#woChart .wo-bar").length, text: document.getElementById("woChartCard")?.innerText.replace(/\s+/g, " ") || "" }; });

async function run(b, tag, o) {
  const p = await device(b, o);
  // 1. 食事: no 塩分の目安 (no card, no words); 揚げ物・甘い飲みもの still there
  let page = await txt(p, "#part-meal");
  ok(!(await p.$("#dt14Salt, .dt14-salt")) && !GONE48.test(page) && page.length > 0, `${tag} 1. 食事: no 塩分の目安`, page.slice(0, 200));
  ok(await p.isVisible("#dt17Fry") && /^揚げ物・甘い飲みもの/.test(await txt(p, "#dt17Fry")), `${tag} 1. 揚げ物・甘い飲みもの kept`, await txt(p, "#dt17Fry"));
  // 2. 食事の記録, 手作り料理: no 作りおきの残り (no card, no 「レシピで作ったら」 nor its buttons); 手作り料理のカロリー with カレー kept
  const slot = await p.evaluate(() => document.querySelector('input[name="mealSlot"]:checked')?.value || "朝食");
  await p.click(`#mealSlots button[data-slot="${slot}"]`); await wait(p, 400);
  await p.click('#mealRecTiles button[data-tile="recipe"]'); await wait(p, 400);
  const sheet = await txt(p, "#mealRec");
  ok(!(await p.$("#dt19Stock, .dt19-stock")) && !GONE48.test(sheet) && !(await p.$('#mealRec button[aria-label*="1人分食べた"], #mealRec button[aria-label*="人分 作った"]')), `${tag} 2. 手作り料理: no 作りおきの残り`, sheet.slice(0, 240));
  const rc = await txt(p, "#dt18Recipe");
  ok(await p.isVisible("#dt18Recipe") && /^手作り料理のカロリー/.test(rc || "") && rc.includes("カレー") && rc.includes("350 kcal"), `${tag} 2. 手作り料理のカロリー (カレー 1人分 350 kcal) kept`, rc);
  ok((await side(p)) <= 0, `${tag} 2. nothing out sideways`, await side(p));
  await p.click("#mealRecClose"); await wait(p, 300);
  // 3. what was put in as it was, after a reload too
  ok(await kept(p), `${tag} 3. the 食事, the 作りおき and the レシピ kept`);
  await p.reload(); await wait(p, 1500);
  ok(await kept(p) && !(await p.$("#dt14Salt, #dt19Stock")), `${tag} 3. after a reload: the same, still gone`);

  // 4. 運動, メニューの達成率: no 「8週」, no key; its 8 weeks' bars and % kept
  await part(p, "workout");
  const m = await menu(p);
  ok(!!m && m.head === "メニューの達成率" && !/8週|筋トレ（セット）|ラン（km）/.test(m.text) && m.keys === 0, `${tag} 4. メニューの達成率: no 「8週」 nor its key`, m);
  ok(!!m && m.rows === 8 && m.bars === 16 && /今週 \d+% \d+%/.test(m.text), `${tag} 4. its 8 weeks' bars and % kept`, m);
  // 5. 消費カロリー（週ごと）: no 「${NOTE}」, its note empty and taking no room; its bars kept. 運動の時間: none either
  await p.selectOption("#woChartPick", "dt10kcal"); await wait(p, 400);
  let c = await chart(p);
  ok(c.pick === "dt10kcal" && c.note === "" && c.h === 0 && !c.text.includes("1セット2.5分") && c.bars >= 10, `${tag} 5. 消費カロリー: no 「${NOTE}」, its bars kept`, c);
  await p.selectOption("#woChartPick", "dt10min"); await wait(p, 400);
  c = await chart(p);
  ok(c.pick === "dt10min" && c.note === "" && c.bars >= 10, `${tag} 5. 運動の時間: none either`, { note: c.note, bars: c.bars });
  ok((await side(p)) <= 0, `${tag} 5. nothing out sideways`, await side(p));
  ok(J((await ls(p, "workouts")).map((w) => w.id)) === J(WO.map((w) => w.id)), `${tag} 5. the records as they were`);
  errs.push(...p.errs); real.push(...p.real);
  await p.close();
}

(async () => {
  const b = await chromium.launch();
  await run(b, "393");
  await run(b, "320 dark", { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
