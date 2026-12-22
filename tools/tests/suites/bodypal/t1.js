// からだ (the user's call, 2026-12-05: 「ダイエットのからだページのメンテナンスカロリーについて、基礎代謝から自動的に計算できる
// ようにしてほしい。その際、1日の活動レベルを知る必要があると思うが、設定の中に活動レベルを設定できる機能を実装してほしい」):
// 設定's メンテナンスカロリーの計算 › 活動レベル (選ばない, 低い ×1.50, ふつう ×1.75, 高い ×2.00), kept at once (with one chosen,
// nothing under it: its words taken out, 2026-12-06; with none, nothing either: its words taken out, 2026-12-10;
// bodypalnowords has both). The からだ page's
// メンテナンスカロリー put in as 基礎代謝 × it, following the weight typed (the words under it saying how: taken out,
// 2026-12-05; bodymaintnote has it), saved marked so; one typed is
// the day's own (「基礎代謝 × … の … kcal にする」, a press putting the worked-out one back: taken out, 2026-12-17); none chosen, nothing under it (「活動レベルを選ぶと、自動で出ます」,
// a link to the gear: taken out, 2026-12-17; the gear's 活動レベル kept). 記録's からだの記録を編集 and
// つみかさね's ＋ からだを記録 the same way; 目標までの見通し's day's kcal from it; 選ばない: none worked out, the days' kept.
// No errors; the real notification server never asked
const { chromium } = require("playwright");
const { URL0, P, at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-04", Y = "2026-12-03", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const PROF = { id: "body", height: 170, age: 30, sex: "m", updatedAt: T("2026-11-01", "09:00") };
// 基礎代謝 as the app works it out (国立健康・栄養研究所の式, 170 cm, 30 歳, 男性) and the メンテナンスカロリー with a 活動レベル
const bmr = (kg) => Math.round((0.1238 + 0.0481 * kg + 0.0234 * 170 - 0.0138 * 30 - 0.5473) * 1000 / 4.186);
const am = (kg, f) => Math.round(bmr(kg) * f);
const n = (v) => v.toLocaleString("en-US");
// 目標までの見通しの1日の摂取カロリー from a メンテナンスカロリー (58.0 kg by 3/1, 7,200 kcal a kg); how it came, 「基礎代謝 × …
// （活動レベル「…」） … kcal から、1日 … kcal 減らした量です。」, taken out at the user's call, 2026-12-08 (bodyplankcalnote has it)
const dayKcal = (base, kg) => Math.round((base - ((kg - 58) * 7200) / Math.round((Date.parse("2027-03-01") - Date.parse(DAY)) / 864e5)) / 10) * 10;
const w = (s) => (s ?? "").replace(/\s+/g, "");
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const day = async (p, d) => (await ls(p, "weights")).find((r) => r.id === d) || null;
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id) || null;
// the からだ form: its weight, 基礎代謝, メンテナンスカロリー, and what shows under it (each null when not shown)
const form = (p) => p.evaluate(() => {
  const v = (id) => document.getElementById(id), shown = (id) => !!v(id) && !v(id).hidden && !!v(id).offsetParent, t = (id) => v(id).innerText.replace(/\s+/g, "");
  return { kg: v("wtInput").value, bmr: v("wtBmr").textContent, maint: v("wtMaint").value, note: shown("wtMaintAutoNote") ? t("wtMaintAutoNote") : null,
    back: !!v("wtMaintAutoRow") || !!v("wtMaintAuto") || /kcalにする/.test(["wtForm", "wtKcalForm"].map((id) => v(id).innerText).join("").replace(/\s+/g, "")), pal: shown("wtPalRow") ? t("wtPalSet") : null, prev: shown("wtMaintFillRow") ? t("wtMaintFill") : null, bal: v("wtBalance") ? t("wtBalance") : null };
});
// 設定's メンテナンスカロリーの計算: its head, the 活動レベル picked, its choices, the words under it (null when not on show)
const palGroup = (p) => p.evaluate(() => {
  const f = document.getElementById("bodyPalForm"), s = document.getElementById("bodyPal");
  return { head: f.previousElementSibling?.textContent.trim(), value: s.value, opts: [...s.options].map((o) => o.textContent), foot: ((x) => (x.hidden || !x.getClientRects().length ? null : x.innerText.replace(/\s+/g, "")))(document.getElementById("bodyPalFoot")) };
});
async function pick(p, level) {
  await p.click("#wtSettings"); await wait(p, 900);
  await p.locator("#bodyPal").scrollIntoViewIfNeeded(); await p.selectOption("#bodyPal", level); await wait(p, 500);
  const g = await palGroup(p);
  await p.click("#sheetDone"); await wait(p, 900);
  return g;
}
async function device(b, data) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);
  return p;
}
(async () => {
  const b = await chromium.launch();
  // yesterday with a メンテナンスカロリー typed (2,400), as before; a goal and its 期限 for 目標までの見通し
  const p = await device(b, { weights: [{ id: Y, date: Y, kg: 62.4, maint: 2400, createdAt: T(Y, "07:30") }],
    settings: [PROF, { id: "weight", target: 58, updatedAt: T("2026-11-01", "09:00") }, { id: "weightBy", date: "2027-03-01", updatedAt: T("2026-11-01", "09:00") }] });

  // 1. none chosen: the field empty, 前の 2,400 kcal を入れる as before (「活動レベルを選ぶと、自動で出ます」: taken out,
  // 2026-12-17); a weight
  // typed, its 基礎代謝, the field still empty
  let s = await form(p);
  const gone = await p.evaluate(() => !document.getElementById("wtPalRow") && !document.getElementById("wtPalSet") && !document.body.innerText.includes("活動レベルを選ぶと"));
  ok(s.maint === "" && s.pal === null && gone && s.prev === "前の2,400kcalを入れる" && s.note === null && s.back === false, "1. none chosen: empty, no 「活動レベルを選ぶと、自動で出ます」, 前の 2,400 kcal を入れる as before", { s, gone });
  await p.fill("#wtInput", "62.0"); await wait(p, 200);
  s = await form(p);
  ok(s.bmr === n(bmr(62)) && s.maint === "", `1. a weight typed: 基礎代謝 ${n(bmr(62))}, メンテナンスカロリー still empty`, s);

  // 2. the gear: 設定's 活動レベル (kept); メンテナンスカロリーの計算 under 基礎代謝の計算, its choices, none picked
  await p.click("#wtSettings"); await wait(p, 900);
  await p.locator("#bodyPal").scrollIntoViewIfNeeded(); await wait(p, 300);
  let g = await palGroup(p);
  const vis = await p.evaluate(() => !!document.getElementById("bodyPal")?.getClientRects().length);
  ok(await p.evaluate(() => document.getElementById("daySheet").open) && vis, "2. the gear: 設定, its 活動レベル there (kept)", vis);
  ok(g.head === "メンテナンスカロリーの計算" && g.value === "" && JSON.stringify(g.opts) === JSON.stringify(["選ばない", "低い（×1.50）", "ふつう（×1.75）", "高い（×2.00）"])
    && g.foot === null, "2. メンテナンスカロリーの計算: 選ばない・低い・ふつう・高い, none picked, nothing under it (「選ぶと、…」 taken out, 2026-12-10)", g);

  // 3. ふつう picked: kept at once, nothing said under it (its words, 「…：…。メンテナンスカロリーは、基礎代謝 × … です。」:
  // taken out, 2026-12-06; bodypalnowords has it)
  await p.locator("#bodyPal").scrollIntoViewIfNeeded(); await p.selectOption("#bodyPal", "mid"); await wait(p, 500);
  g = await palGroup(p);
  ok((await setting(p, "activity"))?.level === "mid" && g.foot === null, "3. ふつう: kept at once, nothing said under it", { g, set: await setting(p, "activity") });
  await p.click("#sheetDone"); await wait(p, 900);

  // 4. the からだ page: 基礎代謝 × 1.75 put in, following the weight typed (nothing said under it: taken out, 2026-12-05); no 「メンテナンスカロリーより ○ kcal 少ない」 (taken out at
  // the user's call, 2026-12-23); saved marked so
  await p.fill("#wtInput", "62.0"); await wait(p, 200);
  s = await form(p);
  ok(s.maint === String(am(62, 1.75)) && s.note === null && s.back === false && s.pal === null && s.prev === null, `4. 62.0 kg: ${am(62, 1.75)} kcal put in (nothing said under it, 2026-12-05)`, s);
  await p.fill("#wtInput", "60.0"); await wait(p, 200);
  s = await form(p);
  ok(s.maint === String(am(60, 1.75)), `4. 60.0 kg: ${am(60, 1.75)} kcal, as the weight is`, s);
  await p.fill("#wtInput", "62.0");
  const BAL = /メンテナンスカロリー(より|と同じ)/, balSaid = [];
  for (const k of [9000, am(62, 1.75), 2000]) { await p.fill("#wtIntake", String(k)); await wait(p, 200); balSaid.push((await p.evaluate(() => document.body.innerText.replace(/\s+/g, ""))).match(BAL)?.[0] ?? null); }
  s = await form(p);
  ok(s.bal === null && balSaid.every((x) => x === null), "4. more than it, as much and less: no 「メンテナンスカロリーより ○ kcal 多い・少ない」, 「と同じ」 (2026-12-23)", { bal: s.bal, balSaid });
  await p.locator("#wtSubmit").click(); await wait(p, 700);
  await p.locator("#wtKcalSubmit").click(); await wait(p, 700); // (体重 and カロリー each by its own 記録する since 2026-12-07, the user's call)
  let r = await day(p, DAY);
  ok(r && r.kg === 62 && r.bmr === bmr(62) && r.maint === am(62, 1.75) && r.maintAuto === true && r.intake === 2000, "4. saved: the worked-out one, marked so", r);

  // 5. one typed (2,700): the day's own, nothing under it (「基礎代謝 × 1.75 の … kcal にする」 and its press: taken out at the
  // user's call, 2026-12-17); kept after a reload
  const r4 = r;
  await p.fill("#wtMaint", "2700"); await wait(p, 200);
  s = await form(p);
  ok(s.note === null && s.back === false, "5. typed: nothing under it (「基礎代謝 × 1.75 の … kcal にする」 gone)", s);
  await p.locator("#wtKcalSubmit").click(); await wait(p, 700);
  r = await day(p, DAY);
  ok(r && r.maint === 2700 && !("maintAuto" in r), "5. saved: 2,700, the day's own", r);
  await p.reload(); await wait(p, 1200);
  s = await form(p);
  ok(s.maint === "2700" && s.back === false && s.note === null, "5. after a reload: 2,700 kept, nothing under it", s);
  // (no press puts the worked-out one back now: the day as 4 saved it, put back by hand, for what follows)
  await p.evaluate(({ P, r4 }) => { const ws = JSON.parse(localStorage.getItem(P + "weights")); localStorage.setItem(P + "weights", JSON.stringify(ws.map((x) => (x.id === r4.id ? r4 : x)))); }, { P, r4 });
  await p.reload(); await wait(p, 1200);
  s = await form(p);
  r = await day(p, DAY);
  ok(s.maint === String(am(62, 1.75)) && s.back === false && r && r.maintAuto === true, "5. the day worked out again (put back by hand): nothing under it", { s, r });

  // 6. yesterday's typed 2,400 as it was
  await goDay(p, Y, "#sec-diet");
  s = await form(p);
  ok(s.maint === "2400" && s.back === false && s.note === null, "6. yesterday: its typed 2,400 as it was, nothing under it", s);
  await goDay(p, DAY, "#sec-diet");

  // 7. 高い: the day's put in afresh (× 2.00); 目標までの見通し's day's kcal from 基礎代謝 × 2.00, not yesterday's typed
  g = await pick(p, "high");
  s = await form(p);
  ok((await setting(p, "activity"))?.level === "high" && s.maint === String(am(62, 2)) && s.note === null, `7. 高い: ${am(62, 2)} kcal`, { s, g });
  const plan = w(await p.evaluate(() => document.getElementById("wtPlan").innerText));
  const k7 = dayKcal(Math.round(bmr(62) * 2 / 10) * 10, 62);
  ok(plan.includes(`1日の摂取カロリー${n(k7)}kcal`) && !plan.includes("kcalから"), `7. 目標までの見通し: the day's ${n(k7)} kcal from 基礎代謝 × 2.00 (not yesterday's typed)`, plan);

  // 8. 記録's からだの記録を編集: the day's worked-out one follows its weight changed there; one typed there is the day's own
  await p.goto(URL0 + "#records"); await p.reload(); await wait(p, 1200);
  await p.locator('#sumCards .sum-open[data-kind="weight"]').click(); await wait(p, 800);
  await p.locator(`#recList [data-edit="${DAY}"]`).first().click(); await wait(p, 900);
  const shown = await p.evaluate(() => document.getElementById("reMaint")?.value);
  await p.fill("#reKg", "61.0"); await p.locator("#recSave").click(); await wait(p, 900);
  r = await day(p, DAY);
  ok(shown === String(am(62, 1.75)) && r && r.kg === 61 && r.maint === am(61, 2) && r.maintAuto === true, "8. 記録: its weight changed, the worked-out one follows (× 2.00)", { shown, r });
  await p.locator(`#recList [data-edit="${DAY}"]`).first().click(); await wait(p, 900);
  await p.fill("#reMaint", "2800"); await p.locator("#recSave").click(); await wait(p, 900);
  r = await day(p, DAY);
  ok(r && r.maint === 2800 && !r.maintAuto, "8. 記録: one typed there, the day's own", r);

  // 9. 選ばない: none worked out; the days' kept as they are; 目標までの見通し from the last typed, as before
  await p.goto(URL0 + "#diet"); await p.reload(); await wait(p, 1200);
  g = await pick(p, "");
  s = await form(p);
  const plan2 = w(await p.evaluate(() => document.getElementById("wtPlan").innerText));
  ok(!(await setting(p, "activity")) && g.value === "" && s.maint === "2800" && s.note === null && s.back === false, "9. 選ばない: none worked out, the day's 2,800 kept", { s, g });
  const k9 = dayKcal(2800, 61);
  ok(plan2.includes(`1日の摂取カロリー${n(k9)}kcal`) && !plan2.includes("kcalから"), `9. 目標までの見通し: the day's ${n(k9)} kcal from the last typed, as before`, plan2);
  ok(JSON.stringify((await ls(p, "weights")).map((x) => [x.id, x.maint])) === JSON.stringify([[Y, 2400], [DAY, 2800]]), "9. the days' kept", await ls(p, "weights"));
  ok(!p.errs.length && !p.real.length, "9. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 10. つみかさね's ＋ からだを記録 (no weight today), ふつう: its メンテナンスカロリー left empty, worked out
  const q = await device(b, { settings: [PROF, { id: "activity", level: "mid", updatedAt: T("2026-11-01", "09:00") }] });
  await q.goto(URL0 + "#tsumi"); await q.reload(); await wait(q, 1200);
  await q.click("#tsumiAdd"); await wait(q, 500);
  await q.locator("#tsumiAddGroup button", { hasText: "からだを記録" }).click(); await wait(q, 900);
  await q.fill("#reKg", "63.0"); await q.locator("#recSave").click(); await wait(q, 900);
  r = await day(q, DAY);
  ok(r && r.kg === 63 && r.maint === am(63, 1.75) && r.maintAuto === true, "10. つみかさね's からだを記録: worked out", r);
  ok(!q.errs.length && !q.real.length, "10. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
