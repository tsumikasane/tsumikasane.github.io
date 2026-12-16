// つみかさね (the user's call, 2026-12-01): ごほうびの約束 taken out of the gear (its promises, ブロックの数, ごほうび, 約束する):
// not there, no gap left (the next head as far under 写真のアルバム (送る・書き出す, there before, taken out 2026-12-01) as a head
// under another card); the promises kept with the
// account; a promise's count reached by a new block: no 「ごほうびの時間です」, no 紙ふぶき, not marked given; the one given
// before shown nowhere in the gear (記念のブロック, which listed it, taken out 2026-12-16). No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-01", YDAY = "2026-11-30";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const setting = (p, id) => p.evaluate(({ P, id }) => JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id) || null, { P, id });
const toast = (p) => p.evaluate(() => (document.getElementById("status")?.innerText || "").replace(/\s+/g, " "));
const GONE = ["ごほうびの約束", "約束する", "ブロックの数", "ごほうびの時間です"];
const REWARDS = { id: "tsumiRewards", items: [{ id: "r1", n: 2, text: "ケーキを食べる", createdAt: 1 }, { id: "r2", n: 1, text: "新しいイヤホン", got: YDAY, at: T(YDAY, 20), createdAt: 1 }], updatedAt: 1 };
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const list = document.getElementById("tsumiAlbumCard"), box = list?.closest("dialog") || document.body;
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
  return { els: ["tsumiRewardHead", "tsumiRewards", "tsumiRewardForm", "tsumiRewardN", "tsumiRewardText", "tsumiRewardFoot"].filter((id) => document.getElementById(id)),
    heads: [...box.querySelectorAll("h3.group-head")].map((h) => h.textContent), text: document.getElementById("tsumiGroup")?.innerText || "",
    memos: document.getElementById("tsumiMemos")?.innerText.replace(/\s+/g, " ") || "", next: next ? `${next.tagName}:${next.textContent.trim()}` : null, gap: gap(list, next), ref };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { meals: [{ id: "m0", date: YDAY, slot: "朝食", text: "パン", createdAt: T(YDAY, 8) }], settings: [REWARDS] }, "tsumi"); await p.waitForTimeout(1500);
  // 1. the gear: no ごほうびの約束; the next head right under 写真のアルバム; the one given before nowhere (記念のブロック taken out)
  await p.click("#tsumiSettings"); await p.waitForTimeout(900);
  const s = await look(p);
  ok(!s.els.length && !s.heads.includes("ごほうびの約束") && GONE.every((w) => !s.text.includes(w)), "1a. no ごほうびの約束 (its promises, ブロックの数, ごほうび, 約束する) in the gear", { els: s.els, found: GONE.filter((w) => s.text.includes(w)) });
  ok(/^H3:/.test(s.next || "") && s.ref && s.gap === s.ref.gap, "1b. the next head right under 写真のアルバム, as far as under another card", { next: s.next, gap: s.gap, ref: s.ref });
  ok(!s.memos && !s.text.includes("新しいイヤホン") && !s.text.includes("記念のブロック"), "1c. the one given before shown nowhere (記念のブロック taken out, 2026-12-16)", { memos: s.memos, text: s.text.slice(0, 160) });
  await p.locator("#tsumiAlbumCard").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/tsumirewardnote.png" });
  await closeSheet(p);
  // 2. a meal today: the 2nd block, ケーキを食べる's count: nothing said of it, no 紙ふぶき, not marked given
  await p.click("#tsumiAdd"); await p.waitForTimeout(300);
  await p.locator("#tsumiAddGroup button", { hasText: "食事を記録" }).click(); await p.waitForTimeout(700);
  await p.fill("#reText", "おにぎり"); await p.click("#recSave");
  let t1 = "", confetti = false;
  for (let i = 0; i < 12; i++) { await p.waitForTimeout(150); t1 += " " + await toast(p); confetti = confetti || await p.evaluate(() => !!document.querySelector("canvas.confetti")); }
  const n = await p.evaluate(() => window.__ts?.shown?.().length ?? null).catch(() => null);
  const rw = (await setting(p, "tsumiRewards"))?.items || [];
  ok(t1.includes("食事を記録しました") && !t1.includes("ごほうびの時間です") && !confetti, "2a. its count reached: no 「ごほうびの時間です」, no 紙ふぶき", { t1: t1.trim().slice(0, 120), confetti, n });
  ok(rw.length === 2 && !rw.find((r) => r.id === "r1")?.got && rw.find((r) => r.id === "r2")?.got === YDAY, "2b. the promises kept as they were (not marked given)", rw);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
