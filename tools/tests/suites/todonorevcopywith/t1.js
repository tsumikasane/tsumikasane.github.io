// ToDo (the user's call, 2026-12-17: 「64、65、66をお願い」, the pending proposals 64–66, tools/REMOVED.md): taken out, the
// whole of each — その他's 完了のふりかえり (its この1年, はかどる時間帯, 追加と完了 and 見積もりと実際 with it, and 週のふりかえり's
// step 「今週終えたToDoを見る」), リストの成績 and ToDoの記録; a list tab's 「「…」を複製する」; a row's いっしょにやる人 (in its
// menu, and 「…と」 on the row) and 次に会う日 (「…に会う」 on the row). Kept: 週のふりかえり (its six steps; five since 期限切れを片づける went, 2026-12-17), 人ごとのToDo
// (its 「次に会う」 by each name and a done one's もう一度やる: taken out too, at the user's call, 2026-12-18, 「30、31、32をお願い」),
// a list's メモ, the いっしょにやる人 set before (the data). Nothing out sideways at 320 wide; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-17", T0 = Date.parse(`${DAY}T08:00:00+09:00`);
const DATA = () => ({
  todos: [
    { id: "a", text: "例のToDo1", done: false, due: DAY, with: "例の友だち", listId: "l1", createdAt: T0 },
    { id: "b", text: "例のToDo2", done: true, doneAt: T0 + 3600e3, due: DAY, listId: "l1", createdAt: T0 + 1 },
    { id: "c", text: "例のToDo3", done: false, due: "2026-12-15", createdAt: T0 + 2 },
  ],
  todoLists: [{ id: "l1", name: "例のリスト", createdAt: T0 }],
  events: [{ id: "e1", title: "例の友だちと例の予定A", date: "2026-12-18", time: "13:00", endTime: "14:00", createdAt: 1 }],
});
const GONE = ["完了のふりかえり", "リストの成績", "ToDoの記録"];
const items = (p) => p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim()));
const shut = async (p) => { await p.click("#todoMenuNo"); await wait(p, 500); };
const hold = async (p, id) => { await p.evaluate((id) => document.querySelector(`#todoList [data-check="${id}"]`).closest("li").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), id); await wait(p, 400); };
const row = (p, id) => p.evaluate((id) => document.querySelector(`#todoList [data-check="${id}"]`)?.closest("li")?.innerText.replace(/\s+/g, "") ?? null, id);
const title = (p) => p.evaluate(() => document.getElementById("sheetTitle").textContent);
const body = (p) => p.evaluate(() => (document.getElementById("tdPanelBody")?.innerText || "").replace(/\s+/g, ""));
const sheetShut = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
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
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. その他 (すべて): none of the three; 週のふりかえり and 人ごとのToDo kept (期限切れを1件ずつ片づける: taken out too, 2026-12-17)
  await p.click("#todoMore"); await wait(p, 400);
  let m = await items(p);
  ok(m.length > 0 && !GONE.some((g) => m.includes(g)), "1. その他: no 完了のふりかえり, リストの成績 nor ToDoの記録", m);
  ok(["週のふりかえり", "人ごとのToDo"].every((w) => m.includes(w)) && !m.some((w) => w.startsWith("期限切れを")), "1. 週のふりかえり, 人ごとのToDo kept (no 期限切れを1件ずつ片づける)", m);
  ok(!(await p.$("#tdReviewView")) && !(await p.$("#tdRevBody")), "1. nothing of 完了のふりかえり left in the page");

  // 2. 週のふりかえり: five steps, none 「今週終えたToDoを見る」 nor 「期限切れを片づける」
  await p.locator("#todoMenuGroup button", { hasText: "週のふりかえり" }).first().click(); await wait(p, 900);
  let t = await body(p);
  ok((await title(p)) === "週のふりかえり" && /（\d\/5）/.test(t) && (t.match(/開く/g) || []).length === 5 && !t.includes("今週終えた") && !t.includes("期限切れを片づける"), "2. 週のふりかえり: five steps, no 今週終えたToDoを見る nor 期限切れを片づける", t.slice(0, 300));
  await sheetShut(p);

  // 3. a list's tab: its その他 has no 「「例のリスト」を複製する」; its メモ kept
  await p.locator("#todoTabs button", { hasText: "例のリスト" }).first().click(); await wait(p, 600);
  await p.click("#todoMore"); await wait(p, 400);
  m = await items(p);
  ok(m.length > 0 && !m.some((w) => w.includes("メモ")) && !m.some((w) => w.includes("複製")) && !GONE.some((g) => m.includes(g)), "3. 例のリスト's その他: no 複製 (no メモ: taken out, 2026-12-18)", m);
  await shut(p);
  ok((await ls(p, "todoLists")).length === 1, "3. the lists as they were");

  // 4. a row with いっしょにやる人 set before: no 「例の友だちと」 nor 「…に会う」 on it; its menu has no いっしょにやる人
  let r = await row(p, "a");
  ok(r && r.includes("例のToDo1") && !r.includes("例の友だちと") && !r.includes("会う") && !(await p.$("#todoList .td19-with, #todoList .td20-meet")), "4. its row: no 「…と」 nor 「…に会う」", r);
  await hold(p, "a");
  m = await items(p);
  ok(m.length > 0 && !m.some((w) => w.includes("いっしょにやる人")) && !m.some((w) => w.includes("複製する")), "4. its menu: no いっしょにやる人", m);
  await shut(p);
  ok((await ls(p, "todos")).find((x) => x.id === "a").with === "例の友だち", "4. the いっしょにやる人 set before kept (the data)");

  // 5. 人ごとのToDo: 例の友だち（1件） (kept); its 「次に会う あした」 taken out, 2026-12-18
  await p.locator("#todoTabs button").first().click(); await wait(p, 500);
  await p.click("#todoMore"); await wait(p, 400);
  await p.locator("#todoMenuGroup button", { hasText: "人ごとのToDo" }).first().click(); await wait(p, 900);
  t = await body(p);
  ok((await title(p)) === "人ごとのToDo" && t.includes("例の友だち（1件）") && t.includes("例のToDo1") && !t.includes("次に会う") && !(await p.$("#tdPanelBody .td20-meet-head")), "5. 人ごとのToDo: 例の友だち（1件） kept; no 「次に会う」 (2026-12-18)", t.slice(0, 300));
  await sheetShut(p);

  // 6. a done one's もう一度やる: taken out at the user's call, 2026-12-18; the done one kept, no new one
  await p.click('#todoParts [data-part="done"]'); await wait(p, 600);
  await hold(p, "b");
  m = await items(p);
  ok(m.length > 0 && !m.includes("もう一度やる") && m.includes("やった時間を足す"), "6. a done one's menu: no もう一度やる (2026-12-18); やった時間を足す kept", m);
  await shut(p);
  const again = (await ls(p, "todos")).filter((x) => x.text === "例のToDo2");
  ok(again.length === 1 && again[0].done === true, "6. the done one kept as it was; no new one", again);
  ok(!p.errs.length && !p.real.length, "1–6. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 7. 320 wide: nothing out sideways; no 「…と」 nor 「…に会う」 on the row either
  const q = await device(b, 320);
  r = await row(q, "a");
  ok(r && !r.includes("例の友だちと") && !r.includes("会う") && (await side(q)) <= 0, "7. 320 wide: the row the same, nothing out sideways", { r, side: await side(q) });
  ok(!q.errs.length && !q.real.length, "7. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
