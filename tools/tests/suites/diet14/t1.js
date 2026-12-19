// ダイエット その14 ①〜⑩, through the hook build at 8892 and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8892/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id);
const W = (p, f, ...a) => p.evaluate(({ f, a }) => window.__dt14[f](...a), { f, a });
const WHEN = new Date("2026-11-15T12:00:00+09:00"), DAY = D.DAY;
const base = () => ({ weights: D.weights(), meals: D.meals(), workouts: D.workouts(), bodyDays: D.bodyDays(), settings: D.settings() });
async function part(p, k) { await p.evaluate(({ P, k }) => localStorage.setItem(P + "dietPart", k), { P, k }); await p.reload(); await p.waitForTimeout(1000); }
// (goDay, a page's date field set: the field gone since 2026-12-03, the day on wheels at the user's call; not used here)
// the message's 元に戻す, taken out at the user's call (2026-12-02, tools/REMOVED.md): the message shows, alone
const noUndo = (p) => p.evaluate(() => !!document.querySelector("#status.show, #sheetStatus.show") && ![...document.querySelectorAll("#status button, #sheetStatus button")].some((b) => b.textContent.includes("元に戻す")));
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, WHEN, { deviceScaleFactor: 1 });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.goto(process.env.URL0);
  await seed(p, base(), "diet");
  await part(p, "meal");

  // ② 食べすぎのリセットプラン (11/14 was 800 over) and ① 食べすぎやすい日 (寝不足 first): both taken out at the user's call,
  // 2026-12-17, tools/REMOVED.md; nowhere on the page though the days that brought them up are kept
  const page = await txt(p, "#part-meal");
  ok(!(await p.$("#dt14Reset")) && !(await p.$("#dt14Over")) && !/食べすぎのリセットプラン|食べすぎやすい日|少なめにすると戻せます|ほかの日より 1日/.test(page) && (await p.evaluate(() => Object.keys(window.__dt14)).then((k) => !k.includes("over") && !k.includes("reset"))), "② and ① gone", page);
  let r;
  // ③ 塩分の目安: taken out with its card at the user's call (2026-12-19, tools/REMOVED.md): no card, nor its words on 食事's
  // page; the meals it was made from kept as they were
  r = await txt(p, "#part-meal");
  ok(!(await p.$("#dt14Salt, .dt14-salt")) && !/塩分の目安|目安のわかった食事|多かったのは/.test(r) && r.length > 0 && (await ls(p, "meals")).length === D.meals().length && (await p.evaluate(() => !Object.keys(window.__dt14).includes("salt"))), "③ gone, the meals kept", r.slice(0, 160));

  // ⑥ メニューの達成率: 29% of the sets and 50% of the km each week before this one
  await part(p, "workout");
  const mw = await W(p, "menu");
  ok(mw.length === 8 && mw.slice(0, 7).every((w) => w.setPct === 29 && w.kmPct === 50) && mw[7].setPct === 0, "⑥ the weeks", mw);
  r = await txt(p, "#dt14Menu");
  // (its words under the weeks, 今週の前の○週の平均 and メニューにある種目の…くらべています。: taken out at the user's call,
  // 2026-12-10, tools/REMOVED.md)
  ok(/9\/27〜 29% 50%/.test(r) && /今週 0% 0%/.test(r) && !/今週の前の|平均|メニューにある種目|くらべています/.test(r), "⑥ said, without its words under the weeks", r);
  // (「8週」 by its head and the key 「筋トレ（セット）・ラン（km）」 under it: taken out at the user's call, 2026-12-19,
  // tools/REMOVED.md; the bars and the % kept)
  ok(/^メニューの達成率 /.test(r) && !/8週|筋トレ（セット）|ラン（km）/.test(r) && !(await p.$("#dt14Menu .dt14-m-keys")), "⑥ no 「8週」 nor its key", r);
  // ⑦ 歩数の目標の見直し: taken out at the user's call (2026-12-17, tools/REMOVED.md): no card, nor its words on 運動's page;
  // 歩数 and the goal (8,000 歩, in 設定) kept as they were
  r = await p.evaluate(() => document.getElementById("part-workout")?.innerText || "");
  ok(!(await p.$("#dt14Steps, .dt14-steps")) && !/歩数の目標の見直し|上げてみませんか|歩にする|よく届いています/.test(r) && r.length > 0, "⑦ gone (nor anywhere on 運動)", r.slice(0, 120));
  ok((await setting(p, "stepGoal"))?.steps === 8000, "⑦ the goal kept", await setting(p, "stepGoal"));
  // ④ 練習のペースの目安: taken out at the user's call (2026-11-27, tools/REMOVED.md): no card on 運動's page, nor its
  // もくじ's line; the 5 km pace it was made from kept (25:00 for 5 km), as その17 ⑥ ランの強さの配分 reads it
  // (運動's もくじ: taken out itself at the user's call, 2026-12-05, tools/REMOVED.md; the page's words looked at)
  const woText = await p.evaluate(() => document.getElementById("part-workout")?.innerText || "");
  ok(!(await p.$("#dt14Paces, .dt14-paces")) && !/練習のペースの目安|5km 換算|ペース走|練習のペース/.test(woText) && woText.length > 0, "④ gone (nor anywhere on 運動)", woText.slice(0, 120));
  ok((await W(p, "paces"))?.t5 === 1500, "④ the 5 km pace kept for ランの強さの配分", await W(p, "paces"));
  // ⑤ 体力チェック: taken out at the user's call (2026-11-19, tools/REMOVED.md); settings fitTests stays
  ok(!(await p.$("#dt14Fit")), "⑤ gone");
  // ⑧ 見通しの変化: taken out at the user's call, 2026-12-18 (tools/REMOVED.md): no card, nor its words on からだ; 目標までの
  // 見通し kept
  await part(p, "weight");
  const body8 = await p.evaluate(() => document.getElementById("part-weight")?.innerText || "");
  ok(!(await p.$("#dt14Fc, .dt14-fc")) && !/見通しの変化|先週の予想より|の時点/.test(body8) && body8.length > 0 && await p.isVisible("#wtPlan"), "⑧ 見通しの変化 gone; 目標までの見通し kept", body8.slice(0, 160));
  // ⑨ 睡眠の質: taken out at the user's call (2026-11-24, tools/REMOVED.md): no card, nor its もくじ's line; the nights put in
  // (bodyDays' sleepQ) kept
  // (its name looked for on the からだ part: からだ's もくじ taken out at the user's call, 2026-12-10, tools/REMOVED.md)
  const toc9 = await p.evaluate(() => document.getElementById("part-weight")?.innerText || ""), sq = (await ls(p, "bodyDays")).filter((x) => [1, 2, 3].includes(x.sleepQ)).length;
  ok(!(await p.$("#dt14Sq")) && !(await p.$(".dt14-sq-btn")) && !/睡眠の質/.test(toc9) && toc9.length > 0 && sq > 0 && sq === D.bodyDays().filter((x) => [1, 2, 3].includes(x.sleepQ)).length, "⑨ 睡眠の質 gone, the nights put in kept", [sq, toc9]);
  await part(p, "weight");
  // ⑩ 体脂肪率の判定: 24% for a man of 30, やや高い. The lines under the bar (「標準（21.9% まで）まで、あと 2.1 ポイントです。」
  // and 「…の記録。体組成計でよく使われる、性別・年齢ごとの目安です。」) taken out at the user's call (2026-11-30, tools/REMOVED.md)
  r = await txt(p, "#dt14Fat");
  ok(/体脂肪率の判定 24%・やや高い/.test(r) && !/ポイントです|体組成計|の記録。/.test(r) && !!(await p.$("#dt14Fat .dt14-fat-scale b")), "⑩ the class and the bar, no lines under it", r);
  const cs = await Promise.all([20, 10, 28].map((f) => W(p, "fat", f)));
  ok(cs.map((c) => c.cls).join() === "標準,低い,高い", "⑩ the ranges", cs);

  const wide = await p.evaluate(() => document.documentElement.scrollWidth);
  ok(wide <= 393, "no sideways scroll", wide);
  ok(!p.errs.length, "no errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
