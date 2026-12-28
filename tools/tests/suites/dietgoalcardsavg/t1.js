// からだ (the user's call, 2026-12-18: 「42-1の「見通しの変化」「目標の一覧」を削除して。ほかにも42-2、44をお願い」, the pending
// proposals 42 in part and 44, tools/REMOVED.md): 見通しの変化 and 目標の一覧 taken out, the 体重 plot's 7日平均 (its line, the
// key's 「記録・7日平均」, the point's 「7日平均」), and 設定's 週のまとめのお知らせ. Kept: 目標までの見通し and 区切りの目標, the
// 体脂肪率 plot's 7日平均, the tile's 「最新 … 7日平均 ○ kg」, 寝る時刻のお知らせ, and what was set (the goal and bd2Week).
// Dark at 320 wide, nothing out sideways; no errors; the real notification server never asked. Weights made up
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-18";
const addDays = (d, n) => new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8)) + n)).toISOString().slice(0, 10);
const T = (d) => Date.parse(`${d}T07:30:00+09:00`);
// 70 days down to 12/17: 0.04 kg a day (about 63.0 → 60.2), 体脂肪率 about 24.1 → 22.0
const WEIGHTS = [];
for (let i = 69; i >= 0; i--) {
  const d = addDays("2026-12-17", -i);
  WEIGHTS.push({ id: d, date: d, kg: Math.round((60.2 + 0.04 * i) * 10) / 10, fat: Math.round((22 + 0.03 * i) * 10) / 10, createdAt: T(d) });
}
const SETTINGS = [
  { id: "body", height: 170, age: 30, sex: "m", updatedAt: T("2026-10-01") },
  { id: "weight", target: 58, by: "2027-03-01", updatedAt: T("2026-10-01") },
  { id: "dietStart", date: "2026-10-09", updatedAt: T("2026-10-09") },
  { id: "bd2Week", on: true, at: "07:30", updatedAt: T("2026-11-01") },
];
const GONE = ["見通しの変化", "目標の一覧", "先週の予想より"];
const setting = (p, id) => p.evaluate(({ P, id }) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id) || null), { P, id });
const look = (p) => p.evaluate(() => {
  const shown = (n) => !!n && !n.hidden && getComputedStyle(n).display !== "none" && n.getBoundingClientRect().height > 0;
  const n = (s) => document.querySelectorAll(s).length, legend = document.getElementById("wtLegend");
  return { cards: n("#dt14Fc, .dt14-fc, #dt11Goals, .dt11-goals, .dt11-goal-btn"), part: document.getElementById("part-weight").innerText,
    plan: shown(document.getElementById("wtPlan")), steps: shown(document.getElementById("bd3Steps")),
    wtAvg: n("#wtChart path.avg-line"), wtRaw: n("#wtChart .line.raw"), wtLine: n("#wtChart path.line"), fatAvg: n("#fatChart path.avg-line"),
    legend: legend && !legend.hidden ? legend.innerText.trim() : "", stats: document.getElementById("wtStats").innerText.replace(/\s+/g, " "),
    side: document.documentElement.scrollWidth - innerWidth };
});
const gear = (p) => p.evaluate(() => ({ own: document.querySelectorAll("#bd2WeekForm, #bd2WeekOn, #bd2WeekAt, #bd2WeekFoot").length,
  heads: [...document.querySelectorAll("#bodyGroup .group-head")].map((h) => h.textContent.trim()), bed: document.querySelector("#sleepSetGroup #bd3BedForm") ? [...document.querySelectorAll("#sleepSetGroup .group-head")].map((h) => h.textContent.trim()) : [],
  sheet: document.getElementById("daySheet").innerText, side: document.documentElement.scrollWidth - innerWidth }));
async function device(b, width = 393, dark = false) {
  const p = await phone(b, new Date(`${DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width, height: 852 }, colorScheme: dark ? "dark" : "light" });
  p.real = []; p.sent = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => { p.sent.push(r.request().postData() || ""); return r.fulfill({ status: 404, contentType: "application/json", body: "{}" }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { weights: WEIGHTS, settings: SETTINGS }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P);
  await p.reload(); await wait(p, 1500);
  return p;
}
(async () => {
  const b = await chromium.launch();
  let p = await device(b);
  // 1. the two cards gone; 目標までの見通し and 区切りの目標 kept
  let s = await look(p);
  ok(s.cards === 0 && GONE.every((w) => !s.part.includes(w)), "1. no 見通しの変化 and no 目標の一覧 (cards, buttons, words)", { cards: s.cards, said: GONE.filter((w) => s.part.includes(w)) });
  ok(s.plan && s.steps, "1. 目標までの見通し and 区切りの目標 kept", { plan: s.plan, steps: s.steps });
  // 2. the 体重 plot without its 7日平均; 体脂肪率's kept; the tile's 7日平均 kept
  ok(s.wtAvg === 0 && s.wtRaw === 0 && s.wtLine === 1, "2. 体重 plot: one line, no 7日平均 line", { wtAvg: s.wtAvg, wtRaw: s.wtRaw, wtLine: s.wtLine });
  ok(!/記録|7日平均/.test(s.legend), "2. the key has no 「記録・7日平均」", s.legend);
  ok(s.fatAvg === 1, "2. 体脂肪率 plot's 7日平均 kept", s.fatAvg);
  ok(/最新/.test(s.stats) && /7日平均\s*[\d.]+\s*kg/.test(s.stats), "2. the tile's 「最新 … 7日平均 ○ kg」 kept", s.stats);
  // 3. the gear: no 週のまとめのお知らせ; 寝る時刻のお知らせ kept; bd2Week and the goal kept as they were
  await p.click("#wtSettings"); await wait(p, 900);
  const g = await gear(p);
  ok(g.own === 0 && !g.heads.includes("週のまとめのお知らせ") && !/週のまとめのお知らせ|月曜の時刻/.test(g.sheet), "3. no 週のまとめのお知らせ in the gear", { own: g.own, heads: g.heads });
  ok(g.bed.includes("寝る時刻のお知らせ"), "3. 寝る時刻のお知らせ kept (in 睡眠's settings since 2026-12-28)", g.bed);
  const wk = await setting(p, "bd2Week"), wt = await setting(p, "weight");
  ok(wk && wk.on === true && wk.at === "07:30" && wt && wt.target === 58 && wt.by === "2027-03-01", "3. bd2Week and the goal kept as set", { wk, wt });
  ok(!p.sent.some((x) => /bd2Week|bd2-week|先週の体重/.test(x)), "3. nothing of 週のまとめ sent", p.sent);
  ok(!p.errs.length && !p.real.length, "1–3. no errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 4. dark, 320 wide
  p = await device(b, 320, true);
  s = await look(p);
  ok(s.cards === 0 && s.plan && s.steps && s.wtAvg === 0 && s.fatAvg === 1 && s.side <= 0, "4. dark at 320: as above, nothing out sideways", s.side);
  ok(!p.errs.length && !p.real.length, "4. no errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + e.message); process.exit(1); });
