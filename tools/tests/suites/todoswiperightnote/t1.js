// ToDo (the user's call, 2026-12-01): under スワイプ in the gear, 「ToDoの行を右にスワイプして離すと、完了にします（元に戻せます）。」
// taken out: not there, its foot hidden (no gap left: the next head as far under it as スワイプ is under 期限のボタン). Kept: 右に
// スワイプで完了 (on at first) and what it does (a row swiped right and let go, done, said); off, put in and kept, a row swiped
// right not done; 期限のボタン before it, 左スワイプのボタン after it (期限切れ, 一覧の文字の大きさ, 長く手つかずのToDo and 週のふりかえり, there before, taken out
// at the user's calls, 2026-12-01: todocarrynote, todosizenote). No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01";
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = ["ToDoの行を右にスワイプして離すと", "完了にします（元に戻せます）。"];
const flat = (s) => (s ?? "").replace(/[\s   ]+/g, "");
const status = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus")?.textContent || ""].join("｜")).then(flat);
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
// a finger on a row, swiped right 200px and let go (as the list reads it: pointer events, a touch)
const swipeRight = (p, id) => p.evaluate((id) => {
  const li = document.querySelector(`#todoList [data-check="${id}"]`)?.closest("#todoList > li");
  if (!li) return "no row";
  const r = li.getBoundingClientRect(), y = r.top + r.height / 2, x0 = r.left + 24;
  const ev = (type, x) => new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: x, clientY: y });
  li.dispatchEvent(ev("pointerdown", x0)); li.dispatchEvent(ev("pointermove", x0 + 30)); li.dispatchEvent(ev("pointermove", x0 + 200)); li.dispatchEvent(ev("pointerup", x0 + 200));
  return "ok";
}, id);
const look = (p) => p.evaluate(() => {
  const on = document.getElementById("td11SwipeOn"), card = on?.closest("ul"), head = card?.previousElementSibling, f = card?.nextElementSibling;
  const box = on?.closest("dialog") || document.body;
  const vis = (n) => { while (n && (n.hidden || getComputedStyle(n).display === "none")) n = n.nextElementSibling; return n; };
  const next = vis(card?.nextElementSibling), quick = document.getElementById("td11QuickList"), quickNext = vis(quick?.nextElementSibling);
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  let prev = head?.previousElementSibling; while (prev && !prev.matches("h3.group-head")) prev = prev.previousElementSibling;
  return { on: !!on, checked: !!on?.checked, name: card?.innerText.trim() || "", head: head?.textContent || "", prevHead: prev?.textContent || "", text: box.innerText,
    foot: f && f.tagName === "P" ? { hidden: f.hidden, shown: getComputedStyle(f).display !== "none", text: f.textContent } : null,
    next: next ? `${next.tagName}:${next.textContent}` : null, gapSwipe: gap(card, next), quickNext: quickNext ? `${quickNext.tagName}:${quickNext.textContent}` : null, gapQuick: gap(quick, quickNext) };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { todos: [{ id: "a", text: "レポートを出す", due: DAY, createdAt: T("2026-11-28") }, { id: "b", text: "図書館の本を返す", due: DAY, createdAt: T("2026-11-28", 10) }] }, "todo");
  await p.waitForTimeout(600);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  let s = await look(p);
  ok(s.on && s.checked && s.name === "右にスワイプで完了" && s.head === "スワイプ" && s.prevHead === "期限のボタン", "1a. スワイプ and 右にスワイプで完了 (on at first) still there, 期限のボタン before it", { ...s, text: undefined });
  ok(GONE.every((w) => !s.text.includes(w)) && s.foot && s.foot.hidden && !s.foot.shown && s.foot.text === "", "1b. no 「ToDoの行を右にスワイプして離すと、完了にします（元に戻せます）。」, its foot hidden", { foot: s.foot, found: GONE.filter((w) => s.text.includes(w)) });
  ok(s.next === "H3:左スワイプのボタン" && s.quickNext === "H3:スワイプ" && s.gapSwipe >= 0 && s.gapSwipe === s.gapQuick, "1c. 左スワイプのボタン (長く手つかずのToDo after it (期限切れ and 一覧の文字の大きさ taken out), as far under it as スワイプ under 期限のボタン", { next: s.next, gapSwipe: s.gapSwipe, quickNext: s.quickNext, gapQuick: s.gapQuick });
  await p.locator("#td11SwipeOn").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/todoswiperightnote.png" });
  await closeSheet(p);
  // 2. on: a row swiped right and let go, done (said)
  const r1 = await swipeRight(p, "a");
  let st = "";
  for (let i = 0; i < 12 && !st.includes("完了にしました"); i++) { await p.waitForTimeout(250); st = await status(p); }
  const a = (await ls(p, "todos")).find((x) => x.id === "a");
  ok(r1 === "ok" && a?.done === true && st.includes("「レポートを出す」を完了にしました"), "2. on: swiped right, done, said", { r1, done: a?.done, st });
  await p.waitForTimeout(6500); // (the message gone)
  // 3. off: kept, still no words; a row swiped right, not done
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  await p.locator("#td11SwipeOn").click({ force: true }); await p.waitForTimeout(300);
  const set = (await ls(p, "settings")).find((x) => x.id === "td11");
  s = await look(p);
  ok(set?.swipeOff === true && !s.checked && GONE.every((w) => !s.text.includes(w)) && s.foot?.hidden, "3a. off: kept, still no words", { set, foot: s.foot });
  await closeSheet(p);
  const r2 = await swipeRight(p, "b"); await p.waitForTimeout(900);
  const bb = (await ls(p, "todos")).find((x) => x.id === "b");
  ok(r2 === "ok" && !bb?.done, "3b. off: swiped right, not done", { r2, done: bb?.done });
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
