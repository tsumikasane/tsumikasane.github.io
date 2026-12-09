// ToDo (the user's call, 2026-12-09: 「Todoの「「…」の残りの推移」機能を削除して」; the list's name is 「…」 here): その他 has no
// 「…」の残りの推移 on a list's tab, nor 残りの推移（グラフ） with すべて showing; できることの一覧 has no row for it; the ToDos as
// they were. Kept: その他's ToDoのお知らせを止める（休みの日など） and, on a list's tab, 「…」をほかのリストにまとめる; the like
// ones 完了のふりかえり, リストの成績 and ToDoの記録 (and their rows in the guide). No sideways scroll at 320 wide; no errors;
// the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const raw = (p, k) => p.evaluate(({ P, k }) => localStorage.getItem(P + k) || "[]", { P, k });
const GONE = /推移/;
const DAY = "2026-12-09", T0 = Date.parse(`${DAY}T09:00:00+09:00`), D1 = 864e5;
const todo = (id, text, o = {}) => ({ id, text, done: false, createdAt: T0 - 20 * D1, ...o });
const DATA = () => ({
  todoLists: [{ id: "l-hw", name: "課題", createdAt: T0 - 30 * D1 }, { id: "l-shop", name: "買い物", createdAt: T0 - 30 * D1 }],
  settings: [{ id: "todoListSplit", at: T0 - 9e6, updatedAt: T0 - 9e6 }], // (the labels made lists once, long since: not again)
  todos: [todo("a", "レポートを出す", { listId: "l-hw", due: "2026-12-12" }), todo("b", "英単語 50語", { listId: "l-hw", done: true, doneAt: T0 - 3 * D1 }),
    todo("c", "牛乳を買う", { listId: "l-shop" }), todo("d", "洗濯", { done: true, doneAt: T0 - 10 * D1 }), todo("e", "図書館の本を返す")],
});
const items = (p) => p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim()));
const more = async (p) => { await p.click("#todoMore"); await wait(p, 400); return items(p); };
const shut = async (p) => {
  for (let i = 0; i < 5 && (await p.evaluate(() => document.getElementById("daySheet").open || !!document.querySelector("dialog[open]"))); i++) {
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) await p.click("#discardYes"); else await p.keyboard.press("Escape");
    await wait(p, 500);
  }
};
// できることの一覧 (その他): its rows
const guide = async (p) => {
  await more(p);
  await p.locator("#todoMenuGroup button", { hasText: "できることの一覧" }).first().click(); await wait(p, 800);
  const rows = await p.evaluate(() => [...document.querySelectorAll(".td9-guide li")].map((li) => li.innerText.replace(/\s+/g, " ").trim()));
  await shut(p);
  return rows;
};
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
async function device(b, width = 393) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width, height: 852 } });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA(), "todo"); await wait(p, 900);
  return p;
}
const KEEP = ["完了のふりかえり", "リストの成績", "ToDoの記録"];
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  const was = await raw(p, "todos");

  // 1. その他 with すべて showing: no 残りの推移（グラフ）; the rows round it and the like ones kept
  let xs = await more(p);
  ok(xs.length > 0 && !xs.some((x) => GONE.test(x)), "1. その他 (すべて): no 残りの推移（グラフ）", xs.filter((x) => GONE.test(x)));
  ok(xs.includes("ToDoのお知らせを止める（休みの日など）") && KEEP.every((k) => xs.includes(k)), "1. ToDoのお知らせを止める, 完了のふりかえり, リストの成績, ToDoの記録 kept", xs);
  await shut(p);

  // 2. 課題's tab: no 「課題」の残りの推移; 「課題」をほかのリストにまとめる and the like ones kept
  await p.click('#todoTabs .td-tab[data-list="l-hw"]'); await wait(p, 600);
  xs = await more(p);
  ok(xs.length > 0 && !xs.some((x) => GONE.test(x)), "2. その他 (課題's tab): no 「課題」の残りの推移", xs.filter((x) => GONE.test(x)));
  ok(xs.includes("「課題」をほかのリストにまとめる") && xs.includes("ToDoのお知らせを止める（休みの日など）") && KEEP.every((k) => xs.includes(k)), "2. 「課題」をほかのリストにまとめる and the like ones kept", xs);
  await shut(p);

  // 3. できることの一覧: no row for 残りの推移; 完了のふりかえり, リストの成績, ToDoの記録 kept
  const g = await guide(p);
  ok(g.length > 0 && !g.some((r) => r.startsWith("残りの推移") || r.includes("まだのToDoの数")), "3. できることの一覧: no 残りの推移", g.filter((r) => GONE.test(r)));
  ok(KEEP.every((k) => g.some((r) => r.startsWith(k))), "3. 完了のふりかえり, リストの成績, ToDoの記録 kept", g.filter((r) => KEEP.some((k) => r.startsWith(k))));

  // 4. the ToDos as they were; no line drawn anywhere
  ok((await raw(p, "todos")) === was && !(await p.$(".td15-chart, .td15-trend")), "4. the ToDos as they were; no line drawn");
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 5. 320 wide: その他 the same, on a list's tab too; no sideways scroll
  const z = await device(b, 320);
  xs = await more(z);
  await shut(z);
  await z.click('#todoTabs .td-tab[data-list="l-hw"]'); await wait(z, 600);
  const ys = await more(z);
  const w = await side(z);
  await shut(z);
  ok(xs.length > 0 && ys.length > 0 && ![...xs, ...ys].some((x) => GONE.test(x)) && w <= 0, "5. 320 wide: その他 without 残りの推移 (すべて and 課題's tab); no sideways scroll", { gone: [...xs, ...ys].filter((x) => GONE.test(x)), w });
  ok(!z.errs.length && !z.real.length, "5. no page errors, the real notification server never asked", { errs: z.errs, real: z.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
