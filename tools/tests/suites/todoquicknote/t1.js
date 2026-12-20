// ToDo (the user's call, 2026-12-01): under 期限のボタン in the gear, 「期限の「きょう・あした」のとなりに出すボタンです。」 taken out:
// not there (no gap left: スワイプ as far under it as 期限切れ is under スワイプ). Kept: the buttons (あさって・週末・来週のはじめ・
// 2週間後・月末・来月, off at first; あした at their top, on, since the user's call of 2026-12-01: todoquickd1); 週末 on, kept,
// by きょう・あした in a new ToDo, and pressed, its 期限 that day; スワイプ after it. No errors
// (2026-12-18: スワイプ and 左スワイプのボタン taken out at the user's call; the no-gap check is now 前の晩のまとめ right after 期限のボタン)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01"; // (a Tuesday: 週末 the 5th)
const GONE = "期限の「きょう・あした」のとなりに出すボタンです。";
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const list = document.getElementById("td11QuickList"), head = list?.previousElementSibling, box = list?.closest("dialog") || document.body;
  const vis = (n) => { while (n && (n.hidden || getComputedStyle(n).display === "none")) n = n.nextElementSibling; return n; };
  const next = vis(list?.nextElementSibling), sw = document.getElementById("td11SwipeOn")?.closest("ul"), swNext = vis(sw?.nextElementSibling);
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  let sec = ""; // (期限のボタン, from its head to the next one)
  for (let n = head; n; n = n.nextElementSibling) { if (n !== head && n.matches("h3.group-head")) break; sec += n.innerText + "\n"; }
  return { head: head?.textContent || "", rows: [...(list?.querySelectorAll("li") || [])].map((li) => [li.querySelector("label")?.textContent, !!li.querySelector("input")?.checked]), sec, text: box.innerText,
    next: next ? `${next.tagName}:${next.textContent}` : null, gapQuick: gap(list, next), swNext: swNext ? `${swNext.tagName}:${swNext.textContent}` : null, gapSwipe: gap(sw, swNext) };
});
// 期限のボタン's card to the next heading, and 前の晩のまとめ's block to the next (スワイプ and 左スワイプのボタン, between them before,
// taken out at the user's call, 2026-12-18: todoswipenote, todoswiperightnote)
const gapq = (p) => p.evaluate(() => {
  const quick = document.getElementById("td11QuickList"), box = quick?.closest("dialog") || document.body;
  const shown = (n) => !n.hidden && getComputedStyle(n).display !== "none";
  const gapTo = (a) => {
    let last = a, n = a?.nextElementSibling;
    while (n && !n.matches("h3.group-head")) { if (shown(n)) last = n; n = n.nextElementSibling; }
    return n && a ? { next: n.textContent, gap: Math.round(n.getBoundingClientRect().top - last.getBoundingClientRect().bottom) } : null;
  };
  const eve = [...box.querySelectorAll("h3.group-head")].find((h) => h.textContent === "前の晩のまとめ");
  return { q: gapTo(quick), e: gapTo(eve?.nextElementSibling) };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, {}, "todo"); await p.waitForTimeout(600);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  let s = await look(p);
  ok(s.head === "期限のボタン" && JSON.stringify(s.rows) === '[["あした",true],["あさって",false],["週末",false],["来週のはじめ",false],["2週間後",false],["月末",false],["来月",false]]', "1a. 期限のボタン, あした (on) and あさって〜来月 (off at first) still there", { head: s.head, rows: s.rows });
  ok(!s.text.includes(GONE) && !s.sec.includes("となりに出す"), "1b. no 「期限の「きょう・あした」のとなりに出すボタンです。」", s.sec);
  { const g = await gapq(p);
  ok(g.q?.next === "前の晩のまとめ" && g.e?.next === "1週間の目標" && g.q.gap > 0 && g.q.gap === g.e.gap, "1c. 前の晩のまとめ after it (スワイプ and 左スワイプのボタン taken out 2026-12-18), as far under it as 1週間の目標 under 前の晩のまとめ", g); }
  await p.locator("#td11QuickList").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/todoquicknote.png" });
  // 2. 週末 on: kept, still no words
  await p.locator("#td11Quick_wkend").click({ force: true }); await p.waitForTimeout(300);
  const set = (await ls(p, "settings")).find((x) => x.id === "td11");
  s = await look(p);
  ok(JSON.stringify(set?.quick) === '["wkend"]' && s.rows[2][1] === true && !s.text.includes(GONE), "2. 週末 on: kept, still no words", { set, rows: s.rows });
  await closeSheet(p);
  // 3. a new ToDo: 週末 by きょう・あした; pressed, its 期限 the 5th
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(800);
  const qs = await p.evaluate(() => [...document.querySelectorAll("#todoQuick .td11-q")].map((x) => [x.textContent, x.dataset.day]));
  await p.locator("#todoQuick .td11-q", { hasText: "週末" }).first().click(); await p.waitForTimeout(300);
  const due = await p.inputValue("#todoDue");
  ok(JSON.stringify(qs) === '[["週末","2026-12-05"]]' && due === "2026-12-05", "3. a new ToDo: 週末 there; pressed, its 期限 the 5th", { qs, due });
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
