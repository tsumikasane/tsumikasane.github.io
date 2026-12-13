// ToDo (the user's calls, 2026-12-01): 一覧の文字の大きさ in the gear, first its words (「ToDoの一覧の文字と行の大きさです。この端末
// だけの設定です。」), then the whole of it taken out: no 一覧の文字の大きさ (小さめ・ふつう・大きめ・特大); on a device with 特大
// picked, the list as ふつう, the pick left as it was; no gap left (左スワイプのボタン right after スワイプ (長く手つかずのToDo and
// 週のふりかえり, there before, taken out 2026-12-01: todosomenote, todorevnote), as far under it as スワイプ
// under 期限のボタン); できることの一覧 without 文字の大きさ. No errors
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
  ok(s.swNext === "H3:左スワイプのボタン" && s.qNext === "H3:スワイプ" && s.gapSwipe >= 0 && s.gapSwipe === s.gapQuick, "2b. 左スワイプのボタン (長く手つかずのToDo right after スワイプ, as far under it as スワイプ under 期限のボタン", { swNext: s.swNext, gapSwipe: s.gapSwipe, qNext: s.qNext, gapQuick: s.gapQuick });
  await p.locator("#td11SwipeOn").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/todosizenote.png" });
  await closeSheet(p);
  // 3. できることの一覧: no 文字の大きさ (リストなしの整理 and the rest there)
  await p.click("#todoMore"); await p.waitForTimeout(400);
  await p.locator("#todoMenuGroup button", { hasText: "できることの一覧" }).first().click(); await p.waitForTimeout(800);
  const guide = await p.evaluate(() => document.querySelector("dialog[open]")?.innerText || "");
  ok(guide.includes("リストなしの整理") && !guide.includes("同じ名前") && !guide.includes("一覧の文字を大きく・小さく") && !/(^|\n)文字の大きさ/.test(guide), "3. できることの一覧: no 文字の大きさ (長く手つかずをいつかやるへ there)", guide.slice(0, 120));
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
