// つみかさね (the user's call, 2026-12-01): ゾロ目・連番のブロック taken out: the 111th stacked today, no line under the card
// (「きょう 111 こ目（ゾロ目）を積みました！」) nor its words said; within 10 of it, no 「あと ○ こで ○ こ目（ゾロ目）です」; not in the
// gear, no gap left (実績バッジ as far under what is over it as a head under another of the same: 記念のブロック there
// before, taken out 2026-12-16, and この期間を再生's chips, taken out the same day). No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-01";
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const T = (d, h, m = 0) => Date.parse(`${d}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00+09:00`);
const toast = (p) => p.evaluate(() => (document.getElementById("status")?.innerText || "").replace(/\s+/g, " "));
// n ToDos done, 5 a day on the days before, the last of them today
const done = (n, todayToo) => {
  const out = [];
  for (let i = 0; i < n; i++) {
    const last = todayToo && i === n - 1, d = last ? DAY : addDays(DAY, -1 - Math.floor(i / 5)), at = T(d, 8 + (i % 5));
    out.push({ id: "t" + i, text: "やること" + i, done: true, doneAt: at, createdAt: at });
  }
  return out;
};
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
  return { els: ["ts9SpecialHead", "ts9Special", "ts9SpecialLine", "ts9SpecialBtn"].filter((id) => document.getElementById(id)), text: document.getElementById("tsumiGroup")?.innerText || "",
    prev: prev ? `${prev.tagName}:${prev.id || prev.className}` : null, gap: gap(prev, badge), ref };
});
const pageText = (p) => p.evaluate(() => document.getElementById("sec-tsumi")?.innerText || document.body.innerText);
(async () => {
  const b = await chromium.launch();
  // 1. the 111th today
  let p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { todos: done(111, true) }, "tsumi"); await p.waitForTimeout(1500);
  let st = "";
  for (let i = 0; i < 6; i++) { await p.waitForTimeout(200); st += " " + await toast(p); }
  let text = await pageText(p);
  ok(!text.includes("こ目（ゾロ目）") && !st.includes("こ目（ゾロ目）"), "1. the 111th today: no line, nothing said", { st: st.trim().slice(0, 100) });
  await p.click("#tsumiSettings"); await p.waitForTimeout(900);
  const s = await look(p);
  ok(!s.els.length && !s.text.includes("ゾロ目") && !s.text.includes("連番"), "2a. no ゾロ目・連番のブロック in the gear", { els: s.els });
  ok(s.prev && s.ref && s.gap === s.ref.gap, "2b. 実績バッジ right under what is over it (記念のブロック and この期間を再生 taken out), as far as a head under another of the same", { prev: s.prev, gap: s.gap, ref: s.ref });
  await p.locator("#tsumiBadgeHead").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/tsumispecialnote.png" });
  ok(!p.errs.length, "no page errors (1, 2)", p.errs);
  await p.context().close();
  // 3. 105 blocks: within 10 of the 111th, no 「あと ○ こで 111 こ目（ゾロ目）です」
  p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { todos: done(105, true) }, "tsumi"); await p.waitForTimeout(1500);
  text = await pageText(p);
  ok(!text.includes("こ目（ゾロ目）") && !text.includes("111 こ目"), "3. within 10 of it: no 「あと ○ こで 111 こ目（ゾロ目）です」");
  ok(!p.errs.length, "no page errors (3)", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
