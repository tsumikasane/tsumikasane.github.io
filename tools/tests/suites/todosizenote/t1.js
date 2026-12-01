// ToDo (the user's call, 2026-12-01): under 一覧の文字の大きさ in the gear, 「ToDoの一覧の文字と行の大きさです。この端末だけの設定
// です。」 taken out: not there (no gap left: 長く手つかずのToDo as far under it as 週のふりかえり is under 長く手つかずのToDo).
// Kept: 小さめ・ふつう・大きめ・特大 (ふつう at first); pressed, the list that size, kept on this device; 長く手つかずのToDo after
// it. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-01";
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = "ToDoの一覧の文字と行の大きさです。";
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const seg = document.getElementById("td13SizeSeg"), head = seg?.previousElementSibling, box = seg?.closest("dialog") || document.body;
  const vis = (n) => { while (n && (n.hidden || getComputedStyle(n).display === "none")) n = n.nextElementSibling; return n; };
  const next = vis(seg?.nextElementSibling), some = document.getElementById("td13SomeDays")?.closest("form"), someNext = vis(some?.nextElementSibling);
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  let sec = ""; // (一覧の文字の大きさ, from its head to the next one)
  for (let n = head; n; n = n.nextElementSibling) { if (n !== head && n.matches("h3.group-head")) break; sec += n.innerText + "\n"; }
  return { head: head?.textContent || "", btns: [...(seg?.querySelectorAll("button") || [])].map((b) => [b.textContent, b.getAttribute("aria-pressed")]), sec, text: box.innerText,
    next: next ? `${next.tagName}:${next.textContent}` : null, gapSize: gap(seg, next), someNext: someNext ? `${someNext.tagName}:${someNext.textContent}` : null, gapSome: gap(some, someNext),
    zoom: document.getElementById("todoList")?.style.zoom ?? null };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { todos: [{ id: "c", text: "レポートを出す", due: DAY, createdAt: T("2026-11-28") }] }, "todo"); await p.waitForTimeout(600);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  let s = await look(p);
  ok(s.head === "一覧の文字の大きさ" && JSON.stringify(s.btns) === '[["小さめ","false"],["ふつう","true"],["大きめ","false"],["特大","false"]]', "1a. 一覧の文字の大きさ, 小さめ・ふつう・大きめ・特大 (ふつう at first) still there", { head: s.head, btns: s.btns });
  ok(!s.text.includes(GONE) && !s.sec.includes("この端末だけの設定です。"), "1b. no 「ToDoの一覧の文字と行の大きさです。この端末だけの設定です。」", s.sec);
  ok(s.next === "H3:長く手つかずのToDo" && s.someNext === "H3:週のふりかえり" && s.gapSize >= 0 && s.gapSize === s.gapSome, "1c. 長く手つかずのToDo after it, as far under it as 週のふりかえり under 長く手つかずのToDo", { next: s.next, gapSize: s.gapSize, someNext: s.someNext, gapSome: s.gapSome });
  await p.locator("#td13SizeSeg").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/todosizenote.png" });
  // 2. 特大: the list that size, kept on this device, still no words
  await p.locator("#td13SizeSeg button", { hasText: "特大" }).click(); await p.waitForTimeout(300);
  s = await look(p);
  const kept = await p.evaluate((P) => localStorage.getItem(P + "td13Size"), P);
  ok(s.zoom === "1.3" && kept === "xl" && JSON.stringify(s.btns.map((x) => x[1])) === '["false","false","false","true"]' && !s.text.includes(GONE), "2. 特大: the list 1.3, kept on this device, still no words", { zoom: s.zoom, kept, btns: s.btns });
  await closeSheet(p);
  await p.reload(); await p.waitForTimeout(1200);
  ok((await p.evaluate(() => document.getElementById("todoList")?.style.zoom)) === "1.3", "3. opened again: still 特大");
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  await p.locator("#td13SizeSeg button", { hasText: "ふつう" }).click(); await p.waitForTimeout(300);
  s = await look(p);
  ok(s.zoom === "" && !s.text.includes(GONE), "4. ふつう again: the list as it was, still no words", { zoom: s.zoom });
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
