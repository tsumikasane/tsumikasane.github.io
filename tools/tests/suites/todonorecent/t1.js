// ToDo (the user's call, 2026-12-06: 「Todoのその他の「最近開いたToDo（○）」機能を削除して」, asked twice): その他 has no
// 「最近開いたToDo（…）」, though ToDos were opened before (this device's td12Recent, kept as it was) and are opened now, nor
// with a list chosen; できることの一覧's ふりかえる no 最近開いたToDo row. A ToDo's sheet opened is noted no more (td12Recent
// left as it was). A ToDo's sheet as before (its name, 数える and 関連), a change in it saved; その他's others kept (期限切れを
// 1件ずつ片づける, ToDoの記録 and its panel, 完了のふりかえり, きょうのToDoを画像で送る, a list's メモ and
// 複製); a ひみつ ToDo's name still hidden in the list; the ToDos and the list as they were. No sideways scroll at 320 wide;
// no errors; the real notification server never asked
// (その他's 最近削除したToDo, kept here till 2026-12-09: taken off then at the user's call, suites/todonotrash; checked absent now)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const raw = (p, k) => p.evaluate(({ P, k }) => localStorage.getItem(P + k), { P, k });
const flat = (s) => (s ?? "").replace(/\s+/g, "");
const DAY = "2026-12-06", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const RECENT = ["a", "c", "e"];
const DATA = () => ({
  todos: [
    { id: "a", text: "レポートを出す", done: false, due: DAY, createdAt: T0 },
    { id: "b", text: "牛乳を買う", done: false, due: "2026-12-07", listId: "l1", createdAt: T0 + 1 },
    { id: "c", text: "本を返す", done: true, doneAt: T0 + 3600e3, due: "", createdAt: T0 + 2 },
    { id: "d", text: "メールに返信", done: false, due: "", secret: true, createdAt: T0 + 3 },
    { id: "e", text: "書類を出す", done: false, due: "2026-12-04", createdAt: T0 + 4 },
  ],
  todoLists: [{ id: "l1", name: "買い物", createdAt: T0 }],
  td12Recent: RECENT, // (what the feature noted, opened before: kept as it is, read by nothing)
});
// その他: its words at the top and its items (the menu opened, then closed)
async function menu(p) {
  await p.click("#todoMore"); await wait(p, 400);
  const m = await p.evaluate(() => ({ msg: document.getElementById("todoMenuMsg")?.textContent || "", items: [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim()) }));
  await p.keyboard.press("Escape"); await wait(p, 400);
  return m;
}
const noRecent = (m) => m.items.length > 0 && !m.items.some((t) => t.includes("最近開いた"));
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
// a ToDo's sheet opened from the list: its name, 数える (still to do) and 関連 there; then shut
async function sheet(p, id) {
  await p.click(`#todoList [data-edit="${id}"]`); await wait(p, 800);
  return p.evaluate(() => ({ open: document.getElementById("daySheet").open, name: document.getElementById("reText")?.value ?? null, count: !!document.getElementById("reGoal12"), rel: !!document.getElementById("reRel12") }));
}
async function device(b, width = 393) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width, height: 852 } });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA(), "todo"); await wait(p, 800);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. ぜんぶ: no 最近開いたToDo though three were opened before; the others kept
  let m = await menu(p);
  ok(m.msg === "ToDo" && noRecent(m), "1. ぜんぶ's その他: no 「最近開いたToDo」 (three opened before)", m);
  ok(["ToDoの記録", "完了のふりかえり", "きょうのToDoを画像で送る", "できることの一覧"].every((w) => m.items.includes(w))
    && m.items.some((t) => t.startsWith("期限切れを1件ずつ片づける")) && !m.items.some((t) => t.startsWith("最近削除したToDo")), "1. the others kept (no 最近削除したToDo: taken off, 2026-12-09)", m.items);

  // 2. ToDos opened: their sheets as before; noted no more (td12Recent as it was); その他 still without it
  const sa = await sheet(p, "a");
  ok(sa.open && sa.name === "レポートを出す" && sa.count && sa.rel, "2. a's sheet as before (its name, 数える, 関連)", sa);
  await p.click("#sheetCancel"); await wait(p, 600);
  const sb = await sheet(p, "b");
  ok(sb.open && sb.name === "牛乳を買う", "2. b's sheet as before", sb);
  await p.click("#sheetCancel"); await wait(p, 600);
  ok((await raw(p, "td12Recent")) === JSON.stringify(RECENT), "2. noted no more: what was noted before left as it was", await raw(p, "td12Recent"));
  m = await menu(p);
  ok(noRecent(m), "2. その他 still with no 「最近開いたToDo」", m.items);

  // 3. a change in a sheet saved as before
  await sheet(p, "a");
  await p.fill("#reText", "レポートを出す（第3章）"); await p.click("#recSave"); await wait(p, 800);
  ok((await ls(p, "todos")).find((t) => t.id === "a")?.text === "レポートを出す（第3章）", "3. a's name changed and saved");

  // 4. a list chosen: no 最近開いたToDo; its メモ and 複製 kept
  await p.click('#todoTabs [data-list="l1"]'); await wait(p, 600);
  m = await menu(p);
  ok(m.msg === "ToDo（買い物）" && noRecent(m) && m.items.includes("「買い物」にメモを書く") && m.items.includes("「買い物」を複製する") && m.items.includes("ToDoの記録"), "4. 買い物's その他: no 「最近開いたToDo」, its メモ and 複製 kept", m);

  // 5. できることの一覧: no 最近開いたToDo row; ふりかえる's ToDoの記録 kept
  await p.click('#todoTabs [data-list=""], #todoTabs .td-tab:not([data-list]):not(.add)'); await wait(p, 600);
  await p.click("#todoMore"); await wait(p, 400);
  await p.locator("#todoMenuGroup button", { hasText: "できることの一覧" }).first().click(); await wait(p, 900);
  const all = await p.evaluate(() => document.getElementById("tdPanelBody")?.textContent || ""); // hidden parts too
  ok(all.length > 0 && !all.includes("最近開いた"), "5. できることの一覧: no 最近開いたToDo");
  ok(all.includes("ふりかえる") && all.includes("ToDoの記録") && all.includes("自己ベストの日や週、続けて終えた日"), "5. ふりかえる's ToDoの記録 kept");
  for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); }

  // 6. ToDoの記録 still opens
  await p.click("#todoMore"); await wait(p, 400);
  await p.locator("#todoMenuGroup button", { hasText: "ToDoの記録" }).first().click(); await wait(p, 900);
  ok((await p.evaluate(() => document.getElementById("sheetTitle").textContent)) === "ToDoの記録" && (await p.evaluate(() => document.getElementById("tdPanelBody")?.innerText || "")).includes("これまでに終えたToDo"), "6. ToDoの記録 as before");
  for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); }

  // 7. ひみつ's name still hidden; the ToDos and the list as they were; td12Recent as it was; no errors
  ok(flat(await p.evaluate(() => document.querySelector('#todoList [data-edit="d"]')?.innerText ?? "")) === "ひみつのToDo", "7. a ひみつ ToDo's name still hidden in the list");
  const todos = await ls(p, "todos"), lists = await ls(p, "todoLists");
  ok(todos.length === 5 && todos.find((t) => t.id === "d")?.text === "メールに返信" && todos.find((t) => t.id === "d")?.secret === true && todos.find((t) => t.id === "c")?.done === true
    && lists.length === 1 && lists[0].name === "買い物", "7. the ToDos and the list as they were", { todos: todos.map((t) => t.text), lists });
  ok((await raw(p, "td12Recent")) === JSON.stringify(RECENT), "7. td12Recent left as it was");
  ok(!p.errs.length && !p.real.length, "7. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 8. 320 wide: その他 (ぜんぶ and 買い物) without it, a sheet opened noted no more; no sideways scroll
  const z = await device(b, 320);
  const m1 = await menu(z);
  const sz = await sheet(z, "e");
  await z.click("#sheetCancel"); await wait(z, 600);
  await z.click('#todoTabs [data-list="l1"]'); await wait(z, 600);
  const m2 = await menu(z);
  ok(noRecent(m1) && noRecent(m2) && sz.open && sz.name === "書類を出す" && (await raw(z, "td12Recent")) === JSON.stringify(RECENT) && (await side(z)) <= 0, "8. 320 wide: no 「最近開いたToDo」, nothing noted, no sideways scroll", { m1: m1.items, m2: m2.items, sz, side: await side(z) });
  ok(!z.errs.length && !z.real.length, "8. no page errors, the real notification server never asked", { errs: z.errs, real: z.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
