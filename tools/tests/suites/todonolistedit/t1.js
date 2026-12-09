// ToDo (the user's call, 2026-12-09: 「Todoの設定にある「リスト しまう リストを追加」を削除して。リスト機能自体は残して」):
// ToDo's 編集 has no リスト (its heading, each list's row with its name, colour, ↑↓ and しまう, しまったリスト with 戻す, and
// リストを追加): ラベル comes first, its rows and ラベルを追加 kept. The lists kept, as they were: their tabs (in the order
// and with the dot given before), their ToDos, one put away still put away. A list is made by its name: the tabs' ＋ asks it
// (追加 kept open till some are typed, Enter too; やめる makes none), 編集 not opened, and shows the new tab; over the new
// ToDo's sheet, the ＋ among its list chips asks it and picks it there, the ToDo added in it; the ToDo's own form likewise;
// with no list yet, リストを作る does so too. できることの一覧 says where lists are made. No sideways scroll at 320 wide;
// no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-09", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const LISTS = [
  { id: "l-shop", name: "買い物", order: 1, color: "blue", createdAt: T0 - 3e6 },
  { id: "l-trip", name: "旅行", order: 0, createdAt: T0 - 2e6 },
  { id: "l-move", name: "引っ越し", archived: true, archivedAt: T0 - 1e6, createdAt: T0 - 1e6 },
];
const todo = (id, text, o = {}) => ({ id, text, done: false, createdAt: T0 - 86400e3, ...o });
const DATA = () => ({
  todoLists: LISTS,
  todoLabels: [{ id: "tl1", name: "大学", color: "green", createdAt: T0 - 5e6 }],
  settings: [{ id: "todoListSplit", at: T0 - 9e6, updatedAt: T0 - 9e6 }], // (the labels made lists once, long since: not again)
  todos: [todo("a", "レポートを出す"), todo("b", "切符を買う", { listId: "l-trip" }), todo("c", "宿を予約する", { listId: "l-trip" }),
    todo("d", "荷物をまとめる", { listId: "l-move" })],
});
// ToDo's 編集: its headings, and anything of the lists there
const gear = (p) => p.evaluate(() => {
  const g = document.getElementById("todoLabelsGroup"), shown = (x) => !!x && !x.hidden && getComputedStyle(x).display !== "none" && x.getClientRects().length > 0;
  return { shown: shown(g), heads: [...g.querySelectorAll("h3.group-head")].map((h) => h.textContent.trim()),
    rows: !!document.getElementById("todoListRows"), add: !!document.getElementById("todoListAdd"),
    text: g.innerText, names: [...g.querySelectorAll("input")].map((i) => i.value).filter(Boolean),
    labels: [...document.querySelectorAll("#todoLabelList li input[type=text]")].map((i) => i.value), labelAdd: shown(document.getElementById("todoLabelAdd")),
    sheet: document.getElementById("daySheet").innerText };
});
const tabs = (p) => p.evaluate(() => [...document.querySelectorAll("#todoTabs .td-tab[data-list]")].map((x) => ({ id: x.dataset.list, name: x.querySelector(".td-tab-name").textContent.trim(), on: x.getAttribute("aria-pressed") === "true", dot: !!x.querySelector(".td8-dot") })));
const ask = (p) => p.evaluate(() => {
  const d = document.getElementById("tsTextAsk"), shown = (x) => !!x && !x.hidden && getComputedStyle(x).display !== "none";
  return { open: d.open, title: document.getElementById("tsTextTitle").textContent, go: document.getElementById("tsTextSave").textContent.trim(),
    clear: shown(document.getElementById("tsTextClear")), value: document.getElementById("tsTextInput").value, sheet: document.getElementById("daySheet").open };
});
const picked = (p, box) => p.evaluate((box) => [...document.querySelectorAll(`#${box} input[type=radio]:checked`)].map((i) => i.nextElementSibling?.textContent.trim()).join(), box);
const ids = (p) => p.evaluate(() => [...document.querySelectorAll("#todoList [data-check]")].map((c) => c.dataset.check).sort().join(" "));
const close = async (p) => {
  for (let i = 0; i < 5 && (await p.evaluate(() => document.getElementById("daySheet").open || !!document.querySelector("dialog[open]"))); i++) {
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) await p.click("#discardYes"); else await p.keyboard.press("Escape");
    await wait(p, 600);
  }
};
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const made = async (p, name) => (await ls(p, "todoLists")).filter((l) => l.name === name);
async function device(b, data, width = 393) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width, height: 852 } });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "todo"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b, DATA());

  // 1. ToDo's 編集: no リスト; ラベル first, its rows and ラベルを追加 kept
  await p.click("#todoSettings"); await wait(p, 900);
  let g = await gear(p);
  ok(g.shown && g.heads[0] === "ラベル" && !g.heads.includes("リスト") && !g.rows && !g.add, "1a. 編集: no リスト (its heading, the rows, リストを追加); ラベル first", { heads: g.heads.slice(0, 3), rows: g.rows, add: g.add });
  ok(!/リストを追加|しまったリスト|しまう|戻す/.test(g.sheet) && !g.names.some((n) => ["買い物", "旅行", "引っ越し"].includes(n)),
    "1b. no list's name, colour, ↑↓, しまう or 戻す there, nor リストを追加", { names: g.names, words: g.sheet.match(/リストを追加|しまったリスト|しまう|戻す/g) });
  ok(g.labels.join() === "大学" && g.labelAdd, "1c. ラベル kept: its row and ラベルを追加", { labels: g.labels, add: g.labelAdd });
  await close(p);

  // 2. the lists kept as they were: their tabs in the order given, 買い物's dot, 引っ越し still put away; their ToDos
  let t = await tabs(p);
  ok(t.map((x) => x.name).join() === "旅行,買い物" && t.find((x) => x.id === "l-shop")?.dot && !t.find((x) => x.id === "l-trip")?.dot,
    "2a. tabs: 旅行, 買い物 (the order given), 買い物's dot; 引っ越し (put away) none", t);
  ok(JSON.stringify(await ls(p, "todoLists")) === JSON.stringify(LISTS), "2b. the lists' data as it was", await ls(p, "todoLists"));
  ok((await ids(p)) === "a b c", "2c. すべて: their ToDos; 引っ越し's not (put away)", await ids(p));
  await p.click('#todoTabs [data-list="l-trip"]'); await wait(p, 500);
  ok((await ids(p)) === "b c", "2d. 旅行's tab: its ToDos", await ids(p));
  await p.click('#todoTabs .td-tab:not([data-list]):not(.add)'); await wait(p, 500);

  // 3. the tabs' ＋: the name asked, 編集 not opened
  await p.click("#todoTabs .td-tab.add"); await wait(p, 500);
  let a = await ask(p);
  ok(a.open && a.title === "新しいリストの名前" && a.go === "追加" && !a.clear && a.value === "" && !a.sheet, "3a. ＋: its name asked (新しいリストの名前, 追加); 編集 not opened", a);
  await p.click("#tsTextSave"); await wait(p, 300);
  a = await ask(p);
  ok(a.open && JSON.stringify(await ls(p, "todoLists")) === JSON.stringify(LISTS), "3b. 追加 with no name: still asked, none made", { a, n: (await ls(p, "todoLists")).length });
  await p.fill("#tsTextInput", "勉強"); await p.click("#tsTextNo"); await wait(p, 400);
  ok(!(await ask(p)).open && !(await made(p, "勉強")).length, "3c. やめる: none made");
  await p.click("#todoTabs .td-tab.add"); await wait(p, 500);
  ok((await ask(p)).value === "", "3d. asked again: the field empty");
  await p.fill("#tsTextInput", "勉強"); await p.click("#tsTextSave"); await wait(p, 700);
  const study = await made(p, "勉強");
  t = await tabs(p);
  ok(!(await ask(p)).open && study.length === 1 && !study[0].color && !study[0].archived && !(await p.evaluate(() => document.getElementById("daySheet").open)),
    "3e. 追加: 勉強 made (no colour), 編集 not opened", study);
  ok(t.at(-1)?.name === "勉強" && t.at(-1)?.on && (await ids(p)) === "", "3f. its tab, last, shown", t);
  await p.click("#todoTabs .td-tab.add"); await wait(p, 500);
  await p.fill("#tsTextInput", "  サークル  "); await p.press("#tsTextInput", "Enter"); await wait(p, 700);
  t = await tabs(p);
  ok((await made(p, "サークル")).length === 1 && t.at(-1)?.name === "サークル" && t.at(-1)?.on, "3g. Enter adds too (the name trimmed), its tab shown", t);
  await p.click('#todoTabs .td-tab:not([data-list]):not(.add)'); await wait(p, 500);

  // 4. the new ToDo's sheet: the ＋ among the list chips asks the name over it, and picks the new one; the ToDo added in it
  await p.click("#todoAdd"); await wait(p, 800);
  await p.click("#todoListPick .chip-add"); await wait(p, 500);
  a = await ask(p);
  ok(a.open && a.sheet && a.title === "新しいリストの名前" && a.go === "追加", "4a. the chips' ＋: its name asked over the sheet", a);
  await p.fill("#tsTextInput", "家のこと"); await p.click("#tsTextSave"); await wait(p, 700);
  const home = await made(p, "家のこと");
  ok(home.length === 1 && (await p.evaluate(() => document.getElementById("daySheet").open)) && (await picked(p, "todoListPick")) === "家のこと",
    "4b. 家のこと made, picked in the sheet (still up)", { home, picked: await picked(p, "todoListPick") });
  await p.fill("#todoText", "洗濯"); await p.click("#todoSave"); await wait(p, 800);
  const wash = (await ls(p, "todos")).filter((x) => x.text === "洗濯");
  ok(wash.length === 1 && wash[0].listId === home[0]?.id, "4c. the ToDo added in it", wash);
  await close(p);

  // 5. a ToDo's own form: the same, picked there and kept with 保存
  await p.click('#todoList [data-edit="a"]'); await wait(p, 900);
  await p.click("#reLists .chip-add"); await wait(p, 500);
  a = await ask(p);
  ok(a.open && a.sheet, "5a. its form's ＋: the name asked over it", a);
  await p.fill("#tsTextInput", "課題"); await p.click("#tsTextSave"); await wait(p, 700);
  const task = await made(p, "課題");
  ok(task.length === 1 && (await picked(p, "reLists")) === "課題", "5b. 課題 made, picked in the form", { task, picked: await picked(p, "reLists") });
  await p.click("#recSave"); await wait(p, 800);
  ok((await ls(p, "todos")).find((x) => x.id === "a")?.listId === task[0]?.id, "5c. 保存: レポートを出す in 課題");
  await close(p);

  // 6. できることの一覧: where lists are made now
  await p.click("#todoMore"); await wait(p, 400);
  await p.locator("#todoMenuGroup button", { hasText: "できることの一覧" }).first().click(); await wait(p, 800);
  const row = await p.evaluate(() => [...document.querySelectorAll(".td9-guide li")].map((li) => li.innerText.replace(/\s+/g, " ").trim()).find((x) => x.startsWith("リスト・ラベル")));
  ok(row === "リスト・ラベル リストはタブの＋。ラベルは「編集」", "6. できることの一覧: リストはタブの＋、ラベルは「編集」", row);
  await close(p);
  ok(!p.errs.length && !p.real.length, "6. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 7. 320 wide, no list yet: リストを作る asks the name over the new ToDo, picks it; no sideways scroll; its tab after
  const z = await device(b, { todos: [todo("a", "レポートを出す")] }, 320);
  await z.click("#todoAdd"); await wait(z, 800);
  const first = z.locator("#todoListPick button", { hasText: "リストを作る" });
  ok(await first.count() === 1, "7a. no list: リストを作る in the new ToDo");
  await first.click(); await wait(z, 500);
  a = await ask(z);
  const w = await side(z);
  ok(a.open && a.sheet && w <= 0, "7b. its name asked over the sheet; no sideways scroll", { a, w });
  await z.fill("#tsTextInput", "はじめてのリスト"); await z.click("#tsTextSave"); await wait(z, 700);
  ok((await made(z, "はじめてのリスト")).length === 1 && (await picked(z, "todoListPick")) === "はじめてのリスト" && (await side(z)) <= 0, "7c. made and picked; no sideways scroll", await picked(z, "todoListPick"));
  await close(z);
  ok((await tabs(z)).map((x) => x.name).join() === "はじめてのリスト", "7d. its tab", await tabs(z));
  ok(!z.errs.length && !z.real.length, "7. no page errors, the real notification server never asked", { errs: z.errs, real: z.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
