// からだ (the user's call, 2026-12-08: 目標までの見通しの「基礎代謝 × ○（活動レベル「○」） ○ kcal から、1日 ○ kcal 減らした量
// です。 注意：基礎代謝（○ kcal）を下回ります。期限をのばすのがおすすめです。」の文言を削除して, tools/REMOVED.md; its numbers and
// 活動レベル ○ here): the 1日の摂取カロリー row says neither, nowhere on the page, whichever way it came (基礎代謝 × the
// 活動レベル, or the メンテナンスカロリー recorded; 減らした量, or 増やした量 for a goal above; under 基礎代謝, or under 1,200 kcal
// without 身長): its name and its kcal, worked out as before, and under it the button 「食事の目安にする」 alone (pressed,
// 「食事の目安になっています。」 alone), or, under 基礎代謝 (1,200 kcal), nothing (no button, as before; no line left).
// No sideways scroll at 320 wide; no errors, the real notification server never asked. (The values here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-08", T = (d) => Date.parse(`${d}T07:30:00+09:00`);
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
// a line of weights: from kg0, step a day, every day for n days up to today
const line = (n, kg0, step) => Array.from({ length: n }, (_, k) => { const d = addDays(DAY, -(n - 1 - k)); return { id: d, date: d, kg: Math.round((kg0 + step * k) * 10) / 10, createdAt: T(d) }; });
const S = (id, v) => ({ id, ...v, updatedAt: T("2026-11-01") });
const BODY = S("body", { height: 170, age: 30, sex: "m" }), MID = S("activity", { level: "mid" });
// 基礎代謝 as the app works it out (170 cm, 30 歳, 男性), and the day's kcal: the メンテナンスカロリー less what the kg to go come
// to a day by the 期限 (7,200 kcal a kg), more for a goal above
const bmr = (kg) => Math.round((0.1238 + 0.0481 * kg + 0.0234 * 170 - 0.0138 * 30 - 0.5473) * 1000 / 4.186);
const r10 = (v) => Math.round(v / 10) * 10;
const dayKcal = (base, kg, target, by) => r10(base - ((kg - target) * 7200) / Math.round((Date.parse(by) - Date.parse(DAY)) / 864e5));
const n = (v) => v.toLocaleString("en-US");
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// the 1日の摂取カロリー row (its value, the lines under it, its buttons, its 注意, how many things in it); the words anywhere on
// the page; how far it sticks out
const look = (p) => p.evaluate(() => {
  const t = (e) => e?.innerText.replace(/\s+/g, " ").trim() ?? null;
  const r = [...document.querySelectorAll("#wtPlan .plan-row")].find((x) => t(x.querySelector(".k")) === "1日の摂取カロリー");
  return { row: r ? { v: t(r.querySelector(".num")), subs: [...r.querySelectorAll(":scope > p")].map(t), btns: [...r.querySelectorAll("button")].map(t), warn: r.querySelectorAll(".plan-warn").length, kids: r.children.length } : null,
    words: /kcal から|減らした量|増やした量|を下回ります|期限をのばすのがおすすめ/.test(document.body.innerText), card: t(document.getElementById("wtPlan")), side: document.documentElement.scrollWidth - innerWidth };
});
const button = (s) => !!s.row && J(s.row.subs) === J(["食事の目安にする"]) && J(s.row.btns) === J(["食事の目安にする"]) && s.row.warn === 0 && s.row.kids === 3;
const bare = (s) => !!s.row && J(s.row.subs) === "[]" && !s.row.btns.length && s.row.warn === 0 && s.row.kids === 2;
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

  // 1. 基礎代謝 × 1.75 (ふつう), 69.0 kg going to 66.0 by 3/1: its kcal as before, the button alone under it; the words nowhere
  await open(p, { weights: line(21, 70, -0.05), settings: [BODY, MID, S("weight", { target: 66 }), S("weightBy", { date: "2027-03-01" })] });
  let s = await look(p);
  const k1 = dayKcal(r10(bmr(69) * 1.75), 69, 66, "2027-03-01");
  ok(s.row && s.row.v === `${n(k1)} kcal`, `1. 基礎代謝 × 1.75: the day's ${n(k1)} kcal, as before`, s.row);
  ok(button(s) && !s.words, "1. under it, 「食事の目安にする」 alone; 「… kcal から、1日 … kcal 減らした量です。」 nowhere", { row: s.row, card: s.card });

  // 2. pressed: made 食事's 目安, 「食事の目安になっています。」 alone under it
  await p.locator('#wtPlan button:has-text("食事の目安にする")').click(); await wait(p, 500);
  s = await look(p);
  const goal = (await ls(p, "settings")).find((x) => x.id === "kcalGoal");
  ok(goal && goal.target === k1 && s.row && J(s.row.subs) === J(["食事の目安になっています。"]) && !s.row.btns.length && s.row.kids === 3 && !s.words, "2. pressed: 食事's 目安 made, 「食事の目安になっています。」 alone", { goal, row: s.row });

  // 3. 320 wide: the same, no sideways scroll
  await p.setViewportSize({ width: 320, height: 700 }); await wait(p, 500);
  s = await look(p);
  ok(s.row && J(s.row.subs) === J(["食事の目安になっています。"]) && !s.words && s.side <= 0, "3. 320 wide: the same, no sideways scroll", { row: s.row, side: s.side });
  await p.setViewportSize({ width: 393, height: 852 }); await wait(p, 300);

  // 4. under 基礎代謝 (78.0 kg going to 70.0 in 30 days): its kcal as before, nothing under it (no 注意, no button)
  await open(p, { weights: line(21, 80, -0.1), settings: [BODY, MID, S("weight", { target: 70 }), S("weightBy", { date: addDays(DAY, 30) })] });
  s = await look(p);
  const k4 = dayKcal(r10(bmr(78) * 1.75), 78, 70, addDays(DAY, 30));
  ok(k4 < bmr(78) && s.row && s.row.v === `${n(k4)} kcal` && bare(s) && !s.words, `4. under 基礎代謝: ${n(k4)} kcal, nothing under it (no 注意, no button), the words nowhere`, { k4, row: s.row, card: s.card });

  // 5. no 身長, from the メンテナンスカロリー recorded (2,000 kcal), under 1,200 kcal: its kcal as before, nothing under it
  const w5 = line(21, 80, -0.1); w5[19].maint = 2000;
  await open(p, { weights: w5, settings: [S("weight", { target: 70 }), S("weightBy", { date: addDays(DAY, 60) })] });
  s = await look(p);
  const k5 = dayKcal(2000, 78, 70, addDays(DAY, 60));
  ok(k5 < 1200 && s.row && s.row.v === `${n(k5)} kcal` && bare(s) && !s.words, `5. from 2,000 kcal recorded, under 1,200: ${n(k5)} kcal, nothing under it`, { k5, row: s.row, card: s.card });

  // 6. a goal above (59.0 kg going to 61.0 by 3/1): more kcal, as before; the button alone under it, no 「増やした量」
  await open(p, { weights: line(21, 58, 0.05), settings: [BODY, MID, S("weight", { target: 61 }), S("weightBy", { date: "2027-03-01" })] });
  s = await look(p);
  const base6 = r10(bmr(59) * 1.75), k6 = dayKcal(base6, 59, 61, "2027-03-01");
  ok(k6 > base6 && s.row && s.row.v === `${n(k6)} kcal` && button(s) && !s.words, `6. a goal above: ${n(k6)} kcal (more than ${n(base6)}), the button alone under it`, { row: s.row, card: s.card });

  // 7. no errors; the real notification server never asked
  ok(!p.errs.length && !p.real.length, "7. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
