// からだ (the user's call, 2026-12-08: 目標までの見通しの「いまの除脂肪体重 ○ kg（きょうの記録）のまま、体脂肪率が ○% になる
// 体重です。目標体重（○ kg）より ○ kg 重めです。目標体重にする」と「食事のカロリーを10日以上、体重を2週間のあいだに5回以上記録
// すると、体重の変化から出ます（いまは ○ 日・○ 回）。」の文言を削除して, tools/REMOVED.md; their numbers ○ here): the row
// 「体脂肪率 ○% の体重」 has neither those words nor the press 「目標体重にする」, its name and weight alone (目標体重 above it,
// below it, or none), 「目標体重と同じです。」 alone when the same; 推定メンテナンスカロリー waiting, its 「—」 alone; none of it
// anywhere on the page. Kept: the estimate's words once it is made, and when it comes out odd. No sideways scroll at 320
// wide; no errors, the real notification server never asked. (The values here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-08", T = (d, hm = "07:30") => Date.parse(`${d}T${hm}:00+09:00`);
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
// a line of weights: from kg0, step a day, every day for n days up to today, each with its 体脂肪率
const line = (n, kg0, step, fat) => Array.from({ length: n }, (_, k) => { const d = addDays(DAY, -(n - 1 - k)); return { id: d, date: d, kg: Math.round((kg0 + step * k) * 10) / 10, fat, createdAt: T(d) }; });
// a meal a day, the n days before today
const eats = (n, kcal) => Array.from({ length: n }, (_, k) => { const d = addDays(DAY, -(k + 1)); return { id: "m" + k, date: d, slot: "昼食", text: "定食", kcal, createdAt: T(d, "12:00") }; });
const S = (id, v) => ({ id, ...v, updatedAt: T("2026-11-01", "09:00") });
const BODY = S("body", { height: 170, age: 25, sex: "m" }), FAT = S("fat", { target: 15 });
// 68.0 kg at 20.0% today: 除脂肪体重 54.4 kg, so 64.0 kg at 15.0%
const WS = line(21, 70, -0.1, 20);
const GONE = /いまの除脂肪体重|のまま、体脂肪率が|になる体重です|より [\d.]+ kg (重め|軽め)です|食事のカロリーを10日以上|体重の変化から出ます|いまは \d+ 日・\d+ 回/;
// the card's rows (each: its name, its value, the lines under it, its buttons, how many things in it); the two rows; the
// words and the press anywhere on the page; how far it sticks out
const look = (p) => p.evaluate((src) => {
  const t = (e) => e?.innerText.replace(/\s+/g, " ").trim() ?? null;
  const rows = [...document.querySelectorAll("#wtPlan .plan-row")].map((r) => ({ k: t(r.querySelector(".k")), v: t(r.querySelector(".num")), subs: [...r.querySelectorAll(":scope > p")].map(t), btns: r.querySelectorAll("button").length, kids: r.children.length }));
  return { rows, fat: rows.find((r) => /^体脂肪率 [\d.]+% の体重$/.test(r.k || "")) || null, est: rows.find((r) => r.k === "推定メンテナンスカロリー") || null,
    words: new RegExp(src).test(document.body.innerText), press: [...document.querySelectorAll("button")].some((b) => b.textContent.trim() === "目標体重にする"),
    side: document.documentElement.scrollWidth - innerWidth };
}, GONE.source);
const bare = (r) => !!r && J(r.subs) === "[]" && r.btns === 0 && r.kids === 2; // its name and value alone, nothing under them
async function open(p, data) {
  await seed(p, data, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);
}
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });

  // 1. 目標体重 62.0 (the 15.0% weight above it), no meals: the row's name and weight alone, no 「目標体重にする」;
  // 推定メンテナンスカロリー waiting, its 「—」 alone; none of the words anywhere; the 目標's row kept
  await open(p, { weights: WS, settings: [BODY, FAT, S("weight", { target: 62 })] });
  let s = await look(p);
  ok(s.fat && s.fat.k === "体脂肪率 15.0% の体重" && s.fat.v === "64.0 kg" && bare(s.fat), "1. the 15.0% weight (64.0 kg) alone, nothing under it, no 「目標体重にする」", s.fat);
  ok(s.est && s.est.v === "—" && bare(s.est), "1. 推定メンテナンスカロリー waiting: its 「—」 alone, nothing under it", s.est);
  ok(!s.words && !s.press, "1. no 「いまの除脂肪体重 …」「目標体重（○ kg）より …」「目標体重にする」「食事のカロリーを10日以上 …」, nowhere on the page", s.rows);
  ok(s.rows.some((r) => r.k === "目標 62.0 kg"), "1. the 目標's row kept", s.rows);

  // 2. 320 wide: the same, no sideways scroll
  await p.setViewportSize({ width: 320, height: 700 }); await wait(p, 500);
  s = await look(p);
  ok(bare(s.fat) && bare(s.est) && !s.words && !s.press && s.side <= 0, "2. 320 wide: the same, no sideways scroll", { fat: s.fat, est: s.est, side: s.side });
  await p.setViewportSize({ width: 393, height: 852 }); await wait(p, 300);

  // 3. 目標体重 66.0 (the 15.0% weight below it): the same
  await open(p, { weights: WS, settings: [BODY, FAT, S("weight", { target: 66 })] });
  s = await look(p);
  ok(s.fat && s.fat.v === "64.0 kg" && bare(s.fat) && !s.words && !s.press, "3. the goal heavier: the row alone too", s.fat);

  // 4. 目標体重 64.0, the same as the 15.0% weight: 「目標体重と同じです。」 alone under it (kept)
  await open(p, { weights: WS, settings: [BODY, FAT, S("weight", { target: 64 })] });
  s = await look(p);
  ok(s.fat && J(s.fat.subs) === J(["目標体重と同じです。"]) && s.fat.btns === 0 && !s.words, "4. the same: 「目標体重と同じです。」 alone (kept)", s.fat);

  // 5. no 目標体重: the row alone (before, 「目標体重にする」 alone); 目標体重's own row kept
  await open(p, { weights: WS, settings: [BODY, FAT] });
  s = await look(p);
  ok(s.fat && s.fat.v === "64.0 kg" && bare(s.fat) && !s.press, "5. no 目標体重: the row alone, no 「目標体重にする」", s.fat);
  ok(s.rows.some((r) => r.k === "目標体重" && r.v === "—"), "5. 目標体重's row kept", s.rows);

  // 6. the estimate made (20 days of 2,000 kcal, going down 0.7 kg a week): its value and its words, as before
  await open(p, { weights: WS, meals: eats(20, 2000), settings: [BODY, FAT, S("weight", { target: 62 })] });
  s = await look(p);
  ok(s.est && s.est.v === "2,720 kcal" && J(s.est.subs) === J(["最近4週間で食事を記録した 20 日の平均 2,000 kcal と、体重の変化（−0.7 kg/週）から出しています。記録もれの日があると低めに出ます。"]), "6. the estimate made: 2,720 kcal and its words (kept)", s.est);

  // 7. the estimate odd (900 kcal a day, going up): its 「—」 and its words, as before
  await open(p, { weights: line(21, 60, 0.3, 20), meals: eats(12, 900), settings: [BODY, FAT] });
  s = await look(p);
  ok(s.est && s.est.v === "—" && J(s.est.subs) === J(["出した値がふつうの範囲を外れました。食事を記録しきれていない日があるかもしれません。"]), "7. the estimate odd: its words (kept)", s.est);

  // 8. no errors; the real notification server never asked
  ok(!p.errs.length && !p.real.length, "8. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
