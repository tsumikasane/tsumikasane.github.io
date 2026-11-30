// からだ (the user's call, 2026-11-30): 「減った体重を物にすると −1.9 kg 0.9 本 2L のペットボトル 9.3 箱 バター（200g）
// 57 杯 ごはん（13,440 kcal ぶんの脂肪） 11月25日（水）からの、7日平均の体重の変化です。」 taken out. Though the 7日平均 has
// gone down 1.9 kg: no such card; the weight page's own there; the weights as they were; no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-11-30";
const addDays = (d, n) => new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8)) + n)).toISOString().slice(0, 10);
const W = [];
for (let i = 20; i >= 0; i--) { const d = addDays(DAY, -i); W.push({ id: d, date: d, kg: Math.round((66 - 0.12 * (20 - i)) * 100) / 100, createdAt: Date.parse(`${d}T07:00:00+09:00`) }); }
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T20:00:00+09:00`), { deviceScaleFactor: 1 });
  await seed(p, { weights: W }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => ({ card: !!document.getElementById("dt11Things"), text: document.body.innerText, stats: !!document.getElementById("wtStats") }));
  ok(!r.card && !/減った体重を物にすると|ペットボトル|バター（200g）|ぶんの脂肪/.test(r.text), "1. no 減った体重を物にすると (the 7日平均 down 2 kg and more)");
  ok(r.stats, "2. the weight page's own there");
  await p.screenshot({ path: out + "/dietnothings.png" });
  ok(JSON.stringify(await ls(p, "weights")) === JSON.stringify(W), "3. the weights as they were");
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
