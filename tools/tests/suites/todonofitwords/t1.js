// ToDo (the user's call, 2026-12-17: 「49、50、51をお願い」, the pending proposals 49–51): the words in the list taken out,
// the list (its white band) hidden then: a search none fit (すべて and 完了), 「「…」に合うToDoはありません。」; none left to do,
// 「すべて完了しました」; all of them in きょうやる, 「ほかのToDoはありません。」; きょうやるだけ with none picked, 「きょうやるToDo
// は、まだありません。」 (its button 「きょうやるを選ぶ」 kept, and it opens the sheet). 完了のふりかえり's この1年: its words
// 「終えた日 ○ 日・いまの連続 ○ 日・いちばん長い ○ 日」 gone; its heading, its twelve months and what VoiceOver reads kept.
// Kept: the ToDos show again once the search is cleared; the done ones in 完了. Dark and 320 wide the same, nothing out
// sideways. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { URL0, P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const GONE = /に合うToDoはありません|すべて完了しました|ほかのToDoはありません|きょうやるToDoは、まだありません/;
const DAY = "2026-12-16", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const todo = (id, text, o = {}) => ({ id, text, done: false, createdAt: T("2026-12-01"), ...o });
const OPEN = [todo("a", "例のレポート", { due: "2026-12-18" }), todo("b", "例のToDo1", { due: DAY }), todo("c", "例のToDo2")];
const DONE = [todo("d1", "例のToDo3", { done: true, doneAt: T("2026-12-14", "18:00") }), todo("d2", "例のToDo4", { done: true, doneAt: T("2026-12-15", "18:00") }),
  todo("d3", "例のToDo5", { done: true, doneAt: T(DAY, "09:30") })];
