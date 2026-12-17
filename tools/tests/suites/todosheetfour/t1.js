// ToDo (the user's call, 2026-12-13: 「この4つの機能を削除して」): a ToDo's sheet (ToDoを編集) has no このToDoを完了にする,
// このToDoをやめる, 空き時間に入れる (nor its free times) nor このToDoを複製, for one still to do and for a done one;
// この内容で予定を作る and its delete stay. A row's menu kept 複製 and やめる（削除しないで残す） then (both taken out too,
// 2026-12-17: now checked absent), and a row's ring checks it off as before. A ToDo given up (やめた) and a plan made from a free time stay as they are. No errors; the real
// notification server never asked. The ToDos and plans are made up
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-13", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const DATA = {
  todos: [
    { id: "a", text: "例のレポート", done: false, due: "2026-12-15", mins: 60, createdAt: T0 },
    { id: "b", text: "単語", done: false, due: DAY, createdAt: T0 + 1 },
    { id: "c", text: "例の買いもの", done: true, doneAt: T0 + 5, createdAt: T0 + 2 },
    { id: "d", text: "例のやめたもの", done: true, cancelled: true, doneAt: T0 + 6, createdAt: T0 + 3 },
  ],
  events: [{ id: "e1", date: DAY, title: "例のレポート", time: "15:00", endTime: "16:00", todoId: "a", createdAt: T0 + 4 }],
};
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const sheet = (p) => p.evaluate(() => {
  const v = document.getElementById("recView"), shown = (id) => { const x = document.getElementById(id); return !!x && !x.closest("[hidden]") && x.getClientRects().length > 0; };
  return { open: !!v && !v.hidden, ids: ["recDone", "recCancel", "recSlot", "recSlots", "recCopy"].filter((id) => document.getElementById(id)),
    words: ["このToDoを完了にする", "このToDoをやめる", "空き時間に入れる", "このToDoを複製"].filter((w) => v.innerText.includes(w)),
    plan: shown("recPlan"), del: shown("recDelete"), side: document.documentElement.scrollWidth - innerWidth };
});
const gone = (s) => s.open && !s.ids.length && !s.words.length && s.del && s.side <= 0;
const editRow = async (p, text) => { await p.locator("#todoList li", { hasText: text }).locator(".row-link").first().click(); await wait(p, 700); };
const shut = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
const menu = (p) => p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup .ask-btn")].map((x) => x.textContent));
async function device(b, o = {}) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "todo"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch(), all = [];
  const p = await device(b); all.push(p);

  // 1. a ToDo still to do: its sheet without the four, この内容で予定を作る and its delete still
  await editRow(p, "例のレポート");
  let s = await sheet(p);
  ok(gone(s) && s.plan, "1. a ToDo's sheet: no 完了にする・やめる・空き時間に入れる・複製; この内容で予定を作る and 削除 still", s);
  await shut(p);

  // 2. a done one's sheet (完了 tab): none of them either
  await p.click('#todoParts button[data-part="done"]'); await wait(p, 600);
  if (await p.locator("#todoList li", { hasText: "例の買いもの" }).count()) {
    await editRow(p, "例の買いもの");
    s = await sheet(p);
    ok(gone(s), "2. a done one's sheet: none of the four", s);
    await shut(p);
  } else ok(false, "2. the done ToDo's row found");
  await p.click('#todoParts button[data-part="open"]'); await wait(p, 600);

  // 3. a row's menu: no 複製 nor やめる（削除しないで残す） (taken out at the user's call, 2026-12-17, tools/REMOVED.md); 削除 kept
  await p.evaluate(() => document.querySelector('#todoList [data-check="b"]').closest("li").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }))); await wait(p, 400);
  const m = await menu(p);
  ok(m.length > 0 && !m.includes("複製") && !m.some((w) => w.startsWith("やめる")) && m.includes("削除"), "3. a row's menu: no 複製 nor やめる; 削除 there", m);
  await p.keyboard.press("Escape"); await wait(p, 500);

  // 4. a row's ring checks it off as before
  await p.click('#todoList [data-check="b"]'); await wait(p, 900);
  const tb = (await ls(p, "todos")).find((t) => t.id === "b");
  ok(tb && tb.done === true && !tb.cancelled, "4. a row's ring: checked off as before", tb);

  // 5. kept: the ToDo given up, the plan made from a free time
  const td = (await ls(p, "todos")).find((t) => t.id === "d"), ev = (await ls(p, "events")).find((e) => e.id === "e1");
  ok(td && td.done && td.cancelled && td.text === "例のやめたもの", "5. the ToDo given up kept as it was", td);
  ok(ev && ev.todoId === "a" && ev.time === "15:00", "5. the plan made from a free time kept", ev);

  // 6. 320 wide and dark: the sheet without them, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(q);
  await editRow(q, "単語");
  s = await sheet(q);
  ok(gone(s) && s.plan, "6. 320 wide and dark: none of the four, no sideways scroll", s);
  await shut(q);

  for (const x of all) {
    ok(!x.errs.length, "no page errors", x.errs);
    ok(!x.real.length, "the real notification server never asked", x.real);
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
