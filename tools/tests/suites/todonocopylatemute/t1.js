// ToDo (the user's call, 2026-12-17: 「67、68、69をお願い」, the pending proposals 67–69, tools/REMOVED.md): taken out, the
// whole of each — a row's long-press 「やめる（削除しないで残す）」 and 「複製」; その他's 「期限切れを1件ずつ片づける」 (and 週のふりかえり's
// step 「期限切れを片づける」); a list tab's 「「…」のお知らせを止める」 / 「…を再開する」 (and the 🔕 on its tab). Kept: a row's 削除
// and あしたに移す, the 期限切れ heading with its ToDo, 週のふりかえり (its five steps), a list's メモ, a list's mute set before
// (the data, now read by nothing). Nothing out sideways at 320 wide; no errors; the real notification server never asked.
// The ToDos and lists are made up
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-17", T0 = Date.parse(`${DAY}T08:00:00+09:00`);
const DATA = () => ({
  todos: [
    { id: "a", text: "例のToDo1", done: false, due: DAY, listId: "l1", createdAt: T0 },
    { id: "b", text: "例のToDo2", done: false, due: DAY, listId: "l2", time: "20:00", remind: true, createdAt: T0 + 1 },
    { id: "c", text: "例のToDo3", done: false, due: "2026-12-15", createdAt: T0 + 2 },
  ],
  todoLists: [{ id: "l1", name: "例のリスト", createdAt: T0 }, { id: "l2", name: "例のリスト2", mute: true, createdAt: T0 + 1 }],
});
const items = (p) => p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim()));
const shut = async (p) => { await p.click("#todoMenuNo"); await wait(p, 500); };
const more = async (p) => { await p.click("#todoMore"); await wait(p, 400); const m = await items(p); await shut(p); return m; };
const hold = async (p, id) => { await p.evaluate((id) => document.querySelector(`#todoList [data-check="${id}"]`).closest("li").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), id); await wait(p, 400); };
const title = (p) => p.evaluate(() => document.getElementById("sheetTitle").textContent);
const body = (p) => p.evaluate(() => (document.getElementById("tdPanelBody")?.innerText || "").replace(/\s+/g, ""));
const list = (p) => p.evaluate(() => (document.getElementById("todoList")?.innerText || "").replace(/\s+/g, ""));
const tabTxt = (p, id) => p.evaluate((id) => document.querySelector(`#todoTabs [data-list="${id}"]`)?.innerText ?? null, id);
const sheetShut = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const GONE_MORE = (m) => m.some((w) => w.startsWith("期限切れを") || w.includes("お知らせを止める") || w.includes("お知らせを再開"));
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

  // 1. a row's long press: no やめる（削除しないで残す） nor 複製; 削除 and あしたに移す kept
  await hold(p, "a");
  let m = await items(p);
  ok(m.length > 3 && !m.includes("複製") && !m.some((w) => w.startsWith("やめる")), "1. a row's menu: no やめる（削除しないで残す）, no 複製", m);
  ok(["削除", "あしたに移す"].every((w) => m.includes(w)), "1. 削除 and あしたに移す kept", m);
  await shut(p);
  ok((await ls(p, "todos")).length === 3 && !(await ls(p, "todos")).some((t) => t.cancelled), "1. the ToDos as they were");

  // 2. その他 (すべて) with one past its 期限: no 期限切れを1件ずつ片づける; the 期限切れ heading and the ToDo kept
  m = await more(p);
  ok(m.length > 0 && !GONE_MORE(m) && m.includes("週のふりかえり"), "2. その他: no 期限切れを1件ずつ片づける; 週のふりかえり kept", m);
  const l = await list(p);
  ok(l.includes("期限切れ") && l.includes("例のToDo3"), "2. 期限切れ and its ToDo still in the list", l.slice(0, 200));
  ok((await ls(p, "todos")).find((t) => t.id === "c").due === "2026-12-15", "2. the late one left as it was");

  // 3. 週のふりかえり: five steps, no 期限切れを片づける
  await p.click("#todoMore"); await wait(p, 400);
  await p.locator("#todoMenuGroup button", { hasText: "週のふりかえり" }).first().click(); await wait(p, 900);
  let t = await body(p);
  const steps = await p.evaluate(() => document.querySelectorAll(".td14-rev > li").length);
  ok((await title(p)) === "週のふりかえり" && steps === 5 && /（\d\/5）/.test(t) && !t.includes("期限切れ"), "3. 週のふりかえり: five steps, no 期限切れを片づける", { steps, t: t.slice(0, 300) });
  await sheetShut(p);

  // 4. a list's tab: its その他 has no お知らせを止める / 再開する (its メモ: taken out too, 2026-12-18)
  await p.click('#todoTabs [data-list="l1"]'); await wait(p, 600);
  m = await more(p);
  ok(m.length > 0 && !m.some((w) => w.includes("メモ")) && !GONE_MORE(m), "4. 例のリスト's その他: no お知らせを止める (no メモ: taken out, 2026-12-18)", m);

  // 5. a list muted before: no 🔕 on its tab, no 再開する; the mute kept in the data
  const t2 = await tabTxt(p, "l2");
  ok(t2 !== null && t2.includes("例のリスト2") && !t2.includes("🔕") && !(await p.$("#todoTabs .td21-mute")), "5. 例のリスト2's tab: no 🔕", t2);
  await p.click('#todoTabs [data-list="l2"]'); await wait(p, 600);
  m = await more(p);
  ok(m.length > 0 && !GONE_MORE(m), "5. 例のリスト2's その他: no お知らせを再開する", m);
  ok((await ls(p, "todoLists")).find((x) => x.id === "l2").mute === true, "5. the mute set before kept in the data");
  ok(!p.errs.length && !p.real.length, "1–5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 6. 320 wide: nothing out sideways; the row's menu the same
  const q = await device(b, 320);
  await hold(q, "a");
  m = await items(q);
  ok(!m.includes("複製") && !m.some((w) => w.startsWith("やめる")) && (await side(q)) <= 0, "6. 320 wide: the row's menu the same, nothing out sideways", { m, side: await side(q) });
  await shut(q);
  ok((await side(q)) <= 0, "6. 320 wide: the list, nothing out sideways", await side(q));
  ok(!q.errs.length && !q.real.length, "6. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
