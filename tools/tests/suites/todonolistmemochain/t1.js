// ToDo (the user's call, 2026-12-18: 「33、34、35をお願い」, the pending proposals 33–35, tools/REMOVED.md): taken out, the
// whole of each —
// 33 その他's 「リストのないToDoを整理する（○ 件）」 (its sheet リストなしを整理する), and a list's memo: the card over a list's
//    ToDos (with 書きなおす) and その他's 「「…」にメモを書く」 / 「「…」のメモを書きなおす」;
// 34 きょうやる's card's 「きょうの時間割」 (its sheet, この時間割で予定を ○ 件入れる);
// 35 その他's 「つながりで見る（順番のあるToDo）」 and the gear's ToDoの画面に出す欄's 「前のToDo」.
// Kept: the ToDos with no list as they were; a memo kept on a list (the data, now shown by nothing); きょうやる's card and its
// 選び直す; a ToDo after another under あとで with 「…」のあと (after, in the data); the gear's other fields (予定, サブタスク).
// Dark, 320 wide: nothing out sideways. No page errors, no real push. The ToDos and the list are made up
process.env.URL0 = process.env.URL0 || "http://localhost:8765/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-18";
const T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const MEMO = "例のメモ https://example.com/";
const DATA = () => ({
  todoLists: [{ id: "l1", name: "例のリスト", memo: MEMO, order: 1, createdAt: T("2026-12-01") }],
  todos: [
    { id: "a", text: "例のToDo1", due: DAY, today: DAY, createdAt: T("2026-12-10") },
    { id: "b", text: "例のToDo2", after: "a", createdAt: T("2026-12-11") },
    { id: "c", text: "例のToDo3", createdAt: T("2026-12-12") },
    { id: "d", text: "例のToDo4", listId: "l1", createdAt: T("2026-12-13") },
  ],
  settings: [{ id: "todoListSplit", at: 1, updatedAt: 1 }],
});
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "null"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const guard = async (p) => {
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
};
const items = (p) => p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim()));
const more = async (p) => { await p.click("#todoMore"); await wait(p, 400); const m = await items(p); await p.click("#todoMenuNo"); await wait(p, 500); return m; };
const card = (p) => p.evaluate(() => { const c = document.getElementById("tdFocusCard"); return !c || c.hidden ? null : c.innerText.replace(/\s+/g, " ").trim(); });
const row = (p, id) => p.evaluate((id) => document.querySelector(`#todoList [data-check="${id}"]`)?.closest("li")?.innerText.replace(/\s+/g, "") ?? null, id);
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const closeSheet = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
const GONE = (m) => m.some((w) => w.includes("リストのないToDo") || w.includes("つながりで見る") || w.includes("メモを書"));
async function device(b, opts = {}) {
  const p = await phone(b, new Date(`${DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, ...opts });
  await guard(p);
  await seed(p, DATA(), "todo"); await wait(p, 1000);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 33・35: ぜんぶ's その他: no リストのないToDoを整理する, no つながりで見る (with ToDos with no list and one after another)
  let m = await more(p);
  ok(m.length > 0 && !GONE(m), "1. その他 (ぜんぶ): no リストのないToDoを整理する, no つながりで見る", m);
  ok(!(await p.$(".td13-lists, .td12-late, .td24-chain")), "1. none of their sheets' parts on the page");
  const td = await ls(p, "todos");
  ok(["a", "b", "c"].every((id) => !td.find((t) => t.id === id).listId) && td.find((t) => t.id === "d").listId === "l1", "1. the ToDos with no list as they were", td.map((t) => [t.id, t.listId || null]));

  // 2. 33: 例のリスト's tab: no memo over its ToDos; その他 with no メモを書く・書きなおす; the memo kept in the data
  await p.click('#todoTabs [data-list="l1"]'); await wait(p, 700);
  ok(!(await p.$("#td14ListMemo")) && !(await p.evaluate(() => document.getElementById("sec-todo").innerText.includes("例のメモ"))), "2. 例のリスト's tab: no memo over its ToDos");
  ok((await row(p, "d") || "").includes("例のToDo4"), "2. its ToDo there", await row(p, "d"));
  m = await more(p);
  ok(m.length > 0 && !m.some((w) => w.includes("メモ")) && !GONE(m), "2. 例のリスト's その他: no 「例のリスト」のメモを書きなおす", m);
  ok((await ls(p, "todoLists")).find((l) => l.id === "l1").memo === MEMO, "2. the memo kept on the list (data)");
  await p.click("#todoTabs .td-tab:not([data-list])"); await wait(p, 700);

  // 3. 35: 例のToDo2 after 例のToDo1: under あとで, 「例のToDo1」のあと on its row; after kept
  await p.click("#todoList .dayhead-btn.later"); await wait(p, 600);
  const rb = await row(p, "b");
  ok(!!rb && rb.includes("「例のToDo1」のあと"), "3. 例のToDo2 under あとで: 「例のToDo1」のあと", rb);
  await p.click("#todoList .dayhead-btn.later"); await wait(p, 600);
  ok((await ls(p, "todos")).find((t) => t.id === "b").after === "a", "3. after kept in the data");

  // 4. 34: きょうやる's card under きょうやるだけ: 選び直す kept, no きょうの時間割
  await p.locator("#tdFocusCard button", { hasText: "きょうやるだけ表示" }).click(); await wait(p, 1000);
  const c = await card(p);
  ok(!!c && c.includes("選び直す") && c.includes("すべてのToDoに戻る") && !c.includes("きょうの時間割") && !c.includes("時間割"), "4. きょうやる's card: 選び直す kept, no きょうの時間割", c);
  ok(!(await p.$("#tdPanelBody .td-plan, ul.td-plan")), "4. no timetable rows anywhere");
  await p.locator("#tdFocusCard button", { hasText: "すべてのToDoに戻る" }).click(); await wait(p, 800);

  // 5. 35: the gear's ToDoの画面に出す欄: no 前のToDo; 予定 and サブタスク kept (開始日's: taken out, 2026-12-28)
  await p.click("#todoSettings"); await wait(p, 900);
  const f = await p.evaluate(() => [...(document.getElementById("td11FieldList")?.querySelectorAll("li label") || [])].map((x) => x.textContent.trim()));
  ok(f.length >= 3 && !f.includes("前のToDo") && f.includes("予定") && f.includes("サブタスク") && !(await p.$("#td11Field_after")), "5. ToDoの画面に出す欄: no 前のToDo; 予定, サブタスク kept", f);
  await closeSheet(p);
  ok(!p.errs.length && !p.real.length, "1–5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 6. dark, 320 wide: その他 the same, the list's tab and the card: nothing out sideways
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  m = await more(q);
  ok(m.length > 0 && !GONE(m), "6. dark 320: その他 the same", m);
  await q.click('#todoTabs [data-list="l1"]'); await wait(q, 700);
  ok(!(await q.$("#td14ListMemo")) && (await side(q)) <= 0, "6. dark 320: the list's tab, no memo, nothing out sideways", await side(q));
  await q.click("#todoTabs .td-tab:not([data-list])"); await wait(q, 700);
  await q.locator("#tdFocusCard button", { hasText: "きょうやるだけ表示" }).click(); await wait(q, 1000);
  const c6 = await card(q);
  ok(!!c6 && !c6.includes("きょうの時間割") && (await side(q)) <= 0, "6. dark 320: the card without きょうの時間割, nothing out sideways", { c6, side: await side(q) });
  ok(!q.errs.length && !q.real.length, "6. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
