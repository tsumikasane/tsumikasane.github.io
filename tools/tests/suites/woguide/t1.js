// 運動's 「運動のガイドライン」 (the week's 有酸素 minutes out of 150 and 筋トレ days out of 2 as bars, 「1週間に有酸素150分（ランは
// 1分を2分として）と、筋トレ2日が目安です（WHO・厚生労働省）。」 and 「今週はガイドラインに届いています」): taken out at the
// user's call, 2026-12-10. With enough 運動 this week to reach it (a run counted twice, a walk, 筋トレ on 2 days) and the weeks
// before: no card, none of its words; the cards all as near to each other as before (no gap left); 今週の運動 still there (休養日, kept then,
// taken out itself at the user's call, 2026-12-23)
// (トレーニングの負荷: taken out itself at the user's call, 2026-12-17, tools/REMOVED.md (wonoload): not there); the records as they were, after a reload too. 320 wide and dark: the same. No errors; the real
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
  { id: "w3", date: "2026-12-09", type: "ウォーキング", minutes: 100, createdAt: T("2026-12-09", "08:00") },
  { id: "w4", date: "2026-12-10", type: "筋トレ", exercise: "スクワット", kg: 30, reps: 10, sets: 3, createdAt: T("2026-12-10", "07:30") },
  { id: "w5", date: "2026-11-24", type: "ウォーキング", minutes: 40, createdAt: T("2026-11-24", "08:00") },
  { id: "w6", date: "2026-11-17", type: "ランニング", km: 3, minutes: 20, createdAt: T("2026-11-17", "07:00") },
];
const WORDS = /運動のガイドライン|有酸素（中くらいの強さで）|\/ 150 分|\/ 2 日|ガイドラインに届いています|WHO・厚生労働省|ランは1分を2分として/;
const look = (p) => p.evaluate(() => {
  const part = document.getElementById("part-workout");
  const shown = (e) => e && !e.hidden && e.getClientRects().length > 0 && !e.classList.contains("sr-only");
  const kids = part ? [...part.children].filter(shown) : [];
  const gaps = kids.slice(1).map((k, i) => Math.round(k.getBoundingClientRect().top - kids[i].getBoundingClientRect().bottom));
  return { text: part ? part.innerText.replace(/\s+/g, " ") : "", guide: !!document.querySelector("#dt11Guide, .dt11-guide, .dt11-guide-row"),
    rest: shown(document.getElementById("dt12Rest")), load: shown(document.getElementById("dt11Load")), cards: kids.length, gaps,
    side: document.documentElement.scrollWidth - innerWidth };
});
const gone = (g) => !!g && !g.guide && !WORDS.test(g.text) && g.cards > 5 && Math.max(...g.gaps) - Math.min(...g.gaps) <= 1 && g.side <= 0;
const kept = (g) => /今週の運動/.test(g.text) && !g.rest && !g.load && !/休養日|トレーニングの負荷/.test(g.text);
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

  // 1. a week that reaches the guideline: no card, none of its words, no gap left
  const p = await device(b); all.push(p);
  let g = await look(p);
  ok(gone(g), "1. no 運動のガイドライン nor its words; the cards as near to each other as before", g);
  // 2. the like cards kept
  ok(kept(g), "2. 今週の運動 still there (トレーニングの負荷 and 休養日: taken out themselves, 2026-12-17 and 12-23)", g);
  // 3. the records as they were, after a reload too
  await p.reload(); await wait(p, 1300);
  const ws = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "workouts") || "[]").map((w) => w.id).sort().join(), P);
  g = await look(p);
  ok(ws === "w1,w2,w3,w4,w5,w6" && gone(g) && kept(g), "3. after a reload: the same, the 6 records kept", ws);

  // 4. 320 wide and dark: the same
  const s = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(s);
  g = await look(s);
  ok(gone(g) && kept(g), "4. 320 wide and dark: the same, no sideways scroll", g);

  for (const x of all) ok(!x.errs.length && !x.real.length, "no errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})();
