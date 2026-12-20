// ToDo (the user's call, 2026-12-13: 「「同じ名前のToDoをまとめる（1）」機能を削除して」): with two ToDos still to do of
// the same name, その他 has no 「同じ名前のToDoをまとめる（○）」, with ぜんぶ showing or on a list's tab; its other items
// are kept (リストのないToDoを整理する: taken out, 2026-12-18). できることの一覧 has no 同じ名前 (リストなしの整理 kept). The like
// 「同じ名前のまだのToDoがあります」 under a new ToDo's name is kept. The ToDos as they were. No sideways scroll at 320
// wide; no errors; the real notification server never asked. The ToDos and list are made up
// (2026-12-17: 「同じ名前のまだのToDoがあります（…）」 and そのToDoを開く under a new ToDo's name taken out at the user's call
// too: nothing said there now)
// (2026-12-13: できることの一覧 taken out at the user's call, tools/REMOVED.md: its checks here are gone)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-13", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const DATA = () => ({
  todos: [
    { id: "a", text: "例のレポート", done: false, due: "2026-12-15", createdAt: T0 },
    { id: "b", text: "例のレポート", done: false, due: "2026-12-18", listId: "l1", createdAt: T0 + 1 },
    { id: "c", text: "単語", done: false, createdAt: T0 + 2 },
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
const noDups = (m) => m.length > 0 && !m.some((t) => t.includes("同じ名前"));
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

  // 1. ぜんぶ's その他: no 同じ名前のToDoをまとめる with a pair there; the others kept
  let m = await menu(p);
  ok(noDups(m), "1. その他 (ぜんぶ): no 同じ名前のToDoをまとめる", m);
  ok(m.length > 0 && !m.some((t) => t.startsWith("リストのないToDoを整理する")), "1. その他's others there (リストのないToDoを整理する: taken out, 2026-12-18)", m);

  // 2. a list's tab: none there either
  await p.click('#todoTabs .td-tab[data-list="l1"]'); await wait(p, 600);
  m = await menu(p);
  ok(noDups(m), "2. ゼミ's その他: no 同じ名前のToDoをまとめる", m);
  await p.click('#todoTabs .td-tab:not([data-list]):not(.add), #todoTabs [data-list=""]'); await wait(p, 600);

  // 3. (できることの一覧: taken out at the user's call, 2026-12-13, tools/REMOVED.md)

  // 4. (taken out, 2026-12-17) a new ToDo's name the same as one still to do: nothing said under it
  await p.click("#td23Fab:visible, #todoAdd:visible"); await wait(p, 700);
  await p.fill("#todoText", "例のレポート"); await p.dispatchEvent("#todoText", "input"); await wait(p, 300);
  const dup = await p.evaluate(() => { const x = document.getElementById("todoDup"); return x && !x.hidden ? x.textContent : ""; });
  ok(dup === "" && !(await p.evaluate(() => document.body.innerText.includes("同じ名前のまだのToDo"))), "4. 新しいToDo: 同じ名前のまだのToDoがあります taken out (2026-12-17)", dup);
  await p.fill("#todoText", ""); await shut(p);

  // 5. kept: the ToDos as they were; no errors, the real notification server never asked
  const todos = await ls(p, "todos");
  ok(todos.length === 3 && todos.filter((t) => t.text === "例のレポート" && !t.done).length === 2 && todos.find((t) => t.id === "b")?.listId === "l1", "5. the ToDos as they were (both 例のレポート)", todos);
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 6. 320 wide and dark: その他 without it, no sideways scroll
  const q = await device(b, 320, { colorScheme: "dark" });
  m = await menu(q);
  ok(noDups(m), "6. 320 wide: no 同じ名前のToDoをまとめる", m);
  ok((await side(q)) <= 0 && !q.errs.length && !q.real.length, "6. 320 wide: no sideways scroll, no errors", { side: await side(q), errs: q.errs });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
