// からだ (the user's call, 2026-12-07: 「体重＋体脂肪率と基礎代謝＋メンテナンスカロリー＋摂取カロリーをそれぞれ分けて記録で
// きるようにして」): the からだ page's record in two cards, each with its fields and its own 記録する (この日の記録を削除 in
// each: taken out at the user's call, 2026-12-17, tools/REMOVED.md; 記録's からだの記録を編集 keeps its own):
// 体重's (体重, 体脂肪率, サイズ) and カロリー's (基礎代謝, メンテナンスカロリー, 摂取カロリー). Either recorded alone, the
// day's other part kept as it is; what is typed in the other card and not yet recorded stays. Deleted from 記録's
// からだの記録を編集 (kept), the day as it was in 最近削除した項目 (put back from there); a day with its カロリー alone deleted
// there, its words with no 0.0 kg. Such a day on the page: 体重 empty, no 0.0 kg. Its からだの記録を編集 (つみかさね's きょうの記録):
// saved with no weight, the メンテナンスカロリー still wanted; a weight put in, one record. 320 wide: the two cards, no
// sideways scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { URL0, P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-07", Y = "2026-12-05", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const PROF = { id: "body", height: 170, age: 30, sex: "m", updatedAt: T("2026-11-01", "09:00") };
// 基礎代謝 as the app works it out (国立健康・栄養研究所の式, 170 cm, 30 歳, 男性)
const bmr = (kg) => Math.round((0.1238 + 0.0481 * kg + 0.0234 * 170 - 0.0138 * 30 - 0.5473) * 1000 / 4.186);
// a weight two days before (きょうの記録 shows 体重 for it)
const ONE = { id: Y, date: Y, kg: 62.4, createdAt: T(Y, "07:30") };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const day = async (p, d) => (await ls(p, "weights")).find((r) => r.id === d) || null;
const trash = async (p, d) => (await ls(p, "deleted")).filter((t) => t.store === "weights" && t.rid === d && t.data);
const toast = (p) => p.evaluate(() => [...document.querySelectorAll(".toast.show, .show[role=status]")].map((x) => x.innerText.replace(/\s+/g, " ")).join(" / "));
// the two cards: which fields each holds, its 記録する (and whether inside it), any この日の記録を削除 in it (none now), what it says,
// its values, where it sits; sideways scroll
const cards = (p) => p.evaluate(() => {
  const v = (id) => document.getElementById(id), shown = (e) => !!e && !e.hidden && !!e.offsetParent;
  const IDS = ["wtInput", "wtFat", "wtSizeOpen", "wtBmrLabel", "wtMaint", "wtIntake"];
  const box = (e) => { const r = e.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right) }; };
  const w = v("wtForm"), k = v("wtKcalForm");
  return {
    w: { has: IDS.filter((id) => w.contains(v(id))), btn: v("wtSubmit").textContent.trim(), inside: w.contains(v("wtSubmit")), del: !!v("wtDelete") || [...w.querySelectorAll("button")].some((x) => x.textContent.includes("この日の記録を削除")), said: v("wtState").textContent.trim(),
      kg: v("wtInput").value, fat: v("wtFat").value, box: box(w), btnBox: box(v("wtSubmit")) },
    k: { has: IDS.filter((id) => k.contains(v(id))), btn: v("wtKcalSubmit").textContent.trim(), inside: k.contains(v("wtKcalSubmit")), del: !!v("wtKcalDelete") || [...k.querySelectorAll("button")].some((x) => x.textContent.includes("この日の記録を削除")), said: v("wtKcalState").textContent.trim(),
      maint: v("wtMaint").value, intake: v("wtIntake").value, bmr: v("wtBmr").hidden ? null : v("wtBmr").textContent.trim(), box: box(k), btnBox: box(v("wtKcalSubmit")) },
    side: document.documentElement.scrollWidth - innerWidth, vw: innerWidth };
});
const zero = (p) => p.evaluate(() => /(^|[^\d.])0\.0 ?kg/.test(document.body.innerText));
// この日の記録を削除, pressed twice (asked again, then done)
async function del(p, id) { await p.locator("#" + id).click(); await wait(p, 300); await p.locator("#" + id).click(); await wait(p, 900); }
async function device(b, data, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);
  return p;
}
async function diet(p) { await p.goto(URL0 + "#diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200); }
// 最近削除した項目: the からだ rows' words
async function trashRows(p) {
  await p.goto(URL0 + "#records"); await p.reload(); await wait(p, 1200);
  await p.click("#recSettings"); await wait(p, 900); await p.click("#trashBtn"); // (最近削除した項目: in バックアップと記録の設定, 2026-12-16) await wait(p, 800);
  return p.evaluate(() => [...document.querySelectorAll('#trashList li[data-key^="weights/"]')].map((li) => ({ key: li.dataset.key, text: li.querySelector(".text").textContent.trim() })));
}

(async () => {
  const b = await chromium.launch();

  // 1. two cards: 体重's (体重, 体脂肪率, サイズ) and カロリー's (基礎代謝, メンテナンスカロリー, 摂取カロリー) below it, each with
  // its own 記録する; no この日の記録を削除
  const p = await device(b, { weights: [ONE], settings: [PROF] });
  let s = await cards(p);
  ok(JSON.stringify(s.w.has) === JSON.stringify(["wtInput", "wtFat", "wtSizeOpen"]) && JSON.stringify(s.k.has) === JSON.stringify(["wtBmrLabel", "wtMaint", "wtIntake"]),
    "1. 体重's card: 体重・体脂肪率・サイズ; カロリー's: 基礎代謝・メンテナンスカロリー・摂取カロリー", { w: s.w.has, k: s.k.has });
  ok(s.w.inside && s.k.inside && s.w.btn === "記録する" && s.k.btn === "記録する" && !s.w.del && !s.k.del, "1. each its own 記録する; no この日の記録を削除 yet", { w: s.w, k: s.k });
  ok(s.k.box.t >= s.w.box.b && s.w.btnBox.b <= s.w.box.b && s.k.btnBox.t >= s.k.box.t, "1. カロリー's card below 体重's, each 記録する in its own", { w: s.w.box, k: s.k.box });

  // 2. 体重 alone: an 摂取カロリー typed in カロリー's card first (not recorded); 62.0 kg and 18.5 % recorded by 体重's
  // 記録する: the weight's part alone; the 摂取カロリー typed still there
  await p.fill("#wtIntake", "1900"); await wait(p, 200);
  await p.fill("#wtInput", "62.0"); await p.fill("#wtFat", "18.5"); await wait(p, 200);
  await p.locator("#wtSubmit").click(); await wait(p, 900);
  let r = await day(p, DAY);
  s = await cards(p);
  ok(r && r.kg === 62 && r.fat === 18.5 && r.bmr === bmr(62) && !("maint" in r) && !("intake" in r), "2. 体重's 記録する: 62.0 kg and 18.5 % alone", r);
  ok(s.w.said === "" && s.w.btn === "更新する" && !s.w.del && s.k.said === "" && s.k.btn === "記録する" && !s.k.del, "2. 体重's card 更新する (its 「記録しました」 taken out, 2026-12-22); カロリー's still 記録する", { w: s.w, k: s.k });
  ok(s.k.intake === "1900" && s.k.bmr === String(bmr(62).toLocaleString("en-US")), "2. the 摂取カロリー typed still there; 基礎代謝 from the weight", s.k);

  // 3. カロリー recorded: 2,300 kcal and the 1,900 typed; the weight's part kept
  await p.fill("#wtMaint", "2300"); await wait(p, 200);
  await p.locator("#wtKcalSubmit").click(); await wait(p, 900);
  r = await day(p, DAY);
  s = await cards(p);
  ok(r && r.kg === 62 && r.fat === 18.5 && r.maint === 2300 && r.intake === 1900, "3. カロリー's 記録する: 2,300 and 1,900 kcal, the weight kept", r);
  ok(s.k.said === "" && s.k.btn === "更新する" && !s.k.del && !s.w.del && s.w.kg === "62.0" && s.w.fat === "18.5" && s.w.btn === "更新する", "3. カロリー's card 更新する (its 「記録しました」 taken out too, 2026-12-25); 体重's as it was", { w: s.w, k: s.k });

  // 4. the other way: 63.0 typed in 体重's card (not recorded), the 摂取カロリー 2,000 recorded: the weight 62.0 still the
  // day's, the 63.0 typed still there; reloaded, the day's own
  await p.fill("#wtInput", "63.0"); await wait(p, 200);
  await p.fill("#wtIntake", "2000"); await wait(p, 200);
  await p.locator("#wtKcalSubmit").click(); await wait(p, 900);
  r = await day(p, DAY);
  s = await cards(p);
  ok(r && r.kg === 62 && r.intake === 2000 && r.maint === 2300 && s.w.kg === "63.0", "4. 2,000 recorded: the weight 62.0 kept, the 63.0 typed still there", { r, kg: s.w.kg });
  await p.reload(); await wait(p, 1200);
  s = await cards(p);
  ok(s.w.kg === "62.0" && s.k.intake === "2000" && s.k.maint === "2300", "4. reloaded: the day's own", { w: s.w.kg, k: [s.k.maint, s.k.intake] });

  // 5. both parts recorded: neither card has この日の記録を削除 (taken out at the user's call, 2026-12-17, tools/REMOVED.md);
  // the day kept as it was
  s = await cards(p);
  r = await day(p, DAY);
  const gone5 = await p.evaluate(() => !document.getElementById("wtDelete") && !document.getElementById("wtKcalDelete") && ![...document.querySelectorAll("#wtForm, #wtKcalForm")].some((f) => f.innerText.includes("この日の記録を削除") || f.innerText.includes("もう一度押すと削除します")));
  ok(!s.w.del && !s.k.del && gone5 && s.w.btn === "更新する" && s.k.btn === "更新する", "5. both recorded: no この日の記録を削除 in either card, each 更新する", { w: s.w, k: s.k, gone5 });
  ok(r && r.kg === 62 && r.fat === 18.5 && r.maint === 2300 && r.intake === 2000, "5. the day kept as it was", r);

  // 6. kept: 記録's からだの記録を編集 and its この日の記録を削除, pressed twice: the day goes (said so), as it was in 最近削除した
  // 項目, its row 62.0 kg; 戻す: back
  await p.goto(URL0 + "#records"); await p.reload(); await wait(p, 1200);
  await p.locator('#sumCards .sum-open[data-kind="weight"]').click(); await wait(p, 800);
  await p.locator(`#recList [data-edit="${DAY}"]`).first().click(); await wait(p, 900);
  const recDel = await p.evaluate(() => document.getElementById("recDelete")?.textContent.trim());
  await del(p, "recDelete");
  ok(recDel === "この日の記録を削除" && !(await day(p, DAY)) && (await toast(p)).includes("からだの記録を削除しました"), "6. 記録's この日の記録を削除 (kept): the day gone, said so", { recDel, said: await toast(p) });
  let t = await trash(p, DAY);
  ok(t.length === 1 && t[0].data.kg === 62 && t[0].data.maint === 2300 && t[0].data.intake === 2000, "6. 最近削除した項目: the day as it was", t.map((x) => x.data));
  let rows = await trashRows(p);
  ok(rows.length === 1 && rows[0].text.includes("62.0 kg"), "6. its row: 62.0 kg", rows);
  await p.locator('#trashList li[data-key^="weights/"] button', { hasText: "戻す" }).first().click(); await wait(p, 900);
  r = await day(p, DAY);
  ok(r && r.kg === 62 && r.maint === 2300 && r.intake === 2000, "6. 戻す: the day back", r);
  ok(!p.errs.length && !p.real.length, "6. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 7. a day with its カロリー alone: no この日の記録を削除 on the page; deleted from つみかさね's きょうの記録 (からだの記録を編集's,
  // kept): the day goes; in 最近削除した項目 its words with no kg
  const KC = { id: DAY, date: DAY, maint: 2300, intake: 1900, createdAt: T(DAY, "08:00") };
  const c = await device(b, { weights: [ONE, KC], settings: [PROF] });
  s = await cards(c);
  ok(s.w.kg === "" && s.k.maint === "2300" && !s.w.del && !s.k.del && !(await zero(c)), "7. カロリー alone: no この日の記録を削除 in either card, no 0.0 kg", { w: s.w, k: s.k });
  await c.goto(URL0 + "#tsumi"); await c.reload(); await wait(c, 1200); await c.locator('.h3-rec[data-k="weight"]').click(); await wait(c, 800);
  await del(c, "recDelete");
  ok(!(await day(c, DAY)), "7. the day gone", await day(c, DAY));
  rows = await trashRows(c);
  const lone = rows.find((x) => !x.text.includes("kg"));
  ok(!!lone && lone.text.includes("メンテナンスカロリー 2,300 kcal") && lone.text.includes("摂取カロリー 1,900 kcal") && !rows.some((x) => /(^|[^\d.])0\.0 ?kg/.test(x.text)), "7. 最近削除した項目: メンテナンスカロリー 2,300 kcal・摂取カロリー 1,900 kcal, no 0.0 kg", rows);
  ok(!c.errs.length && !c.real.length, "7. no page errors, the real notification server never asked", { errs: c.errs, real: c.real });

  // 8. a day with its カロリー alone, opened from つみかさね's きょうの記録 (からだの記録を編集): 体重 empty, not wanted; saved so,
  // kept so; emptied of its メンテナンスカロリー too, not saved; a weight put in: one record, the カロリー with it
  const q = await device(b, { weights: [ONE, KC], settings: [PROF] });
  s = await cards(q);
  ok(s.w.kg === "" && s.w.btn === "記録する" && s.k.maint === "2300" && s.k.intake === "1900" && s.k.btn === "更新する" && !(await zero(q)), "8. the page: 体重 empty, the カロリー shown, no 0.0 kg", { w: s.w, k: s.k });
  const open = async () => { await q.goto(URL0 + "#tsumi"); await q.reload(); await wait(q, 1200); await q.locator('.h3-rec[data-k="weight"]').click(); await wait(q, 800); };
  const sheet = () => q.evaluate(() => ({ open: !!document.getElementById("daySheet")?.open, title: document.getElementById("sheetTitle")?.textContent.trim(), name: document.getElementById("sheetTitle")?.getAttribute("aria-label"), kg: document.getElementById("reKg")?.value,
    need: document.getElementById("reKg")?.required, maint: document.getElementById("reMaint")?.value, intake: document.getElementById("reIntake")?.value }));
  await open();
  let sh = await sheet();
  ok(sh.title === "" && sh.name === "からだの記録を編集" && sh.kg === "" && sh.need === false && sh.maint === "2300" && sh.intake === "1900", "8. からだの記録を編集: 体重 empty and not wanted, the カロリー there", sh);
  await q.locator("#recSave").click(); await wait(q, 900);
  r = await day(q, DAY);
  ok(r && !("kg" in r) && r.maint === 2300 && r.intake === 1900, "8. saved as it is: the カロリー alone, kept", r);
  await open();
  await q.fill("#reMaint", ""); await q.locator("#recSave").click(); await wait(q, 700);
  sh = await sheet();
  r = await day(q, DAY);
  ok(sh.open && r && r.maint === 2300, "8. no weight, emptied of its メンテナンスカロリー: not saved", { sh, r });
  await q.fill("#reMaint", "2300"); await q.fill("#reKg", "61.5"); await q.locator("#recSave").click(); await wait(q, 900);
  r = await day(q, DAY);
  ok(r && r.kg === 61.5 && r.bmr === bmr(61.5) && r.maint === 2300 && r.intake === 1900 && r.createdAt > KC.createdAt, "8. a weight put in: one record, the カロリー with it (its weight first written now)", r);
  await diet(q);
  s = await cards(q);
  ok(s.w.kg === "61.5" && s.w.btn === "更新する" && s.k.maint === "2300" && s.k.intake === "1900", "8. the page: both", { w: s.w, k: s.k });
  ok(!q.errs.length && !q.real.length, "8. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  // 9. 320 wide: the two cards, each 記録する inside the screen; no sideways scroll
  const z = await device(b, { weights: [ONE], settings: [PROF] }, { viewport: { width: 320, height: 700 } });
  s = await cards(z);
  ok(s.side <= 0 && s.k.box.t >= s.w.box.b && s.w.btnBox.r <= s.vw && s.k.btnBox.r <= s.vw && s.w.box.l >= 0 && s.k.box.l >= 0, "9. 320 wide: the two cards, no sideways scroll", { side: s.side, w: s.w.box, k: s.k.box });
  await z.fill("#wtMaint", "2200"); await z.locator("#wtKcalSubmit").click(); await wait(z, 900);
  r = await day(z, DAY);
  ok(r && !("kg" in r) && r.maint === 2200 && (await cards(z)).side <= 0, "9. 320 wide: カロリー's recorded alone, no sideways scroll", r);
  ok(!z.errs.length && !z.real.length, "9. no page errors, the real notification server never asked", { errs: z.errs, real: z.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
