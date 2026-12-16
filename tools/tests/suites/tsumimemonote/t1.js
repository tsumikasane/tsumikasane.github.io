// つみかさね (the user's call, 2026-12-01): under 記念のブロック in the gear, 「記念のブロックには、階段の上で小さな星が付きます
// （節目は金色の点）。」 taken out; and then 記念のブロック itself (the user's call, 2026-12-16, 「記念のブロックとごほうびの行を
// 消して」: tsuminomemos): neither the words, nor its head, nor its list; no gap left (実績バッジ as far under この期間を再生's
// chips as a head under another card, with the chips' own margin). With no block too. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-01";
const T = (h) => Date.parse(`${DAY}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = ["記念のブロックには、階段の上で小さな星が付きます", "節目は金色の点", "記念のブロック", "はじめての食事の記録"];
const look = (p) => p.evaluate(() => {
  const chips = document.querySelector("#tsumiGroup .ts9-play"), box = chips?.closest("dialog") || document.body;
  const shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  let ref = null; // (another card with a head right under it; plus the chips' own margin under them)
  for (const x of chips?.parentElement?.children || []) {
    if (!shown(x) || !x.matches("ul.card, div.card")) continue;
    const n = vis(x.nextElementSibling);
    if (n && n.matches("h3.group-head")) { ref = { at: x.id || x.className, gap: gap(x, n) + (parseFloat(getComputedStyle(chips).marginBottom) - parseFloat(getComputedStyle(x).marginBottom)) }; break; }
  }
  const next = vis(chips?.nextElementSibling);
  return { els: ["tsumiMemos", "tsumiMemoHead", "tsumiMemoFoot"].filter((id) => document.getElementById(id)), text: box.innerText,
    next: next ? `${next.tagName}:${next.id}` : null, gap: gap(chips, next), ref, open: !!document.querySelector("dialog[open]") };
});
(async () => {
  const b = await chromium.launch();
  // 1. a block (はじめての食事の記録 before): no 記念のブロック, no words, no gap
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { meals: [{ id: "m0", date: DAY, slot: "朝食", text: "パン", createdAt: T(8) }] }, "tsumi"); await p.waitForTimeout(1500);
  await p.click("#tsumiSettings"); await p.waitForTimeout(900);
  let s = await look(p);
  ok(s.open && !s.els.length && GONE.every((w) => !s.text.includes(w)), "1a. no 記念のブロック (head, list, the words under it)", { els: s.els, found: GONE.filter((w) => s.text.includes(w)) });
  ok(s.next === "H3:tsumiBadgeHead" && s.ref && s.gap === s.ref.gap, "1b. 実績バッジ right under この期間を再生, as far as a head under another card", { next: s.next, gap: s.gap, ref: s.ref });
  ok(!p.errs.length, "no page errors (1)", p.errs);
  await p.context().close();
  // 2. no block: the same, no errors
  const q = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await q.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(q, {}, "tsumi"); await q.waitForTimeout(1200);
  await q.click("#tsumiSettings"); await q.waitForTimeout(900);
  const s2 = await look(q);
  ok(!s2.els.length && GONE.every((w) => !s2.text.includes(w)), "2. no block: no head, no list, no words", { els: s2.els });
  ok(!q.errs.length, "no page errors (2)", q.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
