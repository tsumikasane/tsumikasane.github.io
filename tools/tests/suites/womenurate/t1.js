// 運動's メニューの達成率: under its 8 weeks, 「今週の前の○週の平均・筋トレ ○%・ラン ○%」 and 「メニューにある種目のセット数と、
// ランの距離を、メニューの1週間ぶんとくらべています。」: taken out at the user's call, 2026-12-10 (the words only). The card, its
// 8 weeks' bars and %, and its keys as they were (「8週」 by its head and the keys 「筋トレ（セット）・ラン（km）」: taken out
// themselves at the user's call, 2026-12-19: checked gone; test mealsaltstockgone); under the bars, the card's own padding only (no gap left); the records and
// the menu as they were, after a reload too. 320 wide and dark: the same. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const WOS = [
  { id: "w1", date: "2026-11-29", type: "筋トレ", exercise: "ベンチプレス", kg: 40, reps: 10, sets: 3, createdAt: T("2026-11-29", "19:00") },
  { id: "w2", date: "2026-12-02", type: "ランニング", km: 5, minutes: 30, createdAt: T("2026-12-02", "07:00") },
  { id: "w3", date: "2026-12-07", type: "筋トレ", exercise: "ベンチプレス", kg: 40, reps: 10, sets: 3, createdAt: T("2026-12-07", "19:00") },
];
const MENU = { id: "woMenu", days: Array.from({ length: 7 }, (_, i) => ({ km: i === 3 ? 5 : 0, moves: i === 1 ? [["胸", "ベンチプレス", 3, "10回"]] : [] })), notes: [], updatedAt: T("2026-12-01", "10:00") };
const WORDS = /今週の前の|週の平均|メニューにある種目|ランの距離を|くらべています/;
const look = (p) => p.evaluate(() => {
  const c = document.getElementById("dt14Menu");
  if (!c || c.hidden) return null;
  const ul = c.querySelector(".dt14-m-list"), r = c.getBoundingClientRect();
  return { text: c.innerText.replace(/\s+/g, " ").trim(), rows: c.querySelectorAll(".dt14-m-list li").length, bars: c.querySelectorAll(".dt14-m-bar").length,
    paras: c.querySelectorAll("p").length, last: c.lastElementChild === ul, keys: c.querySelectorAll(".dt14-m-keys").length,
    under: Math.round(r.bottom - ul.getBoundingClientRect().bottom), pad: Math.round(parseFloat(getComputedStyle(c).paddingBottom) + parseFloat(getComputedStyle(c).borderBottomWidth)),
    side: document.documentElement.scrollWidth - innerWidth };
});
const good = (g) => !!g && g.rows === 8 && g.bars === 16 && /^メニューの達成率 /.test(g.text) && !/8週|筋トレ（セット）|ラン（km）/.test(g.text) && !g.keys && /今週 100% 0%/.test(g.text) && /11\/29〜 100% 100%/.test(g.text)
  && !WORDS.test(g.text) && !g.paras && g.last && Math.abs(g.under - g.pad) <= 1 && g.side <= 0;
async function device(b, o = {}) {
  const p = await phone(b, new Date("2026-12-10T10:00:00+09:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { workouts: WOS, settings: [MENU] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P);
  await p.reload(); await wait(p, 1300);
  return p;
}
const kept = (p) => p.evaluate((P) => [JSON.parse(localStorage.getItem(P + "workouts") || "[]").map((w) => [w.id, w.date, w.sets || 0, w.km || 0]), (JSON.parse(localStorage.getItem(P + "settings") || "[]")).find((x) => x.id === "woMenu")], P);
(async () => {
  const b = await chromium.launch(), all = [];
  const p = await device(b); all.push(p);

  // 1. the card, its weeks and keys; neither line of words under them; the card's padding only below the bars
  let g = await look(p);
  ok(good(g), "1. メニューの達成率: 8 weeks, bars and %; no 「8週」 nor keys; no words under them, no gap", g);
  // 2. the records and the menu as they were, after a reload too
  await p.reload(); await wait(p, 1300);
  g = await look(p);
  const [ws, menu] = await kept(p);
  ok(good(g) && JSON.stringify(ws) === JSON.stringify(WOS.map((w) => [w.id, w.date, w.sets || 0, w.km || 0])) && JSON.stringify(menu) === JSON.stringify(MENU), "2. after a reload: the same; the records and the menu kept", { g, ws, menu });

  // 3. 320 wide and dark: the same
  const s = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(s);
  g = await look(s);
  ok(good(g), "3. 320 wide and dark: the same, no sideways scroll", g);

  for (const x of all) ok(!x.errs.length && !x.real.length, "no errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})();
