// 運動: no 「走って日本を旅する」 (#872, card and all), no 「このペースなら年末に ○ km。目標を決めると、予定とくらべられます。」 in
// ○年のラン with no goal set (#871), no 「休養日」 (#873, card and all): taken out at the user's call, 2026-12-23. ランレベル, ○年のラン with its choice of a goal
// (and, one set, its bar and pace), ○月のラン and the records stay. Made-up values only.
const { chromium } = require("playwright");
const { phone, seed, at, P } = require("./lib");
const DAY = "2026-12-06";
const T = (d, hm) => new Date(`${d}T${hm}:00+09:00`).getTime();
const W = [["r1", "2026-12-01", "ランニング", 3, 20], ["r2", "2026-12-04", "ランニング", 4, 27], ["k1", "2026-12-05", "ウォーキング", 2, 30]].map(([id, date, type, km, minutes]) => ({ id, date, type, km, minutes, createdAt: T(date, "07:00") }));
let bad = 0;
const ok = (c, name, got) => { if (!c) bad++; console.log(c ? "ok  " : "FAIL", name, c ? "" : JSON.stringify(got)?.slice(0, 700)); };
const txt = (p, sel) => p.evaluate((sel) => { const n = document.querySelector(sel); return n && n.offsetHeight ? n.innerText.replace(/\s+/g, " ").trim() : null; }, sel);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// the cards from ランレベル to ○月のラン, showing, and the rooms between them against the page's own
const line = (p) => p.evaluate(() => { const out = [], gaps = []; let n = document.getElementById("runLevelCard"), own = Math.round(parseFloat(getComputedStyle(n.parentNode).rowGap)), b = null;
  for (; n; n = n.nextElementSibling) { if (!n.offsetHeight) continue; const r = n.getBoundingClientRect(); if (b !== null) gaps.push(Math.round(r.top - b)); b = r.bottom; out.push(n.id); if (n.id === "runMonthCard") break; } return { out, even: gaps.every((g) => g === own), gaps, own }; });
async function open(b, o = {}) {
  const p = await phone(b, at("20:00", DAY), { deviceScaleFactor: process.env.SHOTS ? 2 : 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { workouts: W }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await p.waitForTimeout(1500);
  return p;
}
(async () => {
  const b = await chromium.launch();
  for (const [tag, o] of [["393", {}], ["320dark", { viewport: { width: 320, height: 640 }, colorScheme: "dark" }]]) {
    const p = await open(b, o);
    const none = async (when) => { const w = await p.evaluate(() => document.getElementById("part-workout").innerText.replace(/\s+/g, " "));
      ok(!(await p.$("#dt9Trip")) && !/日本を旅する|のあいだ|鹿児島|通った町/.test(w), `${tag} ${when}: no 「走って日本を旅する」`, w); };
    await none("runs and walks in");
    ok((await txt(p, "#dt16Year")) === "2026年のラン 7 km 1年の目標 目標なし 300 km 500 km 800 km 1,000 km 1,500 km 2,000 km 3,000 km" || /^2026年のラン 7 km 1年の目標/.test(await txt(p, "#dt16Year") || ""), `${tag} ○年のラン: the km and the choice`, await txt(p, "#dt16Year"));
    ok(!(await p.$("#dt16Year p")) && !/このペース|予定とくらべ/.test(await txt(p, "#dt16Year")), `${tag} no goal: no words between`, await txt(p, "#dt16Year"));
    ok(/ランレベル/.test(await txt(p, "#runLevelCard") || "") && /12月のラン 7 km/.test(await txt(p, "#runMonthCard") || ""), `${tag} ランレベル and ○月のラン kept`, [await txt(p, "#runLevelCard"), await txt(p, "#runMonthCard")]);
    ok(!(await p.$("#dt12Rest")) && !/休養日|日続けて運動|この7日の休み/.test(await txt(p, "#part-workout")) && /今週の運動/.test(await txt(p, "#dt5WoGoal") || ""), `${tag} no 「休養日」; 今週の運動 kept`, await txt(p, "#dt5WoGoal"));
    const l = await line(p);
    ok(JSON.stringify(l.out) === '["runLevelCard","dt16Year","runMonthCard"]' && l.even, `${tag} ランレベル, ○年のラン, ○月のラン, evenly apart`, l);
    if (process.env.SHOTS) { await p.evaluate(() => scrollBy(0, document.getElementById("runLevelCard").getBoundingClientRect().top - 120)); await p.waitForTimeout(400); await p.screenshot({ path: `${process.env.SHOTS}/wo-${tag}.png` }); await p.evaluate(() => scrollBy(0, document.getElementById("runMonthCard").getBoundingClientRect().top - 120)); await p.waitForTimeout(400); await p.screenshot({ path: `${process.env.SHOTS}/wo2-${tag}.png` }); }
    await p.selectOption("#dt16Year select", "500"); await p.waitForTimeout(400);
    ok(/7 \/ 500 km このペースなら年末に \d+ km・ ?あと 1か月 [\d.]+ km/.test(await txt(p, "#dt16Year") || "") && !!(await p.$("#dt16Year .dt16-y-bar")), `${tag} a goal set: its bar and pace, as before`, await txt(p, "#dt16Year"));
    await p.selectOption("#dt16Year select", "0"); await p.waitForTimeout(400);
    ok(!(await p.$("#dt16Year p")) && !(await ls(p, "settings")).some((x) => x.id === "yearKm"), `${tag} 目標なし again: no words`, await txt(p, "#dt16Year"));
    await p.reload(); await p.waitForTimeout(1200); await none("opened again");
    ok(JSON.stringify(await ls(p, "workouts")) === JSON.stringify(W), `${tag} the records as they were`);
    ok(!p.errs.length && !p.real.length && (await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${tag} no errors, the real server never asked, no sideways scroll`, [p.errs, p.real]);
    await p.context().close();
  }
  await b.close();
  console.log(bad ? `FAIL ${bad}` : "ALL OK"); process.exit(bad ? 1 : 0);
})();
