// からだ (the user's call, 2026-12-11: 「「予定の線 予定より ○ kg おくれ … 今週の目安：○/○（○）までに 7日平均 ○ kg」機能を
// 削除して」; the numbers are ○ here): the 予定の線 card (the dashed line to the goal by its 期限 and the 7日平均 on a chart,
// 予定より ○ kg おくれ・先, 予定では…, ○ 日分おくれています…1日 約 ○ kcal へらすペースです, 今週の目安) gone with what made
// it, with a goal, its 期限 and the day the diet began set and weights to show it once. Kept: 目標までの見通し and 目標の一覧
// round where it was, no gap left (the cards as far apart as the others); the goal, its 期限, the day the diet began and
// the weights as they were. 320 wide and dark: the same, no sideways scroll. No errors; the real notification server never asked.
// 目標の一覧 taken out itself at the user's call, 2026-12-18 (tools/REMOVED.md): none now, the cards still as far apart
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-11", T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const addDays = (d, n) => { const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
// made-up weights from 11/1, a little down and up (behind the way to the goal)
const weights = () => { const out = []; let i = 0; for (let d = "2026-11-01"; d <= DAY; d = addDays(d, 1), i++) out.push({ id: d, date: d, kg: Math.round((62 - 0.01 * i + [0, 0.2, -0.1, 0.3, 0.1, -0.2, 0.2][i % 7]) * 10) / 10, createdAt: T(d, 7) }); return out; };
const settings = () => [
  { id: "body", height: 165, age: 25, sex: "m", updatedAt: T("2026-10-01") },
  { id: "weight", target: 58, updatedAt: T("2026-11-01") },
  { id: "weightBy", date: "2027-01-31", updatedAt: T("2026-11-01") },
  { id: "dietStart", date: "2026-11-01", updatedAt: T("2026-11-01") },
];
const ls = (p, k) => p.evaluate(({ P, k }) => localStorage.getItem(P + k), { P, k });
const GONE = ["予定の線", "今週の目安", "期限に間に合わせるには", "7日平均は", "予定より先を行っています", "予定どおり"];
// the からだ page: what it says, the 予定の線 card, the cards shown in order with the room between them
const look = (p) => p.evaluate((GONE) => {
  const sec = document.getElementById("wtPlan")?.parentElement, text = (sec?.innerText || "") + document.body.innerText;
  const cards = [...(sec?.children || [])].filter((x) => x.classList.contains("card") && !x.hidden && getComputedStyle(x).display !== "none" && x.getBoundingClientRect().height > 0);
  const i = cards.findIndex((x) => x.id === "wtPlan"), room = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  // the room over 目標までの見通し, under it, and under the card after it (the usual room between cards)
  const gaps = [room(cards[i - 1], cards[i]), room(cards[i], cards[i + 1]), room(cards[i + 1], cards[i + 2])];
  return { card: !!document.getElementById("dt18Plan"), svg: !!document.querySelector(".dt18-plan-svg, .dt18-k-plan"), said: GONE.filter((w) => text.includes(w)),
    plan: i >= 0, planText: (document.getElementById("wtPlan")?.innerText || "").replace(/\s+/g, " ").slice(0, 40), next: cards[i + 1]?.id || null,
    goals: !document.getElementById("dt11Goals"), gaps, side: document.documentElement.scrollWidth - innerWidth };
}, GONE);
const good = (s) => !s.card && !s.svg && !s.said.length && s.plan && s.goals && s.gaps.every((g) => g !== null && g > 0 && Math.abs(g - s.gaps[0]) <= 1) && s.side <= 0;
async function device(b, o = {}) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { weights: weights(), settings: settings() }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);
  return p;
}
(async () => {
  const b = await chromium.launch(), all = [];
  const p = await device(b); all.push(p);
  const kept = { w: await ls(p, "weights"), s: await ls(p, "settings") };

  // 1. からだ with a goal, its 期限, the day the diet began and weights: no 予定の線, no gap; 目標までの見通し kept (目標の一覧:
  // taken out, 2026-12-18)
  let s = await look(p);
  ok(!s.card && !s.svg && !s.said.length, "1. no 予定の線: no card, no chart, none of its words", s);
  ok(good(s), "1. 目標までの見通し kept, no 目標の一覧 (taken out, 2026-12-18); the cards as far apart as the others, no gap left", s);

  // 2. opened again: still none
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.reload(); await wait(p, 1000);
  s = await look(p);
  ok(good(s), "2. opened again: the same", s);

  // 3. the goal, its 期限, the day the diet began and the weights as they were
  ok((await ls(p, "weights")) === kept.w && (await ls(p, "settings")) === kept.s && JSON.parse(kept.s).some((x) => x.id === "weightBy" && x.date === "2027-01-31"), "3. the goal, its 期限, the day the diet began and the weights kept");
  ok(p.errs.length === 0 && p.real.length === 0, "3. no errors; the real notification server never asked", { errs: p.errs, real: p.real });

  // 4. 320 wide and dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 800 }, colorScheme: "dark" }); all.push(q);
  s = await look(q);
  ok(good(s), "4. 320 dark: no 予定の線, no gap, no sideways scroll", s);
  ok(q.errs.length === 0 && q.real.length === 0, "4. no errors; the real notification server never asked", { errs: q.errs, real: q.real });

  for (const x of all) await x.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
