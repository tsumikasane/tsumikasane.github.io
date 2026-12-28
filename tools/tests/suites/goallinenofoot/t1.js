// 目標's 期限の見通し (the user's call, 2026-12-28, IMG_2172, tools/REMOVED.md): 「「縦の線がきょうです。帯は始めた日から期限まで、
// 色の部分が進み具合です。」の文言を表示する機能を削除して」. 1 none of the words on the page, no empty line left under the bars;
// 2 the card, its bars (the start to the 期限, how far, today's line), the days beside them and its heading as before;
// 3 a bar pressed, its goal opens; 4 dark, 320 wide: nothing out sideways. No page errors, no real push. The goals are made up
process.env.URL0 = process.env.URL0 || "http://localhost:8765/";
const { chromium } = require("playwright");
const { phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-28", T = (d) => Date.parse(`${d}T09:00:00+09:00`);
const M = () => [{ t: "例の要素", c: [{ t: "例のマス1", d: true, at: T("2026-12-20") }, { t: "例のマス2" }] }];
const G = (id, title, deadline, o = {}) => ({ id, title, criterion: "例の基準", deadline, depth: 2, done: false, createdAt: T("2026-12-08"), mandala: M(), ...o });
const GOALS = [G("a", "例の目標A", "2027-03-28"), G("b", "例の目標B", "2027-01-31", { startOn: "2027-01-10" }), G("c", "例の目標C", "2026-12-25")];
const wait = (p, ms) => p.waitForTimeout(ms);
const look = (p) => p.evaluate(() => {
  const q = (s, r = document) => r.querySelector(s), box = q("#goalLine"), card = q(".gl-card", box), list = q(".gl-list", box), last = list?.lastElementChild?.getBoundingClientRect(), c = card?.getBoundingClientRect(), f = list?.firstElementChild?.getBoundingClientRect();
  return { shown: !!card && card.getClientRects().length > 0, head: q(".goal-head", box)?.textContent, kids: card ? [...card.children].map((x) => x.tagName) : [], words: q("#sec-goal").textContent.match(/縦の線|色の部分|帯は/g) || [],
    rows: [...box.querySelectorAll(".gl-row")].map((r) => ({ n: q(".gl-name", r).textContent, end: q(".gl-end", r).textContent, bar: q(".gl-bar", r).className, today: !!q(".gl-today", r), said: r.getAttribute("aria-label") })),
    pads: c && f && last ? [Math.round(f.top - c.top), Math.round(c.bottom - last.bottom)] : null, page: document.documentElement.scrollWidth - innerWidth };
});
(async () => {
  const b = await chromium.launch();
  for (const [i, o] of [{}, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }].entries()) {
    const w = i ? "4. dark 320: " : "", p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: process.env.SHOTS ? 2 : 1, ...o });
    p.setDefaultTimeout(8000); p.real = [];
    await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
    await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
    await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
    await seed(p, { goals: GOALS }, "goal"); await wait(p, 900);
    const s = await look(p);
    ok(!s.words.length, w + "1. none of the words", s.words);
    ok(s.kids.join() === "UL" && s.pads && Math.abs(s.pads[0] - s.pads[1]) <= 1, w + "1. the bars alone in the card, as much room under them as over them", { kids: s.kids, pads: s.pads });
    ok(s.shown && s.head === "期限の見通し12/8〜3/28", w + "2. the card, its heading with its days", s.head);
    ok(s.rows.map((x) => `${x.n} ${x.end}`).join() === "例の目標C 12/25,例の目標B 1/31,例の目標A 3/28" && s.rows.every((x) => x.today) && s.rows[0].bar.includes("late") && s.rows[1].bar.includes("later") && s.rows.every((x) => /から .*まで、いま \d+%$/.test(x.said)), w + "2. its bars, by their 期限, each with today's line; what is read out", s.rows);
    ok(s.page <= 0, w + "nothing out sideways", s.page);
    if (process.env.SHOTS) { await p.evaluate(() => document.querySelector("#goalLine").scrollIntoView({ block: "center" })); await wait(p, 400); await p.locator("#goalLine").screenshot({ path: `${process.env.SHOTS}/line-${i ? "320" : "393"}.png` }); }
    await p.locator("#goalLine .gl-row", { hasText: "例の目標A" }).click(); await wait(p, 800);
    ok(await p.evaluate(() => { const d = document.getElementById("daySheet"); return !!d && d.open && d.textContent.includes("例の目標A"); }) || await p.evaluate(() => [...document.querySelectorAll("dialog[open]")].some((d) => [...d.querySelectorAll("input,textarea")].some((x) => x.value === "例の目標A") || d.textContent.includes("例の目標A"))), w + "3. a bar pressed: its goal opens");
    ok(!p.errs.length && !p.real.length, w + "no page errors, no real push", { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
