// 運動's 「運動の内訳」 (今週 and 4週平均 as bars, the kinds' shares, 「今週の割合です。時間の書いていない筋トレは、1セット
// 2.5分で数えています。」): taken out at the user's call, 2026-12-10. With 運動 this week and the weeks before (a run with its
// minutes, 筋トレ by sets): no card, none of its words; 運動のガイドライン still there, the card under it as near as the
// cards above are to each other (no gap left); the records as they were. 320 wide and dark: the same. No errors; the real
// notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const WOS = [
  { id: "w1", date: "2026-12-07", type: "ランニング", km: 5, minutes: 30, createdAt: T("2026-12-07", "07:00") },
  { id: "w2", date: "2026-12-08", type: "筋トレ", exercise: "ベンチプレス", kg: 40, reps: 10, sets: 3, createdAt: T("2026-12-08", "19:00") },
  { id: "w3", date: "2026-11-24", type: "ウォーキング", minutes: 40, createdAt: T("2026-11-24", "08:00") },
  { id: "w4", date: "2026-11-17", type: "ランニング", km: 3, minutes: 20, createdAt: T("2026-11-17", "07:00") },
];
const look = (p) => p.evaluate(() => {
  const part = document.getElementById("part-workout"), g = document.getElementById("dt11Guide");
  const shown = (e) => e && !e.hidden && e.getClientRects().length > 0;
  const kids = part ? [...part.children].filter(shown) : [], i = kids.indexOf(g);
  const gap = (a, b) => Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  return { text: part ? part.innerText.replace(/\s+/g, " ") : "", mix: !!document.querySelector("#dt16Mix, .dt16-mix"), guide: shown(g),
    after: i >= 0 && kids[i + 1] ? gap(g, kids[i + 1]) : null, before: i > 0 ? gap(kids[i - 1], g) : null, next: i >= 0 && kids[i + 1] ? kids[i + 1].id : null,
    side: document.documentElement.scrollWidth - innerWidth };
});
const gone = (g) => !!g && !g.mix && !/運動の内訳|4週平均|今週の割合です|1セット2\.5分で数えています/.test(g.text) && g.guide && g.next !== "dt16Mix"
  && g.after !== null && g.before !== null && Math.abs(g.after - g.before) <= 1 && g.side <= 0;
async function device(b, o = {}) {
  const p = await phone(b, new Date("2026-12-10T10:00:00+09:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { workouts: WOS }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P);
  await p.reload(); await wait(p, 1300);
  return p;
}
(async () => {
  const b = await chromium.launch(), all = [];

  // 1. 運動 this week and before: no 運動の内訳, no gap under the ガイドライン
  const p = await device(b); all.push(p);
  let g = await look(p);
  ok(gone(g), "1. no 運動の内訳 nor its words; 運動のガイドライン there, the card under it as near as the ones above", g);
  // 2. the records as they were, after a reload too
  await p.reload(); await wait(p, 1300);
  const ws = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "workouts") || "[]").map((w) => w.id).sort().join(), P);
  ok(ws === "w1,w2,w3,w4" && gone(await look(p)), "2. after a reload: the same, the 4 records kept", ws);

  // 3. 320 wide and dark: the same
  const s = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(s);
  g = await look(s);
  ok(gone(g), "3. 320 wide and dark: the same, no sideways scroll", g);

  for (const x of all) ok(!x.errs.length && !x.real.length, "no errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})();
