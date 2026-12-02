// ToDoの設定の「リスト」, with none (the user's call, 2026-12-02): 「リストはまだありません。下の「リストを追加」から作れます。」
// taken off. With no list: not there, no row, the card リストを追加 alone (no line over it); ラベル's words with none kept;
// a list added as before (the line back over リストを追加), and deleted, back to none without the words; no errors
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const GONE = "リストはまだありません";
const state = (p) => p.evaluate(() => {
  const rows = document.getElementById("todoListRows"), tools = document.getElementById("todoListAdd")?.closest(".label-tools");
  return { n: rows?.childElementCount ?? null, names: [...(rows?.querySelectorAll("li input[type=text]") || [])].map((i) => i.value),
    line: tools ? getComputedStyle(tools).borderTopWidth : null, add: !!tools && tools.getBoundingClientRect().height > 0 };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", "2026-12-02"), { deviceScaleFactor: 1 });
  await seed(p, { todos: [{ id: "t1", title: "レポートを出す", createdAt: T0 }] }, "todo");
  await p.click("#todoSettings"); await p.waitForTimeout(800);
  // 1. no list: the words gone, no row, リストを追加 alone with no line over it
  let g = await txt(p, "#todoLabelsGroup"), s = await state(p);
  ok(await p.isVisible("#todoLabelsGroup") && !g.includes(GONE) && !g.includes("下の「リストを追加」から作れます"), "1a. no list: the words gone", g.slice(0, 80));
  ok(s.n === 0 && s.add && s.line === "0px" && g.startsWith("リスト リストを追加 ラベル"), "1b. the card: リストを追加 alone, no line over it", { s, g: g.slice(0, 40) });
  // 2. ラベル's words with none: kept
  ok(g.includes("ラベルはまだありません。下の「ラベルを追加」から作れます。"), "2. ラベル's words with none kept");
  await p.locator("#todoLabelsGroup").screenshot({ path: out + "/todolistempty-none.png" });
  // 3. a list added as before: its row, the line back over リストを追加
  await p.click("#todoListAdd"); await p.waitForTimeout(700);
  s = await state(p);
  const lists = await ls(p, "todoLists");
  ok(lists.length === 1 && s.n === 1 && s.names.length === 1 && s.line !== "0px" && !(await txt(p, "#todoLabelsGroup")).includes(GONE), "3. a list added: its row, the line back", { lists: lists.map((l) => l.name), s });
  await p.evaluate(() => document.activeElement?.blur?.()); await p.waitForTimeout(400); // (out of the new name's box)
  // 4. deleted (two presses): none again, the words not back
  await p.click("#todoListRows .del"); await p.waitForTimeout(250); await p.click("#todoListRows .del"); await p.waitForTimeout(800);
  s = await state(p); g = await txt(p, "#todoLabelsGroup");
  ok((await ls(p, "todoLists")).length === 0 && s.n === 0 && s.line === "0px" && !g.includes(GONE), "4. deleted: none again, the words not back", { s, g: g.slice(0, 60) });
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `${fails} FAILED` : "all OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
