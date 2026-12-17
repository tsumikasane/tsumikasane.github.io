// 目標 (the user's call, 2026-12-01, asked as 天気's; the words are in 目標's gear only): under マスの期限のお知らせ, on and this
// device getting them, 「マスの期限の日の 09:00 に、その日が期限のマスをまとめて、この端末にお知らせします。」 and, with no cell given
// a 期限, 「マスの期限は、マスの長押しの「期限をつける」で付けられます。」 taken out: not there; with none, the foot hidden, no gap left.
// Kept: お知らせ (on at first) and 時刻; with cells given a 期限, 「いま期限のついたマスは ○ あります。」; off, its words; the
// notifications not allowed here (as the headless browser has them), why. (Not getting them here yet, 「お知らせを届けるには、
// この端末で通知を受け取れるようにしてください。」: taken out since, the user's call 2026-12-11, goaldueoffgone.) The
// notification server here one of the test's own; no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const { all, settings, todos, events, journal } = require("../goal19/data"); // (cells with a 期限, on 11/15)
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const GONE = ["その日が期限のマスをまとめて", "マスの長押しの「期限をつける」で付けられます"];
const OFF = "オンにすると、マスに付けた期限の日の朝に、その日が期限のマスを1つの通知でお知らせします。";
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const form = document.getElementById("goalDueForm"), head = form?.previousElementSibling, f = document.getElementById("goalDueFoot"), box = form?.closest("dialog") || document.body;
  const shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  let ref = null; // (another card with a head right under it)
  for (const x of form?.parentElement?.children || []) {
    if (x === form || !shown(x) || !x.matches("form.add, ul.card, div.card")) continue;
    const n = vis(x.nextElementSibling);
    if (n && n.matches("h3.group-head")) { ref = { at: x.id || x.className, gap: gap(x, n) }; break; }
  }
  const next = vis(form?.nextElementSibling);
  return { head: head?.textContent || "", on: !!document.getElementById("goalDueOn")?.checked, at: document.getElementById("goalDueAt")?.value,
    foot: f ? { hidden: f.hidden, shown: shown(f), text: f.textContent } : null, text: box.innerText, next: next ? `${next.tagName}:${next.textContent.trim()}` : null, gap: gap(form, next), ref };
});
// this device's notifications on (the server one of the test's own), as todoremindnote does
async function pushOn(p) {
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} });
  await p.context().route("https://push.example.test/**", (x) => x.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }));
}
const redraw = (p) => p.evaluate(() => { const t = document.getElementById("goalDueAt"); t.dispatchEvent(new Event("change", { bubbles: true })); });
(async () => {
  const b = await chromium.launch();
  // ---- A. this device getting them, no cell given a 期限
  const p = await phone(b, new Date("2026-11-15T12:00:00+09:00"), { deviceScaleFactor: 1 });
  await pushOn(p);
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, {}, "goal"); await p.waitForTimeout(800);
  await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await p.click("#goalSettings"); await p.waitForTimeout(800);
  await redraw(p); await p.waitForTimeout(400);
  let s = await look(p);
  ok(s.head === "マスの期限のお知らせ" && s.on && s.at === "09:00", "1a. マスの期限のお知らせ, お知らせ (on at first) and 時刻 (09:00) still there", { head: s.head, on: s.on, at: s.at });
  ok(GONE.every((w) => !s.text.includes(w)) && s.foot && s.foot.hidden && !s.foot.shown && s.foot.text === "", "1b. this device getting them, no cell with a 期限: no 「マスの期限の日の 09:00 に、…付けられます。」, the foot hidden", s.foot);
  ok(s.next === "H3:マスを押したとき" && s.ref && s.gap === s.ref.gap, "1c. マスを押したとき under it, as far as under another card", { next: s.next, gap: s.gap, ref: s.ref });
  await p.locator("#goalDueForm").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/goalduenote.png" });
  // 2. off: its words kept
  await p.locator("#goalDueOn").click({ force: true }); await p.waitForTimeout(400);
  const set = (await ls(p, "settings")).find((x) => x.id === "goalCellDue");
  s = await look(p);
  // (off, 「オンにすると、マスに付けた期限の日の朝に、…お知らせします。」: taken out since, the user's call 2026-12-17, goalnoduemetricbadge)
  ok(set?.on === false && s.foot && s.foot.hidden && s.foot.text === "" && !(await p.evaluate(() => document.body.innerText)).includes(OFF), "2. off: saved, the line hidden, 「オンにすると、…」 not said (taken out since, 2026-12-17)", { set, foot: s.foot });
  ok(!p.errs.length, "no page errors", p.errs);
  // ---- B. this device getting them, cells given a 期限
  const q = await phone(b, new Date("2026-11-15T12:00:00+09:00"), { deviceScaleFactor: 1 });
  await pushOn(q);
  await q.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(q, { goals: all(), settings, todos, events, journal }, "goal"); await q.waitForTimeout(1200);
  await q.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await q.click("#goalSettings"); await q.waitForTimeout(800);
  await redraw(q); await q.waitForTimeout(400);
  s = await look(q);
  ok(s.foot && !s.foot.hidden && /^いま期限のついたマスは \d+ あります。$/.test(s.foot.text) && GONE.every((w) => !s.text.includes(w)), "3. cells with a 期限: 「いま期限のついたマスは ○ あります。」 only", s.foot);
  ok(!q.errs.length, "no page errors (with cells)", q.errs);
  // ---- C. the notifications not set up here (not allowed, as the headless browser has them): why, kept; not 「お知らせを届けるに
  // は、…」 (taken out, 2026-12-11, goaldueoffgone)
  const r = await phone(b, new Date("2026-11-15T12:00:00+09:00"), { deviceScaleFactor: 1 });
  await r.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(r, {}, "goal"); await r.waitForTimeout(800);
  await r.click("#goalSettings"); await r.waitForTimeout(800);
  s = await look(r);
  ok(s.foot && !s.foot.hidden && s.foot.text.length > 0 && GONE.every((w) => !s.foot.text.includes(w)) && s.foot.text !== OFF && !/お知らせを届けるには/.test(s.foot.text), "4. not set up here: why still said (not 「お知らせを届けるには、…」, taken out 2026-12-11)", s.foot);
  ok(!r.errs.length, "no page errors (not set up)", r.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
