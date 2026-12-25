// 目標 (the user's call, 2026-12-05: 「目標ページの「手ごたえ 達成したマスを長押しして「手ごたえ」を付けると、どの要素が
// むずかしいかが分かります。」機能を削除して」): a goal's chart without its 手ごたえ (the heading and card under the goal, the
// words in it, the mark over a cell done, the group in a done cell's 長押し menu), for a goal going on and for one achieved;
// チャートの記録 followed by マスの写真 (よく進める曜日・時間帯, between them, taken out 2026-12-25), and nothing of it in the 目次. The 手ごたえ given before kept in the records. A cell
// still to do keeps its days over its words and 曜日を変える in its menu. 目標でできること's row reads 写真・重み.
// 320 wide, no sideways scroll; no errors; the real notification server never asked
// (目標でできること, where this looked too, taken out at the user's call, 2026-12-09, tools/REMOVED.md: looked for as gone)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-05";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const rest = (n) => Array(n).fill(null);
// a goal going on: 単語 with two cells done (given むずかしい and かんたん) and one still to do on 月金; 文法 done, given むずかしい;
// an achieved goal, its cells done given ふつう and むずかしい
const G1 = { id: "g1", title: "TOEIC 800点をとる", criterion: "TOEIC 800点", deadline: "2027-03-31", depth: 2, done: false, createdAt: T("2026-11-01", 9),
  mandala: [{ t: "単語", c: [{ t: "単語帳1周", d: true, at: T("2026-12-01", 9), feel: 3 }, { t: "単語帳2周", d: true, at: T("2026-12-03", 9), feel: 1 }, { t: "公式の単語帳", wd: [1, 5] }, ...rest(5)] },
    { t: "模試" }, { t: "文法", d: true, at: T("2026-12-02", 20), feel: 3 }, ...rest(5)] };
const G2 = { id: "g2", title: "10km を走る", criterion: "10km を止まらずに", deadline: "2026-11-30", depth: 2, done: true, doneAt: T("2026-11-28", 18), createdAt: T("2026-10-01", 9),
  mandala: [{ t: "5km", d: true, at: T("2026-10-20", 9), feel: 2 }, { t: "8km", d: true, at: T("2026-11-10", 9), feel: 3 }, { t: "10km", d: true, at: T("2026-11-28", 18) }, ...rest(5)] };
const ALL = [G1, G2];
const GONE = ["手ごたえ", "達成したマスを長押しして", "どの要素がむずかしいか", "むずかしいが多いのは", "むずかしかったマスはありません", "もっと小さく分けると"];
const FEEL = ["かんたん", "ふつう", "むずかしい"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
// the chart's sheet: anything of the 手ごたえ; the heading after チャートの記録 (よく進める曜日・時間帯, between them, taken out 2026-12-25); the 目次; the marks over the cells
const look = (p) => p.evaluate((GONE) => {
  const d = document.getElementById("daySheet");
  const heads = [...document.querySelectorAll("#mRoot h3.group-head")].map((h) => h.textContent.trim());
  return { id: !!document.getElementById("mFeel"),
    parts: document.querySelectorAll(".m-feel, .m-feel-card, .m-menu-feel, .feel-tiles, .feel-tile, .feel-list, .feel-go, [aria-label='手ごたえ'], [title^='手ごたえ']").length,
    words: GONE.filter((w) => d.innerText.includes(w)), head: heads.includes("手ごたえ"), next: heads[heads.indexOf("チャートの記録") + 1] ?? null,
    toc: [...document.querySelectorAll("#mToc option")].map((o) => o.textContent.trim()).filter((t) => t.includes("手ごたえ")),
    marks: [...document.querySelectorAll("#mGrid .m-cell .m-top")].filter((x) => !x.hidden).map((x) => x.innerText.replace(/\s+/g, " ").trim()).filter((t) => /[易難]/.test(t)) };
}, GONE);
const none = (s) => !s.id && !s.parts && !s.words.length && !s.head && !s.toc.length && !s.marks.length;
const menuOf = (p, k) => p.evaluate((k) => document.querySelector(`#mGrid .m-cell[data-k="${k}"]`).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), k);
const menu = (p) => p.evaluate(() => (document.getElementById("mMenu").hidden ? null : { buttons: [...document.querySelectorAll("#mMenu button")].map((x) => x.textContent.trim()), text: document.getElementById("mMenu").innerText,
  group: document.querySelectorAll("#mMenu .m-menu-feel, #mMenu [aria-label='手ごたえ']").length }));
