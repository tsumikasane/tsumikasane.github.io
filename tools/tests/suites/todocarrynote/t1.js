// ToDo (the user's calls, 2026-12-01): 期限切れ in the gear, first its words (「ToDoのページを開いたとき、期限切れのToDoを自動で
// きょうに移します（元に戻せます）。」), then the whole of it taken out: no 期限切れ, no 期限切れをきょうに持ち越す; with its record
// on (kept with the account), a ToDo past its 期限 stays where it is as ToDo's page is open, nothing said; the record left as it
// was; no gap left (左スワイプのボタン right after スワイプ (一覧の文字の大きさ, 長く手つかずのToDo and 週のふりかえり, there before, taken
// out 2026-12-01), as far
// under it as スワイプ under 期限のボタン); その他's 期限切れを
// 1件ずつ片づける as before. No errors
// (2026-12-18: スワイプ and 左スワイプのボタン taken out at the user's call; the no-gap check is now 前の晩のまとめ right after 期限のボタン)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01";
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = ["期限切れをきょうに持ち越す", "ToDoのページを開いたとき、期限切れのToDoを", "自動できょうに移します"];
const flat = (s) => (s ?? "").replace(/[\s   ]+/g, "");
const status = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus")?.textContent || ""].join("｜")).then(flat);
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const sw = document.getElementById("td11SwipeOn")?.closest("ul"), quick = document.getElementById("td11QuickList"), box = sw?.closest("dialog") || document.body;
  const vis = (n) => { while (n && (n.hidden || getComputedStyle(n).display === "none")) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const swNext = vis(sw?.nextElementSibling), qNext = vis(quick?.nextElementSibling);
  return { heads: [...box.querySelectorAll("h3.group-head")].map((h) => h.textContent), on: !!document.getElementById("td12CarryOn"), text: box.innerText,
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
  // its record on, as it was left by one who had it on
  await seed(p, { todos: [{ id: "late", text: "図書館の本を返す", due: "2026-11-30", createdAt: T("2026-11-25") }, { id: "next", text: "レポートを出す", due: "2026-12-03", createdAt: T("2026-11-25") }],
    settings: [{ id: "td12", rules: [], carry: true, updatedAt: 1 }] }, "todo");
  // 1. ToDo's page open a while: the one past its 期限 stays, nothing said
  let st = "";
  for (let i = 0; i < 12; i++) { await p.waitForTimeout(250); st += await status(p); }
  let ts = await ls(p, "todos");
  ok(ts.find((x) => x.id === "late")?.due === "2026-11-30" && ts.find((x) => x.id === "next")?.due === "2026-12-03" && !st.includes("持ち越しました"), "1. its record on: none carried to きょう, nothing said", { late: ts.find((x) => x.id === "late")?.due, st: st.slice(0, 80) });
  // 2. the gear: no 期限切れ, no switch; 左スワイプのボタン right after スワイプ
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  const s = await look(p);
  ok(!s.on && !s.heads.includes("期限切れ") && GONE.every((w) => !s.text.includes(w)), "2a. no 期限切れ nor 期限切れをきょうに持ち越す in the gear", { on: s.on, heads: s.heads, found: GONE.filter((w) => s.text.includes(w)) });
  { const g = await gapq(p);
  ok(g.q?.next === "前の晩のまとめ" && g.e?.next === "1週間の目標" && g.q.gap > 0 && g.q.gap === g.e.gap, "2b. 前の晩のまとめ right after 期限のボタン (スワイプ and 左スワイプのボタン taken out 2026-12-18), as far under it as 1週間の目標 under 前の晩のまとめ", g); }
  const set = (await ls(p, "settings")).find((x) => x.id === "td12");
  ok(set?.carry === true, "2c. its record left as it was", set);
  await p.locator("#td11QuickList").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/todocarrynote.png" });
  await closeSheet(p);
  // 3. その他: no 期限切れを1件ずつ片づける (taken out at the user's call, 2026-12-17, tools/REMOVED.md); the page drawn again, still none carried
  await p.click("#todoMore"); await p.waitForTimeout(400);
  const more = await p.evaluate(() => document.getElementById("todoMenuGroup")?.innerText || "");
  await p.keyboard.press("Escape"); await p.waitForTimeout(400);
  ts = await ls(p, "todos");
  ok(more.length > 0 && !more.includes("期限切れを") && ts.find((x) => x.id === "late")?.due === "2026-11-30", "3. その他: no 期限切れを1件ずつ片づける; still not carried", { more: more.slice(0, 200) });
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
