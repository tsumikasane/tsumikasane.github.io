// からだ (the user's call, 2026-12-06: 「からだページの設定のメンテナンスカロリーの計算の下にある「○：…。メンテナンスカロリー
// は、基礎代謝 × ○ です。」の文言を削除して」 (活動レベルと数字は○にしています), the words only): 設定's メンテナンスカロリーの計算
// with a 活動レベル chosen (低い, ふつう, 高い; there at the start or picked; after a reload; 320 wide too): nothing under it (no
// words on the one chosen, no 「メンテナンスカロリーは、」, no 「基礎代謝 × … です。」), nothing next on show (からだの記録 after it
// taken out at the user's call, 2026-12-08: the settings end there). Kept: its
// choices, kept at once; the からだ page's メンテナンスカロリー worked out with it, following the weight; 目標までの見通し's
// day's kcal from it (its words on how, taken out 2026-12-08). None chosen (選ばない picked too): nothing under it either, its
// words 「選ぶと、からだのページのメンテナンスカロリーを、基礎代謝 × 活動レベルで自動で出します。」 taken out at the user's call,
// 2026-12-10 (the line hidden, no gap). No sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-06", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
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
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id) || null;
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const OPTS = ["選ばない", "低い（×1.50）", "ふつう（×1.75）", "高い（×2.00）"];
const NONE_WORDS = "選ぶと、からだのページのメンテナンスカロリーを、基礎代謝×活動レベルで自動で出します。";
// what was said under it with one chosen: 「メンテナンスカロリーは、」 and each 活動レベル's words (「基礎代謝 × … です。」 below)
const SAID = ["メンテナンスカロリーは、", "座っていることが多い", "座り仕事が中心で", "立ち仕事や移動が多い"];
// 設定's メンテナンスカロリーの計算: its head, the 活動レベル picked, its choices, the words under it (null when not on show) and
// what it holds, what is next on show after the form, and what of those words the open sheet says
const palGroup = (p) => p.evaluate(({ SAID, NONE }) => {
  const f = document.getElementById("bodyPalForm"), s = document.getElementById("bodyPal"), foot = document.getElementById("bodyPalFoot");
  const shown = (x) => !!x && !x.hidden && x.getClientRects().length > 0;
  let x = f.nextElementSibling;
  while (x && !shown(x)) x = x.nextElementSibling;
  const all = (document.getElementById("daySheet")?.innerText || "").replace(/\s+/g, "");
  return { open: !!document.getElementById("daySheet")?.open, head: f.previousElementSibling?.textContent.trim(), value: s.value,
    opts: [...s.options].map((o) => o.textContent), foot: shown(foot) ? foot.innerText.replace(/\s+/g, "") : null, kids: foot.childNodes.length,
    next: x ? (x.id || x.textContent.trim()) : null, none: all.includes(NONE),
    said: SAID.filter((w) => all.includes(w)).concat(/基礎代謝×\d+\.\d+です/.test(all) ? ["基礎代謝×…です"] : []) };
}, { SAID, NONE: NONE_WORDS });
// nothing under it, nothing next, none of the words (「選ぶと、…自動で出します。」 too: taken out, 2026-12-10)
const quiet = (g) => g.foot === null && g.kids === 0 && g.next === null && !g.said.length && !g.none;
async function openSet(p) {
  await p.click("#wtSettings"); await wait(p, 900);
  await p.locator("#bodyPal").scrollIntoViewIfNeeded(); await wait(p, 200);
}
async function choose(p, level) { await p.selectOption("#bodyPal", level); await wait(p, 500); return palGroup(p); }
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

  // 1. ふつう there at the start: 設定's メンテナンスカロリーの計算 as before, ふつう picked; nothing under it
  const p = await device(b, [PROF, act("mid"), ...GOAL]);
  await openSet(p);
  let g = await palGroup(p);
  ok(g.open && g.head === "メンテナンスカロリーの計算" && g.value === "mid" && JSON.stringify(g.opts) === JSON.stringify(OPTS), "1. メンテナンスカロリーの計算: 選ばない・低い・ふつう・高い, ふつう picked", g);
  ok(quiet(g), "1. ふつう: nothing under it (no words on it, no 「メンテナンスカロリーは、基礎代謝 × 1.75 です。」), nothing next (からだの記録 taken out, 2026-12-08)", g);

  // 2. 低い and 高い picked: kept at once, nothing under either
  g = await choose(p, "low");
  ok((await setting(p, "activity"))?.level === "low" && quiet(g), "2. 低い: kept at once, nothing under it", { g, set: await setting(p, "activity") });
  g = await choose(p, "high");
  ok((await setting(p, "activity"))?.level === "high" && quiet(g), "2. 高い: kept at once, nothing under it", { g, set: await setting(p, "activity") });

  // 3. 選ばない: the setting gone, nothing under it either (「選ぶと、…自動で出します。」 taken out, 2026-12-10), nothing next;
  // ふつう again: nothing under it again
  g = await choose(p, "");
  ok((await setting(p, "activity")) === null && quiet(g), "3. 選ばない: no 「選ぶと、…基礎代謝 × 活動レベルで自動で出します。」 (taken out, 2026-12-10), nothing under it, nothing next", { g, set: await setting(p, "activity") });
  g = await choose(p, "mid");
  ok((await setting(p, "activity"))?.level === "mid" && quiet(g), "3. ふつう again: kept, nothing under it again", { g, set: await setting(p, "activity") });
  await p.click("#sheetDone"); await wait(p, 900);

  // 4. the からだ page: 基礎代謝 × 1.75 put in, following the weight; saved; 目標までの見通し's day's kcal from 基礎代謝 × 1.75
  await p.fill("#wtInput", "62.0"); await wait(p, 300);
  let m = await p.inputValue("#wtMaint");
  ok(m === String(am(62, 1.75)), `4. からだ, 62.0 kg: ${am(62, 1.75)} kcal put in (基礎代謝 × 1.75)`, m);
  await p.fill("#wtInput", "60.0"); await wait(p, 300);
  m = await p.inputValue("#wtMaint");
  ok(m === String(am(60, 1.75)), `4. 60.0 kg: ${am(60, 1.75)} kcal, as the weight is`, m);
  await p.fill("#wtInput", "62.0"); await wait(p, 300);
  await p.locator("#wtSubmit").click(); await wait(p, 800);
  const plan = (await p.evaluate(() => document.getElementById("wtPlan").innerText)).replace(/\s+/g, "");
  const k4 = dayKcal(Math.round(bmr(62) * 1.75 / 10) * 10, 62);
  ok(plan.includes(`1日の摂取カロリー${n(k4)}kcal`) && !plan.includes("kcalから"), `4. 目標までの見通し: the day's ${n(k4)} kcal from 基礎代謝 × 1.75`, plan);

  // 5. after a reload: ふつう kept, nothing under it
  await p.reload(); await wait(p, 1200);
  await openSet(p);
  g = await palGroup(p);
  ok(g.value === "mid" && quiet(g), "5. reloaded: ふつう, nothing under it", g);
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 6. none there at the start: nothing under it either (「選ぶと、…自動で出します。」 taken out, 2026-12-10), nothing next
  const q = await device(b, [PROF]);
  await openSet(q);
  g = await palGroup(q);
  ok(g.value === "" && quiet(g), "6. none chosen: no 「選ぶと、…自動で出します。」 (taken out, 2026-12-10), nothing under it, nothing next", g);
  ok(!q.errs.length && !q.real.length, "6. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  // 7. 320 wide, 高い there at the start: nothing under it, no sideways scroll
  const z = await device(b, [PROF, act("high")], { viewport: { width: 320, height: 700 } });
  await openSet(z);
  g = await palGroup(z);
  ok(g.value === "high" && quiet(g) && (await side(z)) <= 0, "7. 320 wide, 高い: nothing under it, no sideways scroll", { g, side: await side(z) });
  ok(!z.errs.length && !z.real.length, "7. no page errors, the real notification server never asked", { errs: z.errs, real: z.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
