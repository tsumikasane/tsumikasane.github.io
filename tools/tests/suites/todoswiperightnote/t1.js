// ToDo (the user's call, 2026-12-01): under スワイプ in the gear, 「ToDoの行を右にスワイプして離すと、完了にします（元に戻せます）。」
// taken out, its foot hidden. Then (the user's call, 2026-12-18, 「25、26をお願い」): スワイプ itself, 右にスワイプで完了 and what it
// did, taken out. Checked: no スワイプ heading, no 右にスワイプで完了, no words; its place (an empty hidden foot) leaves no gap:
// 前の晩のまとめ right after 期限のボタン, as far under it as 1週間の目標 under 前の晩のまとめ; a row swiped right with a finger and
// let go, not done, nothing said. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01";
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = ["ToDoの行を右にスワイプして離すと", "完了にします（元に戻せます）。", "右にスワイプで完了"];
const flat = (s) => (s ?? "").replace(/[\s   ]+/g, "");
const status = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus")?.textContent || ""].join("｜")).then(flat);
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
// a finger on a row, swiped right 200px and let go (pointer events, a touch)
const swipeRight = (p, id) => p.evaluate((id) => {
  const li = document.querySelector(`#todoList [data-check="${id}"]`)?.closest("#todoList > li");
  if (!li) return "no row";
  const r = li.getBoundingClientRect(), y = r.top + r.height / 2, x0 = r.left + 24;
  const ev = (type, x) => new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: "touch", isPrimary: true, clientX: x, clientY: y });
  li.dispatchEvent(ev("pointerdown", x0)); li.dispatchEvent(ev("pointermove", x0 + 30)); li.dispatchEvent(ev("pointermove", x0 + 200)); li.dispatchEvent(ev("pointerup", x0 + 200));
  return "ok";
}, id);
const look = (p) => p.evaluate(() => {
  const quick = document.getElementById("td11QuickList"), box = quick?.closest("dialog") || document.body;
  const shown = (n) => !n.hidden && getComputedStyle(n).display !== "none";
  // from a heading's block (or a card) to the next heading: its name and the gap under the last shown part before it
  const gapTo = (a) => {
    let last = a, n = a?.nextElementSibling;
    while (n && !n.matches("h3.group-head")) { if (shown(n)) last = n; n = n.nextElementSibling; }
    return n && a ? { next: n.textContent, gap: Math.round(n.getBoundingClientRect().top - last.getBoundingClientRect().bottom) } : null;
  };
  const heads = [...box.querySelectorAll("h3.group-head")].filter(shown).map((h) => h.textContent);
  const eve = [...box.querySelectorAll("h3.group-head")].find((h) => h.textContent === "前の晩のまとめ");
  const f = document.getElementById("td11SwipeFoot");
  return { quickHead: quick?.previousElementSibling?.textContent || "", q: gapTo(quick), e: gapTo(eve?.nextElementSibling), heads, text: box.innerText, on: !!document.getElementById("td11SwipeOn"),
    foot: f ? { hidden: f.hidden, shown: shown(f), text: f.textContent, after: f.previousElementSibling?.id || "" } : null };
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
  ok(!s.on && !s.heads.includes("スワイプ") && GONE.every((w) => !s.text.includes(w)), "1a. no スワイプ, no 右にスワイプで完了, no words", { heads: s.heads, found: GONE.filter((w) => s.text.includes(w)) });
  ok(s.foot && s.foot.hidden && !s.foot.shown && s.foot.text === "" && s.foot.after === "td11QuickList", "1b. where it was, an empty hidden foot after 期限のボタン", s.foot);
  ok(s.quickHead === "期限のボタン" && s.q?.next === "前の晩のまとめ" && s.e?.next === "1週間の目標" && s.q.gap > 0 && s.q.gap === s.e.gap, "1c. 前の晩のまとめ right after 期限のボタン, as far under it as 1週間の目標 under 前の晩のまとめ (no gap left)", { quickHead: s.quickHead, q: s.q, e: s.e });
  await closeSheet(p);
  // 2. a row swiped right and let go: not done, nothing said
  const r1 = await swipeRight(p, "a"); await p.waitForTimeout(1200);
  const st = await status(p), a = (await ls(p, "todos")).find((x) => x.id === "a");
  ok(r1 === "ok" && !a?.done && !st.includes("完了にしました"), "2. swiped right and let go: not done, nothing said", { r1, done: a?.done, st });
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
