// 目標's list (the user's calls, 2026-12-28, tools/REMOVED.md): 「「あと○日 ○/○/○（○） 達成基準：…」ここに文言が出る機能を削除して」 and
// 「「○/○から（あと○日)」ここに文言が出る機能を削除して」. A block has its name and how far it has got, with no days left, no 期限, no
// 達成基準, no start day: 1 ブロック, ミニチャート and コンパクト alike, a シンプル one too; its sections, their order, the count of 要素
// and the pace as before. 2 達成: the day it was achieved, and the day one was given up, as before. 3 what is kept as it was,
// and the goal open has its 期限, 達成基準 and 始める日. 393, and dark 320 wide: nothing out sideways. No page errors, no real
// push. The goals are made up
process.env.URL0 = process.env.URL0 || "http://localhost:8765/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-28", T = (d) => Date.parse(`${d}T09:00:00+09:00`), SHOTS = process.env.SHOTS;
const G = (id, title, o = {}) => ({ id, title, criterion: `例の基準${id}\n二行目`, deadline: "2027-03-31", depth: 2, done: false, createdAt: T("2026-12-08"), mandala: [{ t: `例の要素${id}1`, d: true, at: T("2026-12-20") }, { t: `例の要素${id}2` }], ...o });
const GOALS = [G("a", "例の目標A"), G("b", "例の目標B", { deadline: "2026-12-20" }), G("c", "例の目標C", { startOn: "2027-01-01" }), G("d", "例の目標D", { startOn: "2026-12-31", deadline: null }), G("e", "例の目標E", { deadline: DAY }),
  G("s", "例の目標S", { simple: true, deadline: null }), G("x", "例の目標X", { done: true, doneAt: T("2026-12-25") }), G("q", "例の目標Q", { pausedAt: T("2026-12-24"), quit: { at: T("2026-12-24"), why: "" } })];
const wait = (p, ms) => p.waitForTimeout(ms);
const list = (p) => p.evaluate(() => {
  const t = (x) => (x ? x.innerText.replace(/\s+/g, " ").trim() : null);
  return { heads: [...document.querySelectorAll("#goalList .goal-head span:first-child")].map(t), names: [...document.querySelectorAll("#goalList .title")].map(t),
    blocks: Object.fromEntries([...document.querySelectorAll("#goalList > .goal")].map((g) => [t(g.querySelector(".title")), { text: g.textContent.replace(/\s+/g, " ").trim(), pct: t(g.querySelector(".pct")), els: t(g.querySelector(".els")), pace: !!g.querySelector(".goal-pace"), meta: t(g.querySelector(".goal-meta")), shown: g.getClientRects().length > 0 }])),
    side: document.documentElement.scrollWidth - innerWidth };
});
const WORDS = /あと|から（|達成基準|例の基準|二行目|期限|過ぎ|きょうまで|\d{4}\/\d|\d+\/\d+（/;
(async () => {
  const b = await chromium.launch();
  for (const [i, o] of [{}, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }].entries()) {
    const w = i ? "dark 320: " : "", p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: SHOTS ? 2 : 1, ...o });
    p.setDefaultTimeout(8000); p.real = [];
    await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
    await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
    await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
    await seed(p, { goals: GOALS }, "goal"); await wait(p, 900);
    const before = await p.evaluate((P) => localStorage.getItem(P + "goals"), P);
    // 1. the three ways the list is shown
    for (const [v, name] of [["", "ブロック"], ["mini", "ミニチャート"], ["compact", "コンパクト"]]) {
      await p.selectOption("#goalListView", v); await wait(p, 400);
      const s = await list(p), bs = Object.entries(s.blocks);
      ok(s.heads.join() === "期限切れ,進行中,これから" && s.names.join() === "例の目標B,例の目標E,例の目標A,例の目標S,例の目標C,例の目標D", `${w}1. ${name}: its sections and their order as before`, [s.heads, s.names]);
      ok(bs.length === 6 && bs.every(([, x]) => x.shown && !WORDS.test(x.text) && x.meta === null), `${w}1. ${name}: no あと ○ 日, no 期限, no 達成基準, no ○/○から on any`, bs.filter(([, x]) => WORDS.test(x.text) || x.meta !== null));
      ok(bs.every(([n, x]) => x.pct === "50%" && x.els === `${n === "例の目標S" ? "達成" : "要素"} 1/2`), `${w}1. ${name}: 50% and 1/2 as before`, bs.map(([n, x]) => [n, x.pct, x.els]));
      ok(s.blocks["例の目標A"].pace && !s.blocks["例の目標C"].pace, `${w}1. ${name}: the pace as before`);
      ok(s.side <= 0, `${w}1. ${name}: nothing out sideways`, s.side);
      if (SHOTS) { await p.evaluate(() => { const y = document.querySelector("#goalList").getBoundingClientRect().top + scrollY - 160; scrollTo(0, y); }); await wait(p, 300); await p.screenshot({ path: `${SHOTS}/${i ? "dark-" : ""}${v || "block"}.png` }); }
    }
    await p.selectOption("#goalListView", ""); await wait(p, 300);
    // 2. 達成
    await p.click('#goalFilters button[data-filter="done"]'); await wait(p, 500);
    let s = await list(p);
    ok(/に達成$/.test(s.blocks["例の目標X"]?.meta || "") && s.blocks["例の目標X"].meta.includes("12/25") && /にやめた$/.test(s.blocks["例の目標Q"]?.meta || ""), w + "2. 達成: the day achieved and the day given up as before", s.blocks);
    ok(Object.values(s.blocks).every((x) => !/達成基準|例の基準|期限|あと/.test(x.text)), w + "2. 達成: no 達成基準 on them", s.blocks);
    await p.click('#goalFilters button[data-filter="active"]'); await wait(p, 500);
    // 3. the goal open: its fields; nothing kept changed
    await p.locator(".goal-open", { hasText: "例の目標C" }).first().click(); await wait(p, 900);
    const f = await p.evaluate(() => { const v = (id) => { const n = document.getElementById(id); return n && n.getClientRects().length ? n.value : null; }; return { d: v("mDeadline"), c: v("mCriterion"), s: document.getElementById("mStartDay")?.value, foot: document.getElementById("mStartFoot")?.textContent }; });
    ok(f.d === "2027-03-31" && f.c === "例の基準c\n二行目" && f.s === "2027-01-01" && /^あと 4 日で始まります/.test(f.foot || ""), w + "3. the goal open: its 期限, 達成基準 and 始める日", f);
    await p.click("#sheetDone"); await wait(p, 600);
    ok((await p.evaluate((P) => localStorage.getItem(P + "goals"), P)) === before, w + "3. the goals kept as they were");
    ok(!p.errs.length && !p.real.length, w + "no page errors, no real push", { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
