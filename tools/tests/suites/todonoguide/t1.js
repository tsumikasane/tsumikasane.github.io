// ToDo (the user's call, 2026-12-13: 「「できることの一覧」機能を削除して」): その他 has no 「できることの一覧」 (ぜんぶ
// showing or on a list's tab), and neither its page nor its 「できることを探す」 field comes up. Kept: その他's others
// (今週やるを選ぶ, 週のふりかえり, which still opens; 完了のふりかえり and ToDoの記録 taken out, 2026-12-17), the ToDos and list as they were. No sideways scroll at
// 320 wide and dark; no errors; the real notification server never asked. The ToDos and list are made up
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-13", NEXT = "2026-12-14", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const DATA = () => ({
  todos: [
    { id: "a", text: "例のレポート", done: false, due: NEXT, memo: "1行目", createdAt: T0 },
    { id: "b", text: "単語", done: true, doneAt: T0 + 60000, createdAt: T0 + 1 },
    { id: "c", text: "例の買いもの", done: false, listId: "l1", createdAt: T0 + 2 },
  ],
  todoLists: [{ id: "l1", name: "ゼミ", createdAt: T0 }],
});
async function menu(p) {
  await p.click("#todoMore"); await wait(p, 400);
  const m = await p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim()));
  await p.keyboard.press("Escape"); await wait(p, 400);
  return m;
}
const shut = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const noGuide = (m) => m.length > 0 && !m.some((t) => t.includes("できることの一覧"));
const noPage = async (p) => !(await p.$(".td9-guide")) && !(await p.$("#td21GuideFind"));
async function device(b, width = 393, o = {}) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width, height: 852 }, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA(), "todo"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. ぜんぶ's その他: no できることの一覧; the others kept
  let m = await menu(p);
  ok(noGuide(m), "1. その他 (ぜんぶ): no できることの一覧", m);
  ok(["今週やるを選ぶ", "週のふりかえり"].every((w) => m.includes(w)) && !m.includes("完了のふりかえり") && !m.includes("ToDoの記録"), "1. 今週やるを選ぶ・週のふりかえり kept (完了のふりかえり, ToDoの記録: taken out, 2026-12-17)", m);
  ok(await noPage(p), "1. no list of what ToDo can do, no できることを探す field");

  // 2. a list's tab: none there either
  await p.click('#todoTabs .td-tab[data-list="l1"]'); await wait(p, 600);
  m = await menu(p);
  ok(noGuide(m), "2. ゼミ's その他: no できることの一覧", m);
  await p.click('#todoTabs .td-tab:not([data-list]):not(.add), #todoTabs [data-list=""]'); await wait(p, 600);

  // 3. 週のふりかえり still opens from その他 (ToDoの記録, here before: taken out at the user's call, 2026-12-17)
  await p.click("#todoMore"); await wait(p, 400);
  await p.locator("#todoMenuGroup button", { hasText: "週のふりかえり" }).first().click(); await wait(p, 900);
  ok((await p.evaluate(() => document.getElementById("sheetTitle").textContent)) === "週のふりかえり" && await noPage(p), "3. 週のふりかえり opens as before; no guide in it",
    await p.evaluate(() => document.getElementById("sheetTitle").textContent));
  await shut(p);

  // 4. kept: the ToDos and list as they were; no errors, the real notification server never asked
  const todos = await ls(p, "todos"), lists = await ls(p, "todoLists");
  const a = todos.find((t) => t.id === "a"), bb = todos.find((t) => t.id === "b"), c = todos.find((t) => t.id === "c");
  ok(todos.length === 3 && a?.due === NEXT && a.memo === "1行目" && !a.done && bb?.done && c?.listId === "l1" && lists.length === 1 && lists[0].name === "ゼミ", "4. the ToDos and list as they were", { todos, lists });
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 5. 320 wide and dark: その他 without it, no sideways scroll
  const q = await device(b, 320, { colorScheme: "dark" });
  m = await menu(q);
  ok(noGuide(m) && await noPage(q), "5. 320 wide: no できることの一覧", m);
  ok((await side(q)) <= 0 && !q.errs.length && !q.real.length, "5. 320 wide: no sideways scroll, no errors", { side: await side(q), errs: q.errs });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
