// からだ (the user's call, 2026-11-30): 体脂肪率の判定's lines under the bar, 「標準（21.9% まで）まで、あと 5.5 ポイントです。」 and
// 「11/30（月）の記録。体組成計でよく使われる、性別・年齢ごとの目安です。」, taken out. For a man of 30 at 27.4% (高い), and at
// 18% (標準), 9% (低い) and 24% (やや高い) too: the card's head (27.4%・高い) and the bar there, no line under it; 年齢・性別 not
// put in, the card's own ask (年齢・性別を入れる…) still there; the weights and the 年齢・性別 as they were; no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-11-30";
const addDays = (d, n) => new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8)) + n)).toISOString().slice(0, 10);
const T = (d) => Date.parse(`${d}T07:00:00+09:00`);
const weights = (fat) => { const W = []; for (let i = 13; i >= 0; i--) { const d = addDays(DAY, -i); W.push({ id: d, date: d, kg: Math.round((70 - 0.05 * (13 - i)) * 100) / 100, fat: i === 0 ? fat : 28, createdAt: T(d) }); } return W; };
const BODY = { id: "body", height: 170, age: 30, sex: "m", updatedAt: T("2026-08-01") };
const GONE = /ポイントです|体組成計|性別・年齢ごとの目安|の記録。|の中です。|減らしすぎ/;
const card = (p) => p.evaluate(() => { const b = document.getElementById("dt14Fat"); return b && !b.hidden ? { text: b.innerText.replace(/\s+/g, " ").trim(), bar: !!b.querySelector(".dt14-fat-scale b"), keys: b.querySelectorAll(".dt14-fat-keys span").length, ps: b.querySelectorAll("p").length } : null; });
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T20:00:00+09:00`), { deviceScaleFactor: 1 });
  const go = async (fat, settings = [BODY]) => { await seed(p, { weights: weights(fat), settings }, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await p.waitForTimeout(1500); return card(p); };
  let c = await go(27.4);
  ok(c && /^体脂肪率の判定 27\.4%・高い/.test(c.text) && c.bar && c.keys === 3, "1. the head (27.4%・高い) and the bar", c);
  ok(c && !GONE.test(c.text) && c.ps === 0, "2. no 「標準（21.9% まで）まで、あと 5.5 ポイントです。」 nor 「11/30（月）の記録。体組成計でよく使われる…目安です。」", c);
  await p.locator("#dt14Fat").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/dietfatnowords.png" });
  ok(JSON.stringify(await ls(p, "weights")) === JSON.stringify(weights(27.4)) && JSON.stringify((await ls(p, "settings")).find((x) => x.id === "body")) === JSON.stringify(BODY), "3. the weights and the 年齢・性別 as they were");
  for (const [fat, cls] of [[18, "標準"], [9, "低い"], [24, "やや高い"]]) {
    c = await go(fat);
    ok(c && c.text.startsWith(`体脂肪率の判定 ${fat}%・${cls}`) && c.bar && !GONE.test(c.text) && c.ps === 0, `4. ${fat}%（${cls}）: the head and the bar, no line under it`, c);
  }
  c = await go(27.4, []);
  ok(c && /^体脂肪率の判定/.test(c.text) && /年齢・性別を入れる/.test(c.text), "5. without 年齢・性別, the card's own ask kept", c);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
