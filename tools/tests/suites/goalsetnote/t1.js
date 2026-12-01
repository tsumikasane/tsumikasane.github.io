// 目標 (the user's call, 2026-12-01, asked as 天気's; the words are in 目標's gear only): under 目標のページに出すもの
// 「オフにしたものは、目標のページに出しません。この端末だけの設定です。」 and under タブの数 「期限がきょうか過ぎたマスの数です。
// この端末だけの設定です。」 taken out: neither there, no gap left. Kept: the page's cards' switches (いまやる off, its card
// gone from the page); 目標のタブに数を出す (off, no number over 目標's icon; on, the number back). No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const { all, settings, todos, events, journal } = require("../goal19/data"); // (two cells past their 期限 on 11/15)
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const GONE = ["オフにしたものは、目標のページに出しません。", "期限がきょうか過ぎたマスの数です。"];
const badge = (p) => p.evaluate(() => document.querySelector('#menu button[data-tab="goal"] .badge')?.textContent || "");
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const show = document.getElementById("goalShowList"), tab = document.getElementById("goalBadgeOn")?.closest(".card"), box = show?.closest("dialog") || document.body;
  const shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  let ref = null; // (another card with a head right under it)
  for (const x of show?.parentElement?.children || []) {
    if (x === show || x === tab || !shown(x) || !x.matches("form.add, ul.card, div.card")) continue;
    const n = vis(x.nextElementSibling);
    if (n && n.matches("h3.group-head")) { ref = { at: x.id || x.className, gap: gap(x, n) }; break; }
  }
  const at = (x) => { const n = vis(x?.nextElementSibling); return n ? `${n.tagName}:${n.textContent.trim()}` : null; };
  return { showHead: show?.previousElementSibling?.textContent || "", shows: [...(show?.querySelectorAll("label") || [])].map((l) => [l.querySelector("span")?.textContent, !!l.querySelector("input")?.checked]),
    tabHead: tab?.previousElementSibling?.textContent || "", tabOn: !!document.getElementById("goalBadgeOn")?.checked, text: box.innerText,
    afterShow: at(show), gapShow: gap(show, vis(show?.nextElementSibling)), afterTab: at(tab), gapTab: gap(tab, vis(tab?.nextElementSibling)), ref };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date("2026-11-15T17:30:00+09:00"), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { goals: all(), settings, todos, events, journal }, "goal"); await p.waitForTimeout(1200);
  const b0 = await badge(p);
  await p.click("#goalSettings"); await p.waitForTimeout(800);
  let s = await look(p);
  const names = s.shows.map((x) => x[0]);
  ok(s.showHead === "目標のページに出すもの" && ["いまやる", "きょうのマス", "次の一歩", "期限が近いマス"].every((w) => names.includes(w)) && s.shows.every((x) => x[1]), "1a. 目標のページに出すもの and its switches (all on) still there", { head: s.showHead, shows: s.shows });
  ok(s.tabHead === "タブの数" && s.tabOn && b0 === "2", "1b. タブの数 and 目標のタブに数を出す (on) still there, the number over 目標's icon (2)", { head: s.tabHead, on: s.tabOn, badge: b0 });
  ok(GONE.every((w) => !s.text.includes(w)), "1c. neither 「オフにしたものは、目標のページに出しません。…」 nor 「期限がきょうか過ぎたマスの数です。…」", GONE.filter((w) => s.text.includes(w)));
  ok(s.afterShow === "H3:カードの並び順" && s.afterTab === "H3:期限のお知らせを増やす" && s.ref && s.gapShow === s.ref.gap && s.gapTab === s.ref.gap, "1d. カードの並び順 and 期限のお知らせを増やす under them, each as far as under another card", { afterShow: s.afterShow, gapShow: s.gapShow, afterTab: s.afterTab, gapTab: s.gapTab, ref: s.ref });
  await p.locator("#goalShowList").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/goalsetnote.png" });
  // 2. いまやる off: its card gone from the page; on again
  await p.click('#goalShowList input[aria-label="いまやるを目標のページに出す"]'); await p.waitForTimeout(300);
  const offNow = await p.evaluate(() => document.getElementById("sec-goal").classList.contains("gs-off-now"));
  await p.click('#goalShowList input[aria-label="いまやるを目標のページに出す"]'); await p.waitForTimeout(300);
  const onNow = await p.evaluate(() => !document.getElementById("sec-goal").classList.contains("gs-off-now"));
  s = await look(p);
  ok(offNow && onNow && GONE.every((w) => !s.text.includes(w)), "2. いまやる off: its card not on the page; on again, back; still no words", { offNow, onNow });
  // 3. 目標のタブに数を出す off: no number; on: back
  await p.click("#goalBadgeOn"); await p.waitForTimeout(300);
  const b1 = await badge(p);
  await p.click("#goalBadgeOn"); await p.waitForTimeout(300);
  const b2 = await badge(p);
  s = await look(p);
  ok(b1 === "" && b2 === "2" && GONE.every((w) => !s.text.includes(w)), "3. 目標のタブに数を出す off: no number; on: 2 again; still no words", { b1, b2 });
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
