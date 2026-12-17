// ToDo (the user's call, 2026-12-09: 「Todoのその他の「最近削除したToDo」を削除して」): その他 has no 「最近削除したToDo
// （…）」, though two ToDos were deleted (in 最近削除した項目), nor with a list chosen; its others kept. The deleted ones
// kept: 記録's 最近削除した項目 has them (a meal deleted too), one put back (戻す) is in the list again, and a ToDo deleted
// now goes there as well. (最近削除したToDo itself, the ToDos alone, from a deleted ToDo's block on つみかさね: taken out with
// its 最近削除したToDoで見る, 2026-12-15; 最近削除した項目 has them all, none lit.) No sideways scroll at 320 wide; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { URL0, P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-09", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const todo = (id, text, o = {}) => ({ id, text, done: false, createdAt: T0 - 86400e3, ...o });
const DATA = () => ({
  todos: [todo("a", "レポートを出す", { due: DAY }), todo("b", "洗濯", { listId: "l1" }), todo("c", "英単語 50語"), todo("d", "母に電話", { done: true, doneAt: T0 - 3600e3 })],
  todoLists: [{ id: "l1", name: "買い物", createdAt: T0 }],
  deleted: [
    { id: "todos/x1", store: "todos", rid: "x1", at: T0 - 2 * 86400e3, data: todo("x1", "旅行の準備") },
    { id: "todos/x2", store: "todos", rid: "x2", at: T0 - 86400e3, data: todo("x2", "宿を予約する") },
    { id: "meals/z1", store: "meals", rid: "z1", at: T0 - 3600e3, data: { id: "z1", date: "2026-12-08", slot: "夕食", text: "カレー", kcal: 500, createdAt: 1 } },
  ],
});
// その他: its words at the top and its items (the menu opened, then closed)
async function menu(p) {
  await p.click("#todoMore"); await wait(p, 400);
  const m = await p.evaluate(() => ({ msg: document.getElementById("todoMenuMsg")?.textContent || "", items: [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim()) }));
  await p.keyboard.press("Escape"); await wait(p, 400);
  return m;
}
const noBin = (m) => m.items.length > 3 && !m.items.some((t) => t.includes("最近削除"));
// 最近削除した項目's page: shown, what it is called, its rows
const bin = (p) => p.evaluate(() => ({ shown: !document.getElementById("sec-trash").hidden, what: document.querySelector("#sec-trash .page-mark")?.getAttribute("aria-label") ?? null,
  rows: [...document.querySelectorAll("#trashList li[data-key]")].map((li) => li.innerText.replace(/\s+/g, " ").trim()) }));
const ids = (p) => p.evaluate(() => [...document.querySelectorAll("#todoList [data-check]")].map((c) => c.dataset.check).sort().join(" "));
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

  // 1. ぜんぶ: no 最近削除したToDo though two were deleted; the others kept
  let m = await menu(p);
  ok(m.msg === "ToDo" && noBin(m), "1. ぜんぶ's その他: no 最近削除したToDo (two deleted, in 最近削除した項目)", m);
  ok(m.items.includes("週のふりかえり") && !m.items.includes("完了のふりかえり") && !m.items.includes("きょうの時間割を作る"), "1. the others kept (完了のふりかえり and きょうの時間割を作る: taken out, 2026-12-17)", m.items);

  // 2. a list chosen: none there either; the list's own kept
  await p.click('#todoTabs [data-list="l1"]'); await wait(p, 600);
  m = await menu(p);
  ok(m.msg === "ToDo（買い物）" && noBin(m) && m.items.includes("週のふりかえり"), "2. 買い物's その他: no 最近削除したToDo; the others kept", m);
  await p.click('#todoTabs [data-list=""], #todoTabs .td-tab:not([data-list]):not(.add)'); await wait(p, 600);

  // 3. the deleted ones kept: 記録's 最近削除した項目 has them, and the meal
  const was = await ls(p, "deleted");
  await p.evaluate(() => document.getElementById("trashBtn").click()); await wait(p, 800);
  let t = await bin(p);
  ok(t.shown && t.what === "最近削除した項目" && ["旅行の準備", "宿を予約する", "カレー"].every((w) => t.rows.some((r) => r.includes(w))), "3. 記録's 最近削除した項目: the two ToDos there (and the meal)", t);
  ok(was.length === 3 && was.filter((x) => x.store === "todos").length === 2, "3. the deleted ones kept as they were", was.map((x) => x.id));

  // 4. one put back (戻す): in the list again, out of 最近削除した項目
  await p.click('#trashList button[aria-label="「旅行の準備」を戻す"]'); await wait(p, 800);
  const back = (await ls(p, "todos")).find((x) => x.id === "x1"), left = (await ls(p, "deleted")).map((x) => x.id);
  ok(back?.text === "旅行の準備" && !back.done && !left.includes("todos/x1") && left.includes("todos/x2"), "4. 旅行の準備 put back: a ToDo again, out of 最近削除した項目", { back, left });
  await p.goto(URL0 + "#todo"); await p.reload(); await wait(p, 900);
  ok((await ids(p)) === "a b c x1", "4. in ToDo's list again", await ids(p));

  // 5. a ToDo deleted now (its sheet's 削除, pressed twice) goes there too
  await p.click('#todoList [data-edit="c"]'); await wait(p, 800);
  await p.click("#recDelete"); await wait(p, 250); await p.click("#recDelete"); await wait(p, 800);
  const del = (await ls(p, "deleted")).find((x) => x.store === "todos" && x.rid === "c");
  ok(!!del && del.data?.text === "英単語 50語" && (await ids(p)) === "a b x1", "5. 英単語 50語 deleted: out of the list, into 最近削除した項目", { del, ids: await ids(p) });
  m = await menu(p);
  ok(noBin(m), "5. still no 最近削除したToDo in その他", m.items);

  // 6. 最近削除したToDo (the ToDos alone), as a deleted ToDo's block opened it, taken out with its 最近削除したToDoで見る at the
  // user's call, 2026-12-15 (tools/REMOVED.md): 記録's 最近削除した項目 has them all, the meal too, none lit
  await p.evaluate(() => document.getElementById("trashBtn").click()); await wait(p, 800);
  t = await bin(p);
  ok(t.shown && t.what === "最近削除した項目" && ["宿を予約する", "英単語 50語", "カレー"].every((w) => t.rows.some((r) => r.includes(w))) && !(await p.$("#trashList li.marked")),
    "6. 最近削除した項目: the ToDos and the meal, none lit (最近削除したToDo alone: taken out, 2026-12-15)", t);
  ok(!p.errs.length && !p.real.length, "6. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 7. 320 wide: no 最近削除したToDo, no sideways scroll
  const z = await device(b, 320);
  const m1 = await menu(z);
  ok(noBin(m1) && (await side(z)) <= 0, "7. 320 wide: no 最近削除したToDo, no sideways scroll", { m: m1.items, side: await side(z) });
  ok(!z.errs.length && !z.real.length, "7. no page errors, the real notification server never asked", { errs: z.errs, real: z.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
