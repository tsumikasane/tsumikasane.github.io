// 目標 (the user's call, 2026-12-01, asked as 天気's; the words are in 目標's gear only): under カードの並び順, 「目標のページの
// 上のほうのカードの順番です。カードは、見出しを押すとたためます。この端末だけの設定です。」 taken out: not there, no gap left.
// Kept: the order with ↑↓ and はじめの順にもどす; 次の一歩 moved to the top, the page's cards in that order, kept on this device;
// back as at first, said. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-01";
const GONE = ["目標のページの上のほうのカードの順番です。", "カードは、見出しを押すとたためます。"];
const flat = (s) => (s ?? "").replace(/[\s   ]+/g, "");
const status = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus")?.textContent || ""].join("｜")).then(flat);
const order = (p) => p.evaluate(() => [...document.getElementById("goalFindBox").parentElement.children].map((x) => x.id).filter((id) => ["goalDayPace", "goalNow", "goalNext", "goalDue"].includes(id)));
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const card = document.getElementById("goalOrderList"), head = card?.previousElementSibling, box = card?.closest("dialog") || document.body;
  const shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  let ref = null; // (another card with a head right under it)
  for (const x of card?.parentElement?.children || []) {
    if (x === card || !shown(x) || !x.matches("form.add, ul.card, div.card")) continue;
    const n = vis(x.nextElementSibling);
    if (n && n.matches("h3.group-head")) { ref = { at: x.id || x.className, gap: gap(x, n) }; break; }
  }
  const next = vis(card?.nextElementSibling), reset = document.getElementById("goalOrderReset");
  return { head: head?.textContent || "", rows: [...(card?.querySelectorAll("li > span:first-child") || [])].map((x) => x.textContent), reset: reset ? { text: reset.textContent, disabled: reset.disabled } : null,
    text: box.innerText, next: next ? `${next.tagName}:${next.textContent.trim()}` : null, gap: gap(card, next), ref };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, {}, "goal"); await p.waitForTimeout(800);
  const o0 = await order(p);
  await p.click("#goalSettings"); await p.waitForTimeout(800);
  let s = await look(p);
  ok(s.head === "カードの並び順" && s.rows.length >= 4 && ["いまやる", "次の一歩", "期限が近いマス"].every((w) => s.rows.includes(w)) && s.reset?.text === "はじめの順にもどす" && s.reset.disabled, "1a. カードの並び順, its cards with ↑↓ and はじめの順にもどす still there", { head: s.head, rows: s.rows, reset: s.reset });
  ok(GONE.every((w) => !s.text.includes(w)), "1b. no 「目標のページの上のほうのカードの順番です。カードは、見出しを押すとたためます。この端末だけの設定です。」", GONE.filter((w) => s.text.includes(w)));
  ok(s.next === "H3:タブの数" && s.ref && s.gap === s.ref.gap, "1c. タブの数 under it, as far as under another card", { next: s.next, gap: s.gap, ref: s.ref });
  await p.locator("#goalOrderList").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/goalordernote.png" });
  // 2. 次の一歩 to the top: the page's cards in that order, kept on this device
  for (let i = 0; i < 3; i++) { await p.locator('#goalOrderList [data-mv="goalNext:-1"]').click(); await p.waitForTimeout(150); }
  const o1 = await order(p), kept = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "goalOrder") || "[]")[0], P);
  s = await look(p);
  ok(o1[0] === "goalNext" && kept === "goalNext" && s.rows[0] === "次の一歩" && !s.reset.disabled && GONE.every((w) => !s.text.includes(w)), "2. 次の一歩 to the top: the page's cards so, kept on this device, still no words", { o0, o1, kept });
  // 3. はじめの順にもどす: as at first, said
  await p.click("#goalOrderReset"); await p.waitForTimeout(400);
  const o2 = await order(p), st = await status(p);
  ok(JSON.stringify(o2) === JSON.stringify(o0) && st.includes("カードをはじめの順にもどしました"), "3. はじめの順にもどす: as at first, said", { o0, o2, st });
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
