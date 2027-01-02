// 目標 (the user's call, 2026-12-01, asked as 天気's; the words are in 目標's gear only): under マスを押したとき, with 書く,
// 「マスを押すと、そのマスに書けます。押して達成にしたいときは「達成にする」に。この端末だけの設定です。」 taken out: not there,
// no gap left. Kept: 書く・達成にする (書く at first, kept on this device). Taken out too, at the user's call (2027-01-02): 達成にする's 「マスを押すと達成にします（数える
// マスは1つ進み、中にマスがあるマスは開きます）。書きかえるときは、長押しの「書きかえる」から。この端末だけの設定です。」. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-01";
const GONE = "マスを押すと、そのマスに書けます。";
const CHECK = "マスを押すと達成にします（数えるマスは1つ進み、中にマスがあるマスは開きます）。書きかえるときは、長押しの「書きかえる」から。この端末だけの設定です。";
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const seg = document.getElementById("goalTap"), card = seg?.closest(".card"), head = card?.previousElementSibling, f = document.getElementById("goalTapFoot"), box = card?.closest("dialog") || document.body;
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
  return { head: head?.textContent || "", btns: [...(seg?.querySelectorAll("button") || [])].map((b) => [b.textContent, b.getAttribute("aria-pressed")]),
    foot: f ? { hidden: f.hidden, shown: shown(f), text: f.textContent } : null, text: box.innerText, next: next ? `${next.tagName}:${next.textContent.trim()}` : null, gap: gap(card, next), ref };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, {}, "goal"); await p.waitForTimeout(1000);
  await p.click("#goalSettings"); await p.waitForTimeout(800);
  let s = await look(p);
  ok(s.head === "マスを押したとき" && JSON.stringify(s.btns) === '[["書く","true"],["達成にする","false"]]', "1a. マスを押したとき, 書く・達成にする (書く at first) still there", { head: s.head, btns: s.btns });
  ok(!s.text.includes(GONE) && !s.foot, "1b. 書く: no 「マスを押すと、そのマスに書けます。…この端末だけの設定です。」, no foot", s.foot);
  ok(s.next === "H3:目標のページに出すもの" && s.ref && s.gap === s.ref.gap, "1c. 目標のページに出すもの under it, as far as under another card", { next: s.next, gap: s.gap, ref: s.ref });
  await p.locator("#goalTap").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/goaltapnote.png" });
  // 2. 達成にする: kept on this device; its words taken out too at the user's call (2027-01-02, tools/REMOVED.md)
  await p.locator("#goalTap button", { hasText: "達成にする" }).click(); await p.waitForTimeout(300);
  const k1 = await p.evaluate((P) => localStorage.getItem(P + "goalTap"), P);
  s = await look(p);
  ok(k1 === "check" && s.btns[1][1] === "true" && !s.foot && !s.text.includes(CHECK) && !/マスを押すと達成にします|書きかえるときは/.test(s.text) && s.next === "H3:目標のページに出すもの" && s.gap === s.ref.gap, "2. 達成にする: kept on this device, no 「マスを押すと達成にします（…）。…この端末だけの設定です。」, no gap left", { k1, foot: s.foot });
  // 3. 書く again: hidden again
  await p.locator("#goalTap button", { hasText: "書く" }).click(); await p.waitForTimeout(300);
  const k2 = await p.evaluate((P) => localStorage.getItem(P + "goalTap"), P);
  s = await look(p);
  ok(k2 === "write" && !s.foot && !s.text.includes(GONE), "3. 書く again: no words", { k2, foot: s.foot });
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
