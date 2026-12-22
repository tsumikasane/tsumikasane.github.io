// からだ (the user's call, 2026-12-05: 「ダイエットのからだページの設定の「基礎代謝は、その日の体重と身長・年齢・性別から、
// 国立健康・栄養研究所の式で出します。身長は BMI にも使います。」という文言を削除して」): the words alone gone from under
// 設定's 基礎代謝の計算, メンテナンスカロリーの計算 straight after its fields. Kept: 身長・年齢・性別 (their fields, 保存, kept at
// once), the からだ page's 基礎代謝 and BMI worked out from them, and 身長・年齢・性別 set before as they were. (The words
// under メンテナンスカロリーの計算, 「選ぶと、…自動で出します。」: taken out too, 2026-12-10; none there now) No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-05", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const WEIGHTS = [{ id: "2026-12-04", date: "2026-12-04", kg: 62.4, createdAt: T("2026-12-04", "07:30") }, { id: DAY, date: DAY, kg: 62.0, createdAt: T(DAY, "07:30") }];
const PROF = { id: "body", height: 158, age: 25, sex: "f", updatedAt: T("2026-11-01", "09:00") };
// 基礎代謝 as the app works it out (国立健康・栄養研究所の式, 男性, 170 cm, 30 歳)
const bmr = (kg) => Math.round((0.1238 + 0.0481 * kg + 0.0234 * 170 - 0.0138 * 30 - 0.5473) * 1000 / 4.186);
const GONE = ["基礎代謝は、その日の体重と", "国立健康・栄養研究所の式で出します", "身長はBMIにも使います"];
const w = (s) => (s ?? "").replace(/\s+/g, "");
const setting = (p, id) => p.evaluate(({ P, id }) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id) || null), { P, id });
// 設定's 基礎代謝の計算: its head, its fields' names and what they hold, what comes after the fields, all the sheet's words,
// and the words under メンテナンスカロリーの計算
const group = (p) => p.evaluate(() => {
  const f = document.getElementById("bodyForm"), after = f.nextElementSibling;
  return { head: f.previousElementSibling?.textContent.trim(), labels: [...f.querySelectorAll(".flabel")].map((l) => l.textContent.replace(/（.*）/, "").trim()),
    height: document.getElementById("bodyHeight").value, age: document.getElementById("bodyAge").value, sex: f.querySelector('input[name="bodySex"]:checked')?.value ?? null,
    after: after ? `${after.tagName.toLowerCase()}.${after.className}:${after.textContent.trim()}` : null,
    sheet: document.getElementById("daySheet").innerText.replace(/\s+/g, ""), all: document.getElementById("bodyGroup").textContent.replace(/\s+/g, ""),
    palFoot: document.getElementById("bodyPalFoot").innerText.replace(/\s+/g, "") };
});
// the からだ page: 基礎代謝 (or the link to set what it needs) and the BMI card
const page = (p) => p.evaluate(() => {
  const shown = (e) => !!e && !e.hidden && !!e.offsetParent, set = document.getElementById("wtBmrSet");
  const card = [...document.querySelectorAll("#wtStats .stat")].find((c) => c.querySelector(".k")?.textContent.trim() === "BMI");
  return { bmr: shown(document.getElementById("wtBmr")) ? document.getElementById("wtBmr").textContent.trim() : null, set: shown(set) ? set.innerText.replace(/\s+/g, "") : null,
    bmi: card ? card.querySelector(".v").textContent.trim() : null, bmiSub: card ? card.querySelector(".d")?.innerText.replace(/\s+/g, "") : null };
});
async function device(b, data) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);
  return p;
}
async function gear(p) { await p.click("#wtSettings"); await wait(p, 900); await p.locator("#bodyForm").scrollIntoViewIfNeeded(); await wait(p, 300); }
(async () => {
  const b = await chromium.launch();
  const p = await device(b, { weights: WEIGHTS });

  // 1. none set yet: no 基礎代謝 nor BMI on the からだ page, 「身長・年齢・性別を入れる」 there, as before
  let s = await page(p);
  ok(s.bmr === null && s.bmi === null && s.set === "身長・年齢・性別を入れる", "1. none set: 「身長・年齢・性別を入れる」, no 基礎代謝 nor BMI, as before", s);

  // 2. 設定's 基礎代謝の計算: its fields, no words under them (メンテナンスカロリーの計算 straight after), the words nowhere
  await gear(p);
  let g = await group(p);
  ok(g.head === "基礎代謝の計算" && JSON.stringify(g.labels) === JSON.stringify(["身長", "年齢", "性別"]), "2. 設定's 基礎代謝の計算: 身長・年齢・性別, as before", g);
  ok(g.after === "h3.group-head:メンテナンスカロリーの計算" && !GONE.some((x) => g.sheet.includes(x) || g.all.includes(x)),
    "2. no 「基礎代謝は、その日の体重と身長・年齢・性別から、国立健康・栄養研究所の式で出します。身長は BMI にも使います。」", { after: g.after });

  // 3. 身長 170 and 年齢 30 saved with their 保存, 男性 picked: kept, as before
  await p.fill("#bodyHeight", "170"); await p.locator("#bodyForm .ffield:has(#bodyHeight) button").click(); await wait(p, 500);
  await p.fill("#bodyAge", "30"); await p.locator("#bodyForm .ffield:has(#bodyAge) button").click(); await wait(p, 500);
  await p.locator("#bodyForm label", { hasText: "男性" }).click(); await wait(p, 600);
  const prof = await setting(p, "body");
  g = await group(p);
  ok(prof && prof.height === 170 && prof.age === 30 && prof.sex === "m" && g.height === "170" && g.age === "30" && g.sex === "m", "3. 身長 170・年齢 30・男性: kept, as before", { prof, g: [g.height, g.age, g.sex] });

  // 4. under メンテナンスカロリーの計算: nothing (「選ぶと、…自動で出します。」 taken out at the user's call, 2026-12-10)
  ok(g.palFoot === "" && !g.sheet.includes("基礎代謝×活動レベルで自動で出します"), "4. under メンテナンスカロリーの計算: no 「選ぶと、…基礎代謝 × 活動レベルで自動で出します。」 (taken out, 2026-12-10)", { palFoot: g.palFoot });

  // 5. the からだ page: 基礎代謝 from the day's weight and them, BMI from 身長 (21.5; its class and 標準体重 under it: taken
  // out at the user's call, 2026-12-23), as before
  await p.click("#sheetDone"); await wait(p, 900);
  s = await page(p);
  ok(s.bmr === bmr(62).toLocaleString("en-US") && s.set === null, `5. 基礎代謝 ${bmr(62).toLocaleString("en-US")} kcal (62.0 kg), as before`, s);
  ok(s.bmi === "21.5" && !s.bmiSub, "5. BMI 21.5, no line under it (taken out, 2026-12-23)", s);
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 6. 身長・年齢・性別 set before (158 cm, 25 歳, 女性): in their fields, no words under them; kept as they were
  const q = await device(b, { weights: WEIGHTS, settings: [PROF] });
  await gear(q);
  g = await group(q);
  ok(g.height === "158" && g.age === "25" && g.sex === "f" && !GONE.some((x) => g.sheet.includes(x)), "6. set before: 158・25・女性 in their fields, no words under them", { h: g.height, a: g.age, s: g.sex });
  await q.click("#sheetDone"); await wait(q, 700);
  ok(JSON.stringify(await setting(q, "body")) === JSON.stringify(PROF), "6. kept in 設定 (body) as they were", await setting(q, "body"));
  ok(!q.errs.length && !q.real.length, "6. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
