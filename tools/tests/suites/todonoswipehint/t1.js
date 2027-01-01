// ToDo (the user's call, 2026-12-09: 「この文言を削除して」, on the line under the list): 「行を左にスワイプすると、期限を
// 「きょう」「あした」に移せます。」 and, with 右にスワイプで完了 on, 「右にスワイプすると、完了にできます。」 taken out with
// their line: not there on a phone where no row has been swiped yet, nor anywhere in the page; no room left (きょうやる's card
// right under the list, as far as on a computer; with no card, the list last). Kept: a row swiped left opens on its buttons,
// one pressed moving its 期限; a row swiped right and let go, done; 右にスワイプで完了 (off: not done) and ページに出すもの's
// スワイプの案内 in the gear; the mark on this device that a row had been swiped, as it was. No errors. (2026-12-17:
// ページに出すもの's スワイプの案内 switch taken out too at the user's call, tools/REMOVED.md: ⑤ now finds it gone)
// (2026-12-18, at the user's call 「25、26をお願い」: a row's left-swipe buttons and 右にスワイプで完了 taken out, tools/REMOVED.md:
// ③ a row swiped left opens nothing, ④ swiped right not done, ⑤ the switch gone, ⑥ nothing opens)
process.env.URL0 = process.env.URL0 || "http://localhost:8765/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const TODOS = [
  { id: "a", text: "レポートを出す", done: false, due: "2026-12-09", createdAt: T("2026-12-01") },
  { id: "b", text: "英単語 50語", done: false, due: "2026-12-11", createdAt: T("2026-12-05") },
  { id: "c", text: "図書館の本を返す", done: false, createdAt: T("2026-12-06") },
];
const GONE = ["行を左にスワイプすると、", "期限を「きょう」「あした」に移せます。", "右にスワイプすると、完了にできます。"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const raw = (p, k) => p.evaluate(({ P, k }) => localStorage.getItem(P + k), { P, k });
const flat = (s) => (s ?? "").replace(/\s+/g, "");
const status = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus")?.textContent || ""].join("｜")).then(flat);
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
// the words anywhere in the page, shown or not (its scripts and styles left out), and anything left of their line
const words = (p) => p.evaluate((GONE) => {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement?.closest("script, style, template") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  let s = "";
  for (let n = w.nextNode(); n; n = w.nextNode()) s += n.data;
  return { found: GONE.filter((g) => s.includes(g)), line: !!document.querySelector("#todoSwipeHint, .swipe-hint, .td11-hint") };
}, GONE);
// the page's parts shown, in order (its head left out); the list's and the card's boxes; the room under the list, in the page
const geo = (p) => p.evaluate(() => {
  const shown = (x) => !!x && !x.hidden && getComputedStyle(x).display !== "none" && x.getClientRects().length > 0;
  const sec = document.getElementById("sec-todo"), list = document.getElementById("todoList"), card = document.getElementById("tdFocusCard");
  const r = (x) => { if (!shown(x)) return null; const b = x.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom) }; };
  const order = [...sec.children].filter((x) => shown(x) && !x.matches(".sec-head, .rec-skip-foot")).map((x) => x.id || x.className);
  const foot = [...sec.querySelectorAll(":scope > .rec-skip-foot")].find(shown) || list; // (きょうは記録しない under the list since 2027-01-01)
  const under = sec.getBoundingClientRect().bottom - parseFloat(getComputedStyle(sec).paddingBottom) - foot.getBoundingClientRect().bottom;
  return { order, list: { ...r(list), bottom: r(foot).bottom }, card: r(card), under: Math.round(under) };
});
// a finger on a row, moved dx (left: < 0) and let go, as the list reads it (pointer events, a touch)
const swipe = (p, id, dx) => p.evaluate(({ id, dx }) => {
  const li = document.querySelector(`#todoList [data-check="${id}"]`)?.closest("#todoList > li");
  if (!li) return "no row";
  const r = li.getBoundingClientRect(), y = r.top + r.height / 2, x0 = dx < 0 ? r.right - 24 : r.left + 24;
  const ev = (type, x) => new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: x, clientY: y });
  li.dispatchEvent(ev("pointerdown", x0)); li.dispatchEvent(ev("pointermove", x0 + Math.sign(dx) * 30)); li.dispatchEvent(ev("pointermove", x0 + dx)); li.dispatchEvent(ev("pointerup", x0 + dx));
  return "ok";
}, { id, dx });
const done = async (p, id) => (await ls(p, "todos")).find((t) => t.id === id)?.done === true;
(async () => {
  const b = await chromium.launch();

  // ① a phone, no row swiped yet (the line was there till now): the words nowhere; きょうやる's card right under the list
  const p = await phone(b, new Date("2026-12-09T18:30:00+09:00"), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { todos: TODOS }, "todo"); await p.waitForTimeout(900);
  const touch = await p.evaluate(() => ({ coarse: matchMedia("(pointer: coarse)").matches, rows: document.querySelectorAll("#todoList > li [data-check]").length }));
  ok(touch.coarse && touch.rows === 3 && (await raw(p, "todoSwiped")) === null, "① a touch screen, no row swiped yet, the three rows there", touch);
  let w = await words(p), g = await geo(p);
  ok(!w.found.length && !w.line, "① no 「行を左にスワイプすると、期限を「きょう」「あした」に移せます。」「右にスワイプすると、完了にできます。」, nor their line", w);
  ok(g.order.slice(-2).join() === "todoList,tdFocusCard" && !!g.card && !!g.list && g.card.top - g.list.bottom >= 28 && g.card.top - g.list.bottom <= 36, "① no room left: きょうやる's card right under the list (as far as on a computer)", g);

  // ② no card, words looked for (it was きょうは選ばない, the card gone for the day, till that was taken out at the user's
  // call, 2026-12-09, todopicknoskip): the list last, nothing under it
  await p.fill("#todoSearch", "の"); await p.waitForTimeout(500);
  g = await geo(p);
  ok(!g.card && g.order[g.order.length - 1] === "todoList" && Math.abs(g.under) <= 1, "② no card: the list last, nothing under it", g);
  await p.fill("#todoSearch", ""); await p.waitForTimeout(500);

  // ③ a row swiped left (its buttons, きょう・あした, taken out at the user's call, 2026-12-18): nothing opens, its 期限 stays; still no words
  ok((await swipe(p, "c", -200)) === "ok", "③ a row swiped left");
  await p.waitForTimeout(500);
  const open = await p.evaluate(() => {
    const li = document.querySelector('#todoList [data-check="c"]').closest("#todoList > li");
    return { swiping: li.classList.contains("swiping"), acts: !!li.querySelector(".swipe-acts"), btns: [...li.querySelectorAll("button")].map((x) => x.textContent.trim()).filter((t) => /^(きょう|あした)$/.test(t)) };
  });
  ok(!open.swiping && !open.acts && !open.btns.length, "③ nothing opens (no きょう・あした)", open);
  const c1 = (await ls(p, "todos")).find((t) => t.id === "c");
  w = await words(p);
  ok(!c1?.due && !w.found.length && !w.line, "③ its 期限 stays (none); still no words", { due: c1?.due, w });

  // ④ a row swiped right and let go (右にスワイプで完了 taken out, 2026-12-18): not done, nothing said
  ok((await swipe(p, "a", 200)) === "ok", "④ a row swiped right");
  await p.waitForTimeout(1200);
  let st = await status(p);
  ok(!(await done(p, "a")) && !st.includes("完了にしました"), "④ swiped right: not done, nothing said", st);

  // ⑤ the gear: スワイプ (右にスワイプで完了) gone (2026-12-18), ページに出すもの's スワイプの案内 gone (2026-12-17)
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  const gear = await p.evaluate(() => ({ on: !!document.getElementById("td11SwipeOn"), hint: !!document.getElementById("td9Show_hint"),
    hintWords: [...document.querySelectorAll("#td9ShowList li")].some((li) => li.innerText.includes("スワイプの案内")), text: document.getElementById("td11QuickList")?.closest("dialog")?.innerText.includes("右にスワイプで完了") }));
  ok(!gear.on && !gear.text && !gear.hint && !gear.hintWords, "⑤ no 右にスワイプで完了, no スワイプの案内 in the gear", gear);
  await closeSheet(p);
  w = await words(p);
  const ts = await ls(p, "todos");
  ok(!w.found.length && !w.line && ts.length === 3 && ts.every((t) => !t.done) && ts.find((t) => t.id === "b")?.due === "2026-12-11", "⑤ still no words; the ToDos kept (nothing changed)", { w, ts: ts.map((t) => [t.id, t.due, t.done]) });
  ok(p.errs.length === 0, "no errors", p.errs);
  await p.context().close();

  // ⑥ a phone where a row had been swiped (the line gone there already): the mark kept as it was; still no words; a swipe left
  const q = await phone(b, new Date("2026-12-09T18:30:00+09:00"), { deviceScaleFactor: 1 });
  await q.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(q, { todos: TODOS, todoSwiped: 1 }, "todo"); await q.waitForTimeout(900);
  w = await words(q);
  ok(!w.found.length && !w.line && (await raw(q, "todoSwiped")) === "1", "⑥ swiped before: no words; the mark kept", { w, mark: await raw(q, "todoSwiped") });
  ok((await swipe(q, "b", -200)) === "ok", "⑥ a row swiped left");
  await q.waitForTimeout(500);
  const open2 = await q.evaluate(() => { const li = document.querySelector('#todoList [data-check="b"]').closest("#todoList > li"); return { swiping: li.classList.contains("swiping"), acts: !!li.querySelector(".swipe-acts") }; });
  ok(!open2.swiping && !open2.acts && (await raw(q, "todoSwiped")) === "1", "⑥ nothing opens (2026-12-18); the mark as it was", open2);
  ok(q.errs.length === 0, "⑥ no errors", q.errs);
  await q.context().close();

  await b.close();
  console.log(fails ? `FAILED ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
