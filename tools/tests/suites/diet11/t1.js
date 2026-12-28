// ダイエット その11 ①〜⑩, through the hook build at 8854 and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8854/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id);
const W = (p, f, ...a) => p.evaluate(({ f, a }) => window.__dt11[f](...a), { f, a });
const WHEN = new Date("2026-11-14T12:00:00+09:00");
const base = () => ({ weights: D.weights(), meals: D.meals(), workouts: D.workouts(), bodyDays: D.bodyDays(), settings: D.settings() });
async function part(p, k) { await p.evaluate(({ P, k }) => localStorage.setItem(P + "dietPart", k), { P, k }); await p.reload(); await p.waitForTimeout(1000); }
// (食事の記録画面, 2026-11-18) a 区分's screen opened (the one picked when none is given), and a tile's panel; closed
async function rec(p, slot, panel) {
  if (!(await p.evaluate(() => document.getElementById("mealRec").open))) { const s = slot || (await p.evaluate(() => document.querySelector('input[name="mealSlot"]:checked')?.value || "朝食")); await p.click(`#mealSlots button[data-slot="${s}"]`); await p.waitForTimeout(300); }
  else if (slot) { await p.click(`#mealRecSlots button:has-text("${slot}")`); await p.waitForTimeout(200); }
  if (panel && !(await p.evaluate((k) => document.getElementById({ often: "mealOften", sets: "dt4Sets", recipe: "dt18Recipe", label: "dt18Label", bulk: "dt8Bulk" }[k])?.classList.contains("mr-on"), panel))) { await p.click(panel === "bulk" ? "#mealRecBulk" : `#mealRecTiles button[data-tile="${panel}"]`); await p.waitForTimeout(250); }
}
async function unrec(p) { if (await p.evaluate(() => document.getElementById("mealRec").open)) { await p.click("#mealRecClose"); await p.waitForTimeout(200); } }
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, WHEN, { deviceScaleFactor: 1 });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.goto(process.env.URL0);
  await seed(p, base(), "diet");
  await part(p, "meal");

  // ① 今週の間食 (with its goal): taken out at the user's call (2026-11-24, tools/REMOVED.md): no card, nor its もくじ's line; the goal set kept
  ok(!(await p.$("#dt11Snack")) && !(await p.$("#dt11SnackGoal")) && !(await p.evaluate(() => [...document.querySelectorAll("#dt16Toc-meal .dt16-toc-go")].some((b) => ["dt11Snack"].includes(b.dataset.id)))) && (await setting(p, "snackGoal"))?.perWeek === 3, "① gone, its goal kept");
  let r;
  // ② ちょい足し: マヨネーズ, under the 区分 picked
  await rec(p, "昼食", "often");
  await p.click('#dt11Add button:has-text("マヨネーズ（大さじ1）")'); await p.waitForTimeout(500);
  const mayo = (await ls(p, "meals")).find((m) => m.text === "マヨネーズ（大さじ1）");
  ok(mayo && mayo.kcal === 84 && mayo.slot === "昼食" && mayo.date === D.DAY, "② put in", mayo);

  await part(p, "workout");
  // ⑤ 運動のガイドライン: taken out at the user's call (2026-12-10, tools/REMOVED.md): no card on 運動 (a week of 840 分
  // with ラン counted twice, and 筋トレ on 2 days, in the records), nor its words; the 運動 records kept as they were
  const sig = (x) => [x.date, x.type, x.exercise || "", x.sets || 0, x.km || 0, x.minutes || 0].join();
  r = await txt(p, "#part-workout");
  ok(!(await p.$("#dt11Guide")) && !(await p.$(".dt11-guide")) && !/運動のガイドライン|有酸素（中くらいの強さで）|ガイドラインに届いています|WHO・厚生労働省/.test(r) && r.length > 0
    && JSON.stringify((await ls(p, "workouts")).map(sig).sort()) === JSON.stringify(D.workouts().map(sig).sort()), "⑤ gone, the records kept", r);
  // ④ トレーニングの負荷: taken out at the user's call (2026-12-17, tools/REMOVED.md): this week far over the 4 weeks'
  // usual (it would have said 急に増えています), no card on 運動, nor its words; the records kept (⑤ above)
  r = await txt(p, "#part-workout");
  ok(!(await p.$("#dt11Load, .dt11-load")) && !/トレーニングの負荷|急に増えています|いつもの \d\.\d\d 倍/.test(r) && r.length > 0, "④ gone (nor anywhere on 運動)", r.slice(0, 120));
  // ③ 運動を文でまとめて入れる: taken out at the user's call (2026-11-19, tools/REMOVED.md); 食事's (その8 ①) stays
  ok(!(await p.$("#dt11Bulk")), "③ gone");

  await part(p, "weight");
  // ⑩ 目標の一覧: taken out at the user's call, 2026-12-18 (tools/REMOVED.md): no card, nor its 変える・決める; the goals
  // themselves kept (目標体重 65, 間食's), and 目標までの見通し
  const body10 = await p.evaluate(() => document.getElementById("part-weight")?.innerText || "");
  ok(!(await p.$("#dt11Goals, .dt11-goals, .dt11-goal-btn")) && !/目標の一覧/.test(body10) && body10.length > 0 && (await setting(p, "weight"))?.target === 65 && (await setting(p, "snackGoal"))?.perWeek === 3 && await p.isVisible("#wtPlan"),
    "⑩ 目標の一覧 gone; the goals and 目標までの見通し kept", [await setting(p, "weight"), body10.slice(0, 160)]);
  // ⑥ 減った体重を物にすると: taken out at the user's call (2026-11-30, tools/REMOVED.md); the weights as they were
  ok(!(await p.$("#dt11Things")) && !(await p.evaluate(() => document.body.innerText.includes("減った体重を物にすると"))), "⑥ (taken out) no 減った体重を物にすると");
  // ⑧ 睡眠のリズム: weekends 2.5 hours later
  const sl = await W(p, "sleep");
  ok(sl && sl.lag === 150 && sl.n === 30, "⑧ worked out", sl);
  // (on 睡眠's part since 2026-12-28)
  await p.click('#dietParts button[data-part="sleep"]'); await p.waitForTimeout(500);
  r = await txt(p, "#dt11Sleep"); await p.click('#dietParts button[data-part="weight"]'); await p.waitForTimeout(500);
  ok(/週末と平日のずれ 2 時間 30 分 週末は遅く寝て起きています/.test(r), "⑧ said", r);
  // ⑨ 体重の記録の1年
  r = await txt(p, "#dt11Year");
  ok(/体重の記録の1年 120 日/.test(r) && (await p.locator("#dt11Year .dt11-y-col i").count()) === 371 && (await p.locator("#dt11Year .dt11-y-col i.down, #dt11Year .dt11-y-col i.up, #dt11Year .dt11-y-col i.same").count()) === 120, "⑨ the squares", r);
  // ⑨ its key 「前より軽い・前より重い・同じ」 taken out at the user's call (2026-12-18, tools/REMOVED.md): no key line, no key squares, no words
  ok(!/前より軽い|前より重い/.test(r) && (await p.locator("#dt11Year .dt4-cal-key, #dt11Year .dt11-key").count()) === 0, "⑨ (taken out) no key 「前より軽い・前より重い・同じ」", r);
  // ⑦ サイズと体型写真のお知らせ: on, the 15th; the next two months
  await p.click("#wtSettings"); await p.waitForTimeout(500);
  await p.check("#dt11SizeOn"); await p.waitForTimeout(300);
  await p.selectOption("#dt11SizeDay", "15"); await p.waitForTimeout(300);
  const rm = await setting(p, "sizeRemind");
  ok(rm?.on === true && rm.day === 15 && rm.at === "08:00", "⑦ kept", rm);
  const al = await W(p, "alarms", WHEN.getTime());
  ok(al.length === 2 && al[0].tag === "dt11-size:2026-11" && al[1].tag === "dt11-size:2026-12" && new Date(al[0].at).toISOString() === "2026-11-14T23:00:00.000Z" && /前回のウエスト/.test(al[0].body), "⑦ the next two", al);
  ok((await W(p, "push"))[0]?.[0] === "sizeRemind", "⑦ in what the alarms are made from");
  await p.keyboard.press("Escape"); await p.waitForTimeout(300);

  const wide = await p.evaluate(() => document.documentElement.scrollWidth);
  ok(wide <= 393, "no sideways scroll", wide);
  ok(!p.errs.length, "no errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
