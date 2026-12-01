// つみかさね (the user's call, 2026-12-01): under 朝のつみかさね in the gear, 「その日の最初のブロックの時刻です（朝4時より前は、
// 前の日のぶん）。朝9時までに積んだ日を「朝に積んだ日」と数えます。」 taken out: not there, no gap left (the next head as far
// under the card as a head under another card). Kept: the card, counting as before (from 4 in the morning; by 9, a 朝に積んだ
// 日); with no block, no head and no card. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-01", YDAY = "2026-11-30", DAY2 = "2026-11-29";
const T = (d, h, m = 0) => Date.parse(`${d}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00+09:00`);
const GONE = ["その日の最初のブロックの時刻です", "朝4時より前は、前の日のぶん", "朝9時までに積んだ日を「朝に積んだ日」と数えます。"];
const DATA = { meals: [ // (today 07:30; the day before 08:00; the one before, 10:00: not a morning)
  { id: "m0", date: DAY, slot: "朝食", text: "パン", createdAt: T(DAY, 7, 30) },
  { id: "m1", date: YDAY, slot: "朝食", text: "ごはん", createdAt: T(YDAY, 8) },
  { id: "m2", date: DAY2, slot: "昼食", text: "うどん", createdAt: T(DAY2, 10) },
] };
const look = (p) => p.evaluate(() => {
  const card = document.getElementById("ts6Morn"), head = document.getElementById("ts6MornHead"), box = card?.closest("dialog") || document.body;
  const shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  let ref = null; // (another card with a head right under it)
  for (const x of card?.parentElement?.children || []) {
    if (x === card || !shown(x) || !x.matches("ul.card, div.card")) continue;
    const n = vis(x.nextElementSibling);
    if (n && n.matches("h3.group-head")) { ref = { at: x.id || x.className, gap: gap(x, n) }; break; }
  }
  const next = vis(card?.nextElementSibling), text = box.innerText;
  return { head: shown(head) ? head.textContent : null, card: shown(card) ? card.innerText.replace(/\s+/g, " ").trim() : null, foot: !!document.getElementById("ts6MornFoot"),
    text, n: text.split("その日の最初のブロックの時刻です").length - 1, next: next ? `${next.tagName}.${next.className}:${next.textContent.trim().slice(0, 20)}` : null, gap: gap(card, next), ref };
});
(async () => {
  const b = await chromium.launch();
  // 1. blocks: the card, no words under it
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, DATA, "tsumi"); await p.waitForTimeout(1500);
  await p.click("#tsumiSettings"); await p.waitForTimeout(900);
  const s = await look(p);
  ok(s.head === "朝のつみかさね" && s.card === "きょうの最初のブロック 07:30 この7日の平均 08:30 朝に積んだ日の連続 2 日 この30日で朝に積んだ日 2 日", "1a. 朝のつみかさね, counting as before (07:30; 2 mornings on end; 10:00 not one)", { head: s.head, card: s.card });
  ok(GONE.every((w) => !s.text.includes(w)) && !s.foot && s.n === 0, "1b. no 「その日の最初のブロックの時刻です（朝4時より前は、前の日のぶん）。朝9時までに…と数えます。」", { found: GONE.filter((w) => s.text.includes(w)), n: s.n, foot: s.foot });
  ok(/^H3\.group-head:/.test(s.next || "") && s.ref && s.gap === s.ref.gap, "1c. the next head under the card, as far as a head under another card", { next: s.next, gap: s.gap, ref: s.ref });
  await p.locator("#ts6Morn").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/tsumimornnote.png" });
  ok(!p.errs.length, "no page errors (1)", p.errs);
  await p.context().close();
  // 2. no block: no head, no card, no errors
  const q = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await q.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(q, {}, "tsumi"); await q.waitForTimeout(1200);
  await q.click("#tsumiSettings"); await q.waitForTimeout(900);
  const s2 = await look(q);
  ok(s2.head === null && s2.card === null && GONE.every((w) => !s2.text.includes(w)), "2. no block: no head, no card, no words", { head: s2.head, card: s2.card });
  ok(!q.errs.length, "no page errors (2)", q.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
