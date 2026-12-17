// からだ ①〜⑩: the edges (no records, few records, no 身長, a goal reached, a 期限 past, a goal above, a pace too fast (its
// 注意 taken out, 2026-12-08); the day's kcal's words on how it came and its 注意 under 基礎代謝: taken out, 2026-12-08)
const { chromium } = require("playwright");
const { URL0, P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-10";
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim(), sel);
const T = (d, h = 7) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const W = (i, kg, extra = {}) => { const d = addDays(today, -i); return { id: d, date: d, kg, createdAt: T(d), ...extra }; };
// a line of weights: from kg0, step a day, every day for n days up to today
const line = (n, kg0, step) => Array.from({ length: n }, (_, k) => W(n - 1 - k, Math.round((kg0 + step * k) * 10) / 10));
const S = (id, v) => ({ id, ...v, updatedAt: T("2026-11-01") });
const fmtN = (v) => v.toLocaleString("en-US");
const between = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
// 基礎代謝 as the app works it out (170 cm, 男性), and the day's kcal: the メンテナンスカロリー less what the kg to go come to a day
const bmr = (kg, age) => Math.round((0.1238 + 0.0481 * kg + 0.0234 * 170 - 0.0138 * age - 0.5473) * 1000 / 4.186);
const dayKcal = (base, kg, target, by) => Math.round((base - ((kg - target) * 7200) / between(today, by)) / 10) * 10;
async function open(b, data) {
  const p = await phone(b, at("12:30", today), { deviceScaleFactor: 1 });
  await seed(p, data, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await p.waitForTimeout(800);
  return p;
}
(async () => {
  const b = await chromium.launch();
  // none
  let p = await open(b, {});
  ok(await p.isHidden("#wtPlan") && await p.isHidden("#wtReview") && await p.isHidden("#wtLegend") && await p.isHidden("#sizePlot") && await p.isVisible("#wtPhotos") && await txt(p, "#wtStats") === "", "no records: the cards wait, 写真 there");
  ok(!p.errs.length, "no records: no errors " + p.errs.join("|"));
  // two: no 7日平均 line, no pace
  p = await open(b, { weights: [W(3, 60), W(0, 59.5)], settings: [S("body", { height: 170, age: 30, sex: "m" })] });
  ok(await p.locator("#wtChart path.avg-line").count() === 0 && await p.isHidden("#wtLegend"), "two records: no 7日平均 line, no legend");
  ok((await txt(p, "#wtStats")).includes("ペース —") && !(await txt(p, "#wtStats")).includes("4回ほど記録すると"), "two records: the pace waits, 「—」 alone (its 「1週間に4回ほど記録すると出ます」 taken out at the user's call, 2026-12-08)", await txt(p, "#wtStats"));
  // (⑦'s 「食事のカロリーを10日以上、体重を2週間のあいだに5回以上記録すると、体重の変化から出ます（いまは ○ 日・○ 回）。」: taken
  // out at the user's call, 2026-12-08, tools/REMOVED.md; its 「—」 alone)
  ok((await txt(p, "#wtPlan")).includes("目標体重を決める") && (await txt(p, "#wtPlan")).includes("推定メンテナンスカロリー —") && !/記録すると、体重の変化から出ます|いまは \d+ 日・\d+ 回/.test(await txt(p, "#wtPlan")), "no goal: asks for one; ⑦ waits, its 「—」 alone", await txt(p, "#wtPlan"));
  // no 身長: no BMI; a goal and a 期限 but nothing to start a day's kcal from
  p = await open(b, { weights: line(20, 70, -0.1), settings: [S("weight", { target: 66 }), S("weightBy", { date: "2027-02-01" })] });
  ok(!(await txt(p, "#wtStats")).includes("BMI") && await p.locator("#wtChart rect.band").count() === 0, "no 身長: no BMI, no band");
  // (what it needs, 「メンテナンスカロリーを記録するか、身長・年齢・性別を入れると出ます。」: taken out at the user's call,
  // 2026-12-17, tools/REMOVED.md; its 「—」 alone)
  ok((await txt(p, "#wtPlan")).includes("1日の摂取カロリー —") && !(await txt(p, "#wtPlan")).includes("入れると出ます"), "no 身長 and no メンテナンスカロリー: its 「—」 alone", await txt(p, "#wtPlan"));
  // the typed メンテナンスカロリー used then
  const typed = line(20, 70, -0.1); typed[18].maint = 2400;
  p = await open(b, { weights: typed, settings: [S("weight", { target: 66 }), S("weightBy", { date: "2027-02-01" })] });
  // (how it came, 「記録したメンテナンスカロリー 2,400 kcal から、1日 ○ kcal 減らした量です。」: taken out at the user's call,
  // 2026-12-08, tools/REMOVED.md; the day's kcal from it as before)
  const k2400 = dayKcal(2400, typed[typed.length - 1].kg, 66, "2027-02-01");
  ok((await txt(p, "#wtPlan")).includes(`1日の摂取カロリー ${fmtN(k2400)} kcal 食事の目安にする`) && !(await txt(p, "#wtPlan")).includes("kcal から"), "a typed メンテナンスカロリー used: " + k2400, await txt(p, "#wtPlan"));
  // reached
  p = await open(b, { weights: line(10, 66.3, -0.03), settings: [S("weight", { target: 66 }), S("weightBy", { date: "2027-02-01" })] });
  ok((await txt(p, "#wtPlan")).includes("目標 66.0 kg 達成 目標を達成しています。") && !(await txt(p, "#wtPlan")).includes("1日の摂取カロリー"), "reached: said, no plan", await txt(p, "#wtPlan"));
  // the 期限 past
  p = await open(b, { weights: line(20, 70, -0.1), settings: [S("weight", { target: 60 }), S("weightBy", { date: "2026-11-01" })] });
  ok((await txt(p, "#wtPlan")).includes("期限（11/1（日））を過ぎています。"), "期限 past: said", await txt(p, "#wtPlan"));
  // a goal above, going up: when, and a day's kcal more than the メンテナンス
  p = await open(b, { weights: line(21, 58, 0.05), settings: [S("body", { height: 170, age: 25, sex: "m" }), S("weight", { target: 60 }), S("weightBy", { date: "2027-03-01" })] });
  let plan = await txt(p, "#wtPlan");
  // (「… kcal から、1日 ○ kcal 増やした量です。」: taken out, 2026-12-08; the day's kcal, more than 基礎代謝 × 1.5, as before)
  const base15 = Math.round((bmr(59, 25) * 1.5) / 10) * 10, kUp = dayKcal(base15, 59, 60, "2027-03-01");
  ok(/今のペース（\+0\.\d kg\/週）なら .+ごろに届きます。/.test(plan) && kUp > base15 && plan.includes(`1日の摂取カロリー ${fmtN(kUp)} kcal 食事の目安にする`) && !plan.includes("増やした量") && plan.includes("+0."), "a goal above: when, and more kcal (" + kUp + ")", plan);
  // too fast, and under 基礎代謝
  p = await open(b, { weights: line(21, 80, -0.1), settings: [S("body", { height: 170, age: 30, sex: "m" }), S("weight", { target: 70 }), S("weightBy", { date: "2026-12-10" })] });
  plan = await txt(p, "#wtPlan");
  // (too fast: its 注意 「1週間に体重の1%（○ kg）を超えるペースです。期限をのばすのがおすすめです。」 taken out at the user's
  // call, 2026-12-08, tools/REMOVED.md; the 期限's 「今より速いペースが必要です」 kept)
  // (under 基礎代謝: its 注意 「基礎代謝（○ kcal）を下回ります。期限をのばすのがおすすめです。」 taken out at the user's call,
  // 2026-12-08, tools/REMOVED.md; the day's kcal alone, no button as before)
  const kLow = dayKcal(Math.round((bmr(78, 30) * 1.5) / 10) * 10, 78, 70, "2026-12-10");
  ok(!plan.includes("体重の1%") && !plan.includes("を超えるペースです") && plan.includes("kg/週 今より速いペースが必要です") && kLow < bmr(78, 30) && plan.endsWith(`1日の摂取カロリー ${fmtN(kLow)} kcal`) && !/注意：|を下回ります|期限をのばす/.test(plan) && !plan.includes("食事の目安"), "too fast (no 注意 for it now) and under 基礎代謝 (" + kLow + "): no 注意, no button", plan);
  // moving away from the goal
  p = await open(b, { weights: line(21, 60, 0.05), settings: [S("weight", { target: 55 })] });
  ok((await txt(p, "#wtPlan")).includes("では、目標に近づいていません。") && !(await txt(p, "#wtStats")).includes("ごろ"), "moving away: said, no day", await txt(p, "#wtPlan"));
  ok(!p.errs.length, "no errors: " + p.errs.join(" | "));
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
})();
