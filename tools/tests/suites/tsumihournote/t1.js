// つみかさね (the user's call, 2026-12-01): 時間ごとの積み方（この30日） taken out: not in the gear, no gap left (連続の記録ベスト5
// as far under この30日の積み方 as a head under another card); この30日の積み方 as it was (30 columns); the page's きょうのペース
// line kept, and pressed, the gear opens at 1日のタイムライン (it went to the hours' chart before). No errors
const { chromium } = require("playwright");
const { phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-01";
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const T = (d, h, m = 0) => Date.parse(`${d}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00+09:00`);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim(), sel);
// the 28 days before today a ToDo done at 08:00 each (by 16:00, 1.0 a day), and today three, at 09:00, 10:00 and 11:00
const todos = [];
for (let i = 1; i <= 28; i++) { const d = addDays(DAY, -i), at = T(d, 8); todos.push({ id: "p" + i, text: "まえのこと" + i, done: true, doneAt: at, createdAt: at }); }
[9, 10, 11].forEach((h) => { const at = T(DAY, h); todos.push({ id: "t" + h, text: "きょうのこと" + h, done: true, doneAt: at, createdAt: at }); });
const look = (p) => p.evaluate(() => {
  const chart = document.getElementById("ts8Chart");
  const shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  let ref = null; // (another card with a head right under it)
  for (const x of chart?.parentElement?.children || []) {
    if (x === chart || !shown(x) || !x.matches("ul.card, div.card")) continue;
    const n = vis(x.nextElementSibling);
    if (n && n.matches("h3.group-head")) { ref = { at: x.id || x.className, gap: gap(x, n) }; break; }
  }
  const next = vis(chart?.nextElementSibling);
  return { els: ["ts10HourHead", "ts10Hour", "ts10HourRead"].filter((id) => document.getElementById(id)), text: document.getElementById("tsumiGroup")?.innerText || "",
    chart: shown(chart) && shown(document.getElementById("ts8ChartHead")), bars: chart ? chart.querySelectorAll(".ts8-bar").length : 0,
    next: next ? `${next.tagName}:${next.id}` : null, gap: gap(chart, next), ref };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T16:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { todos }, "tsumi"); await p.waitForTimeout(1500);
  // 1. the page: きょうのペース kept
  const pace = await txt(p, "#ts10PaceBtn");
  ok(pace === "いつもよりいいペースです（いつもはこの時間までに 1.0 こ、きょうは 3 こ）" && await p.isVisible("#ts10PaceBtn"), "1. the page: きょうのペース as it was", pace);
  // 2. pressed: the gear, at 1日のタイムライン
  await p.click("#ts10PaceBtn"); await p.waitForTimeout(1200);
  const at = await p.evaluate(() => {
    const sheet = document.getElementById("daySheet"), head = document.getElementById("ts6DayHead"), top = document.getElementById("sheetHead");
    return { open: !!sheet?.open, off: head && top ? Math.round(head.getBoundingClientRect().top - top.getBoundingClientRect().bottom) : null, scrolled: sheet ? Math.round(sheet.scrollTop) : null };
  });
  ok(at.open && at.off !== null && Math.abs(at.off - 8) <= 4 && at.scrolled > 0, "2. きょうのペース pressed: the gear opens at 1日のタイムライン", at);
  // 3. the gear: 時間ごとの積み方 gone, この30日の積み方 kept, no gap
  const s = await look(p);
  ok(!s.els.length && !s.text.includes("時間ごとの積み方"), "3a. no 時間ごとの積み方 in the gear", { els: s.els });
  ok(s.chart && s.bars === 30, "3b. この30日の積み方 as it was (30 columns)", { chart: s.chart, bars: s.bars });
  ok(s.next === "H3:ts8RunsHead" && s.ref && s.gap === s.ref.gap, "3c. 連続の記録ベスト5 right under この30日の積み方, as far as under another card", { next: s.next, gap: s.gap, ref: s.ref });
  await p.locator("#ts8Chart").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/tsumihournote.png" });
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
