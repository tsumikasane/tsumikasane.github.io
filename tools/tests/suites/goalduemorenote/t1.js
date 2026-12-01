// 目標 (the user's call, 2026-12-01, asked as 天気's; the words are in 目標's gear only): under 期限のお知らせを増やす,
// 「いつもの1週間前と前日に加えて、選んだ日の朝9時にもお知らせします。」 taken out: not there; none picked, the foot hidden, no gap
// left. Kept: 1か月前・2週間前・3日前・当日 (none at first); 1か月前 and 当日 picked, kept, 「いま：1か月前・当日」 said; taken off,
// hidden again. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01";
const GONE = "いつもの1週間前と前日に加えて";
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const tags = document.getElementById("goalDueMore"), card = tags?.closest(".card"), head = card?.previousElementSibling, f = document.getElementById("goalDueMoreFoot"), box = card?.closest("dialog") || document.body;
  const shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  let ref = null; // (another card with a head right under it)
  for (const x of card?.parentElement?.children || []) {
    if (x === card || !shown(x) || !x.matches("form.add, ul.card, div.card")) continue;
    const n = vis(x.nextElementSibling);
    if (n && n.matches("h3.group-head")) { ref = { at: x.id || x.className, gap: gap(x, n) }; break; }
  }
  const next = vis(card?.nextElementSibling);
  return { head: head?.textContent || "", chips: [...(tags?.querySelectorAll(".chip-btn") || [])].map((b) => [b.textContent, b.getAttribute("aria-pressed")]),
    foot: f ? { hidden: f.hidden, shown: shown(f), text: f.textContent } : null, text: box.innerText, next: next ? `${next.tagName}:${next.textContent.trim()}` : null, gap: gap(card, next), ref };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, {}, "goal"); await p.waitForTimeout(1000);
  await p.click("#goalSettings"); await p.waitForTimeout(800);
  let s = await look(p);
  ok(s.head === "期限のお知らせを増やす" && JSON.stringify(s.chips) === '[["1か月前","false"],["2週間前","false"],["3日前","false"],["当日","false"]]', "1a. 期限のお知らせを増やす, 1か月前・2週間前・3日前・当日 (none at first) still there", { head: s.head, chips: s.chips });
  ok(!s.text.includes(GONE) && s.foot && s.foot.hidden && !s.foot.shown && s.foot.text === "", "1b. none picked: no 「いつもの1週間前と前日に加えて、選んだ日の朝9時にもお知らせします。」, the foot hidden", s.foot);
  ok(s.next === "H3:これから届くお知らせ" && s.ref && s.gap === s.ref.gap, "1c. これから届くお知らせ under it, as far as under another card", { next: s.next, gap: s.gap, ref: s.ref });
  await p.locator("#goalDueMore").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/goalduemorenote.png" });
  // 2. 1か月前 and 当日: kept, 「いま：1か月前・当日」 only
  await p.locator("#goalDueMore .chip-btn", { hasText: "1か月前" }).click(); await p.waitForTimeout(300);
  await p.locator("#goalDueMore .chip-btn", { hasText: "当日" }).click(); await p.waitForTimeout(300);
  const set = (await ls(p, "settings")).find((x) => x.id === "goalDueMore");
  s = await look(p);
  ok(JSON.stringify(set?.days) === "[30,0]" && s.foot && !s.foot.hidden && s.foot.text === "いま：1か月前・当日" && !s.text.includes(GONE), "2. 1か月前・当日 picked: kept, 「いま：1か月前・当日」 said, no sentence before it", { days: set?.days, foot: s.foot });
  // 3. taken off: hidden again
  await p.locator("#goalDueMore .chip-btn", { hasText: "1か月前" }).click(); await p.waitForTimeout(300);
  await p.locator("#goalDueMore .chip-btn", { hasText: "当日" }).click(); await p.waitForTimeout(300);
  s = await look(p);
  ok(s.foot?.hidden && s.foot.text === "" && !s.text.includes(GONE), "3. taken off: no words, hidden again", s.foot);
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
