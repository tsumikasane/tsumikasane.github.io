// からだ (the user's call, 2026-12-06: 「からだページの設定の性別選択で「男女」の右隣に「カスタム」という選択を追加してほしい」):
// 設定's 基礎代謝の計算, 性別: 男性・女性・カスタム in a row, カスタム right of 女性; picked, kept at once and as the app opens
// again. With カスタム, what goes by 性別 takes the middle of 男性's and 女性's: 基礎代謝 (60 kg, 170 cm, 30 歳: 1,374 kcal, 男性
// 1,440, 女性 1,309), the メンテナンスカロリー worked out with 活動レベル, 体脂肪率の判定 (16 / 28.5 / 33.5 at 30), ウエスト・ヒップ
// 比's line (0.88), 体重あたりの強さ's steps (塩分の目安, 7 g then: taken out with its card, 2026-12-19, checked gone). 男性 and 女性 as before. No sideways scroll at 320 wide; no errors;
// the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-06", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const addDays = (d, n) => new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8)) + n)).toISOString().slice(0, 10);
// 14 days at 60.0 kg and 体脂肪率 30%, ウエスト 78・ヒップ 88 on the day; ラーメン and トースト each of the 7 days (6.8 g of salt a
// day); ベンチプレス 60 kg × 5 two days back (推定1RM 70 kg, 1.17 倍)
const WEIGHTS = Array.from({ length: 14 }, (_, i) => { const d = addDays(DAY, i - 13); return { id: d, date: d, kg: 60, fat: 30, ...(d === DAY ? { waist: 78, hip: 88 } : {}), createdAt: T(d, "07:30") }; });
let n = 0;
const M = (date, slot, text, kcal, hm) => ({ id: "m" + ++n, date, slot, text, kcal, at: hm, createdAt: T(date, hm) });
const MEALS = Array.from({ length: 7 }, (_, i) => addDays(DAY, -i)).flatMap((d) => [M(d, "朝食", "トースト", 300, "07:30"), M(d, "昼食", "ラーメン", 600, "12:30")]);
const WORKOUTS = [{ id: "w1", date: addDays(DAY, -2), type: "筋トレ", exercise: "ベンチプレス", kg: 60, reps: 5, sets: 3, createdAt: T(addDays(DAY, -2), "18:00") }];
const PAL = { id: "activity", level: "mid", updatedAt: T("2026-11-01", "09:00") };
// 基礎代謝 as the app works it out (国立健康・栄養研究所の式, 170 cm, 30 歳), S: 男性 1, 女性 2, カスタム 1.5
const bmr = (kg, S) => Math.round((0.1238 + 0.0481 * kg + 0.0234 * 170 - 0.0138 * 30 - 0.5473 * S) * 1000 / 4.186);
const loc = (v) => v.toLocaleString("en-US");
const setting = (p, id) => p.evaluate(({ P, id }) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id) || null), { P, id });
// 設定's 性別: the choices' words, which is picked, where each sits (left, right, top), each one's words cut or not, sideways
const sexes = (p) => p.evaluate(() => {
  const ls = [...document.querySelectorAll('#bodyForm input[name="bodySex"]')].map((r) => r.closest("label"));
  return { words: ls.map((l) => l.textContent.trim()), values: ls.map((l) => l.querySelector("input").value), on: document.querySelector('#bodyForm input[name="bodySex"]:checked')?.value ?? null,
    at: ls.map((l) => { const r = l.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), Math.round(r.top)]; }),
    cut: ls.some((l) => { const s = l.querySelector("span"); return s.scrollWidth > s.clientWidth + 1; }), side: document.documentElement.scrollWidth - innerWidth };
});
// the からだ page: 基礎代謝, the day's メンテナンスカロリー, 体脂肪率の判定 (its head and marks), ウエスト・ヒップ比
const body = (p) => p.evaluate(() => {
  const shown = (e) => !!e && !e.hidden && !!e.offsetParent, t = (id) => (shown(document.getElementById(id)) ? document.getElementById(id).innerText.replace(/\s+/g, " ").trim() : null);
  const fat = document.getElementById("dt14Fat");
  return { bmr: shown(document.getElementById("wtBmr")) ? document.getElementById("wtBmr").textContent.trim() : null, maint: document.getElementById("wtMaint").value,
    fat: shown(fat) ? fat.querySelector(".card-head .num")?.textContent.trim() ?? fat.innerText.replace(/\s+/g, " ").trim() : null,
    keys: shown(fat) ? [...fat.querySelectorAll(".dt14-fat-keys span")].map((s) => s.textContent) : [], whr: t("dt16Whr") };
});
const card = (p, id) => p.evaluate((id) => { const b = document.getElementById(id); return b && !b.hidden && b.offsetParent ? b.innerText.replace(/\s+/g, " ").trim() : null; }, id);
async function device(b, data, o = {}) {
  const p = await phone(b, at("20:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "diet"); await part(p, "weight");
  return p;
}
async function part(p, k) { await p.evaluate(({ P, k }) => localStorage.setItem(P + "dietPart", k), { P, k }); await p.reload(); await wait(p, 1300); }
async function gear(p) { await p.click("#wtSettings"); await wait(p, 900); await p.locator("#bodyForm").scrollIntoViewIfNeeded(); await wait(p, 300); }
async function pick(p, word) { await gear(p); await p.locator("#bodyForm label", { hasText: word }).click(); await wait(p, 600); await p.click("#sheetDone"); await wait(p, 900); }
(async () => {
  const b = await chromium.launch();
  const p = await device(b, { weights: WEIGHTS, meals: MEALS, workouts: WORKOUTS, settings: [PAL] });

  // 1. 設定's 性別: 男性・女性・カスタム in one row, カスタム right of 女性; none picked yet
  await gear(p);
  let g = await sexes(p);
  ok(J(g.words) === J(["男性", "女性", "カスタム"]) && J(g.values) === J(["m", "f", "x"]) && g.on === null, "1. 性別: 男性・女性・カスタム, none picked", g);
  ok(g.at[0][2] === g.at[1][2] && g.at[1][2] === g.at[2][2] && g.at[0][1] <= g.at[1][0] + 1 && g.at[1][1] <= g.at[2][0] + 1 && !g.cut, "1. in one row, カスタム right of 女性, none cut", g.at);

  // 2. 身長 170・年齢 30 saved, カスタム picked: kept at once as x
  await p.fill("#bodyHeight", "170"); await p.locator("#bodyForm .ffield:has(#bodyHeight) button").click(); await wait(p, 500);
  await p.fill("#bodyAge", "30"); await p.locator("#bodyForm .ffield:has(#bodyAge) button").click(); await wait(p, 500);
  await p.locator("#bodyForm label", { hasText: "カスタム" }).click(); await wait(p, 600);
  const prof = await setting(p, "body");
  g = await sexes(p);
  ok(prof && prof.height === 170 && prof.age === 30 && prof.sex === "x" && g.on === "x", "2. カスタム picked: kept at once (身長 170・年齢 30 with it)", { prof, on: g.on });
  await p.click("#sheetDone"); await wait(p, 900);

  // 3. the からだ page with カスタム: 基礎代謝 1,374 (between 男性's 1,440 and 女性's 1,309), メンテナンスカロリー × 1.75, 体脂肪率
  // 30% やや高い (16 / 28.5 / 33.5), ウエスト・ヒップ比 0.89 against 0.88
  let s = await body(p);
  ok(s.bmr === loc(bmr(60, 1.5)) && bmr(60, 1.5) === 1374 && bmr(60, 2) < 1374 && 1374 < bmr(60, 1), `3. 基礎代謝 ${loc(bmr(60, 1.5))} kcal, between 女性's ${loc(bmr(60, 2))} and 男性's ${loc(bmr(60, 1))}`, s);
  ok(s.maint === String(Math.round(bmr(60, 1.5) * 1.75)), `3. メンテナンスカロリー ${Math.round(bmr(60, 1.5) * 1.75)} (基礎代謝 × ふつう 1.75)`, s.maint);
  ok(s.fat === "30%・やや高い" && J(s.keys) === J(["16", "28.5", "33.5"]), "3. 体脂肪率の判定: 30%・やや高い, its marks 16 / 28.5 / 33.5", { fat: s.fat, keys: s.keys });
  ok(!!s.whr && s.whr.includes("ウエスト・ヒップ比 0.89") && s.whr.includes("0.88 以上は、内臓脂肪がたまりやすい体型の目安です。"), "3. ウエスト・ヒップ比 0.89: its line 0.88", s.whr);

  // 4. as the app opens again: カスタム still picked
  await p.reload(); await wait(p, 1300);
  await gear(p);
  g = await sexes(p);
  ok(g.on === "x" && (await setting(p, "body"))?.sex === "x", "4. opened again: カスタム still picked", g.on);
  await p.click("#sheetDone"); await wait(p, 700);

  // 5. 食事: 塩分の目安, taken out with its card at the user's call (2026-12-19, tools/REMOVED.md): no card, nor its words
  await part(p, "meal");
  const salt = await p.evaluate(() => ({ card: !!document.getElementById("dt14Salt"), said: /塩分の目安/.test(document.getElementById("part-meal")?.innerText || "") }));
  ok(!salt.card && !salt.said, "5. 塩分の目安 gone", salt);

  // 6. 運動: 体重あたりの強さ, ベンチプレス 1.17 倍 中級 (the steps between 男性's and 女性's), 上級まで あと 約 12.5 kg
  await part(p, "workout");
  const rel = await card(p, "dt9Rel");
  ok(!!rel && /ベンチプレス 推定1RM 70 kg ÷ 体重 60(\.0)? kg・上級まで あと 約 12\.5 kg 1\.17 倍 中級/.test(rel) && rel.includes("段階は、筋トレをしている人のよくある目安です。") && !rel.includes("性別を入れると"),
    "6. 体重あたりの強さ: 1.17 倍 中級, 上級まで あと 約 12.5 kg", rel);

  // 7. 男性, then 女性: as before (基礎代謝, 体脂肪率の判定, ウエスト・ヒップ比; 強さ for 男性; 塩分, taken out 2026-12-19: gone)
  await part(p, "weight");
  await pick(p, "男性");
  s = await body(p);
  ok((await setting(p, "body"))?.sex === "m" && s.bmr === loc(bmr(60, 1)) && s.fat === "30%・高い" && J(s.keys) === J(["11", "22", "27"]) && !!s.whr && s.whr.includes("0.90 未満で、内臓脂肪型ではありません。"), `7. 男性: ${loc(bmr(60, 1))}, 30%・高い, 0.90 as before`, s);
  await part(p, "meal");
  ok(!(await p.$("#dt14Salt")), "7. 男性: 塩分の目安 gone");
  await part(p, "workout");
  ok(/1\.17 倍 初級/.test((await card(p, "dt9Rel")) || "") && (await card(p, "dt9Rel")).includes("中級まで あと 約 5 kg"), "7. 男性: 1.17 倍 初級 as before", await card(p, "dt9Rel"));
  await part(p, "weight");
  await pick(p, "女性");
  s = await body(p);
  ok((await setting(p, "body"))?.sex === "f" && s.bmr === loc(bmr(60, 2)) && s.fat === "30%・標準" && J(s.keys) === J(["21", "35", "40"]) && !!s.whr && s.whr.includes("0.85 以上は、"), `7. 女性: ${loc(bmr(60, 2))}, 30%・標準, 0.85 as before`, s);
  ok(!p.errs.length && !p.real.length, "7. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 8. 320 wide, カスタム set before: in one row, カスタム picked, none cut, no sideways scroll
  const q = await device(b, { weights: WEIGHTS, settings: [{ id: "body", height: 170, age: 30, sex: "x", updatedAt: T("2026-11-01", "09:00") }] }, { viewport: { width: 320, height: 700 } });
  await gear(q);
  g = await sexes(q);
  ok(g.on === "x" && g.at[0][2] === g.at[2][2] && g.at[1][1] <= g.at[2][0] + 1 && !g.cut && g.side <= 0, "8. 320 wide: one row, カスタム picked, none cut, no sideways scroll", g);
  ok(!q.errs.length && !q.real.length, "8. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