const look = (p) => p.evaluate(() => {
  const l = document.getElementById("todoList"), sec = document.getElementById("sec-todo");
  const shown = (x) => !!x && !x.hidden && getComputedStyle(x).display !== "none" && x.getClientRects().length > 0;
  return { shown: shown(l), rows: [...l.querySelectorAll("li [data-check]")].map((c) => c.dataset.check).sort().join(" "), empties: l.querySelectorAll("li.empty").length,
    words: l.innerText.replace(/\s+/g, ""), page: sec.innerText.replace(/\s+/g, ""), side: document.documentElement.scrollWidth - innerWidth };
});
const part = async (p, k) => { await p.click(`#todoParts [data-part="${k}"]`); await wait(p, 600); };
async function device(b, data, { width = 393, dark = false, hm = "10:00", ls = {} } = {}) {
  const p = await phone(b, new Date(`${DAY}T${hm}:00+09:00`), { deviceScaleFactor: 1, viewport: { width, height: 852 }, colorScheme: dark ? "dark" : "light" });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "todo");
  if (Object.keys(ls).length) { await p.evaluate(({ P, ls }) => { for (const [k, v] of Object.entries(ls)) localStorage.setItem(P + k, v); }, { P, ls }); await p.reload(); }
  await wait(p, 900);
  return p;
}
const clean = (p) => !p.errs.length && !p.real.length;
(async () => {
  const b = await chromium.launch();

  // 1. すべて, a search none fit: nothing said, the list hidden; cleared, the three back
  let p = await device(b, { todos: [...OPEN, ...DONE] });
  await p.fill("#todoSearch", "例のメモ"); await wait(p, 600);
  let s = await look(p);
  ok(!s.shown && s.empties === 0 && s.rows === "" && !GONE.test(s.page), "1. すべて, a search none fit: no 「「…」に合うToDoはありません。」, the list hidden", s);
  await p.fill("#todoSearch", ""); await wait(p, 600);
  s = await look(p);
  ok(s.shown && s.rows === "a b c" && !GONE.test(s.page), "1. the search cleared: the three to do back (kept)", s);

  // 2. 完了, a search none fit: the same; cleared, the done ones shown (kept)
  await part(p, "done");
  await p.fill("#todoSearch", "例のメモ"); await wait(p, 600);
  s = await look(p);
  ok(!s.shown && s.empties === 0 && !GONE.test(s.page), "2. 完了, a search none fit: nothing said, the list hidden", s);
  await p.fill("#todoSearch", ""); await wait(p, 600);
  s = await look(p);
  ok(s.shown && s.rows === "d1 d2 d3", "2. the search cleared: 完了's three done (kept)", s);

  // 3. 完了のふりかえり's この1年: no 「終えた日 ○ 日・いまの連続 ○ 日・いちばん長い ○ 日」; the months and the read-out kept
  await part(p, "open");
  await p.click("#todoMore"); await wait(p, 400);
  await p.locator("#todoMenuGroup button", { hasText: "完了のふりかえり" }).first().click(); await wait(p, 1000);
  const y = await p.evaluate(() => {
    const g = document.querySelector("#tdRevBody .td9-y12"), card = g?.closest(".card"), body = document.getElementById("tdRevBody");
    return { grid: !!g, label: g?.getAttribute("aria-label"), role: g?.getAttribute("role"), mons: g ? g.querySelectorAll(".yr12-mon-head").length : 0,
      subs: card ? card.querySelectorAll("p.sub").length : -1, first: card?.firstElementChild?.className, card: (card?.innerText || "").replace(/\s+/g, ""),
      head: [...body.querySelectorAll("h3.group-head")].map((h) => h.textContent).includes("この1年"), body: body.innerText.replace(/\s+/g, "") };
  });
  ok(y.grid && y.subs === 0 && y.first === "yr12-wrap" && !/終えた日\d|いまの連続\d|いちばん長い\d/.test(y.card), "3. この1年: no 「終えた日 ○ 日・いまの連続 ○ 日・いちばん長い ○ 日」, the months first in the card", y);
  ok(y.head && y.mons === 12 && y.role === "img" && y.label === "この1年でToDoを終えた日 3 日。いまの連続 3 日、いちばん長い連続 3 日", "3. kept: its heading, the twelve months, what VoiceOver reads", y);
  ok(clean(p), "1–3. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 4. every ToDo done: すべて says nothing (no 「すべて完了しました」), the list hidden; 完了 shows them (kept)
  p = await device(b, { todos: DONE });
  s = await look(p);
  ok(!s.shown && s.empties === 0 && !GONE.test(s.page), "4. every one done: no 「すべて完了しました」, the list hidden", s);
  await part(p, "done");
  s = await look(p);
  ok(s.shown && s.rows === "d1 d2 d3", "4. 完了: the three done (kept)", s);
  ok(clean(p), "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. every one to do in きょうやる: no 「ほかのToDoはありません。」, the list hidden; the きょうやる card kept
  p = await device(b, { todos: OPEN.map((t) => ({ ...t, today: DAY })) });
  s = await look(p);
  const card = await p.evaluate(() => { const c = document.getElementById("tdFocusCard"); return !!c && !c.hidden && c.getClientRects().length > 0; });
  ok(!s.shown && s.empties === 0 && !GONE.test(s.page), "5. all in きょうやる: no 「ほかのToDoはありません。」, the list hidden", s);
  ok(card, "5. the きょうやる card kept");
  ok(clean(p), "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 6. きょうやるだけ with none picked: no 「きょうやるToDoは、まだありません。」; its button kept, opening the sheet
  p = await device(b, { todos: OPEN }, { ls: { tdFocus: DAY } });
  s = await look(p);
  const btn = await p.evaluate(() => { const li = document.querySelector("#todoList li.empty"); const bt = li?.querySelector("button"); const r = bt?.getBoundingClientRect(), lr = li?.getBoundingClientRect();
    return { text: (li?.innerText || "").replace(/\s+/g, ""), btn: bt?.textContent, top: r && lr ? Math.round(r.top - lr.top) : null, kids: li ? li.children.length : 0 }; });
  ok(s.shown && s.empties === 1 && btn.text === "きょうやるを選ぶ" && btn.kids === 1 && !GONE.test(s.page), "6. きょうやるだけ, none picked: no 「きょうやるToDoは、まだありません。」, the button alone", { s, btn });
  await p.locator("#todoList li.empty button", { hasText: "きょうやるを選ぶ" }).click(); await wait(p, 900);
  const sheet = await p.evaluate(() => ({ open: !!document.getElementById("sheet")?.open || !!document.querySelector("dialog[open]"), title: document.getElementById("sheetTitle")?.textContent, pick: document.querySelectorAll("#tdPanelBody [data-pick]").length }));
  ok(sheet.open && sheet.title === "きょうやるを選ぶ" && sheet.pick === 3, "6. the button opens きょうやるを選ぶ (kept)", sheet);
  ok(clean(p), "6. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 7. dark, 320 wide: a search none fit, and きょうやるだけ none picked: the same, nothing out sideways
  p = await device(b, { todos: [...OPEN, ...DONE] }, { width: 320, dark: true });
  await p.fill("#todoSearch", "例のメモ"); await wait(p, 600);
  s = await look(p);
  ok(!s.shown && !GONE.test(s.page) && s.side <= 0, "7. dark 320: a search none fit, nothing said, nothing out sideways", s);
  ok(clean(p), "7. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  p = await device(b, { todos: OPEN }, { width: 320, dark: true, ls: { tdFocus: DAY } });
  s = await look(p);
  ok(s.shown && s.words === "きょうやるを選ぶ" && !GONE.test(s.page) && s.side <= 0, "7. dark 320: きょうやるだけ none picked, the button alone, nothing out sideways", s);
  ok(clean(p), "7. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
