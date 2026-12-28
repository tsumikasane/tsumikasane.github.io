// ToDoの設定の「リスト」の下の文字 (the user's call, 2026-11-28): 「ToDoページの上に並ぶタブです。ラベルとは別に作れます。
// リストを消すと、入っていたToDoは「ぜんぶ」にだけ出ます。」 taken off: not in the settings (the words under ラベル and いつものセット
// taken out too at the user's calls, 2026-12-01: todolabelnote, todosetnote). Then the lists' rows and リストを追加 taken out of
// the settings too (the user's call, 2026-12-09, tools/REMOVED.md, suites/todonolistedit): no リスト there, ラベル first; the
// lists kept, their tabs as before; a list still added (the tabs' ＋, its name asked), the words not back; no errors
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const tabs = (p) => p.evaluate(() => [...document.querySelectorAll("#todoTabs .td-tab:not(.add) .td-tab-name")].map((x) => x.textContent));
const GONE = /ToDoページの上に並ぶタブです|ラベルとは別に作れます|リストを消すと、入っていたToDoは/;
const DATA = {
  todoLists: [{ id: "l-uni", name: "大学", order: 0, createdAt: T0 }, { id: "l-job", name: "バイト", order: 1, createdAt: T0 }],
  todos: [{ id: "t1", title: "レポートを出す", list: "l-uni", createdAt: T0 }],
};
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", "2026-11-28"), { deviceScaleFactor: 1 });
  await seed(p, DATA, "todo");
  await p.click("#todoSettings"); await p.waitForTimeout(800);
  const g = await txt(p, "#todoLabelsGroup");
  ok(await p.isVisible("#todoLabelsGroup") && !GONE.test(g), "the words under リスト: gone", g?.match(GONE)?.[0]);
  ok(!(await p.$("#todoListRows, #todoListAdd")) && g.startsWith("始める日 先の日から始める ラベル ") && !g.includes("リストを追加"), "no リスト in the settings (taken out, 2026-12-09): ラベル first", g.slice(0, 40));
  ok(!g.includes("ToDoに付けて色分けできます。") && !g.includes("ラベルを消すと、付いていたToDoは「ラベルなし」になります。") && !g.includes("「旅行の持ち物」のような決まった何件かを、"), "the words under ラベル and いつものセット: gone too (the user's calls, 2026-12-01)");
  // the lists kept: their tabs as before
  await p.click("#sheetDone"); await p.waitForTimeout(500);
  const t = await tabs(p);
  ok(t.includes("大学") && t.includes("バイト") && t.indexOf("大学") < t.indexOf("バイト"), "the lists kept: their tabs, in their order", t);
  // a list added, from the tabs' ＋ (its name asked)
  await p.click("#todoTabs .td-tab.add"); await p.waitForTimeout(400);
  await p.fill("#tsTextInput", "旅行"); await p.click("#tsTextSave"); await p.waitForTimeout(600);
  const lists = await ls(p, "todoLists");
  await p.click("#todoSettings"); await p.waitForTimeout(800);
  ok(lists.length === 3 && lists.some((l) => l.name === "旅行") && !GONE.test(await txt(p, "#todoLabelsGroup")), "a list added (the tabs' ＋); the words not back", lists.map((l) => l.name));
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `${fails} FAILED` : "all OK");
})();
