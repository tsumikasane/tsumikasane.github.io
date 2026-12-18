// ToDo (the user's calls, 2026-12-01): 一覧の文字の大きさ in the gear, first its words (「ToDoの一覧の文字と行の大きさです。この端末
// だけの設定です。」), then the whole of it taken out: no 一覧の文字の大きさ (小さめ・ふつう・大きめ・特大); on a device with 特大
// picked, the list as ふつう, the pick left as it was; no gap left (左スワイプのボタン right after スワイプ (長く手つかずのToDo and
// 週のふりかえり, there before, taken out 2026-12-01: todosomenote, todorevnote), as far under it as スワイプ
// under 期限のボタン); できることの一覧 without 文字の大きさ. No errors
// (2026-12-13: できることの一覧 taken out at the user's call, tools/REMOVED.md: its checks here are gone)
// (2026-12-18: スワイプ and 左スワイプのボタン taken out at the user's call; the no-gap check is now 前の晩のまとめ right after 期限のボタン)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-01";
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = ["一覧の文字の大きさ", "ToDoの一覧の文字と行の大きさです。", "一覧の文字を大きく・小さく"];
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const sw = document.getElementById("td11SwipeOn")?.closest("ul"), quick = document.getElementById("td11QuickList"), box = sw?.closest("dialog") || document.body;
  const vis = (n) => { while (n && (n.hidden || getComputedStyle(n).display === "none")) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const swNext = vis(sw?.nextElementSibling), qNext = vis(quick?.nextElementSibling);
  return { heads: [...box.querySelectorAll("h3.group-head")].map((h) => h.textContent), seg: !!document.getElementById("td13SizeSeg"), text: box.innerText,
    swNext: swNext ? `${swNext.tagName}:${swNext.textContent}` : null, gapSwipe: gap(sw, swNext), qNext: qNext ? `${qNext.tagName}:${qNext.textContent}` : null, gapQuick: gap(quick, qNext) };
});
// 期限のボタン's card to the next heading, and 前の晩のまとめ's block to the next (スワイプ and 左スワイプのボタン, between them before,
// taken out at the user's call, 2026-12-18: todoswipenote, todoswiperightnote)
const gapq = (p) => p.evaluate(() => {
  const quick = document.getElementById("td11QuickList"), box = quick?.closest("dialog") || document.body;
  const shown = (n) => !n.hidden && getComputedStyle(n).display !== "none";
  const gapTo = (a) => {
    let last = a, n = a?.nextElementSibling;
    while (n && !n.matches("h3.group-head")) { if (shown(n)) last = n; n = n.nextElementSibling; }
    return n && a ? { next: n.textContent, gap: Math.round(n.getBoundingClientRect().top - last.getBoundingClientRect().bottom) } : null;
  };
  const eve = [...box.querySelectorAll("h3.group-head")].find((h) => h.textContent === "前の晩のまとめ");
  return { q: gapTo(quick), e: gapTo(eve?.nextElementSibling) };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { todos: [{ id: "c", text: "レポートを出す", due: DAY, createdAt: T("2026-11-28") }] }, "todo"); await p.waitForTimeout(600);
  // 特大 picked on this device before (as one who had it left it)
  await p.evaluate((P) => localStorage.setItem(P + "td13Size", "xl"), P);
  await p.reload(); await p.waitForTimeout(1500);
  // 1. the list as ふつう; the pick left as it was
  const zoom = await p.evaluate(() => { const l = document.getElementById("todoList"); return [l?.style.zoom ?? null, l ? getComputedStyle(l).zoom : null]; });
  const kept = await p.evaluate((P) => localStorage.getItem(P + "td13Size"), P);
  ok(zoom[0] === "" && (zoom[1] === "1" || zoom[1] === "normal") && kept === "xl", "1. 特大 picked before: the list as ふつう, the pick left as it was", { zoom, kept });
  // 2. the gear: no 一覧の文字の大きさ; 左スワイプのボタン right after スワイプ
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  const s = await look(p);
  ok(!s.seg && !s.heads.includes("一覧の文字の大きさ") && GONE.every((w) => !s.text.includes(w)), "2a. no 一覧の文字の大きさ (小さめ・ふつう・大きめ・特大) in the gear", { seg: s.seg, heads: s.heads, found: GONE.filter((w) => s.text.includes(w)) });
  { const g = await gapq(p);
  ok(g.q?.next === "前の晩のまとめ" && g.e?.next === "1週間の目標" && g.q.gap > 0 && g.q.gap === g.e.gap, "2b. 前の晩のまとめ right after 期限のボタン (スワイプ and 左スワイプのボタン taken out 2026-12-18), as far under it as 1週間の目標 under 前の晩のまとめ", g); }
  await p.locator("#td11QuickList").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/todosizenote.png" });
  await closeSheet(p);
  // 3. (できることの一覧: taken out at the user's call, 2026-12-13, tools/REMOVED.md)
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
