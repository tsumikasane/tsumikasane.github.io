// つみかさね (the user's call, 2026-12-01): under 記念のブロック in the gear, 「記念のブロックには、階段の上で小さな星が付きます
// （節目は金色の点）。」 taken out: not there, no gap left (実績バッジ as far under the list as a head under another card; ゾロ目・連番のブロック,
// there before, taken out 2026-12-01: tsumispecialnote).
// Kept: the list (はじめての食事の記録), a row pressed going to its block; with none, no head and no list. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-01";
const T = (h) => Date.parse(`${DAY}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = ["記念のブロックには、階段の上で小さな星が付きます", "節目は金色の点"];
const look = (p) => p.evaluate(() => {
  const list = document.getElementById("tsumiMemos"), head = document.getElementById("tsumiMemoHead"), box = list?.closest("dialog") || document.body;
  const shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  let ref = null; // (another card with a head right under it)
  for (const x of list?.parentElement?.children || []) {
    if (x === list || !shown(x) || !x.matches("ul.card, div.card")) continue;
    const n = vis(x.nextElementSibling);
    if (n && n.matches("h3.group-head")) { ref = { at: x.id || x.className, gap: gap(x, n) }; break; }
  }
  const next = vis(list?.nextElementSibling);
  return { head: shown(head) ? head.textContent : null, list: shown(list) ? list.innerText.replace(/\s+/g, " ").trim() : null, foot: !!document.getElementById("tsumiMemoFoot"),
    text: box.innerText, next: next ? `${next.tagName}:${next.id}` : null, gap: gap(list, next), ref, open: !!document.querySelector("dialog[open]") };
});
(async () => {
  const b = await chromium.launch();
  // 1. a block: its 記念 listed, no words under it
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { meals: [{ id: "m0", date: DAY, slot: "朝食", text: "パン", createdAt: T(8) }] }, "tsumi"); await p.waitForTimeout(1500);
  await p.click("#tsumiSettings"); await p.waitForTimeout(900);
  let s = await look(p);
  ok(s.head === "記念のブロック" && (s.list || "").includes("はじめての食事の記録"), "1a. 記念のブロック and its list (はじめての食事の記録) still there", { head: s.head, list: s.list });
  ok(GONE.every((w) => !s.text.includes(w)) && !s.foot, "1b. no 「記念のブロックには、階段の上で小さな星が付きます（節目は金色の点）。」", { found: GONE.filter((w) => s.text.includes(w)), foot: s.foot });
  ok(s.next === "H3:tsumiBadgeHead" && s.ref && s.gap === s.ref.gap, "1c. 実績バッジ under the list (ゾロ目・連番のブロック taken out), as far as a head under another card", { next: s.next, gap: s.gap, ref: s.ref });
  await p.locator("#tsumiMemos").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/tsumimemonote.png" });
  // 2. a row pressed: to its block, the sheet closed
  await p.locator("#tsumiMemos button", { hasText: "はじめての食事の記録" }).click(); await p.waitForTimeout(900);
  s = await look(p);
  ok(!s.open, "2. a row pressed: to its block (the sheet closed)", { open: s.open });
  ok(!p.errs.length, "no page errors (1, 2)", p.errs);
  await p.context().close();
  // 3. no block: no head, no list, no errors
  const q = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await q.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(q, {}, "tsumi"); await q.waitForTimeout(1200);
  await q.click("#tsumiSettings"); await q.waitForTimeout(900);
  const s3 = await look(q);
  ok(s3.head === null && s3.list === null && GONE.every((w) => !s3.text.includes(w)), "3. no 記念: no head, no list, no words", { head: s3.head, list: s3.list });
  ok(!q.errs.length, "no page errors (3)", q.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