const noFeel = (m) => !!m && m.buttons.length > 0 && !m.group && !m.text.includes("手ごたえ") && !m.buttons.some((b) => FEEL.includes(b));
// a press elsewhere in the sheet puts the menu away
const away = (p) => p.evaluate(() => document.getElementById("mWhy").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))).then(() => wait(p, 300));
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
  await seed(p, { goals: ALL }, "goal"); await wait(p, 600);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. a goal going on: no 手ごたえ under it, no mark over 文法 (done, given むずかしい), nothing of it in 文法's 長押し menu
  await open(p, "TOEIC 800点をとる");
  let s = await look(p);
  ok(none(s), "1. going on: no 手ごたえ heading, card, words or marks", s);
  ok(s.next === "マスの写真", "1. チャートの記録, then マスの写真", s.next);
  await menuOf(p, 2); await wait(p, 400);
  let m = await menu(p);
  ok(noFeel(m), "1. 文法 (done)'s 長押し menu: no 手ごたえ, no かんたん・ふつう・むずかしい", m);
  await away(p);

  // 2. inside 単語: no mark over the two cells done; 公式の単語帳 keeps 月金 over its words and 曜日を変える in its menu
  await p.click('#mGrid .m-cell[data-k="0"] [data-role="open"]'); await wait(p, 600);
  s = await look(p);
  ok(none(s), "2. inside 単語: nothing of the 手ごたえ, no mark over 単語帳1周・2周", s);
  ok((await p.evaluate(() => document.querySelector('#mGrid .m-cell[data-k="2"] .m-wd')?.textContent)) === "月金", "2. 公式の単語帳: 月金 over its words, kept");
  await menuOf(p, 0); await wait(p, 400);
  m = await menu(p);
  ok(noFeel(m), "2. 単語帳1周 (done)'s 長押し menu: no 手ごたえ", m);
  await away(p);
  await menuOf(p, 2); await wait(p, 400);
  m = await menu(p);
  ok(!!m && m.buttons.includes("曜日を変える（月金）") && noFeel(m), "2. 公式の単語帳 (still to do)'s 長押し menu: 曜日を変える（月金） kept", m);
  await away(p);
  await closeSheet(p);

  // 3. an achieved goal (under 達成), its cells given 手ごたえ before: nothing of it
  await p.click('#goalFilters [data-filter="done"]'); await wait(p, 400);
  await open(p, "10km を走る");
  s = await look(p);
  ok(none(s), "3. achieved (手ごたえ given before): no heading, card, words or marks", s);
  await menuOf(p, 1); await wait(p, 400);
  m = await menu(p);
  ok(m === null || (!m.group && !m.text.includes("手ごたえ") && !m.buttons.some((x) => FEEL.includes(x))), "3. 8km's 長押し menu: no 手ごたえ", m);
  await closeSheet(p);
  await p.click('#goalFilters [data-filter="active"]'); await wait(p, 400);

  // 4. 目標でできること: gone, nothing of it in 目標's 設定 (taken out at the user's call, 2026-12-09, tools/REMOVED.md).
  // Before, here: 写真・重み, with no 手ごたえ
  await p.click("#goalSettings"); await wait(p, 600);
  const helpLeft = await p.evaluate(() => ({ els: document.querySelectorAll("#goalHelp, #goalHelpOpen, #goalHelpFind, #goalHelpList").length, words: (document.getElementById("goalSetGroup")?.textContent || "").includes("できること") }));
  ok(!helpLeft.els && !helpLeft.words, "4. 目標でできること: gone (taken out, 2026-12-09), nothing of it in 設定", helpLeft);
  await closeSheet(p);

  // 5. the goals as they were, the 手ごたえ given before kept in their records
  const gs = await ls(p, "goals");
  ok(gs.length === 2 && ALL.every((g) => J(gs.find((x) => x.id === g.id)) === J(g)), "5. the goals as they were, the 手ごたえ given before kept", gs.map((g) => [g.id, J(g.mandala).match(/"feel":\d/g)]));
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 6. 320 wide: the goal going on, nothing of it, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await open(q, "TOEIC 800点をとる");
  s = await look(q);
  ok(none(s) && (await side(q)) <= 0, "6. 320 wide: nothing of the 手ごたえ, no sideways scroll", { s, side: await side(q) });
  ok(!q.errs.length && !q.real.length, "6. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
