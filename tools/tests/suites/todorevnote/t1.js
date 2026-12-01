// ToDo (the user's call, 2026-12-01): under 週のふりかえり in the gear, 「「その他」の「週のふりかえり」で、1週間を順番に見直せます。
// オンにすると、決めた曜日と時刻にお知らせします。」 taken out: not there, off or on, its foot hidden (no gap left: 左スワイプのボタン
// as far under it as 前の晩のまとめ is under 左スワイプのボタン). Kept: 週のふりかえりのお知らせ (off at first); on, 曜日 and 時刻,
// put in and kept; その他's 週のふりかえり; 左スワイプのボタン after it. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01";
const GONE = ["1週間を順番に見直せます", "オンにすると、決めた曜日と時刻にお知らせします。"];
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const on = document.getElementById("td14RevOn"), card = on?.closest("ul"), head = card?.previousElementSibling, form = document.getElementById("td14RevForm"), f = form?.nextElementSibling;
  const box = on?.closest("dialog") || document.body;
  const vis = (n) => { while (n && (n.hidden || getComputedStyle(n).display === "none")) n = n.nextElementSibling; return n; };
  const last = form && !form.hidden ? form : card, next = vis(last?.nextElementSibling);
  const sw = document.getElementById("td16SwipeForm"), swNext = vis(sw?.nextElementSibling);
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  return { on: !!on, checked: !!on?.checked, name: card?.innerText.trim() || "", head: head?.textContent || "", formShown: !!form && !form.hidden, wd: document.getElementById("td14RevWd")?.value, at: document.getElementById("td14RevAt")?.value, text: box.innerText,
    foot: f && f.tagName === "P" ? { hidden: f.hidden, shown: getComputedStyle(f).display !== "none", text: f.textContent } : null,
    next: next ? `${next.tagName}:${next.textContent}` : null, gapRev: gap(last, next), swNext: swNext ? `${swNext.tagName}:${swNext.textContent}` : null, gapSwipe: gap(sw, swNext) };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, {}, "todo"); await p.waitForTimeout(600);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  let s = await look(p);
  ok(s.on && !s.checked && s.name === "週のふりかえりのお知らせ" && s.head === "週のふりかえり" && !s.formShown, "1a. 週のふりかえり and its お知らせ (off at first; 曜日・時刻 hidden) still there", { ...s, text: undefined });
  ok(GONE.every((w) => !s.text.includes(w)) && s.foot && s.foot.hidden && !s.foot.shown && s.foot.text === "", "1b. off: no 「「その他」の「週のふりかえり」で、…お知らせします。」, its foot hidden", { foot: s.foot, found: GONE.filter((w) => s.text.includes(w)) });
  ok(s.next === "H3:左スワイプのボタン" && s.swNext === "H3:前の晩のまとめ" && s.gapRev >= 0 && s.gapRev === s.gapSwipe, "1c. off: 左スワイプのボタン after it, as far under it as 前の晩のまとめ under 左スワイプのボタン", { next: s.next, gapRev: s.gapRev, swNext: s.swNext, gapSwipe: s.gapSwipe });
  await p.locator("#td14RevOn").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/todorevnote.png" });
  // 2. on: 曜日・時刻, still no words
  await p.locator("#td14RevOn").click({ force: true }); await p.waitForTimeout(400);
  s = await look(p);
  ok(s.checked && s.formShown && GONE.every((w) => !s.text.includes(w)) && s.foot?.hidden && s.next === "H3:左スワイプのボタン" && s.gapRev >= 0 && s.gapRev === s.gapSwipe, "2. on: 曜日・時刻 there, still no words, 左スワイプのボタン as far under it", { checked: s.checked, formShown: s.formShown, foot: s.foot, next: s.next, gapRev: s.gapRev, gapSwipe: s.gapSwipe });
  await p.locator("#td14RevForm").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/todorevnote-on.png" });
  // 3. 土曜日 21:30: kept
  await p.selectOption("#td14RevWd", "6"); await p.waitForTimeout(200);
  await p.fill("#td14RevAt", "21:30"); await p.dispatchEvent("#td14RevAt", "change"); await p.waitForTimeout(300);
  const set = (await ls(p, "settings")).find((x) => x.id === "td14");
  ok(set?.review?.on === true && set.review.wd === 6 && set.review.at === "21:30", "3. on, 土曜日 21:30: kept", set);
  await closeSheet(p);
  // 4. その他's 週のふりかえり, kept
  await p.click("#todoMore"); await p.waitForTimeout(300);
  await p.locator("#todoMenuGroup button", { hasText: "週のふりかえり" }).first().click(); await p.waitForTimeout(800);
  ok((await p.evaluate(() => document.getElementById("sheetTitle")?.textContent)) === "週のふりかえり" && (await p.evaluate(() => document.querySelectorAll(".td14-rev > li").length)) > 0, "4. その他's 週のふりかえり still opens");
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
