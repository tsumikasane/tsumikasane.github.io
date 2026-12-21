// ToDo (the user's call, 2026-12-06: 「Todoのその他の「Todoを文字で送る」機能を削除して」, asked twice): その他 has no
// 「ToDoを文字で送る」, nor with a list chosen its 「「…」を文字で送る」, and できることの一覧's ほかとつなぐ no 文字で送る row
// (「「その他」。LINEなどに送れます」). Those like it kept (きょうやったことを送る, きょうのToDoを画像で送る), and その他's others
// (週のふりかえり, a list's メモ; 完了のふりかえり and a list's 複製 taken out, 2026-12-17); the ToDos and lists as they were. No sideways scroll at 320
// wide; no errors; the real notification server never asked
// (その他's 最近削除したToDo, kept here till 2026-12-09: taken off then at the user's call, suites/todonotrash; checked absent now)
// (2026-12-13: できることの一覧 taken out at the user's call, tools/REMOVED.md: its checks here are gone)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-06", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const DATA = () => ({
  todos: [
    { id: "a", text: "レポートを出す", done: false, due: DAY, steps: [{ id: "s1", text: "第3章", done: false }], createdAt: T0 },
    { id: "b", text: "牛乳を買う", done: false, due: "2026-12-07", listId: "l1", createdAt: T0 + 1 },
    { id: "c", text: "本を返す", done: true, doneAt: T0 + 3600e3, due: "", createdAt: T0 + 2 },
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

  // 1. ぜんぶ: no ToDoを文字で送る; きょうやったことを送る, きょうのToDoを画像で送る and the others kept
  let m = await menu(p);
  ok(m.msg === "ToDo" && m.items.length > 0 && !m.items.some((t) => t.includes("文字で送る")), "1. ぜんぶ's その他: no ToDoを文字で送る", m);
  ok(["きょうのToDoを画像で送る", "週のふりかえり"].every((w) => m.items.includes(w)) && !m.items.includes("きょうやったことを送る") /* (taken out, 2026-12-21) */ && !m.items.includes("完了のふりかえり") && !m.items.some((t) => t.startsWith("最近削除したToDo")), "1. those like it and the others kept (no 最近削除したToDo: taken off, 2026-12-09; 完了のふりかえり, 2026-12-17)", m.items);
  ok(!(await p.evaluate(() => document.getElementById("todoMenu").open)), "1. その他 closed again");

  // 2. a list chosen: no 「買い物」を文字で送る; its メモ and 複製 kept, the words at the top its name
  await p.click('#todoTabs [data-list="l1"]'); await wait(p, 600);
  m = await menu(p);
  ok(m.msg === "ToDo（買い物）" && !m.items.some((t) => t.includes("文字で送る")), "2. 買い物's その他: no 「買い物」を文字で送る", m);
  ok(!m.items.some((t) => t.includes("メモ")) && !m.items.some((t) => t.includes("複製")), "2. no メモ nor 複製 (taken out, 2026-12-18 and 2026-12-17)", m.items);

  // 3. (できることの一覧: taken out at the user's call, 2026-12-13, tools/REMOVED.md)
  await p.click('#todoTabs [data-list=""], #todoTabs .td-tab:not([data-list]):not(.add)'); await wait(p, 600); // back to ぜんぶ

  // 4. the ToDos and the list as they were; no errors, the real notification server never asked
  const todos = await ls(p, "todos"), lists = await ls(p, "todoLists");
  ok(todos.length === 3 && todos.find((t) => t.id === "a")?.steps?.length === 1 && lists.length === 1 && lists[0].name === "買い物", "4. the ToDos and the list as they were", { todos: todos.map((t) => t.text), lists });
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 5. 320 wide: その他 (ぜんぶ and 買い物) without 文字で送る; no sideways scroll
  const z = await device(b, 320);
  const m1 = await menu(z);
  await z.click('#todoTabs [data-list="l1"]'); await wait(z, 600);
  const m2 = await menu(z);
  ok(m1.items.length > 0 && m2.items.length > 0 && ![...m1.items, ...m2.items].some((t) => t.includes("文字で送る")) && (await side(z)) <= 0, "5. 320 wide: no 文字で送る, no sideways scroll", { m1: m1.items, m2: m2.items, side: await side(z) });
  ok(!z.errs.length && !z.real.length, "5. no page errors, the real notification server never asked", { errs: z.errs, real: z.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
