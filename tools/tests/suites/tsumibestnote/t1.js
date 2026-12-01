// つみかさね (the user's calls, 2026-12-01): きょうのいちばん in the gear, first its words (「きょう積んだブロックから、いちばんの
// ものを1つ選べます。もう一度押すと、選ぶのをやめます。」), then the whole of it taken out: today's blocks to pick from (with none,
// 「きょうのブロックを積むと、ここから選べます。」) and これまでの、きょうのいちばん. Not there, with blocks today or none; the days
// picked kept with the account; no gap left (the next head as far under 1日のタイムライン as a head under another card). No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01", YDAY = "2026-11-30";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = ["きょうのいちばん", "ここから選べます", "いちばんのものを1つ選べます", "もう一度押すと、選ぶのをやめます。"];
const PICKED = { [YDAY]: "meal:" + YDAY };
const look = (p) => p.evaluate(() => {
  const line = document.getElementById("ts6DayList"), box = line?.closest("dialog") || document.body;
  const shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  let ref = null; // (another card with a head right under it)
  for (const x of line?.parentElement?.children || []) {
    if (x === line || !shown(x) || !x.matches("ul.card, div.card")) continue;
    const n = vis(x.nextElementSibling);
    if (n && n.matches("h3.group-head")) { ref = { at: x.id || x.className, gap: gap(x, n) }; break; }
  }
  const next = vis(line?.nextElementSibling);
  return { line: shown(line) ? line.innerText.replace(/\s+/g, " ").trim().slice(0, 60) : null, els: ["ts9BestHead", "ts9BestToday", "ts9BestPastHead", "ts9BestPast"].filter((id) => document.getElementById(id)),
    picks: document.querySelectorAll(".ts9-pick").length, text: document.getElementById("tsumiGroup")?.innerText || "", next: next ? `${next.tagName}.${next.className}:${next.textContent.trim().slice(0, 20)}` : null, gap: gap(line, next), ref };
});
(async () => {
  const b = await chromium.launch();
  // 1. blocks today and yesterday, yesterday's picked before
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { meals: [{ id: "m0", date: YDAY, slot: "朝食", text: "パン", createdAt: T(YDAY, 8) }, { id: "m1", date: DAY, slot: "朝食", text: "ごはん", createdAt: T(DAY, 8) }],
    settings: [{ id: "tsumiDayBest", days: PICKED, updatedAt: 1 }] }, "tsumi"); await p.waitForTimeout(1500);
  await p.click("#tsumiSettings"); await p.waitForTimeout(900);
  const s = await look(p);
  ok(!s.els.length && !s.picks && GONE.every((w) => !s.text.includes(w)), "1a. no きょうのいちばん: no picker, no これまでの、きょうのいちばん", { els: s.els, picks: s.picks, found: GONE.filter((w) => s.text.includes(w)) });
  const set = (await ls(p, "settings")).find((x) => x.id === "tsumiDayBest");
  ok(JSON.stringify(set?.days) === JSON.stringify(PICKED), "1b. the days picked kept with the account", set);
  ok(!!s.line && /^H3\.group-head:/.test(s.next || "") && s.ref && s.gap === s.ref.gap, "1c. 1日のタイムライン as before; the next head under it as far as under another card", { line: s.line, next: s.next, gap: s.gap, ref: s.ref });
  await p.locator("#ts6DayList").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/tsumibestnote.png" });
  ok(!p.errs.length, "no page errors (1)", p.errs);
  await p.context().close();
  // 2. no block: no 「きょうのブロックを積むと、ここから選べます。」 either
  const q = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await q.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(q, {}, "tsumi"); await q.waitForTimeout(1200);
  await q.click("#tsumiSettings"); await q.waitForTimeout(900);
  const s2 = await look(q);
  ok(!s2.els.length && GONE.every((w) => !s2.text.includes(w)), "2. no block: no 「きょうのブロックを積むと、ここから選べます。」", { els: s2.els, found: GONE.filter((w) => s2.text.includes(w)) });
  ok(!q.errs.length, "no page errors (2)", q.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
