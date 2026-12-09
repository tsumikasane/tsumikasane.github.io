// ToDo (the user's call, 2026-12-06: 「Todoのその他の「Todoを印刷する」機能を削除して」, asked twice): その他 has no
// 「ToDoを印刷する」, nor with a list chosen its 「「…」を印刷する」, and できることの一覧's ほかとつなぐ no 印刷 row
// (「「その他」。一覧を紙やPDFにできます」); the browser's print never called, no page for paper made. その他's others kept
// (ToDoの記録, 完了のふりかえり, きょうのToDoを画像で送る, a list's メモ and 複製), and a ひみつ ToDo's name
// still hidden in the list; the ToDos and lists as they were. No sideways scroll at 320 wide; no errors; the real
// notification server never asked
// (その他's 最近削除したToDo, kept here till 2026-12-09: taken off then at the user's call, suites/todonotrash; checked absent now)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const flat = (s) => (s ?? "").replace(/\s+/g, "");
const DAY = "2026-12-06", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const DATA = () => ({
  todos: [
    { id: "a", text: "レポートを出す", done: false, due: DAY, steps: [{ id: "s1", text: "第3章", done: false }], memo: "先生に出す", createdAt: T0 },
    { id: "b", text: "牛乳を買う", done: false, due: "2026-12-07", listId: "l1", createdAt: T0 + 1 },
    { id: "c", text: "本を返す", done: true, doneAt: T0 + 3600e3, due: "", createdAt: T0 + 2 },
    { id: "d", text: "メールに返信", done: false, due: "", secret: true, createdAt: T0 + 3 },
  ],
  todoLists: [{ id: "l1", name: "買い物", createdAt: T0 }],
});
// その他: its words at the top and its items (the menu opened, then closed)
async function menu(p) {
  await p.click("#todoMore"); await wait(p, 400);
  const m = await p.evaluate(() => ({ msg: document.getElementById("todoMenuMsg")?.textContent || "", items: [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim()) }));
  await p.keyboard.press("Escape"); await wait(p, 400);
  return m;
}
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const printed = (p) => p.evaluate(() => ({ n: window.__printed, box: !!document.getElementById("td12Print") }));
async function device(b, width = 393) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width, height: 852 } });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; window.__printed = 0; window.print = () => { window.__printed++; }; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA(), "todo"); await wait(p, 800);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. ぜんぶ: no ToDoを印刷する; ToDoの記録, 完了のふりかえり, きょうのToDoを画像で送る and the others kept
  let m = await menu(p);
  ok(m.msg === "ToDo" && m.items.length > 0 && !m.items.some((t) => t.includes("印刷")), "1. ぜんぶ's その他: no ToDoを印刷する", m);
  ok(["ToDoの記録", "完了のふりかえり", "きょうのToDoを画像で送る", "できることの一覧"].every((w) => m.items.includes(w)) && !m.items.some((t) => t.startsWith("最近削除したToDo")), "1. the others kept (no 最近削除したToDo: taken off, 2026-12-09)", m.items);
  ok(!(await p.evaluate(() => document.getElementById("todoMenu").open)), "1. その他 closed again");

  // 2. a list chosen: no 「買い物」を印刷する; its メモ and 複製 kept, the words at the top its name
  await p.click('#todoTabs [data-list="l1"]'); await wait(p, 600);
  m = await menu(p);
  ok(m.msg === "ToDo（買い物）" && m.items.length > 0 && !m.items.some((t) => t.includes("印刷")), "2. 買い物's その他: no 「買い物」を印刷する", m);
  ok(m.items.includes("「買い物」にメモを書く") && m.items.includes("「買い物」を複製する") && m.items.includes("ToDoの記録"), "2. the list's メモ and 複製, and ToDoの記録, kept", m.items);

  // 3. できることの一覧: no 印刷 row; ほかとつなぐ's others and ふりかえる's ToDoの記録 there
  await p.click('#todoTabs [data-list=""], #todoTabs .td-tab:not([data-list]):not(.add)'); await wait(p, 600);
  await p.click("#todoMore"); await wait(p, 400);
  await p.locator("#todoMenuGroup button", { hasText: "できることの一覧" }).first().click(); await wait(p, 900);
  const guide = await p.evaluate(() => document.getElementById("tdPanelBody")?.innerText || "");
  const all = await p.evaluate(() => document.getElementById("tdPanelBody")?.textContent || ""); // hidden parts too
  ok(all.length > 0 && !all.includes("印刷") && !all.includes("紙やPDF"), "3. できることの一覧: no 印刷");
  // (ふりかえる's 最近開いたToDo: taken out at the user's call, 2026-12-06, suites/todonorecent)
  ok(["ほかとつなぐ", "予定にする・空き時間に入れる", "場所と地図", "このToDoを送る", "きょうやったことを送る", "きょうのToDoを画像で送る", "ToDoの記録"].every((w) => guide.includes(w)), "3. ほかとつなぐ's others and ToDoの記録 kept", guide.slice(-500));
  for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); }

  // 4. the browser's print never called, no page for paper; ひみつ's name still hidden in the list
  const pr = await printed(p);
  ok(pr.n === 0 && !pr.box, "4. never printed, no page for paper", pr);
  ok(flat(await p.evaluate(() => document.querySelector('#todoList [data-edit="d"]')?.innerText ?? "")) === "ひみつのToDo", "4. a ひみつ ToDo's name still hidden in the list", await p.evaluate(() => document.querySelector('#todoList [data-edit="d"]')?.innerText ?? null));

  // 5. the ToDos and the list as they were; no errors, the real notification server never asked
  const todos = await ls(p, "todos"), lists = await ls(p, "todoLists");
  ok(todos.length === 4 && todos.find((t) => t.id === "a")?.steps?.length === 1 && todos.find((t) => t.id === "d")?.text === "メールに返信" && todos.find((t) => t.id === "d")?.secret === true && lists.length === 1 && lists[0].name === "買い物", "5. the ToDos and the list as they were", { todos: todos.map((t) => t.text), lists });
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 6. 320 wide: その他 (ぜんぶ and 買い物) without 印刷; no sideways scroll
  const z = await device(b, 320);
  const m1 = await menu(z);
  await z.click('#todoTabs [data-list="l1"]'); await wait(z, 600);
  const m2 = await menu(z);
  ok(m1.items.length > 0 && m2.items.length > 0 && ![...m1.items, ...m2.items].some((t) => t.includes("印刷")) && (await side(z)) <= 0, "6. 320 wide: no 印刷, no sideways scroll", { m1: m1.items, m2: m2.items, side: await side(z) });
  ok(!z.errs.length && !z.real.length && (await printed(z)).n === 0, "6. no page errors, never printed, the real notification server never asked", { errs: z.errs, real: z.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
