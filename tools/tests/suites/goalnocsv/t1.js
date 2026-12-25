// 目標 (the user's call, 2026-12-05, asked twice: 「目標ページの「表（CSV）で書き出す マスを1行ずつ、段・達成した日・期限・数・
// メモなどと一緒に、表計算のアプリで開ける形で書き出します。」機能を削除して」): a goal's chart without 表（CSV）で書き出す nor
// the words under it, for a goal going on (its cells counted, with 期限 and memos, as the table had them) and for one
// achieved; nothing downloaded. この目標を削除 right under 分割の回数 now (ファイルで送る, 宣言カードを画像で保存,
// この目標を複製 and この目標を保留にする, between them, taken out too since, at the user's call, 2026-12-05). 目標でできること without
// 送る・書き出す (its 表（CSV）, ファイルで送る and 複製 all taken out). 記録's own 表にして書き出す（CSV）, kept then, taken out too
// at the user's call, 2026-12-19 (「124、125,127をお願い」). The goals kept
// as they were. 320 wide, no sideways scroll; no errors; the real notification server never asked
// (目標でできること, where this looked too, taken out at the user's call, 2026-12-09, tools/REMOVED.md: looked for as gone)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-05";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const rest = (n) => Array(n).fill(null);
// a goal going on: a cell done, one counted, one with a 期限 and a memo; one achieved
const G1 = { id: "g1", title: "TOEIC 800点をとる", criterion: "TOEIC 800点", deadline: "2027-03-31", depth: 2, done: false, createdAt: T("2026-11-01", 9),
  mandala: [{ t: "単語", c: [{ t: "単語帳1周", d: true, at: T("2026-11-20", 9) }, { t: "単語帳2周", n: 300, u: "ページ", v: 120, vt: T("2026-12-01", 9) }, ...rest(6)] },
    { t: "文法", due: "2026-12-20", m: "毎朝15分" }, { t: "模試" }, ...rest(5)] };
const G2 = { id: "g2", title: "10km を走る", criterion: "10km を止まらずに", deadline: "2026-11-30", depth: 2, done: true, doneAt: T("2026-11-28", 18), createdAt: T("2026-10-01", 9),
  mandala: [{ t: "5km", d: true, at: T("2026-10-20", 9) }, { t: "8km", d: true, at: T("2026-11-10", 9) }, { t: "10km", d: true, at: T("2026-11-28", 18) }, ...rest(5)] };
const GONE = ["表（CSV）で書き出す", "表計算のアプリで開ける形で書き出します", "段・達成した日・期限・数・メモ"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
// the chart's sheet: anything of 表（CSV）で書き出す, and what is kept
const look = (p, GONE) => p.evaluate((GONE) => {
  const d = document.getElementById("daySheet"), vis = (x) => !!x && x.getClientRects().length > 0, t = (id) => document.getElementById(id)?.textContent.trim();
  const foot = d.querySelector(".card.m-split"); // (its words and この目標をやめる: taken out at the user's call, 2026-12-25, tools/REMOVED.md)
  return { btn: !!document.getElementById("mCsv"), words: GONE.filter((w) => d.innerText.includes(w)),
    copy: !!document.getElementById("mCopy"), pause: !!document.getElementById("mPause"),
    afterSplit: !!foot && (() => { let n = foot.nextElementSibling; while (n && !vis(n)) n = n.nextElementSibling; return !!n?.querySelector(":scope > #mDelete"); })() };
}, GONE);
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
  p.real = []; p.downloads = [];
  p.on("download", (d) => p.downloads.push(d.suggestedFilename()));
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { goals: [G1, G2] }, "goal"); await wait(p, 600);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. a goal going on: no 表（CSV）で書き出す, not its words; この目標を削除 right under 分割の回数 (ファイルで送る,
  // 宣言カードを画像で保存, この目標を複製 and 保留 taken out too, 2026-12-05)
  await open(p, "TOEIC 800点をとる");
  let s = await look(p, GONE);
  ok(!s.btn && !s.words.length, "1. going on: no 表（CSV）で書き出す, not the words under it", s);
  ok(!s.copy && !s.pause && s.afterSplit, "1. この目標を削除 right under 分割の回数 (ファイルで送る, 宣言カード, 複製 and 保留 taken out too, 2026-12-05)", s);
  await closeSheet(p);

  // 2. an achieved goal (under 達成): no 表（CSV）で書き出す either
  await p.click('#goalFilters [data-filter="done"]'); await wait(p, 400);
  await open(p, "10km を走る");
  s = await look(p, GONE);
  ok(!s.btn && !s.words.length, "2. achieved: no 表（CSV）で書き出す, not its words", s);
  await closeSheet(p);
  await p.click('#goalFilters [data-filter="active"]'); await wait(p, 400);

  // 3. 目標でできること: gone, nothing of it in 目標's 設定 (taken out at the user's call, 2026-12-09, tools/REMOVED.md).
  // Before, here: no 送る・書き出す (its 表（CSV）, ファイルで送る and 複製 all taken out, 2026-12-05); no CSV anywhere in it
  await p.click("#goalSettings"); await wait(p, 600);
  const helpLeft = await p.evaluate(() => ({ els: document.querySelectorAll("#goalHelp, #goalHelpOpen, #goalHelpFind, #goalHelpList").length, words: (document.getElementById("goalSetGroup")?.textContent || "").includes("できること") }));
  ok(!helpLeft.els && !helpLeft.words, "3. 目標でできること: gone (taken out, 2026-12-09), nothing of it in 設定", helpLeft);
  await closeSheet(p);

  // 4. 記録's own 表にして書き出す（CSV）: taken out too (2026-12-19); nothing downloaded; the goals as they were
  ok(await p.evaluate(() => ![...document.querySelectorAll("h3.group-head")].some((h) => h.textContent.trim() === "表にして書き出す（CSV）") && !document.getElementById("csvList")), "4. 記録's 表にして書き出す（CSV）: not there either (taken out 2026-12-19)");
  ok(!p.downloads.length, "4. nothing downloaded", p.downloads);
  const gs = await ls(p, "goals");
  ok(J(gs.find((g) => g.id === "g1")) === J(G1) && J(gs.find((g) => g.id === "g2")) === J(G2), "4. the goals: as they were", gs);
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 5. 320 wide: the chart without it, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await open(q, "TOEIC 800点をとる");
  s = await look(q, GONE);
  ok(!s.btn && !s.words.length && !s.copy && s.afterSplit && (await side(q)) <= 0, "5. 320 wide: no 表（CSV）で書き出す, no sideways scroll", { s, side: await side(q) });
  ok(!q.errs.length && !q.real.length, "5. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
