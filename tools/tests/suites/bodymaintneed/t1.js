// からだ (the user's call, 2026-12-05: 「からだページのメンテナンスカロリーを任意じゃなく強制にして」, asked twice): the からだ
// page's メンテナンスカロリー wanted, as the weight is: no 任意 by it, the field required. A weight with none is not saved (the
// browser asks for it, the field focused, 記録する shaking its head; asked past the browser, 「メンテナンスカロリーを入力して
// ください」), nor a day kept emptied of it. Saved as ever with one typed, with 「前の … kcal を入れる」, or worked out from
// the 活動レベル (nothing more to type). Kept: 体脂肪率 and 摂取カロリー 任意; 記録's からだの記録を編集 (the sheet つみかさね's
// ＋「からだを記録」 opens too), its メンテナンスカロリー 任意, saved emptied. 320 wide, no sideways scroll; no errors; the real
// notification server never asked. Since 2026-12-07 (the user's call: 「体重＋体脂肪率と基礎代謝＋メンテナンスカロリー＋摂取カロリー
// をそれぞれ分けて記録できるようにして」) the メンテナンスカロリー is wanted in カロリー's own card, by its own 記録する: there
// none typed is not saved; 体重's card records the weight without it
const { chromium } = require("playwright");
const { URL0, P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-05", Y1 = "2026-12-03", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const PROF = { id: "body", height: 170, age: 30, sex: "m", updatedAt: T("2026-11-01", "09:00") };
const act = (level) => ({ id: "activity", level, updatedAt: T("2026-11-01", "09:00") });
// 基礎代謝 as the app works it out (国立健康・栄養研究所の式, 170 cm, 30 歳, 男性) and the メンテナンスカロリー with a 活動レベル
const bmr = (kg) => Math.round((0.1238 + 0.0481 * kg + 0.0234 * 170 - 0.0138 * 30 - 0.5473) * 1000 / 4.186);
const am = (kg, f) => Math.round(bmr(kg) * f);
// a day before with its メンテナンスカロリー typed (for 「前の … kcal を入れる」)
const ONE = { id: Y1, date: Y1, kg: 62.4, maint: 2300, createdAt: T(Y1, "07:30") };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const day = async (p, d) => (await ls(p, "weights")).find((r) => r.id === d) || null;
// the からだ forms: the メンテナンスカロリー's label, whether wanted and missing, its value; 体重's wanted; 体脂肪率's and
// 摂取カロリー's labels; what is focused; what カロリー's card says, and 体重's; 「前の … kcal を入れる」 (shown)
const form = (p) => p.evaluate(() => {
  const v = (id) => document.getElementById(id), lab = (id) => document.querySelector(`label[for="${id}"]`).innerText.replace(/\s+/g, "");
  const m = v("wtMaint"), fill = v("wtMaintFillRow");
  return { label: lab("wtMaint"), need: m.required, missing: m.validity.valueMissing, maint: m.value, kgNeed: v("wtInput").required,
    fat: lab("wtFat"), intake: lab("wtIntake"), focus: document.activeElement?.id || null, said: v("wtKcalState").textContent.trim(), kgSaid: v("wtState").textContent.trim(),
    fill: !fill.hidden && fill.offsetParent ? v("wtMaintFill").innerText.replace(/\s+/g, "") : null };
});
// カロリー's 記録する shaking its head (the motion asked for: window.__moForce)
const shook = (p) => p.evaluate(() => document.getElementById("wtKcalSubmit").getAnimations().some((a) => JSON.stringify(a.effect.getKeyframes()).includes("translateX")));
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
async function device(b, data, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; window.__moForce = true; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);
  return p;
}
(async () => {
  const b = await chromium.launch();

  // 1. the form: メンテナンスカロリー without 任意, wanted as 体重 is; 体脂肪率 and 摂取カロリー 任意 as before
  const p = await device(b, { weights: [ONE], settings: [PROF] });
  let s = await form(p);
  ok(s.label === "メンテナンスカロリー" && s.need && s.kgNeed && s.maint === "", "1. メンテナンスカロリー: no 任意, wanted (as 体重 is), empty", s);
  ok(s.fat === "体脂肪率任意" && s.intake === "摂取カロリー任意", "1. 体脂肪率 and 摂取カロリー: 任意, as before", s);

  // 2. カロリー's 記録する, an 摂取カロリー and no メンテナンスカロリー: not saved; the browser asks for it, the field focused,
  // 記録する shaking its head
  await p.fill("#wtIntake", "1800"); await wait(p, 200);
  await p.locator("#wtKcalSubmit").click(); await wait(p, 150);
  const shake = await shook(p);
  await wait(p, 600);
  s = await form(p);
  ok(!(await day(p, DAY)) && s.missing && s.focus === "wtMaint" && s.said !== "記録しました", "2. none: not saved, asked for, the field focused", s);
  ok(shake, "2. 記録する shakes its head", shake);

  // 3. asked past the browser: 「メンテナンスカロリーを入力してください」, the field focused, not saved
  await p.evaluate(() => { document.getElementById("wtKcalForm").noValidate = true; });
  await p.locator("#wtKcalSubmit").click(); await wait(p, 400);
  s = await form(p);
  ok(!(await day(p, DAY)) && s.said === "メンテナンスカロリーを入力してください" && s.focus === "wtMaint", "3. past the browser: 「メンテナンスカロリーを入力してください」, not saved", s);
  await p.evaluate(() => { document.getElementById("wtKcalForm").noValidate = false; });

  // 4. 「前の 2,300 kcal を入れる」: put in, saved as the day's own (the day's カロリー alone: no weight recorded yet)
  ok(s.fill === "前の2,300kcalを入れる", "4. 「前の 2,300 kcal を入れる」 there", s.fill);
  await p.click("#wtMaintFill"); await wait(p, 200);
  s = await form(p);
  ok(s.maint === "2300" && !s.missing, "4. pressed: 2300 put in", s);
  await p.locator("#wtKcalSubmit").click(); await wait(p, 900);
  let r = await day(p, DAY);
  s = await form(p);
  ok(r && !("kg" in r) && r.maint === 2300 && r.intake === 1800 && !("maintAuto" in r) && s.said === "記録しました", "4. saved: 2,300 kcal, 摂取 1,800 kcal", { r, said: s.said });

  // 5. the day kept, emptied of it: not saved (the day as it was); one typed (2,450): saved
  const was = r;
  await wait(p, 1200);
  await p.fill("#wtMaint", ""); await wait(p, 200);
  await p.locator("#wtKcalSubmit").click(); await wait(p, 700);
  s = await form(p);
  ok(J(await day(p, DAY)) === J(was) && s.missing && s.focus === "wtMaint", "5. emptied: not saved, the day as it was", { r: await day(p, DAY), s });
  await p.fill("#wtMaint", "2450"); await wait(p, 200);
  await p.locator("#wtKcalSubmit").click(); await wait(p, 900);
  r = await day(p, DAY);
  ok(r && !("kg" in r) && r.maint === 2450 && r.intake === 1800 && !("maintAuto" in r) && (await form(p)).said === "記録しました", "5. typed 2,450: saved", r);
  // 体重's card: 62.0 recorded on its own, nothing asked of the メンテナンスカロリー there; the day's カロリー kept
  await p.fill("#wtInput", "62.0"); await wait(p, 200);
  await p.locator("#wtSubmit").click(); await wait(p, 900);
  r = await day(p, DAY);
  ok(r && r.kg === 62 && r.maint === 2450 && r.intake === 1800 && (await form(p)).kgSaid === "記録しました", "5. 体重's card: 62.0 kg recorded, the カロリー kept", r);
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 6. 記録's からだの記録を編集 (つみかさね's ＋「からだを記録」 opens it too): its メンテナンスカロリー 任意, not wanted; emptied,
  // saved without it
  await p.goto(URL0 + "#records"); await p.reload(); await wait(p, 1200);
  await p.locator('#sumCards .sum-open[data-kind="weight"]').click(); await wait(p, 800);
  await p.locator(`#recList [data-edit="${Y1}"]`).first().click(); await wait(p, 900);
  const sheet = await p.evaluate(() => ({ title: document.getElementById("sheetTitle")?.textContent.trim(), name: document.getElementById("sheetTitle")?.getAttribute("aria-label"), label: document.querySelector('label[for="reMaint"]')?.innerText.replace(/\s+/g, ""),
    need: document.getElementById("reMaint")?.required, maint: document.getElementById("reMaint")?.value }));
  ok(sheet.title === "" && sheet.name === "からだの記録を編集" && sheet.label === "メンテナンスカロリー任意" && sheet.need === false && sheet.maint === "2300", "6. 記録's からだの記録を編集: メンテナンスカロリー 任意, as before", sheet);
  await p.fill("#reMaint", ""); await p.locator("#recSave").click(); await wait(p, 900);
  r = await day(p, Y1);
  ok(r && r.kg === 62.4 && !("maint" in r), "6. emptied there: saved without it, as before", r);
  ok(!p.errs.length && !p.real.length, "6. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 7. a 活動レベル chosen (ふつう): worked out, put in; 体重's card records the weight alone; カロリー's then, with nothing
  // more typed, the worked-out one
  const q = await device(b, { settings: [PROF, act("mid")] });
  await q.fill("#wtInput", "62.0"); await wait(q, 300);
  s = await form(q);
  ok(s.maint === String(am(62, 1.75)) && !s.missing, `7. ふつう: ${am(62, 1.75)} kcal put in`, s);
  await q.locator("#wtSubmit").click(); await wait(q, 900);
  r = await day(q, DAY);
  ok(r && r.kg === 62 && !("maint" in r) && (await form(q)).kgSaid === "記録しました", "7. 体重's card: the weight alone", r);
  await q.locator("#wtKcalSubmit").click(); await wait(q, 900);
  r = await day(q, DAY);
  ok(r && r.kg === 62 && r.maint === am(62, 1.75) && r.maintAuto === true && (await form(q)).said === "記録しました", "7. カロリー's, nothing more typed: the worked-out one", r);
  ok(!q.errs.length && !q.real.length, "7. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  // 8. 320 wide: no 任意, カロリー's not saved without it, no sideways scroll; 体重's saved without it
  const z = await device(b, { settings: [PROF] }, { viewport: { width: 320, height: 700 } });
  await z.fill("#wtInput", "62.0"); await wait(z, 200);
  await z.locator("#wtKcalSubmit").click(); await wait(z, 700);
  s = await form(z);
  ok(s.label === "メンテナンスカロリー" && !(await day(z, DAY)) && s.missing && s.focus === "wtMaint" && (await side(z)) <= 0, "8. 320 wide: no 任意, カロリー's not saved without it, no sideways scroll", { s, side: await side(z) });
  await z.locator("#wtSubmit").click(); await wait(z, 900);
  r = await day(z, DAY);
  ok(r && r.kg === 62 && !("maint" in r), "8. 320 wide: 体重's saved without it", r);
  ok(!z.errs.length && !z.real.length, "8. no page errors, the real notification server never asked", { errs: z.errs, real: z.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
