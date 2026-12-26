// ダイエット (the user's call, 2026-12-27: 「「体重が増えたときのヒント … 思いあたること：… 7日平均で見ると …」機能を削除して」,
// tools/REMOVED.md): 体重が増えたときのヒント taken out. A day 0.8 kg over the one before it, with a short night, a heavy and
// late 食事 and 筋トレ the day before (what it listed), and one with none of them kept: no card, none of its words, on the day
// and as a heavier weight is recorded; 日々のゆれの幅 right under the numbers, as far below them as the cards are apart; the
// other cards (目標体重のキープ, 体重を測る時刻) stay. The weights, 食事, 睡眠 and 運動 kept as they were; dark, 320 wide, no
// sideways scroll; no errors; the real notification server never asked. (The example of ダイエット その12, made up)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("../diet12/data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const GONE = /増えたときのヒント|思いあたること|増えました|記録からは見つかりません|むくみ|便通|水分や食べたものの重さ|7日平均で見ると/;
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// 体重 as it shows: its words, what is gone, the cards to be seen from the numbers down and the room between them
const look = (p) => p.evaluate(() => {
  const shown = (x) => !!x && x.getClientRects().length > 0, st = document.getElementById("wtStats"), part = document.getElementById("part-weight");
  const next = (x) => { let n = x.nextElementSibling; while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null), a = next(st), c = a && next(a);
  return { stats: shown(st), text: part.innerText, gone: document.querySelectorAll('#dt12Gain, [class*="dt12-gain"]').length, first: a?.id || a?.className || null, gap: gap(st, a), gap2: gap(a, c),
    cards: ["dt18Noise", "dt12Keep", "dt12When"].filter((id) => shown(document.getElementById(id))), wide: document.documentElement.scrollWidth > innerWidth };
});
const clean = (x) => x.stats && !GONE.test(x.text) && x.gone === 0 && !x.wide;
const brief = (x) => ({ ...x, text: (x.text.match(/.{0,14}(増えたときのヒント|思いあたること|増えました|見つかりません|むくみ|便通|重さです|7日平均で見ると).{0,14}/) || [""])[0] });
async function device(b, data, o = {}) {
  const p = await phone(b, new Date("2026-11-15T12:00:00+09:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);
  return p;
}
async function run(b, name, o) {
  const is = (c, m, x) => ok(c, `${name} ${m}`, x);
  const data = { weights: D.weights(), meals: D.meals(), workouts: D.workouts(), bodyDays: D.bodyDays(), settings: D.settings() };

  // 1–2. +0.8 kg over the day before, with all it listed kept
  let p = await device(b, data, o), x = await look(p);
  is(clean(x), "1. a day 0.8 kg over the one before: no ヒント, none of its words, no sideways scroll", brief(x));
  is(x.first === "dt18Noise" && x.gap > 0 && x.gap === x.gap2, "2. 日々のゆれの幅 right under the numbers, as far below them as the next card is below it", brief(x));
  is(same(x.cards, ["dt18Noise", "dt12Keep", "dt12When"]), "3. 日々のゆれの幅, 目標体重のキープ and 体重を測る時刻 stay", x.cards);
  if (process.env.SHOTS) { await p.locator("#wtStats").evaluate((n) => n.scrollIntoView({ block: "start" })); await p.evaluate(() => scrollBy(0, -90)); await wait(p, 400); await p.screenshot({ path: `${process.env.SHOTS}/weight-${name}.png` }); }

  // 4. a heavier one recorded for the day: still none
  await p.fill("#wtInput", "67.4"); await p.click("#wtSubmit"); await wait(p, 900);
  const w = (await ls(p, "weights")).find((r) => r.id === D.DAY);
  x = await look(p);
  is(w?.kg === 67.4 && clean(x), "4. 67.4 recorded for the day: kept, no ヒント", { w, x: brief(x) });
  // 5. what it read kept as it was
  const rest = async (k) => same((await ls(p, k)).map((r) => r.id).sort(), data[k].map((r) => r.id).sort());
  is((await ls(p, "weights")).length === 90 && (await rest("meals")) && (await rest("workouts")) && (await rest("bodyDays")), "5. the weights, 食事, 運動 and 睡眠 kept", null);
  is(!p.errs.length && !p.real.length, "6. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 7. with nothing but two weights (「記録からは見つかりませんでした…」 till then)
  p = await device(b, { weights: [{ id: "2026-11-14", date: "2026-11-14", kg: 60, createdAt: D.T("2026-11-14", 7) }, { id: D.DAY, date: D.DAY, kg: 60.6, createdAt: D.T(D.DAY, 7) }] }, o);
  x = await look(p);
  is(clean(x), "7. two weights alone, 0.6 kg up: no ヒント", brief(x));
  is(!p.errs.length && !p.real.length, "8. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  if (process.env.SHOTS) { await p.locator("#wtStats").evaluate((n) => n.scrollIntoView({ block: "center" })); await wait(p, 400); await p.screenshot({ path: `${process.env.SHOTS}/two-${name}.png` }); }
  await p.context().close();
}
(async () => {
  const b = await chromium.launch();
  const big = process.env.SHOTS ? { deviceScaleFactor: 2 } : {};
  await run(b, "393", big);
  await run(b, "320-dark", { ...big, colorScheme: "dark", viewport: { width: 320, height: 700 } });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
