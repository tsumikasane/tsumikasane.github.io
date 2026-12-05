// 目標 (the user's call, 2026-12-05, asked twice: 「目標ページの「チャートをロックする（見るだけにする） ロックすると、
// チャートのマスを書きかえたり、達成を変えたりできなくなります（› で中は見られます）。目標のページの「いまやる」などからは、
// これまでどおり達成にできます。」機能を削除して」): a goal's chart without チャートをロックする（見るだけにする） nor the words
// under it, for a goal going on and for one achieved; この目標を削除 kept. A goal locked before (its lock kept in its record):
// no ロック中 on its block nor over its chart, its chart open to changes as any other (a check, writing, the 長押し menu).
// 目標でできること without ロック; となりの要素へ, beside it, kept. The other goals kept as they were. 320 wide, no sideways
// scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-05";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const rest = (n) => Array(n).fill(null);
// a goal going on; one achieved; one locked before
const G1 = { id: "g1", title: "TOEIC 800点をとる", criterion: "TOEIC 800点", deadline: "2027-03-31", depth: 2, done: false, createdAt: T("2026-11-01", 9),
  mandala: [{ t: "単語", c: [{ t: "単語帳1周", d: true, at: T("2026-11-20", 9) }, { t: "公式の単語帳" }, ...rest(6)] }, { t: "模試" }, { t: "文法" }, ...rest(5)] };
const G2 = { id: "g2", title: "10km を走る", criterion: "10km を止まらずに", deadline: "2026-11-30", depth: 2, done: true, doneAt: T("2026-11-28", 18), createdAt: T("2026-10-01", 9),
  mandala: [{ t: "5km", d: true, at: T("2026-10-20", 9) }, { t: "8km", d: true, at: T("2026-11-10", 9) }, { t: "10km", d: true, at: T("2026-11-28", 18) }, ...rest(5)] };
const G3 = { id: "g3", title: "簿記3級に合格する", criterion: "簿記3級に合格", deadline: "2027-02-28", depth: 2, done: false, lock: true, createdAt: T("2026-11-05", 9),
  mandala: [{ t: "仕訳", c: [{ t: "テキスト1章" }, ...rest(7)] }, { t: "過去問" }, { t: "模試" }, ...rest(5)] };
