// ToDo (the user's call, 2026-12-06: 「Todoのその他の「選択して、まとめて変える」機能を削除して」, asked twice): no
// 選択して、まとめて変える in その他 nor in a row's menu (長押し), no head (すべて選択・○件を選択・終わる) nor bar (期限・リスト・
// 完了・削除・その他) for it, and できることの一覧's 整理する: 並べ替え, 「長押しして上下に動かす」 (「その他」 till 2026-12-09). A
// row's ring still 完了にする and its name opens it; its サブタスク (1/2) and 期限切れ's きょうに移す as before; the ToDos and
// the list as they were. No sideways scroll at 320 wide; no errors; the real notification server never asked. (その他's
// 並べ替える (≡, 終わる), checked here as kept till then: taken off at the user's call, 2026-12-09, a row held down and
// moved instead, suites/todoholdsort; a row held down here, alone under its heading: its menu at once, without 選択して)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-06", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const DATA = () => ({
  todos: [
    { id: "a", text: "レポートを出す", done: false, due: DAY, steps: [{ id: "s1", text: "第3章", done: false }, { id: "s2", text: "第4章", done: true }], createdAt: T0 },
    { id: "b", text: "牛乳を買う", done: false, due: "2026-12-07", listId: "l1", createdAt: T0 + 1 },
    { id: "c", text: "申込書を出す", done: false, due: "2026-12-04", createdAt: T0 + 2 },
    { id: "d", text: "本を返す", done: true, doneAt: T0 + 3600e3, due: "", createdAt: T0 + 3 },
    { id: "e", text: "部屋の掃除", done: false, due: "", createdAt: T0 + 4 },
  ],
  todoLists: [{ id: "l1", name: "買い物", createdAt: T0 }],
});
const gone = (items) => items.some((t) => t.includes("選択して") || t.includes("まとめて変える"));
// その他's items, or a row's (長押し): the menu opened, then closed
async function menu(p, id) {
  if (id) await p.evaluate((id) => document.querySelector(`#todoList [data-check="${id}"]`).closest("li").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), id);
  else await p.click("#todoMore");
  await wait(p, 400);
  const items = await p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim()));
  await p.keyboard.press("Escape"); await wait(p, 400);
  return items;
}
// the page: what picking had (its head, its bar, the page's class, picked rows), the tools, すべて・完了, a's ring and its
// サブタスク's button, 期限切れ's buttons
const look = (p) => p.evaluate(() => {
  const ring = document.querySelector('#todoList [data-check="a"]');
  return { head: !!document.getElementById("tdSelHead"), bar: !!document.getElementById("tdSelBar"), selecting: document.documentElement.classList.contains("td-selecting"),
    picked: document.querySelectorAll("#todoList li.picked, #todoList .check.pick").length, tools: !document.querySelector("#sec-todo .td-tools").hidden,
    parts: getComputedStyle(document.getElementById("todoParts")).display, ring: ring?.getAttribute("aria-label") ?? null, pressed: !!ring?.hasAttribute("aria-pressed"),
    steps: ring?.closest("li").querySelector("button.td-steps-btn")?.textContent.trim() ?? null, late: [...document.querySelectorAll("#todoList li.dayhead.warn button")].map((x) => x.textContent.trim()) };
});
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const sheetShut = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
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

  // 1. その他: no 選択して、まとめて変える; the others kept (並べ替える: taken off, 2026-12-09)
  let m = await menu(p);
  ok(m.length > 10 && !gone(m), "1. その他: no 選択して、まとめて変える", m);
  ok(["完了のふりかえり", "できることの一覧"].every((w) => m.includes(w)) && !m.includes("並べ替える"), "1. the others kept (並べ替える taken off, 2026-12-09)", m);

  // 2. a row's menu (長押し): none there either; 複製, 削除, あしたに移す, ほかのToDoのサブタスクにする kept
  m = await menu(p, "a");
  ok(m.length > 10 && !gone(m) && ["複製", "削除", "あしたに移す", "ほかのToDoのサブタスクにする"].every((w) => m.includes(w)), "2. a row's menu: no 選択して、まとめて変える; 複製, 削除 and the rest kept", m);

  // 3. no head nor bar for picking; the tools and すべて・完了 there; a's ring 完了にする (nothing to pick), its サブタスク 1/2,
  // 期限切れ's きょうに移す
  let s = await look(p);
  ok(!s.head && !s.bar && !s.selecting && !s.picked, "3. no head (すべて選択・終わる) nor bar (期限・リスト・完了・削除・その他)", s);
  ok(s.tools && s.parts !== "none" && s.ring === "「レポートを出す」を完了にする" && !s.pressed, "3. the tools and すべて・完了 there; the ring 完了にする", s);
  ok(s.steps === "1/2" && s.late.includes("きょうに移す"), "3. サブタスク 1/2 and 期限切れ's きょうに移す as before", s);
  const rowOf = (id) => p.locator("#todoList li", { has: p.locator(`[data-check="${id}"]`) });
  await rowOf("a").locator("button.td-steps-btn").click(); await wait(p, 400);
  const steps = await rowOf("a").locator(".td-steps li").allInnerTexts();
  ok(J(steps.map((x) => x.trim())) === J(["第3章", "第4章"]), "3. 1/2 pressed: its サブタスク open", steps);
  await rowOf("c").locator(".row-link").first().click(); await wait(p, 700);
  ok(await p.evaluate(() => document.getElementById("daySheet").open), "3. a row's name opens it");
  await sheetShut(p);

  // 4. (並べ替える, ≡ and 終わる: taken off at the user's call, 2026-12-09) e, alone under 期限なし, held down by a finger:
  // its menu at once (nothing to move among), without 選択して; nothing picked, the tools kept (no ≡ nor 終わる)
  const cdp = await p.context().newCDPSession(p), touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts });
  const pt = await rowOf("e").evaluate((li) => { const r = li.getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; });
  await touch("touchStart", [pt]); await wait(p, 650);
  m = await p.evaluate(() => (document.getElementById("todoMenu").open ? [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim()) : []));
  s = await look(p);
  await touch("touchEnd", []); await wait(p, 400);
  ok(m.length > 10 && !gone(m) && m.includes("削除"), "4. e held down (alone under 期限なし): its menu at once, without 選択して", m);
  ok(!s.head && !s.bar && !s.selecting && !s.picked && s.tools && !(await p.isVisible("#tdSortHead")), "4. nothing picked, the tools kept (no ≡ nor 終わる)", s);
  await p.keyboard.press("Escape"); await wait(p, 400);

  // 5. できることの一覧: 整理する's 並べ替え, 「その他」; no まとめて変える
  await p.click("#todoMore"); await wait(p, 400);
  await p.locator("#todoMenuGroup button", { hasText: "できることの一覧" }).first().click(); await wait(p, 900);
  const guide = await p.evaluate(() => document.getElementById("tdPanelBody")?.innerText || "");
  const all = await p.evaluate(() => document.getElementById("tdPanelBody")?.textContent || ""); // hidden parts too
  const at = guide.indexOf("整理する");
  ok(at >= 0 && !all.includes("まとめて変える") && /\n並べ替え\n長押しして上下に動かす\nボード\n/.test(guide), "5. できることの一覧: 並べ替え 「長押しして上下に動かす」 (「その他」 till 2026-12-09), no まとめて変える", guide.slice(at, at + 160));
  await sheetShut(p);

  // 6. the ToDos and the list as they were; no errors, the real notification server never asked
  const view = (xs) => xs.map((t) => [t.id, t.text, !!t.done, t.due || "", t.listId || "", (t.steps || []).map((x) => x.text + (x.done ? "✓" : "")).join("/")]).sort();
  const todos = await ls(p, "todos"), lists = await ls(p, "todoLists");
  ok(J(view(todos)) === J(view(DATA().todos)) && lists.length === 1 && lists[0].name === "買い物", "6. the ToDos and the list as they were", { todos: view(todos), lists });
  ok(!p.errs.length && !p.real.length, "6. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 7. 320 wide: その他 and a row's menu without it; no sideways scroll
  const z = await device(b, 320);
  const m1 = await menu(z), m2 = await menu(z, "b");
  ok(m1.length > 10 && m2.length > 10 && !gone(m1) && !gone(m2) && (await side(z)) <= 0, "7. 320 wide: no 選択して、まとめて変える, no sideways scroll", { side: await side(z) });
  ok(!z.errs.length && !z.real.length, "7. no page errors, the real notification server never asked", { errs: z.errs, real: z.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
