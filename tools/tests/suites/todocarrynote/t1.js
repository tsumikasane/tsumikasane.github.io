// ToDo (the user's call, 2026-12-01): under 期限切れ in the gear, 「ToDoのページを開いたとき、期限切れのToDoを自動できょうに移します
// （元に戻せます）。」 taken out: not there, its foot hidden (no gap left: 一覧の文字の大きさ as far under it as 週のふりかえり is under
// 長く手つかずのToDo). Kept: 期限切れをきょうに持ち越す (off at first), put on and kept, and what it does (a ToDo past its 期限 moved
// to きょう, said); スワイプ before it, 一覧の文字の大きさ after it. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01";
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = ["ToDoのページを開いたとき、期限切れのToDoを", "自動できょうに移します（元に戻せます）。"];
const flat = (s) => (s ?? "").replace(/[\s   ]+/g, "");
const status = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus")?.textContent || ""].join("｜")).then(flat);
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const on = document.getElementById("td12CarryOn"), card = on?.closest("ul"), head = card?.previousElementSibling, f = card?.nextElementSibling;
  const box = on?.closest("dialog") || document.body;
  const vis = (n) => { while (n && (n.hidden || getComputedStyle(n).display === "none")) n = n.nextElementSibling; return n; };
  const next = vis(card?.nextElementSibling), some = document.getElementById("td13SomeDays")?.closest("form"), someNext = vis(some?.nextElementSibling);
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  let prev = head?.previousElementSibling; while (prev && !prev.matches("h3.group-head")) prev = prev.previousElementSibling;
  return { on: !!on, checked: !!on?.checked, name: card?.innerText.trim() || "", head: head?.textContent || "", prevHead: prev?.textContent || "", swipe: !!document.getElementById("td11SwipeOn"), text: box.innerText,
    foot: f && f.tagName === "P" ? { hidden: f.hidden, shown: getComputedStyle(f).display !== "none", text: f.textContent } : null,
    next: next ? `${next.tagName}:${next.textContent}` : null, gapCarry: gap(card, next), someNext: someNext ? `${someNext.tagName}:${someNext.textContent}` : null, gapSome: gap(some, someNext) };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { todos: [{ id: "late", text: "図書館の本を返す", due: "2026-11-30", createdAt: T("2026-11-25") }, { id: "next", text: "レポートを出す", due: "2026-12-03", createdAt: T("2026-11-25") }] }, "todo");
  await p.waitForTimeout(600);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  let s = await look(p);
  ok(s.on && !s.checked && s.name === "期限切れをきょうに持ち越す" && s.head === "期限切れ" && s.prevHead === "スワイプ" && s.swipe, "1a. 期限切れ and 期限切れをきょうに持ち越す (off at first) still there, スワイプ before it", { ...s, text: undefined });
  ok(GONE.every((w) => !s.text.includes(w)) && s.foot && s.foot.hidden && !s.foot.shown && s.foot.text === "", "1b. no 「ToDoのページを開いたとき、期限切れのToDoを自動できょうに移します（元に戻せます）。」, its foot hidden", { foot: s.foot, found: GONE.filter((w) => s.text.includes(w)) });
  ok(s.next === "H3:一覧の文字の大きさ" && s.someNext === "H3:週のふりかえり" && s.gapCarry >= 0 && s.gapCarry === s.gapSome, "1c. 一覧の文字の大きさ after it, as far under it as 週のふりかえり under 長く手つかずのToDo", { next: s.next, gapCarry: s.gapCarry, someNext: s.someNext, gapSome: s.gapSome });
  await p.locator("#td12CarryOn").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/todocarrynote.png" });
  // 2. on: kept, still no words
  await p.locator("#td12CarryOn").click({ force: true }); await p.waitForTimeout(300);
  const set = (await ls(p, "settings")).find((x) => x.id === "td12");
  s = await look(p);
  ok(set?.carry === true && s.checked && GONE.every((w) => !s.text.includes(w)) && s.foot?.hidden, "2. on: kept, still no words", { set, foot: s.foot });
  await closeSheet(p);
  // 3. what it does, once the list is back: the one past its 期限 moved to きょう (said), the other not
  let st = "";
  for (let i = 0; i < 20 && !st.includes("きょうに持ち越しました"); i++) { await p.waitForTimeout(250); st = await status(p); }
  const ts = await ls(p, "todos"), l = ts.find((x) => x.id === "late"), n = ts.find((x) => x.id === "next");
  ok(l?.due === DAY && n?.due === "2026-12-03" && st.includes("期限切れのToDoを1件、きょうに持ち越しました"), "3. on: the one past its 期限 to きょう, said; the other not", { late: l?.due, next: n?.due, st });
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
