// つみかさね (the user's call, 2026-12-01): まだ積んだことのない種類 taken out: with ToDo the only kind stacked, no list of the
// others nor 積んでみる in the gear, no gap left (the head after しばらく積んでいない種類 as far under it as a head under another
// card); しばらく積んでいない種類 (○ 日ぶり, 積む) as it was, its 積む to ToDo's page. No errors
const { chromium } = require("playwright");
const { phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-01";
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const T = (d, h, m = 0) => Date.parse(`${d}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00+09:00`);
// a ToDo done at 08:00 on each of the 10th to the 5th day before today: ToDo, 5 日ぶり; no other kind ever
const todos = [];
for (let i = 5; i <= 10; i++) { const d = addDays(DAY, -i), at = T(d, 8); todos.push({ id: "p" + i, text: "まえのこと" + i, done: true, doneAt: at, createdAt: at }); }
const look = (p) => p.evaluate(() => {
  const idle = document.getElementById("ts6Idle");
  const shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  let ref = null; // (another card with a head right under it)
  for (const x of idle?.parentElement?.children || []) {
    if (x === idle || !shown(x) || !x.matches("ul.card, div.card")) continue;
    const n = vis(x.nextElementSibling);
    if (n && n.matches("h3.group-head")) { ref = { at: x.id || x.className, gap: gap(x, n) }; break; }
  }
  const next = vis(idle?.nextElementSibling);
  return { els: ["ts10NewHead", "ts10New"].filter((id) => document.getElementById(id)), text: document.getElementById("tsumiGroup")?.innerText || "",
    idle: shown(idle) && shown(document.getElementById("ts6IdleHead")) ? [...idle.querySelectorAll("li")].map((li) => li.innerText.replace(/\s+/g, " ").trim()) : null,
    next: next ? `${next.tagName}:${next.id}` : null, gap: gap(idle, next), ref };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { todos }, "tsumi"); await p.waitForTimeout(1500);
  await p.click("#tsumiSettings"); await p.waitForTimeout(900);
  const s = await look(p);
  ok(!s.els.length && !s.text.includes("まだ積んだことのない種類") && !s.text.includes("積んでみる"), "1. no まだ積んだことのない種類 nor 積んでみる in the gear", { els: s.els });
  ok(JSON.stringify(s.idle) === JSON.stringify(["ToDo 最後は 11月26日（木） 5 日ぶり 積む"]), "2. しばらく積んでいない種類 as it was (ToDo, 5 日ぶり, 積む)", s.idle);
  ok(s.next && s.next !== "H3:ts10NewHead" && s.next.startsWith("H3:") && s.ref && s.gap === s.ref.gap, "3. the next head right under しばらく積んでいない種類, as far as under another card", { next: s.next, gap: s.gap, ref: s.ref });
  await p.locator("#ts6Idle").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/tsuminewkindnote.png" });
  // 4. its 積む: ToDo's page
  await p.locator("#ts6Idle .link-btn").first().click(); await p.waitForTimeout(900);
  ok(await p.evaluate(() => document.documentElement.dataset.tab) === "todo", "4. しばらく積んでいない種類's 積む: ToDo's page");
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
