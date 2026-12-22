// 食事: no 「たんぱく質が多め・脂質が少なめ…」 under PFCバランス (#866), no 「○ 回・合計 ○ kcal」 under the day's list (#867):
// nor 「食事の先月とくらべる」 (#868), 「脂質 ○ g・炭水化物 ○ g」 under たんぱく質 (#869), 「この30日 ○ g」 by たんぱく質のもと (#870): all
// taken out at the user's call, 2026-12-23. What is beside them stays. Made-up values only.
const { chromium } = require("playwright");
const { phone, seed, at, P } = require("./lib");
const DAY = "2026-12-06";
const T = (d, hm) => new Date(`${d}T${hm}:00+09:00`).getTime();
const M = (id, date, slot, text, kcal, hm, g = {}) => ({ id, date, slot, text, ...(kcal === null ? {} : { kcal }), at: hm, ...g, createdAt: T(date, hm) });
const pfc = (p, f, c) => ({ p, f, c });
let bad = 0;
const ok = (c, name, got) => { if (!c) bad++; console.log(c ? "ok  " : "FAIL", name, c ? "" : JSON.stringify(got)); };
const txt = (p, sel) => p.evaluate((sel) => { const n = document.querySelector(sel); return n && n.offsetHeight ? n.innerText.replace(/\s+/g, " ").trim() : null; }, sel);
// off: たんぱく質 past its 目安, 脂質 and 炭水化物 short of theirs (made up); one with no kcal nor PFC
const OFF = [M("a", DAY, "間食", "例の肉", 100, "10:00", pfc(20, 2, 0)), M("b", DAY, "間食", "例の飲み物", 100, "15:00", pfc(8, 1, 15)), M("c", DAY, "昼食", "例のおかず", null, "12:00")];
const PAST = [M("d", "2026-12-04", "昼食", "例の定食", 700, "12:00", pfc(25, 20, 100)), M("n", "2026-11-04", "昼食", "例の定食", 900, "12:00", pfc(25, 20, 100)), M("n2", "2026-11-05", "間食", "例のおやつ", 200, "21:30")];
// in the 目安: P 15・F 25・C 60 %
const IN = [M("e", DAY, "昼食", "例のお弁当", 800, "12:00", pfc(30, 22.2, 120))];
async function open(b, meals, o = {}) {
  const p = await phone(b, at("20:00", DAY), { deviceScaleFactor: process.env.SHOTS ? 2 : 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { meals, settings: [{ id: "kcalGoal", target: 1800, updatedAt: 1 }] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "meal"), P); await p.reload(); await p.waitForTimeout(1500);
  return p;
}
const words = (p) => p.evaluate(() => document.getElementById("part-meal").innerText.replace(/\s+/g, " "));
const rows = (p) => p.evaluate(() => [...document.querySelectorAll("#mealGoalCard .dt8-pfc-rows li")].map((li) => [li.innerText.replace(/\s+/g, " ").trim(), li.classList.contains("off")]));
// the room between the list and the next card showing, against the page's own gap
const gap = (p) => p.evaluate(() => { const l = document.getElementById("mealList"); let n = l.nextElementSibling; while (n && !n.offsetHeight) n = n.nextElementSibling;
  return { next: n?.id, gap: Math.round(n.getBoundingClientRect().top - l.getBoundingClientRect().bottom), own: Math.round(parseFloat(getComputedStyle(l.parentNode).rowGap)) }; });
(async () => {
  const b = await chromium.launch();
  for (const [tag, o] of [["393", {}], ["320dark", { viewport: { width: 320, height: 640 }, colorScheme: "dark" }]]) {
    const p = await open(b, [...OFF, ...PAST], o);
    let r = await rows(p), w = await words(p);
    ok(r.length === 3 && r.every(([, off]) => off) && /^たんぱく質 \d+% 目安 13〜20%$/.test(r[0][0]) && /^脂質 \d+% 目安 20〜30%$/.test(r[1][0]) && /^炭水化物 \d+% 目安 50〜65%$/.test(r[2][0]), `${tag} the three %, each in the warning's colour, their 目安`, r);
    ok(!/が多め|が少なめ/.test(await txt(p, ".dt8-pfc")), `${tag} no 「○○が多め・○○が少なめ」`, await txt(p, ".dt8-pfc"));
    ok(/^この7日 P \d+・F \d+・C \d+%・ ?PFCのある 2 \/ 3 品から$/.test(await txt(p, ".dt8-pfc > p") || ""), `${tag} この7日 and PFCのある ○ / ○ 品から kept`, await txt(p, ".dt8-pfc > p"));
    ok(!(await p.$("#mealTotal")) && !/\d+ 回・ ?合計/.test(w) && !/kcal 未入力/.test(w), `${tag} no 「○ 回・合計 ○ kcal」`, w.slice(0, 600));
    ok((await txt(p, "#mealGoalCard .card-head")) === "きょうの食事 200 / 1,800 kcal" && /（カロリー未入力 1 件）/.test(await txt(p, "#mealGoalCard")), `${tag} the day's kcal and カロリー未入力 ○ 件 kept above`, await txt(p, "#mealGoalCard"));
    ok((await p.locator("#mealList > li:not(.empty)").count()) === 3 && /合計/.test(await txt(p, "#dt13Table") || ""), `${tag} the list, and the week's table's 合計, kept`, await txt(p, "#dt13Table"));
    ok(!(await p.$("#dt9MealMonth")) && !/先月とくらべる|記録した日|目安以内の日|21時以降に食べた日/.test(w), `${tag} no 「食事の先月とくらべる」 (食事 in both months)`, w.slice(-600));
    ok((await txt(p, "#mealGoalCard .meal-pfc")) === "たんぱく質 28 g" && !/脂質 [\d.]+ g|炭水化物 [\d.]+ g/.test(await txt(p, "#mealGoalCard")), `${tag} たんぱく質 alone, no 「脂質 ○ g・炭水化物 ○ g」`, await txt(p, "#mealGoalCard .meal-pfc"));
    ok(/^たんぱく質のもと 例の定食 1 回/.test(await txt(p, "#dt13ProtSrc") || "") && !/この30日/.test(await txt(p, "#dt13ProtSrc")) && /25 g（47%）/.test(await txt(p, "#dt13ProtSrc")), `${tag} たんぱく質のもと: no 「この30日 ○ g」, its foods as before`, await txt(p, "#dt13ProtSrc"));
    const c = await p.evaluate(() => { const x = document.getElementById("dt7MealCal"); return [!!x?.offsetHeight, (() => { let n = x.nextElementSibling; while (n && !n.offsetHeight) n = n.nextElementSibling; return n?.id ?? null; })()]; });
    ok(c[0] && c[1] === null, `${tag} 食事カレンダー kept, the last card now`, c);
    const g = await gap(p);
    ok(g.next === "dt12NoKcal" && g.gap === g.own, `${tag} the next card at the page's own gap under the list`, g);
    if (process.env.SHOTS) { await p.locator("#mealGoalCard").screenshot({ path: `${process.env.SHOTS}/${tag}-card.png` }); await p.screenshot({ path: `${process.env.SHOTS}/${tag}-1.png` }); await p.evaluate(() => { const y = document.getElementById("mealList").getBoundingClientRect().top; scrollBy(0, y - 150); }); await p.waitForTimeout(400); await p.screenshot({ path: `${process.env.SHOTS}/${tag}-2.png` });
      await p.evaluate(() => { const y = document.getElementById("dt13ProtSrc").getBoundingClientRect().top; scrollBy(0, y - 100); }); await p.waitForTimeout(400); await p.screenshot({ path: `${process.env.SHOTS}/${tag}-3.png` }); await p.evaluate(() => scrollTo(0, 1e6)); await p.waitForTimeout(400); await p.screenshot({ path: `${process.env.SHOTS}/${tag}-4.png` }); }
    ok(!p.errs.length && !p.real.length && (await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${tag} no errors, the real server never asked, no sideways scroll`, [p.errs, p.real]);
    await p.context().close();
  }
  // off with nothing else to say: no empty line left under the three
  let p = await open(b, OFF.slice(0, 2));
  ok((await rows(p)).every(([, off]) => off) && !(await p.$(".dt8-pfc > p")), "off, nothing else to say: no line at all", await txt(p, ".dt8-pfc"));
  if (process.env.SHOTS) { await p.screenshot({ path: `${process.env.SHOTS}/plain-1.png` }); await p.evaluate(() => { const y = document.getElementById("mealList").getBoundingClientRect().top; scrollBy(0, y - 150); }); await p.waitForTimeout(400); await p.screenshot({ path: `${process.env.SHOTS}/plain-2.png` }); }
  // the last one taken off the list: the day's empty words, no line under them
  await p.evaluate((P) => localStorage.setItem(P + "meals", "[]"), P); await p.reload(); await p.waitForTimeout(1200);
  ok((await txt(p, "#mealList")) === "この日の食事はまだ記録していません。" && !(await p.$(".dt8-pfc")), "no 食事: as before", await txt(p, "#mealList"));
  ok(!p.errs.length, "no errors", p.errs); await p.context().close();
  // all three in the 目安: 目安の中です, as before
  p = await open(b, IN);
  ok((await rows(p)).every(([, off]) => !off) && (await txt(p, ".dt8-pfc > p")) === "目安の中です", "all in the 目安: 目安の中です, as before", [await rows(p), await txt(p, ".dt8-pfc > p")]);
  ok(!p.errs.length, "no errors (2)", p.errs); await p.context().close();
  await b.close();
  console.log(bad ? `FAIL ${bad}` : "ALL OK"); process.exit(bad ? 1 : 0);
})();