const GONE = ["チャートをロック", "見るだけにする", "ロックすると", "達成を変えたりできなくなります", "ロック中"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
// the chart's sheet: anything of the lock, and what is kept
const look = (p, GONE) => p.evaluate((GONE) => {
  const d = document.getElementById("daySheet"), vis = (x) => !!x && x.getClientRects().length > 0;
  return { btn: !!document.getElementById("mLock"), line: !!document.getElementById("mLockLine"), words: GONE.filter((w) => d.innerText.includes(w)),
    lockWord: /(?<!ブ)ロック/.test(d.innerText), locked: document.getElementById("mandalaView").classList.contains("locked"),
    readOnly: [...document.querySelectorAll("#mandalaView .m-cell textarea")].filter((t) => t.readOnly).length,
    del: vis(document.getElementById("mDelete")) && document.getElementById("mDelete").textContent.trim() };
}, GONE);
const block = (p, name) => p.evaluate((name) => [...document.querySelectorAll(".goal")].find((x) => x.querySelector(".title")?.textContent.includes(name))?.innerText.replace(/\s+/g, " ") ?? "", name);
const menuOf = (p, k) => p.evaluate((k) => document.querySelector(`.m-cell[data-k="${k}"]`).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), k);
const menu = (p) => p.evaluate(() => (document.getElementById("mMenu").hidden ? [] : [...document.querySelectorAll("#mMenu button")].map((x) => x.textContent.trim())));
const side = (p) => p.evaluate(() => { const d = document.getElementById("daySheet"); return Math.max(document.documentElement.scrollWidth - innerWidth, d.open ? d.scrollWidth - d.clientWidth : 0); });
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
const open = async (p, name) => { await p.locator(".goal-open", { hasText: name }).first().click(); await wait(p, 900); };
async function device(b, o = {}) {
  const p = await phone(b, at("18:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { goals: [G1, G2, G3] }, "goal"); await wait(p, 600);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. a goal going on: no チャートをロックする（見るだけにする）, not its words; この目標を削除 kept
  await open(p, "TOEIC 800点をとる");
  let s = await look(p, GONE);
  ok(!s.btn && !s.line && !s.words.length && !s.lockWord, "1. going on: no チャートをロックする（見るだけにする）, not the words under it", s);
  ok(!s.locked && !s.readOnly && s.del === "この目標を削除", "1. the chart open to writing; この目標を削除 kept", s);
  await closeSheet(p);

  // 2. an achieved goal (under 達成): no ロック either
  await p.click('#goalFilters [data-filter="done"]'); await wait(p, 400);
  await open(p, "10km を走る");
  s = await look(p, GONE);
  ok(!s.btn && !s.line && !s.words.length && !s.lockWord, "2. achieved: no チャートをロックする, not its words", s);
  await closeSheet(p);
  await p.click('#goalFilters [data-filter="active"]'); await wait(p, 400);

  // 3. the goal locked before: no ロック中 on its block nor over its chart; a check, writing and the 長押し menu as on any chart
  const bl = await block(p, "簿記3級に合格する");
  ok(bl.length > 0 && !/(?<!ブ)ロック/.test(bl), "3. locked before: no ロック中 on its block", bl);
  await open(p, "簿記3級に合格する");
  s = await look(p, GONE);
  ok(!s.btn && !s.line && !s.words.length && !s.lockWord && !s.locked && !s.readOnly, "3. locked before: nothing said over the chart, nothing read-only", s);
  await p.click('.m-cell[data-k="2"] [data-role="check"]', { force: true }); await wait(p, 500);
  let g = (await ls(p, "goals")).find((x) => x.id === "g3");
  ok(g.mandala[2].d === true && !!g.mandala[2].at, "3. locked before: a check takes (模試 達成)", g.mandala[2]);
  await p.evaluate(() => document.querySelector('textarea[data-k="3"]').focus()); await p.keyboard.insertText("計算ドリル"); await wait(p, 200);
  await p.evaluate(() => document.querySelector('textarea[data-k="3"]').blur()); await wait(p, 500);
  g = (await ls(p, "goals")).find((x) => x.id === "g3");
  ok(g.mandala[3]?.t === "計算ドリル", "3. locked before: writing in a cell takes", g.mandala[3]);
  await menuOf(p, 1); await wait(p, 400);
  const items = await menu(p);
  ok(items.length > 0, "3. locked before: the 長押し menu opens", items);
  await closeSheet(p);

  // 4. 目標でできること: no ロック; となりの要素へ, beside it, kept
  await p.click("#goalSettings"); await wait(p, 600);
  await p.click("#goalHelpOpen"); await wait(p, 400);
  const rows = await p.evaluate(() => [...document.querySelectorAll("#goalHelpList dt")].map((d) => [d.textContent.trim(), d.nextElementSibling?.textContent.trim() || ""]));
  ok(rows.length > 0 && !rows.some(([t, d]) => /(?<!ブ)ロック|見るだけ/.test(t + d)), "4. できること: no ロック", rows.filter(([t, d]) => /(?<!ブ)ロック|見るだけ/.test(t + d)));
  ok(J(rows.find(([t]) => t === "となりの要素へ")) === J(["となりの要素へ", "要素の中で ‹ › を押すか、チャートを左右にスワイプすると、となりの要素へ移ります。"]), "4. できること: となりの要素へ kept", rows.find(([t]) => t === "となりの要素へ"));
  await p.click("#goalHelpClose"); await wait(p, 200);
  await closeSheet(p);

  // 5. the goals: the two others as they were; the one locked before keeps its lock in its record, with the check and the writing
  const gs = await ls(p, "goals");
  ok(gs.length === 3 && J(gs.find((x) => x.id === "g1")) === J(G1) && J(gs.find((x) => x.id === "g2")) === J(G2), "5. the two others: as they were", gs);
  g = gs.find((x) => x.id === "g3");
  ok(g.lock === true && J(g.mandala.slice(0, 2)) === J(G3.mandala.slice(0, 2)) && g.title === G3.title && g.deadline === G3.deadline, "5. locked before: its lock kept in the record, the rest of it as it was", g);
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 6. 320 wide: the chart locked before, without anything of it, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await open(q, "簿記3級に合格する");
  s = await look(q, GONE);
  ok(!s.btn && !s.line && !s.words.length && !s.lockWord && !s.locked && (await side(q)) <= 0, "6. 320 wide: no ロック, no sideways scroll", { s, side: await side(q) });
  ok(!q.errs.length && !q.real.length, "6. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
