// からだ (the user's call, 2026-12-05: 「からだページのメンテナンスカロリーを入力した際の「自動：基礎代謝 × ○（活動レベル
// 「○」）」の文言を削除して」 (数字は○にしています), the words only): with a 活動レベル chosen and the メンテナンスカロリー worked out, nothing said
// under it (ふつう and 高い, 320 wide too), the 摂取カロリー right under it, no gap. The working out kept: put in, following the
// weight, saved marked so; one typed, kept as typed, nothing under it (「基礎代謝 × … の … kcal にする」: taken out, 2026-12-17); none chosen,
// nothing under it either (「活動レベルを選ぶと、自動で出ます」: taken out, 2026-12-17). 目標までの見通し's day's kcal from 基礎代謝 × … kept (its words on how: taken out,
// 2026-12-08; 設定's words on the 活動レベル chosen: taken out, 2026-12-06; bodypalnowords has it).
// No sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-05", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const PROF = { id: "body", height: 170, age: 30, sex: "m", updatedAt: T("2026-11-01", "09:00") };
const GOAL = [{ id: "weight", target: 58, updatedAt: T("2026-11-01", "09:00") }, { id: "weightBy", date: "2027-03-01", updatedAt: T("2026-11-01", "09:00") }];
const act = (level) => ({ id: "activity", level, updatedAt: T("2026-11-01", "09:00") });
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
// the からだ form: its メンテナンスカロリー, anything said of how it came, what comes right under it, and the rows kept
const form = (p) => p.evaluate(() => {
  const v = (id) => document.getElementById(id), shown = (id) => !!v(id) && !v(id).hidden && !!v(id).offsetParent, t = (id) => v(id).innerText.replace(/\s+/g, "");
  const f = ["wtForm", "wtKcalForm"].map((id) => v(id).innerText).join("").replace(/\s+/g, ""); // (カロリー's own card since 2026-12-07)
  let x = v("wtMaint").closest(".ffield").nextElementSibling;
  while (x && !x.getClientRects().length) x = x.nextElementSibling;
  return { maint: v("wtMaint").value, note: !!v("wtMaintAutoNote"), said: ["自動：", "（活動レベル「"].filter((s) => f.includes(s)),
    under: x ? (x.getAttribute("for") || x.id || x.className) : null,
    back: !!v("wtMaintAutoRow") || !!v("wtMaintAuto") || /kcalにする/.test(f), pal: shown("wtPalRow") ? t("wtPalSet") : null };
});
const none = (s) => !s.note && !s.said.length;
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
async function device(b, settings, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings }, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);
  return p;
}
(async () => {
  const b = await chromium.launch();

  // 1. ふつう chosen, a weight typed: the worked-out one put in, nothing said under it, the 摂取カロリー right under it
  const p = await device(b, [PROF, act("mid"), ...GOAL]);
  await p.fill("#wtInput", "62.0"); await wait(p, 300);
  let s = await form(p);
  ok(s.maint === String(am(62, 1.75)) && none(s) && s.under === "wtIntake" && s.back === false && s.pal === null, `1. ふつう, 62.0 kg: ${am(62, 1.75)} kcal put in, nothing said under it, 摂取カロリー right under it`, s);
  await p.fill("#wtInput", "60.0"); await wait(p, 300);
  s = await form(p);
  ok(s.maint === String(am(60, 1.75)) && none(s), `1. 60.0 kg: ${am(60, 1.75)} kcal, as the weight is; nothing said`, s);
  await p.fill("#wtInput", "62.0"); await wait(p, 300);
  await p.locator("#wtSubmit").click(); await wait(p, 800);
  await p.locator("#wtKcalSubmit").click(); await wait(p, 800); // (体重 and カロリー each by its own 記録する since 2026-12-07, the user's call)
  let r = await day(p, DAY);
  ok(r && r.kg === 62 && r.maint === am(62, 1.75) && r.maintAuto === true, "1. saved: the worked-out one, marked so", r);

  // 2. one typed: kept as typed, nothing said, nothing under it (「基礎代謝 × 1.75 の … kcal にする」 and its press: taken out,
  // 2026-12-17, the user's call)
  await p.fill("#wtMaint", "2700"); await wait(p, 300);
  s = await form(p);
  ok(s.maint === "2700" && none(s) && s.back === false && s.under === "wtIntake", "2. typed: kept, nothing under it (「基礎代謝 × 1.75 の … kcal にする」 gone)", s);
  await p.reload(); await wait(p, 1200); // (the typed one left unrecorded: the day's worked-out one again)
  s = await form(p);
  ok(s.maint === String(am(62, 1.75)) && none(s) && s.back === false, "2. unrecorded, reloaded: the day's worked-out one, nothing under it", s);

  // 3. 目標までの見通し's day's kcal from 基礎代謝 × 1.75 kept; 設定, nothing under the 活動レベル chosen (its words: taken
  // out, 2026-12-06; bodypalnowords has it)
  const plan = w(await p.evaluate(() => document.getElementById("wtPlan").innerText));
  const k3 = dayKcal(Math.round(bmr(62) * 1.75 / 10) * 10, 62);
  ok(plan.includes(`1日の摂取カロリー${n(k3)}kcal`) && !plan.includes("kcalから"), `3. 目標までの見通し: the day's ${n(k3)} kcal from 基礎代謝 × 1.75`, plan);
  await p.click("#wtSettings"); await wait(p, 900);
  const foot = await p.evaluate(() => ((x) => (x.hidden || !x.getClientRects().length ? null : x.innerText.replace(/\s+/g, "")))(document.getElementById("bodyPalFoot")));
  ok(foot === null, "3. 設定: nothing under the 活動レベル chosen (its words taken out, 2026-12-06)", foot);

  // 4. 高い: × 2.00 put in, nothing said
  await p.locator("#bodyPal").scrollIntoViewIfNeeded(); await p.selectOption("#bodyPal", "high"); await wait(p, 500);
  await p.click("#sheetDone"); await wait(p, 900);
  s = await form(p);
  ok(s.maint === String(am(62, 2)) && none(s) && s.under === "wtIntake" && s.back === false, `4. 高い: ${am(62, 2)} kcal, nothing said under it`, s);
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 5. none chosen: nothing worked out, nothing said, nothing under it (「活動レベルを選ぶと、自動で出ます」: taken out, 2026-12-17)
  const q = await device(b, [PROF]);
  await q.fill("#wtInput", "62.0"); await wait(q, 300);
  s = await form(q);
  const gone = await q.evaluate(() => !document.getElementById("wtPalRow") && !document.getElementById("wtPalSet") && !document.body.innerText.includes("活動レベルを選ぶと"));
  ok(s.maint === "" && none(s) && s.pal === null && s.under === "wtIntake" && gone, "5. none chosen: nothing under it (「活動レベルを選ぶと、自動で出ます」 gone)", { s, gone });
  ok(!q.errs.length && !q.real.length, "5. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  // 6. 320 wide, ふつう: put in, nothing said, no sideways scroll
  const z = await device(b, [PROF, act("mid")], { viewport: { width: 320, height: 700 } });
  await z.fill("#wtInput", "62.0"); await wait(z, 300);
  s = await form(z);
  ok(s.maint === String(am(62, 1.75)) && none(s) && s.under === "wtIntake" && (await side(z)) <= 0, "6. 320 wide: put in, nothing said, no sideways scroll", { s, side: await side(z) });
  ok(!z.errs.length && !z.real.length, "6. no page errors, the real notification server never asked", { errs: z.errs, real: z.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
