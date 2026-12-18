// ToDo (the user's call, 2026-12-01): under 左スワイプのボタン in the gear, 「ToDoの行を左にスワイプしたときに出るボタンです。…」 taken
// out. Then (the user's call, 2026-12-18, 「25、26をお願い」): 左スワイプのボタン itself (1つ目〜3つ目) and the buttons a row
// swiped left showed (きょう・あした and the chosen ones), taken out. Checked: no 左スワイプのボタン, no 1つ目〜3つ目, no words;
// 前の晩のまとめ right after 期限のボタン, as far under it as 1週間の目標 under 前の晩のまとめ; a row swiped left with a finger and
// let go: no buttons come out, the row doesn't move, its 期限 stays; the row's long-press menu still has きょう・あしたに移す. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01";
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = ["左スワイプのボタン", "1つ目", "2つ目", "3つ目", "ToDoの行を左にスワイプしたときに出るボタンです"];
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const rowOf = (id) => `#todoList [data-check="${id}"]`;
// a finger on a row, swiped left 160px and let go (pointer events, a touch); what the row shows then
const swipeLeft = (p, id) => p.evaluate(async (id) => {
  const li = document.querySelector(`#todoList [data-check="${id}"]`)?.closest("#todoList > li");
  if (!li) return { r: "no row" };
  const btns = () => [...li.querySelectorAll("button")].filter((b) => b.offsetParent && b.getBoundingClientRect().width > 0).map((b) => b.textContent.trim());
  const before = btns(), r = li.getBoundingClientRect(), y = r.top + r.height / 2, x0 = r.right - 40;
  const ev = (type, x) => new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 8, pointerType: "touch", isPrimary: true, clientX: x, clientY: y });
  li.dispatchEvent(ev("pointerdown", x0)); li.dispatchEvent(ev("pointermove", x0 - 30)); li.dispatchEvent(ev("pointermove", x0 - 160)); li.dispatchEvent(ev("pointerup", x0 - 160));
  await new Promise((f) => setTimeout(f, 700));
  const now = document.querySelector(`#todoList [data-check="${id}"]`)?.closest("#todoList > li");
  const moved = now ? [now, ...now.querySelectorAll("*")].some((n) => { const t = getComputedStyle(n).transform; return t && t !== "none" && !/^matrix\(1, 0, 0, 1, 0, 0\)$/.test(t); }) : null;
  return { r: "ok", before, after: now ? [...now.querySelectorAll("button")].filter((b) => b.offsetParent && b.getBoundingClientRect().width > 0).map((b) => b.textContent.trim()) : null, acts: !!now?.querySelector(".swipe-acts"), moved };
}, id);
const look = (p) => p.evaluate(() => {
  const quick = document.getElementById("td11QuickList"), box = quick?.closest("dialog") || document.body;
  const shown = (n) => !n.hidden && getComputedStyle(n).display !== "none";
  const gapTo = (a) => {
    let last = a, n = a?.nextElementSibling;
    while (n && !n.matches("h3.group-head")) { if (shown(n)) last = n; n = n.nextElementSibling; }
    return n && a ? { next: n.textContent, gap: Math.round(n.getBoundingClientRect().top - last.getBoundingClientRect().bottom) } : null;
  };
  const eve = [...box.querySelectorAll("h3.group-head")].find((h) => h.textContent === "前の晩のまとめ");
  return { heads: [...box.querySelectorAll("h3.group-head")].filter(shown).map((h) => h.textContent), text: box.innerText, form: !!document.getElementById("td16SwipeForm"),
    sels: [0, 1, 2].map((i) => !!document.getElementById("td16Swipe" + i)), q: gapTo(quick), e: gapTo(eve?.nextElementSibling) };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (x) => x.fulfill({ status: 404, body: "" }));
  await seed(p, { todos: [{ id: "a", text: "例のレポート", due: DAY, createdAt: T("2026-11-28") }, { id: "b", text: "例のToDo1", due: DAY, createdAt: T("2026-11-28", 10) }] }, "todo");
  await p.waitForTimeout(600);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  const s = await look(p);
  ok(!s.form && s.sels.every((x) => !x) && !s.heads.includes("左スワイプのボタン") && GONE.every((w) => !s.text.includes(w)), "1a. no 左スワイプのボタン, no 1つ目〜3つ目, no words", { heads: s.heads, sels: s.sels, found: GONE.filter((w) => s.text.includes(w)) });
  ok(s.q?.next === "前の晩のまとめ" && s.e?.next === "1週間の目標" && s.q.gap > 0 && s.q.gap === s.e.gap, "1b. 前の晩のまとめ right after 期限のボタン, as far under it as 1週間の目標 under 前の晩のまとめ", { q: s.q, e: s.e });
  await closeSheet(p);
  // 2. a row swiped left and let go: no buttons come out, the row stays, its 期限 too
  const w = await swipeLeft(p, "a");
  const a = (await ls(p, "todos")).find((x) => x.id === "a");
  ok(w.r === "ok" && !w.acts && !w.moved && JSON.stringify(w.after) === JSON.stringify(w.before) && !w.after.some((t) => /^(きょう|あした|削除|来週)$/.test(t)), "2a. swiped left: no buttons come out, the row doesn't move", w);
  ok(a?.due === DAY && !a?.done, "2b. its 期限 stays, not done", a);
  // 3. the row's long-press menu (contextmenu, as a long press gives it) still moves its 期限
  await p.evaluate((sel) => { const li = document.querySelector(sel)?.closest("#todoList > li"); const r = li.getBoundingClientRect(); li.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: r.left + 60, clientY: r.top + r.height / 2 })); }, rowOf("a"));
  await p.waitForTimeout(600);
  const menu = await p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim()));
  ok(menu.includes("あしたに移す") && menu.includes("来週に移す"), "3a. the long-press menu still has あしたに移す・来週に移す", menu);
  await p.locator("#todoMenuGroup button", { hasText: "あしたに移す" }).click(); await p.waitForTimeout(800);
  const a2 = (await ls(p, "todos")).find((x) => x.id === "a");
  ok(a2?.due === "2026-12-02", "3b. あしたに移す moves it to あした", a2?.due);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
