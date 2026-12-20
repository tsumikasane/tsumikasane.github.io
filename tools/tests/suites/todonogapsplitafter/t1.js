// ToDo (the user's call, 2026-12-17: 「70,71,72やって」, the pending proposals 70–72, tools/REMOVED.md): taken out, the
// whole of each — その他's 「すき間時間でできるToDo」 and 「きょうの時間割を作る」; a row's long-press 「名前を分ける」; a row's
// long-press 「このあとにやるToDoを追加」 and the ToDo's sheet's 「前のToDo」 (with its 「このあとにやる」). Kept: a link set
// before (「…」のあと, waiting under あとで). (Taken out since, at the user's call of 2026-12-18: きょうやる's card's 「きょうの時間割」,
// その他's つながりで見る and the gear's ToDoの画面に出す欄's 前のToDo; checked gone here.) Nothing out sideways at 320 wide;
// no errors; the real notification server never asked.
// The ToDos are made up
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-17", T0 = Date.parse(`${DAY}T08:00:00+09:00`);
const DATA = () => ({
  todos: [
    { id: "a", text: "例のToDo1", done: false, due: DAY, createdAt: T0 },
    { id: "b", text: "例のToDo2", done: false, due: DAY, after: "a", createdAt: T0 + 1 },
    { id: "c", text: "例のToDo3", done: false, today: DAY, mins: 30, createdAt: T0 + 2 },
    { id: "d", text: "カレー、うどん、ラーメン", done: false, createdAt: T0 + 3 },
  ],
});
const items = (p) => p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim()));
const shut = async (p) => { await p.click("#todoMenuNo"); await wait(p, 500); };
const more = async (p) => { await p.click("#todoMore"); await wait(p, 400); const m = await items(p); await shut(p); return m; };
const hold = async (p, id) => { await p.evaluate((id) => document.querySelector(`#todoList [data-check="${id}"]`).closest("li").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), id); await wait(p, 400); };
const title = (p) => p.evaluate(() => document.getElementById("sheetTitle").textContent);
const body = (p) => p.evaluate(() => (document.getElementById("tdPanelBody")?.innerText || "").replace(/\s+/g, ""));
const sheetText = (p) => p.evaluate(() => (document.getElementById("daySheet")?.innerText || "").replace(/\s+/g, ""));
const sheetShut = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
const card = (p) => p.evaluate(() => { const c = document.getElementById("tdFocusCard"); return !c || c.hidden ? null : c.innerText.replace(/\s+/g, " ").trim(); });
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const GONE_MORE = (m) => m.some((w) => w.includes("すき間時間") || w.includes("きょうの時間割"));
const GONE_HOLD = (m) => m.some((w) => w.includes("名前を分ける") || w.includes("このあとにやる"));
async function device(b, width = 393) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width, height: 852 } });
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

  // 1. その他: no すき間時間でできるToDo, no きょうの時間割を作る (つながりで見る: taken out, 2026-12-18)
  let m = await more(p);
  ok(m.length > 0 && !GONE_MORE(m) && !m.some((w) => w.startsWith("つながりで見る")), "1. その他: no すき間時間でできるToDo, no きょうの時間割を作る, no つながりで見る", m);

  // 2. a row's long press: no 名前を分ける (a name with 、), no このあとにやるToDoを追加; 削除 kept; nothing changed
  for (const id of ["d", "a"]) {
    await hold(p, id);
    m = await items(p);
    ok(m.length > 3 && !GONE_HOLD(m) && m.includes("削除"), `2. ${id}'s menu: no 名前を分ける, no このあとにやるToDoを追加; 削除 kept`, m);
    await shut(p);
  }
  let td = await ls(p, "todos");
  ok(td.length === 4 && td.find((t) => t.id === "d").text === "カレー、うどん、ラーメン", "2. the ToDos as they were (none split)", td.map((t) => t.text));

  // 3. the ToDo's sheet (one with another after it): no 前のToDo, no このあとにやる; the link kept
  await p.locator("#todoList .row-link", { hasText: "例のToDo1" }).first().click(); await wait(p, 900);
  let s = await sheetText(p);
  ok((await title(p)) === "ToDoを編集" && (await p.evaluate(() => document.getElementById("reText")?.value)) === "例のToDo1" && !s.includes("前のToDo") && !s.includes("このあとにやる") && !(await p.$("#reAfter")) && !(await p.$("#reFollow")), "3. 例のToDo1's sheet: no 前のToDo, no このあとにやる", s.slice(0, 400));
  await sheetShut(p);
  td = await ls(p, "todos");
  ok(td.find((t) => t.id === "b").after === "a", "3. the link set before kept in the data");

  // 4. the new ToDo's form: no note of the one it comes after
  await p.click("#td23Fab:visible, #todoAdd:visible"); await wait(p, 800);
  ok((await title(p)) === "新しいToDo" && !(await p.$("#todoAfterNote")) && !(await sheetText(p)).includes("このあとにやる"), "4. 新しいToDo: no 「…」のあとにやります note", await sheetText(p));
  await sheetShut(p);

  // 5. the link still works: 例のToDo2 waits under あとで, 「例のToDo1」のあと on its row (つながりで見る: taken out, 2026-12-18)
  await p.click("#todoList .dayhead-btn.later"); await wait(p, 600);
  const t5 = await p.evaluate(() => document.querySelector('#todoList [data-check="b"]')?.closest("li")?.innerText.replace(/\s+/g, "") ?? "");
  ok(t5.includes("例のToDo2") && t5.includes("「例のToDo1」のあと"), "5. 例のToDo2 under あとで, 「例のToDo1」のあと", t5);
  await p.click("#todoList .dayhead-btn.later"); await wait(p, 600);

  // 6. きょうやる's card under きょうやるだけ: no きょうの時間割 (taken out, 2026-12-18); 選び直す kept
  await p.locator("#tdFocusCard button", { hasText: "きょうやるだけ表示" }).click(); await wait(p, 1000);
  const c6 = await card(p);
  ok(!!c6 && !c6.includes("きょうの時間割") && c6.includes("選び直す"), "6. きょうやる's card: no きょうの時間割; 選び直す kept", c6);
  await p.locator("#tdFocusCard button", { hasText: "すべてのToDoに戻る" }).click(); await wait(p, 800);

  // 7. the gear: ToDoの画面に出す欄 has no 前のToDo (taken out, 2026-12-18); 予定 kept
  await p.click("#todoSettings"); await wait(p, 900);
  const f7 = await p.evaluate(() => [...(document.getElementById("td11FieldList")?.querySelectorAll("li label") || [])].map((x) => x.textContent));
  ok(!f7.includes("前のToDo") && f7.includes("予定"), "7. ToDoの画面に出す欄: no 前のToDo; 予定 kept", f7);
  ok(!p.errs.length && !p.real.length, "1–7. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 8. 320 wide: nothing out sideways; その他 and the row's menu the same
  const q = await device(b, 320);
  m = await more(q);
  ok(m.length > 0 && !GONE_MORE(m), "8. 320 wide: その他 the same", m);
  await hold(q, "d");
  m = await items(q);
  ok(!GONE_HOLD(m) && (await side(q)) <= 0, "8. 320 wide: the row's menu the same, nothing out sideways", { m, side: await side(q) });
  await shut(q);
  ok((await side(q)) <= 0, "8. 320 wide: the list, nothing out sideways", await side(q));
  ok(!q.errs.length && !q.real.length, "8. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
