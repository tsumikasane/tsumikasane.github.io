// ToDoの設定の「リスト」, with none (the user's call, 2026-12-02): 「リストはまだありません。下の「リストを追加」から作れます。」
// taken off. Then the lists' section in the gear taken out whole (its rows and リストを追加: the user's call, 2026-12-09,
// tools/REMOVED.md, suites/todonolistedit). With no list: the words nowhere, no リスト there, ラベル first with its words with
// none kept; a list still made (the tabs' ＋, its name asked), the words not back; no errors
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const GONE = "リストはまだありません";
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", "2026-12-02"), { deviceScaleFactor: 1 });
  await seed(p, { todos: [{ id: "t1", title: "レポートを出す", createdAt: T0 }] }, "todo");
  await p.click("#todoSettings"); await p.waitForTimeout(800);
  // 1. no list: the words gone, and no リスト there (taken out, 2026-12-09): ラベル first
  let g = await txt(p, "#todoLabelsGroup");
  ok(await p.isVisible("#todoLabelsGroup") && !g.includes(GONE) && !g.includes("下の「リストを追加」から作れます"), "1a. no list: the words gone", g.slice(0, 80));
  ok(!(await p.$("#todoListRows, #todoListAdd")) && g.startsWith("始める日 先の日から始める ラベル ") && !g.includes("リストを追加"), "1b. no リスト in the gear (taken out, 2026-12-09): ラベル first", g.slice(0, 40));
  // 2. ラベル's words with none: kept
  ok(g.includes("ラベルはまだありません。下の「ラベルを追加」から作れます。"), "2. ラベル's words with none kept");
  // 3. a list still made, from the tabs' ＋ (its name asked): the gear as it was, the words not back
  await p.click("#sheetDone"); await p.waitForTimeout(500);
  await p.click("#todoTabs .td-tab.add"); await p.waitForTimeout(400);
  await p.fill("#tsTextInput", "買い物"); await p.click("#tsTextSave"); await p.waitForTimeout(700);
  const lists = await ls(p, "todoLists");
  await p.click("#todoSettings"); await p.waitForTimeout(800);
  g = await txt(p, "#todoLabelsGroup");
  ok(lists.length === 1 && lists[0].name === "買い物" && !g.includes(GONE) && g.startsWith("始める日 先の日から始める ラベル "), "3. a list made from the tabs' ＋; the words not back", { lists: lists.map((l) => l.name), g: g.slice(0, 40) });
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `${fails} FAILED` : "all OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
