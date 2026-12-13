// ToDo (the user's call, 2026-12-13: 「「ほかのアプリから取り込む」機能を削除して」): その他 has no 「ほかのアプリから取り込む」
// (ぜんぶ showing or on a list's tab) and its sheet never opens; できることの一覧 has no 何件もまとめて row (it pointed to
// it) and no 取り込む. Kept: その他's 今週やるを選ぶ and できることの一覧, the ToDos put in before (as they were), the new
// ToDo's 追加 as ever. No sideways scroll at 320 wide and dark; no errors; the real notification server never asked.
// The ToDos and list are made up
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const flat = (s) => (s ?? "").replace(/\s+/g, "");
const DAY = "2026-12-13", NEXT = "2026-12-14", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const DATA = () => ({
  todos: [
    { id: "a", text: "例のレポート", done: false, due: NEXT, memo: "1行目", createdAt: T0 },
    { id: "b", text: "単語", done: false, createdAt: T0 + 1 },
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
const noImp = (m) => m.length > 0 && !m.some((t) => t.includes("取り込む"));
const noSheet = async (p) => !(await p.$(".td6-imp-ta")) && !(await p.$(".td6-imp-box")) && !(await p.$("#td6ImpList"));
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

  // 1. ぜんぶ's その他: no ほかのアプリから取り込む; 今週やるを選ぶ and できることの一覧 kept
  let m = await menu(p);
  ok(noImp(m), "1. その他 (ぜんぶ): no ほかのアプリから取り込む", m);
  ok(m.includes("今週やるを選ぶ") && m.includes("できることの一覧"), "1. 今週やるを選ぶ・できることの一覧 kept", m);
  ok(await noSheet(p), "1. no import sheet");

  // 2. a list's tab: none there either
  await p.click('#todoTabs .td-tab[data-list="l1"]'); await wait(p, 600);
  m = await menu(p);
  ok(noImp(m), "2. ゼミ's その他: no ほかのアプリから取り込む", m);
  await p.click('#todoTabs .td-tab:not([data-list]):not(.add), #todoTabs [data-list=""]'); await wait(p, 600);

  // 3. できることの一覧: no 何件もまとめて, no 取り込む; 新しいToDo kept
  await p.click("#todoMore"); await wait(p, 400);
  await p.locator("#todoMenuGroup button", { hasText: "できることの一覧" }).first().click(); await wait(p, 800);
  const g = await p.evaluate(() => [...document.querySelectorAll(".td9-guide li")].map((x) => x.innerText.replace(/\s+/g, " ").trim()));
  const gt = flat(g.join(""));
  ok(g.length > 10 && !gt.includes("何件もまとめて") && !gt.includes("取り込む") && !gt.includes("1行に1件で貼り付け"), "3. できることの一覧: no 何件もまとめて, no 取り込む", g);
  ok(g.some((x) => x.startsWith("新しいToDo")), "3. 新しいToDo kept", g);
  await shut(p);

  // 4. a new ToDo: 追加 as ever
  await p.click("#todoAdd"); await wait(p, 800);
  await p.fill("#todoText", "本棚を買う"); await wait(p, 300);
  await p.click("#todoSave"); await wait(p, 800);
  await shut(p);
  const added = (await ls(p, "todos")).filter((t) => t.text === "本棚を買う");
  ok(added.length === 1 && !added[0].done, "4. 新しいToDo: 追加 as ever", added);

  // 5. kept: the ToDos put in before, as they were; no errors, the real notification server never asked
  const todos = await ls(p, "todos");
  const a = todos.find((t) => t.id === "a"), bb = todos.find((t) => t.id === "b"), c = todos.find((t) => t.id === "c");
  ok(a && a.due === NEXT && a.memo === "1行目" && !a.done && bb && !bb.done && c && c.listId === "l1" && !c.done, "5. the ToDos as they were", todos);
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 6. 320 wide and dark: その他 without it, no sideways scroll
  const q = await device(b, 320, { colorScheme: "dark" });
  m = await menu(q);
  ok(noImp(m) && await noSheet(q), "6. 320 wide: no ほかのアプリから取り込む", m);
  ok((await side(q)) <= 0 && !q.errs.length && !q.real.length, "6. 320 wide: no sideways scroll, no errors", { side: await side(q), errs: q.errs });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
