// ToDo (the user's call, 2026-12-18, 「25、26をお願い」, tools/REMOVED.md): taken out, with what they did —
// 25: 「きょうの分はすべて完了しました」 (the words; not shown since きょう's filter went, and now not in the page at all);
// 26: a row swiped right and let go, done (スワイプ / 右にスワイプで完了 in the gear); a row swiped left, its buttons (きょう・あした,
// and the ones chosen in 左スワイプのボタン, 1つ目〜3つ目, in the gear).
// Kept: a row's check (done), its long-press menu's きょうに移す・あしたに移す・来週に移す, a row held up to be moved (≡ sorting by a
// hold); the saved settings as they were (td11's swipeOff, td16's swipe) when 期限のボタン is changed; no gap in the gear
// (前の晩のまとめ right after 期限のボタン). Dark, 320 wide: nothing sticks out. No page errors, no real push
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-18", NEXT = "2026-12-19";
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE25 = ["きょうの分はすべて完了しました", "きょうの分はすべて完了"];
const flat = (s) => (s ?? "").replace(/[\s   ]+/g, "");
const status = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus")?.textContent || ""].join("｜")).then(flat);
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
// the page's words, shown or not (scripts and styles left out)
const pageWords = (p) => p.evaluate(() => {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement?.closest("script, style, template") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  let s = ""; for (let n = w.nextNode(); n; n = w.nextNode()) s += n.data; return s;
});
// a finger on a row, moved dx (left: < 0) and let go (pointer events, a touch); what the row is then
const swipe = (p, id, dx) => p.evaluate(async ({ id, dx }) => {
  const li = document.querySelector(`#todoList [data-check="${id}"]`)?.closest("#todoList > li");
  if (!li) return { r: "no row" };
  const r = li.getBoundingClientRect(), y = r.top + r.height / 2, x0 = dx < 0 ? r.right - 40 : r.left + 40;
  const ev = (type, x) => new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 9, pointerType: "touch", isPrimary: true, clientX: x, clientY: y });
  li.dispatchEvent(ev("pointerdown", x0)); li.dispatchEvent(ev("pointermove", x0 + Math.sign(dx) * 30)); li.dispatchEvent(ev("pointermove", x0 + dx)); li.dispatchEvent(ev("pointerup", x0 + dx));
  await new Promise((f) => setTimeout(f, 700));
  const now = document.querySelector(`#todoList [data-check="${id}"]`)?.closest("#todoList > li");
  const moved = now ? [now, ...now.querySelectorAll("*")].some((n) => { const t = getComputedStyle(n).transform; return t && t !== "none" && t !== "matrix(1, 0, 0, 1, 0, 0)"; }) : null;
  return { r: "ok", acts: now ? now.querySelectorAll(".swipe-acts, .swipe-act").length : -1, swiping: !!now?.classList.contains("swiping"), moved,
    btns: now ? [...now.querySelectorAll("button")].map((b) => b.textContent.trim()).filter((t) => /^(きょう|あした|削除|来週|いつかやる)$/.test(t)) : null };
}, { id, dx });
const gear = (p) => p.evaluate(() => {
  const quick = document.getElementById("td11QuickList"), box = quick?.closest("dialog") || document.body;
  const shown = (n) => !n.hidden && getComputedStyle(n).display !== "none";
  const gapTo = (a) => {
    let last = a, n = a?.nextElementSibling;
    while (n && !n.matches("h3.group-head")) { if (shown(n)) last = n; n = n.nextElementSibling; }
    return n && a ? { next: n.textContent, gap: Math.round(n.getBoundingClientRect().top - last.getBoundingClientRect().bottom) } : null;
  };
  const eve = [...box.querySelectorAll("h3.group-head")].find((h) => h.textContent === "前の晩のまとめ");
  return { heads: [...box.querySelectorAll("h3.group-head")].filter(shown).map((h) => h.textContent), text: box.innerText,
    ids: ["td11SwipeOn", "td16SwipeForm", "td16Swipe0", "td16Swipe1", "td16Swipe2"].filter((id) => document.getElementById(id)), q: gapTo(quick), e: gapTo(eve?.nextElementSibling),
    wide: Math.max(document.documentElement.scrollWidth, box.scrollWidth) - Math.max(document.documentElement.clientWidth, box.clientWidth) };
});
async function open(b, o = {}) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (x) => x.fulfill({ status: 404, body: "" }));
  return p;
}
(async () => {
  const b = await chromium.launch();

  // 1. (25) all of きょう's ToDos done: the words nowhere in the page
  let p = await open(b);
  await seed(p, { todos: [
    { id: "d1", text: "例のToDo1", due: DAY, done: true, doneAt: T(DAY, 10), createdAt: T("2026-12-15") },
    { id: "d2", text: "例のToDo2", due: DAY, done: true, doneAt: T(DAY, 11), createdAt: T("2026-12-15", 10) },
    { id: "n1", text: "例のToDo3", due: "2026-12-22", createdAt: T("2026-12-15", 11) },
  ] }, "todo");
  await p.waitForTimeout(800);
  let s = await pageWords(p);
  ok(GONE25.every((w) => !s.includes(w)) && (await p.$('#todoList [data-check="n1"]')), "1. (25) きょうの分 all done: no 「きょうの分はすべて完了しました」; the list there", GONE25.filter((w) => s.includes(w)));
  ok(!p.errs.length, "1. no page errors", p.errs);
  await p.context().close();

  // 2. (26) the rows, with the settings saved before (swipe on, the left ones chosen)
  p = await open(b);
  await seed(p, { todos: [
    { id: "a", text: "例のレポート", due: DAY, createdAt: T("2026-12-15") },
    { id: "b", text: "例のToDo1", due: DAY, createdAt: T("2026-12-15", 10) },
    { id: "c", text: "例のToDo2", due: DAY, createdAt: T("2026-12-15", 11) },
    { id: "d", text: "例のToDo3", due: DAY, createdAt: T("2026-12-15", 12) },
  ], settings: [{ id: "td11", off: [], quick: [], swipeOff: false, d1Off: false, updatedAt: 1 }, { id: "td16", swipe: ["some", "d1", "del"], updatedAt: 1 }] }, "todo");
  await p.waitForTimeout(800);
  let w = await swipe(p, "a", -180);
  let a = (await ls(p, "todos")).find((x) => x.id === "a");
  ok(w.r === "ok" && !w.acts && !w.swiping && !w.moved && !w.btns.length && a?.due === DAY && !a?.done, "2a. swiped left: no buttons (きょう・あした・chosen ones), the row stays, its 期限 too", { w, due: a?.due });
  w = await swipe(p, "b", 200);
  const st = await status(p), bb = (await ls(p, "todos")).find((x) => x.id === "b");
  ok(w.r === "ok" && !bb?.done && !st.includes("完了にしました") && !w.moved, "2b. swiped right and let go: not done, nothing said", { w, done: bb?.done, st });

  // 3. kept: the check (done), the long-press menu's moves, a hold lifting a row
  await p.click('#todoList [data-check="b"]'); await p.waitForTimeout(900);
  ok((await ls(p, "todos")).find((x) => x.id === "b")?.done === true, "3a. a row's check: done");
  await p.evaluate(() => { const li = document.querySelector('#todoList [data-check="a"]').closest("#todoList > li"); const r = li.getBoundingClientRect(); li.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: r.left + 80, clientY: r.top + r.height / 2 })); });
  await p.waitForTimeout(600);
  const menu = await p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim()));
  ok(menu.includes("あしたに移す") && menu.includes("来週に移す"), "3b. the long-press menu: あしたに移す・来週に移す", menu);
  await p.locator("#todoMenuGroup button", { hasText: "あしたに移す" }).click(); await p.waitForTimeout(900);
  a = (await ls(p, "todos")).find((x) => x.id === "a");
  ok(a?.due === NEXT, "3c. あしたに移す: its 期限 あした", a?.due);
  // a hold (a finger, 0.7 s) on a row with another still to do under the same heading (例のToDo3): lifted
  await p.evaluate(() => { const t = document.querySelector('#todoList [data-check="c"]'); if (t) t.closest("#todoList > li").scrollIntoView({ block: "center" }); });
  const lifted = await p.evaluate(async () => {
    const rows = [...document.querySelectorAll("#todoList > li[data-left]")];
    const li = rows.find((r) => r.querySelector('[data-check="c"]')) || rows[0];
    if (!li) return { r: "no row", rows: rows.length };
    const r = li.getBoundingClientRect(), x = r.left + 80, y = r.top + r.height / 2;
    const ev = (type) => new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 11, pointerType: "touch", isPrimary: true, clientX: x, clientY: y });
    li.dispatchEvent(ev("pointerdown")); await new Promise((f) => setTimeout(f, 750));
    const up = li.classList.contains("lifted");
    li.dispatchEvent(ev("pointercancel")); await new Promise((f) => setTimeout(f, 300));
    return { r: "ok", up, rows: rows.length };
  });
  ok(lifted.r === "ok" && lifted.up, "3d. a row held: lifted to be moved (sorting by a hold kept)", lifted);
  ok(!p.errs.length, "3. no page errors", p.errs);

  // 4. the gear: no スワイプ, no 左スワイプのボタン; no gap; 期限のボタン changed, the saved swipe settings kept as they were
  await p.reload(); await p.waitForTimeout(900);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  let g = await gear(p);
  const GONE = ["右にスワイプで完了", "左スワイプのボタン", "1つ目", "2つ目", "3つ目"];
  ok(!g.ids.length && !g.heads.includes("スワイプ") && GONE.every((x) => !g.text.includes(x)), "4a. no スワイプ (右にスワイプで完了), no 左スワイプのボタン (1つ目〜3つ目)", { ids: g.ids, heads: g.heads, found: GONE.filter((x) => g.text.includes(x)) });
  ok(g.q?.next === "前の晩のまとめ" && g.e?.next === "1週間の目標" && g.q.gap > 0 && g.q.gap === g.e.gap, "4b. 前の晩のまとめ right after 期限のボタン, as far under it as 1週間の目標 under 前の晩のまとめ", { q: g.q, e: g.e });
  await p.locator("#td11Quick_d1").click({ force: true }); await p.waitForTimeout(400);
  const set = await ls(p, "settings"), t11 = set.find((x) => x.id === "td11"), t16 = set.find((x) => x.id === "td16");
  ok(t11?.d1Off === true && t11?.swipeOff === false && "swipeOff" in t11 && JSON.stringify(t16?.swipe) === '["some","d1","del"]' && t16?.updatedAt === 1, "4c. 期限のボタン's あした off: kept; td11's swipeOff and td16's swipe left as they were", { t11, t16 });
  await closeSheet(p);
  ok(!p.errs.length, "4. no page errors", p.errs);
  await p.context().close();

  // 5. dark, 320 wide: the gear, nothing sticks out; the rows swiped, nothing comes out
  p = await open(b, { colorScheme: "dark", viewport: { width: 320, height: 700 } });
  await seed(p, { todos: [{ id: "a", text: "例のレポート", due: DAY, createdAt: T("2026-12-15") }, { id: "b", text: "例のToDo1", due: DAY, createdAt: T("2026-12-15", 10) }] }, "todo");
  await p.waitForTimeout(800);
  w = await swipe(p, "a", -150);
  ok(w.r === "ok" && !w.acts && !w.btns.length, "5a. dark, 320: swiped left, no buttons", w);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  g = await gear(p);
  ok(g.wide <= 1 && g.q?.next === "前の晩のまとめ" && !g.ids.length, "5b. dark, 320: the gear, nothing sticks out; 前の晩のまとめ after 期限のボタン", { wide: g.wide, q: g.q, ids: g.ids });
  ok(!p.errs.length, "5. no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
