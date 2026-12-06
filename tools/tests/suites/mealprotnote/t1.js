// 食事 (the user's call, 2026-12-06, asked twice: 「食事ページの設定の「筋トレをしている人の目安は、体重 1 kg あたり 1.6 g ほど
// （○ g）です。」の文言を削除して」): under 設定's たんぱく質の目標, with a weight, the words gone: the line hidden, いつもの
// 組み合わせ straight under the fields, as far as からだ's メンテナンスカロリーの計算 is under 基礎代謝の計算's (no gap left).
// Kept: the 目安 as the field's placeholder (the weight × 1.6), the goal (put in, kept, on 食事's card). With no weight,
// 「体重を記録すると、目安が出ます。」 taken out too (2026-12-06, the line with it; mealnowords has it). No sideways scroll at
// 320 wide; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-06", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const GONE = ["筋トレをしている人の目安", "体重1kgあたり1.6gほど"]; // (against the sheet's words, their spaces taken out)
const NOWT = "体重を記録すると、目安が出ます。";
// a weight the day before (62 kg: its 目安 62 × 1.6 = 99 g) and the day's lunch with its protein
const WEIGHTS = [{ id: "2026-12-05", date: "2026-12-05", kg: 62, createdAt: T("2026-12-05", "07:00") }];
const MEALS = [{ id: "m1", date: DAY, slot: "昼食", text: "鶏むね肉のサラダ", kcal: 400, p: 30, f: 10, c: 20, at: "12:30", createdAt: T(DAY, "12:30") }];
const setting = (p, id) => p.evaluate(({ P, id }) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id) || null), { P, id });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
// a form's fields and what shows straight under them: what it is, how far
const under = (p, id) => p.evaluate((id) => {
  const shown = (n) => !!n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const form = document.getElementById(id), next = vis(form.nextElementSibling);
  return { next: next ? `${next.tagName}:${next.textContent.trim()}` : null, gap: next ? Math.round(next.getBoundingClientRect().top - form.getBoundingClientRect().bottom) : null };
}, id);
// 食事's 設定: its たんぱく質の目標, the line under it, the sheet's words, sideways
const look = (p) => p.evaluate(() => {
  const f = document.getElementById("proteinFoot"), g = document.getElementById("proteinGoal");
  return { shown: document.getElementById("mealSetGroup").offsetHeight > 0, goal: g.value, ph: g.placeholder, foot: f ? { hidden: f.hidden, shown: f.offsetHeight > 0, text: f.textContent } : null,
    sheet: document.getElementById("daySheet").innerText.replace(/\s+/g, ""), side: document.documentElement.scrollWidth - innerWidth };
});
const said = (s) => GONE.filter((w) => s.sheet.includes(w));
const gone = (s) => !s.foot || (s.foot.hidden && !s.foot.shown && s.foot.text === ""); // (the line under it: no more, 2026-12-06)
// a part (食事 or からだ) shown, its 設定 opened
async function settingsOf(p, part) {
  await p.evaluate(({ P, part }) => localStorage.setItem(P + "dietPart", part), { P, part }); await p.reload(); await wait(p, 1200);
  await p.click("#wtSettings"); await wait(p, 900);
}
async function device(b, data, o = {}) {
  const p = await phone(b, at("20:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "diet");
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b, { weights: WEIGHTS, meals: MEALS });
  // (how far a head is under a form's fields: からだ's 設定, メンテナンスカロリーの計算 under 基礎代謝の計算's)
  await settingsOf(p, "weight");
  const ref = await under(p, "bodyForm");
  ok(ref.next === "H3:メンテナンスカロリーの計算" && ref.gap > 0, "(からだ's 設定: メンテナンスカロリーの計算 under 基礎代謝の計算's fields)", ref);
  await p.click("#sheetDone"); await wait(p, 600);

  // 1. a weight (62 kg), 食事's 設定: no 「筋トレをしている人の目安は、体重 1 kg あたり 1.6 g ほど（99 g）です。」, the line hidden;
  // いつもの組み合わせ straight under the fields, as far as メンテナンスカロリーの計算 is (no gap left). The 目安 kept, as the
  // field's placeholder (99)
  await settingsOf(p, "meal");
  let s = await look(p), u = await under(p, "mealGoalForm");
  ok(s.shown && s.goal === "" && s.ph === "99", "1. たんぱく質の目標: empty, its 目安 (99) in the field as before", { shown: s.shown, goal: s.goal, ph: s.ph });
  ok(gone(s) && !said(s).length, "1. no 「筋トレをしている人の目安は、体重 1 kg あたり 1.6 g ほど（99 g）です。」, the line hidden", { foot: s.foot, said: said(s) });
  ok(u.next === "H3:いつもの組み合わせ" && u.gap === ref.gap, "1. いつもの組み合わせ straight under the fields, no gap left", { u, ref });

  // 2. a goal put in (120 g): kept, on 食事's card (たんぱく質 30 g / 120 g); still no words
  await p.fill("#proteinGoal", "120"); await p.dispatchEvent("#proteinGoal", "change"); await wait(p, 500);
  s = await look(p);
  const pfc = await setting(p, "pfcGoal");
  ok(pfc?.p === 120 && gone(s) && !said(s).length, "2. a goal (120 g): kept, still no words", { pfc, foot: s.foot });
  await p.click("#sheetDone"); await wait(p, 600);
  ok((await txt(p, "#mealGoalCard"))?.includes("たんぱく質 30 g / 120 g"), "2. on 食事's card: たんぱく質 30 g / 120 g", await txt(p, "#mealGoalCard"));

  // 3. 設定 opened again: the goal there, still no words, no gap
  await p.click("#wtSettings"); await wait(p, 900);
  s = await look(p); u = await under(p, "mealGoalForm");
  ok(s.goal === "120" && gone(s) && !said(s).length && u.next === "H3:いつもの組み合わせ" && u.gap === ref.gap, "3. opened again: 120 there, still no words, no gap", { goal: s.goal, foot: s.foot, u });
  ok(!p.errs.length && !p.real.length, "3. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 4. no weight yet (320 wide): 未設定 in the field; 「体重を記録すると、目安が出ます。」 taken out too (2026-12-06), no line
  // left; no sideways scroll
  const q = await device(b, { meals: MEALS }, { viewport: { width: 320, height: 700 } });
  await settingsOf(q, "meal");
  s = await look(q);
  ok(s.shown && gone(s) && !s.sheet.includes(NOWT) && s.ph === "未設定" && !said(s).length, "4. no weight: 未設定 in the field, no 「体重を記録すると、目安が出ます。」 (taken out, 2026-12-06), no line left", { foot: s.foot, ph: s.ph });
  ok(s.side <= 0, "4. no sideways scroll at 320 wide", s.side);
  ok(!q.errs.length && !q.real.length, "4. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
