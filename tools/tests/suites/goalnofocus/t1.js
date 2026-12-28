// 目標's 重点目標 (the user's call, 2026-12-28, tools/REMOVED.md): 「「☆ 重点目標にする いま力を入れる目標です。一覧のいちばん上と、
// つみかさねのページのタイルに出ます。」機能を削除して」. With one marked before (focus) and the mode left on on this device:
// 1 a goal's sheet with neither the button nor the words, この目標を達成にする as before; 2 the list with no 重点 over it, the
// marked goal among the rest by its 期限, every goal there; 3 no 集中モード, シンプル表示 kept and working; 4 急ぎ × 大事: its
// words and its count without 重点目標; 5 つみかさね's 目標: the goal due soonest; 6 the mark still in what is kept, saved over
// too. Dark, 320 wide. No page errors, no real push. The goals are made up
process.env.URL0 = process.env.URL0 || "http://localhost:8765/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-28", T = (d) => Date.parse(`${d}T09:00:00+09:00`);
const G = (id, title, deadline, cells, o = {}) => ({ id, title, criterion: "例の基準", deadline, depth: 2, done: false, createdAt: T("2026-12-08"), mandala: [{ t: `要素${id}`, c: cells }], ...o });
// B, the one marked, is due last; A's one cell is due this week, B's not; C is weighed 大
const GOALS = [G("a", "例の目標A", "2027-02-28", [{ t: "例のマス1", due: "2026-12-30" }, { t: "例のマス2" }]), G("b", "例の目標B", "2027-06-30", [{ t: "例のマス3" }, { t: "例のマス4" }], { focus: true }), G("c", "例の目標C", "2027-03-31", [{ t: "例のマス5", wt: 2 }])];
const wait = (p, ms) => p.waitForTimeout(ms);
const kept = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "goals") || "[]").map((g) => [g.id, g.focus ?? null, g.memo ?? null]), P);
const page = (p) => p.evaluate(() => {
  const q = (s) => document.querySelector(s), t = (x) => (x ? x.textContent.replace(/\s+/g, " ").trim() : null);
  return { heads: [...document.querySelectorAll("#goalList .goal-head span:first-child")].map(t), names: [...document.querySelectorAll("#goalList .title")].map(t), words: q("#sec-goal").textContent.match(/重点|集中モード/g) || [], els: document.querySelectorAll("#goalFocusBtn, #goalFocusLine").length,
    row: [...(q("#goalG18Row")?.children || [])].map(t), quad: [...document.querySelectorAll("#goalQuad .g20-q-head")].map(t), quadFoot: t(q("#goalQuad .g20-quad-foot")), side: document.documentElement.scrollWidth - innerWidth };
});
(async () => {
  const b = await chromium.launch();
  for (const [i, o] of [{}, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }].entries()) {
    const w = i ? "dark 320: " : "", p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: process.env.SHOTS ? 2 : 1, ...o });
    p.setDefaultTimeout(8000); p.real = [];
    await p.context().addInitScript((P) => { window.__pushServer = "https://push.example.test"; }, P);
    await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
    await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
    await seed(p, { goals: GOALS }, "goal"); await p.evaluate((P) => localStorage.setItem(P + "goalFocusOnly", "1"), P); await p.reload(); await wait(p, 1300);
    // 2–4. the page
    let s = await page(p);
    ok(!s.words.length && !s.els, w + "2. no 重点, no 集中モード on the page", s);
    ok(s.heads.join() === "進行中" && s.names.join() === "例の目標A,例の目標C,例の目標B", w + "2. every goal under 進行中, the one marked before by its 期限", [s.heads, s.names]);
    ok(s.row.length === 1 && s.row[0].includes("シンプル表示"), w + "3. シンプル表示 alone in its row", s.row);
    ok(s.quadFoot === "急ぎ：期限かやる日が1週間以内　大事：重み「大」・いまやる".replace(/\s+/g, " ") && /^大事・急がない ?1マス/.test(s.quad[1] || "") && /^急ぎ・大事ではない ?1マス/.test(s.quad[2] || "") && /^どちらでもない ?3マス/.test(s.quad[3] || ""), w + "4. 急ぎ × 大事: the marked goal's cells no longer 大事; its words without it", [s.quad, s.quadFoot]);
    ok(s.side <= 0, w + "nothing out sideways", s.side);
    await p.click("#goalSimpleBtn"); await wait(p, 400);
    ok(!(await p.evaluate(() => document.getElementById("goalQuad").getClientRects().length)), w + "3. シンプル表示 as before");
    await p.click("#goalSimpleBtn"); await wait(p, 400);
    // 1. the sheets of the one marked and one not
    for (const name of ["例の目標B", "例の目標A"]) {
      await p.locator(".goal-open", { hasText: name }).first().click(); await wait(p, 800);
      const d = await p.evaluate(() => { const d = document.getElementById("daySheet"), a = document.getElementById("mAchieve"), c = a.closest(".card").getBoundingClientRect(), pr = document.getElementById("mProgress").getBoundingClientRect(); return { open: d.open, has: d.textContent.match(/重点|いま力を入れる目標/g) || [], els: document.querySelectorAll("#mFocus, #mFocusCard, #mFocusFoot").length, achieve: a.getClientRects().length > 0 && a.textContent, gap: Math.round(c.top - pr.bottom), side: d.scrollWidth - d.clientWidth }; });
      ok(d.open && !d.has.length && !d.els, w + `1. ${name}'s sheet: no 重点目標にする, none of its words`, d);
      ok(d.achieve === "この目標を達成にする" && d.gap >= 8 && d.gap <= 40 && d.side <= 0, w + "1. この目標を達成にする next, set off as cards are", d);
      if (process.env.SHOTS && !i && name === "例の目標A") { await p.evaluate(() => document.getElementById("mAchieve").scrollIntoView({ block: "center" })); await wait(p, 400); await p.screenshot({ path: process.env.SHOTS + "/sheet.png" }); }
      if (name === "例の目標B") { await p.fill("#mMemo", "例のメモ"); await p.locator("#mMemo").evaluate((x) => { x.dispatchEvent(new Event("change", { bubbles: true })); x.blur(); }); await wait(p, 500); }
      await p.click("#sheetDone"); await wait(p, 700);
    }
    const k = await kept(p);
    ok(JSON.stringify(k.find((x) => x[0] === "b")) === '["b",true,"例のメモ"]', w + "6. the mark still kept, its goal saved over", k);
    // 5. つみかさね's tile
    await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 900);
    const t = await p.evaluate(() => document.querySelector('#tsTiles .tile[data-tile="goal"]')?.textContent.replace(/\s+/g, " ") ?? null);
    ok(!!t && t.includes("「例の目標A」の期限まで") && t.includes("次の一歩・例の目標A") && !t.includes("例の目標B"), w + "5. つみかさね's 目標: the goal due soonest and its next step", t);
    ok(!p.errs.length && !p.real.length, w + "no page errors, no real push", { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
