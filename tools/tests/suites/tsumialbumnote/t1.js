// つみかさね (the user's call, 2026-12-01): under 写真のアルバム in the gear, 「写真は、ToDo・目標・からだの記録に付けたものです（この
// 端末の中だけ）。押すと、そのブロックを見られます。」 taken out: not there, no gap left. Kept: 写真のアルバム (with no photos,
// 「写真の付いた記録は、まだありません。」); きょう・あしたのめあて after it (送る・書き出す, there before, taken out 2026-12-01). No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-01";
const T = (h) => Date.parse(`${DAY}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = ["ToDo・目標・からだの記録に付けたものです", "押すと、そのブロックを見られます。"];
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const card = document.getElementById("tsumiAlbumCard"), head = card?.previousElementSibling, box = card?.closest("dialog") || document.body;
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
  return { head: head?.textContent || "", album: document.getElementById("tsumiAlbum")?.innerText.trim() || "", text: box.innerText, next: next ? `${next.tagName}:${next.textContent.trim()}` : null, gap: gap(card, next), ref };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { meals: [{ id: "m0", date: DAY, slot: "朝食", text: "パン", createdAt: T(8) }] }, "tsumi"); await p.waitForTimeout(1500);
  await p.click("#tsumiSettings"); await p.waitForTimeout(800);
  let s = await look(p);
  for (let i = 0; i < 10 && s.album.includes("読みこんでいます"); i++) { await p.waitForTimeout(300); s = await look(p); }
  ok(s.head === "写真のアルバム" && s.album === "写真の付いた記録は、まだありません。", "1a. 写真のアルバム still there (no photos yet: 「写真の付いた記録は、まだありません。」)", { head: s.head, album: s.album });
  ok(GONE.every((w) => !s.text.includes(w)), "1b. no 「写真は、ToDo・目標・からだの記録に付けたものです（この端末の中だけ）。押すと、そのブロックを見られます。」", GONE.filter((w) => s.text.includes(w)));
  ok(s.next === "H3:きょう・あしたのめあて" && s.ref && s.gap === s.ref.gap, "1c. きょう・あしたのめあて under it (送る・書き出す, there before, taken out 2026-12-01: tsumisendnote), as far as under another card", { next: s.next, gap: s.gap, ref: s.ref });
  await p.locator("#tsumiAlbumCard").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/tsumialbumnote.png" });
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
