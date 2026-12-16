// つみかさね (the user's call, 2026-12-01): under 記念のブロック in the gear, 「記念のブロックには、階段の上で小さな星が付きます
// （節目は金色の点）。」 taken out; and then 記念のブロック itself (the user's call, 2026-12-16, 「記念のブロックとごほうびの行を
// 消して」: tsuminomemos): neither the words, nor its head, nor its list; no gap left (実績バッジ as far under what is over it
// as a head under another of the same: この期間を再生's chips, there till 2026-12-16, taken out too, tsuminoplaybook). With no
// block too. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-01";
const T = (h) => Date.parse(`${DAY}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = ["記念のブロックには、階段の上で小さな星が付きます", "節目は金色の点", "記念のブロック", "はじめての食事の記録"];
const look = (p) => p.evaluate(() => {
  // (この期間を再生's chips, over 実績バッジ before, taken out 2026-12-16: the element right over it now, a card or the
  // line under one, measured against another of the same with a head right under it)
  const badge = document.getElementById("tsumiBadgeHead"), box = badge?.closest("dialog") || document.body;
  const shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const before = (n) => { n = n?.previousElementSibling; while (n && !shown(n)) n = n.previousElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const prev = before(badge), kind = prev?.matches("p.group-foot") ? "p.group-foot" : "ul.card, div.card";
  let ref = null;
  for (const x of badge?.parentElement?.children || []) {
    if (x === prev || !shown(x) || !x.matches(kind)) continue;
    const n = vis(x.nextElementSibling);
    if (n && n.matches("h3.group-head")) { ref = { at: x.id || x.className, gap: gap(x, n) }; break; }
  }
  return { els: ["tsumiMemos", "tsumiMemoHead", "tsumiMemoFoot"].filter((id) => document.getElementById(id)), text: box.innerText, chips: !!document.querySelector(".ts9-play"),
    prev: prev ? `${prev.tagName}:${prev.id || prev.className}` : null, gap: gap(prev, badge), ref, open: !!document.querySelector("dialog[open]") };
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
  ok(!s.chips && s.prev && s.ref && s.gap === s.ref.gap, "1b. 実績バッジ right under what is over it (この期間を再生 taken out too), as far as a head under another of the same", { prev: s.prev, gap: s.gap, ref: s.ref });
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
