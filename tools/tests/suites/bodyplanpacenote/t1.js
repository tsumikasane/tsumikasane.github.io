// からだ (the user's call, 2026-12-08: 目標までの見通しの「あと ○ 日で届くペース」「注意：1週間に体重の1%（○ kg）を超える
// ペースです。期限をのばすのがおすすめです。」の文言を削除して, tools/REMOVED.md; their numbers ○ here): the 期限's row has
// neither, nowhere on the page: too fast for its 期限 (going down), 「今より速いペースが必要です」 alone under it; on its pace,
// 「今のペースで間に合います」 alone; going away from the goal, nothing under the row (no line left). Kept: the row's 期限
// and kg/週, the 目標's row and its words, 「1日の摂取カロリー」. No sideways scroll at 320 wide; no errors, the real
// notification server never asked. (The values here are made up)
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
const BODY = S("body", { height: 170, age: 25, sex: "m" });
// the card's rows (each: its name, its value, the lines under it, its 注意); the page's words; how far it sticks out
const look = (p) => p.evaluate(() => {
  const t = (e) => e?.innerText.replace(/\s+/g, " ").trim() ?? null;
  const rows = [...document.querySelectorAll("#wtPlan .plan-row")].map((r) => ({ k: t(r.querySelector(".k")), v: t(r.querySelector(".num")), subs: [...r.querySelectorAll(":scope > p")].map(t), warn: r.querySelectorAll(".plan-warn").length, kids: r.children.length }));
  return { rows, by: rows.find((r) => /^期限 /.test(r.k || "")) || null, goal: rows.find((r) => /^目標 /.test(r.k || "")) || null, card: t(document.getElementById("wtPlan")),
    words: /で届くペース|体重の1%|を超えるペースです/.test(document.body.innerText), side: document.documentElement.scrollWidth - innerWidth };
});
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

  // 1. too fast for its 期限 (69.0 to 64.0 in 20 days, going down 0.35 kg a week): the row's 期限 and kg/週, 「今より速いペースが
  // 必要です」 alone under it, no 注意 there; neither words anywhere; the 目標's row and 「1日の摂取カロリー」 kept
  await open(p, { weights: line(21, 70, -0.05), settings: [BODY, S("weight", { target: 64 }), S("weightBy", { date: addDays(DAY, 20) })] });
  let s = await look(p);
  ok(s.by && s.by.k === "期限 12/28（月）" && /^−\d+\.\d+ kg\/週$/.test(s.by.v || ""), "1. too fast: the 期限's row (12/28, its kg/週), as before", s.by);
  ok(s.by && J(s.by.subs) === J(["今より速いペースが必要です"]) && s.by.warn === 0, "1. too fast: 「今より速いペースが必要です」 alone under it, no 注意", s.by);
  ok(!s.words, "1. no 「あと ○ 日で届くペース」 nor 「1週間に体重の1%（○ kg）を超えるペースです。…」, nowhere on the page", s.card);
  ok(s.goal && s.goal.subs.some((x) => /ごろに届きます。$/.test(x)) && s.rows.some((r) => r.k === "1日の摂取カロリー"), "1. the 目標's row (its 「…ごろに届きます。」) and 「1日の摂取カロリー」 kept", s.rows);

  // 2. 320 wide: the same, no sideways scroll
  await p.setViewportSize({ width: 320, height: 700 }); await wait(p, 500);
  s = await look(p);
  ok(s.by && J(s.by.subs) === J(["今より速いペースが必要です"]) && !s.words && s.side <= 0, "2. 320 wide: the same, no sideways scroll", { by: s.by, side: s.side });
  await p.setViewportSize({ width: 393, height: 852 }); await wait(p, 300);

  // 3. on its pace (68.0 to 67.0 by 1/31, going down 0.7 kg a week): 「今のペースで間に合います」 alone under the row
  await open(p, { weights: line(21, 70, -0.1), settings: [BODY, S("weight", { target: 67 }), S("weightBy", { date: "2027-01-31" })] });
  s = await look(p);
  ok(s.by && /^期限 2027年1\/31/.test(s.by.k) && J(s.by.subs) === J(["今のペースで間に合います"]) && s.by.warn === 0 && !s.words, "3. on its pace: 「今のペースで間に合います」 alone under the row", s.by);

  // 4. going away from the goal (up to 61.0, the goal 58.0 by 1/31): nothing under the row, no line left (its name and
  // its value alone); the 目標's 「…では、目標に近づいていません。」 kept
  await open(p, { weights: line(21, 60, 0.05), settings: [BODY, S("weight", { target: 58 }), S("weightBy", { date: "2027-01-31" })] });
  s = await look(p);
  ok(s.by && /^−\d+\.\d+ kg\/週$/.test(s.by.v || "") && J(s.by.subs) === "[]" && s.by.kids === 2 && !s.words, "4. going away: nothing under the 期限's row (its name and value alone)", s.by);
  ok(s.goal && s.goal.subs.some((x) => /では、目標に近づいていません。$/.test(x)), "4. the 目標's 「…では、目標に近づいていません。」 kept", s.goal);

  // 5. no errors; the real notification server never asked
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
