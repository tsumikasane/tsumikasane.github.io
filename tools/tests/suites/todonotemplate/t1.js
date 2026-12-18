// ToDo (the user's call, 2026-12-10: 「Todoの「ひな形からリストを作る」機能を削除して」; the list in the picture is not
// named here): その他's ひな形からリストを作る (ToDo その16 ⑨: a few ready lists, one picked made as a new list with its
// ToDos) taken out, the whole of it. その他 has no row for it, with すべて showing nor on a list's tab; できることの一覧 has no
// ひな形からリスト. A list made from one before (大掃除 here) and its ToDos, and the other lists and ToDos, as they were.
// Kept: その他's 予定の準備を足す and 週のふりかえり (on a list's tab 「…」にメモを書く taken out, 2026-12-18; リストの成績,
// ToDoの記録 and 「…」を複製する, 2026-12-17); the guide's メモからサブタスク. No sideways scroll at 320 wide; no errors; the real notification server
// never asked. (The lists and ToDos are made up)
// (2026-12-13: できることの一覧 taken out at the user's call, tools/REMOVED.md: its checks here are gone)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const raw = (p, k) => p.evaluate(({ P, k }) => localStorage.getItem(P + k) || "[]", { P, k });
const GONE = /ひな形/;
const DAY = "2026-12-10", T0 = Date.parse(`${DAY}T13:10:00+09:00`), D1 = 864e5;
const todo = (id, text, o = {}) => ({ id, text, done: false, createdAt: T0 - 20 * D1, ...o });
const DATA = () => ({
  todoLists: [{ id: "l-hw", name: "課題", createdAt: T0 - 30 * D1 }, { id: "l-shop", name: "買い物", createdAt: T0 - 30 * D1 },
    { id: "l-clean", name: "大掃除", createdAt: T0 - 5 * D1 }],
  settings: [{ id: "todoListSplit", at: T0 - 9e6, updatedAt: T0 - 9e6 }], // (the labels made lists once, long since: not again)
  todos: [todo("a", "レポートを出す", { listId: "l-hw", due: "2026-12-12" }), todo("b", "英単語 50語", { listId: "l-hw", done: true, doneAt: T0 - 3 * D1 }),
    todo("c", "牛乳を買う", { listId: "l-shop" }), todo("d", "窓ふき", { listId: "l-clean", due: "", createdAt: T0 - 5 * D1 }),
    todo("e", "玄関", { listId: "l-clean", due: "", createdAt: T0 - 5 * D1 + 1 }), todo("f", "図書館の本を返す")],
});
const items = (p) => p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim()));
const more = async (p) => { await p.click("#todoMore"); await wait(p, 400); return items(p); };
const shut = async (p) => {
  for (let i = 0; i < 5 && (await p.evaluate(() => document.getElementById("daySheet").open || !!document.querySelector("dialog[open]"))); i++) {
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) await p.click("#discardYes"); else await p.keyboard.press("Escape");
    await wait(p, 500);
  }
};
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
async function device(b, width = 393) {
  const p = await phone(b, new Date(T0), { deviceScaleFactor: 1, viewport: { width, height: 852 } });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA(), "todo"); await wait(p, 900);
  return p;
}
const KEEP = ["予定の準備を足す", "週のふりかえり"]; // (ToDoのお知らせを止める: taken out too, 2026-12-13; リストの成績 and ToDoの記録, 2026-12-17)
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  const was = { todos: await raw(p, "todos"), lists: await raw(p, "todoLists") };

  // 1. その他 with すべて showing: no ひな形からリストを作る; the rows round it kept
  let xs = await more(p);
  ok(xs.length > 0 && !xs.some((x) => GONE.test(x)), "1. その他 (すべて): no ひな形からリストを作る", xs.filter((x) => GONE.test(x)));
  ok(KEEP.every((k) => xs.includes(k)) && !xs.includes("リストの成績") && !xs.includes("ToDoの記録"), "1. 予定の準備を足す, 週のふりかえり kept (リストの成績, ToDoの記録: taken out, 2026-12-17)", xs);
  await shut(p);

  // 2. 課題's tab: no ひな形からリストを作る (「課題」にメモを書く: taken out, 2026-12-18; 「課題」を複製する: 2026-12-17)
  await p.click('#todoTabs .td-tab[data-list="l-hw"]'); await wait(p, 600);
  xs = await more(p);
  ok(xs.length > 0 && !xs.some((x) => GONE.test(x)), "2. その他 (課題's tab): no ひな形からリストを作る", xs.filter((x) => GONE.test(x)));
  ok(!xs.some((x) => x.includes("メモ")) && !xs.some((x) => x.includes("複製")) && KEEP.every((k) => xs.includes(k)), "2. the others kept (「課題」にメモを書く: taken out, 2026-12-18; 「課題」を複製する: 2026-12-17)", xs);
  await shut(p);

  // 3. 大掃除's tab (a list made from one before): no row for it either; its ToDos there
  await p.click('#todoTabs .td-tab[data-list="l-clean"]'); await wait(p, 600);
  const rows = await p.evaluate(() => [...document.querySelectorAll("#todoList [data-check]")].map((x) => x.dataset.check));
  xs = await more(p);
  ok(!xs.some((x) => GONE.test(x)) && !xs.some((x) => x.includes("メモ")) && rows.includes("d") && rows.includes("e"), "3. 大掃除's tab: no ひな形からリストを作る; its two ToDos there", { gone: xs.filter((x) => GONE.test(x)), rows });
  await shut(p);

  // 4. (できることの一覧: taken out at the user's call, 2026-12-13, tools/REMOVED.md)

  // 5. the lists and ToDos as they were (none made, none taken away)
  ok((await raw(p, "todos")) === was.todos && (await raw(p, "todoLists")) === was.lists, "5. the lists and ToDos as they were");
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 6. 320 wide: その他 the same, on a list's tab too; no sideways scroll
  const z = await device(b, 320);
  xs = await more(z);
  await shut(z);
  await z.click('#todoTabs .td-tab[data-list="l-hw"]'); await wait(z, 600);
  const ys = await more(z);
  const w = await side(z);
  await shut(z);
  ok(xs.length > 0 && ys.length > 0 && ![...xs, ...ys].some((x) => GONE.test(x)) && w <= 0, "6. 320 wide: その他 without ひな形からリストを作る (すべて and 課題's tab); no sideways scroll", { gone: [...xs, ...ys].filter((x) => GONE.test(x)), w });
  ok(!z.errs.length && !z.real.length, "6. no page errors, the real notification server never asked", { errs: z.errs, real: z.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
