// からだ (the user's call, 2026-12-06, asked twice: 「ダイエットのからだページの設定の「毎週月曜の朝に、先週の平均体重と、
// その前の週からの変化をお知らせします。」という文言を削除して」): under 設定's 週のまとめのお知らせ, off, the words gone: the line
// hidden, 寝る時刻のお知らせ straight under the fields, as far as under another (no gap left), off again too. On, this device
// getting them, 「毎週月曜の ○ に、この端末に届きます（先週に2日以上の記録があるとき）。」 taken out too (the user's call,
// 2026-12-07, the words only): the line hidden then as well, no gap. Kept: お知らせ and 月曜の時刻 (kept as set), and on with
// the notifications not set up here, what to do. No sideways scroll at 320 wide. The notification server here one of the
// test's own; no errors, the real one never asked
// The whole 週のまとめのお知らせ taken out at the user's call, 2026-12-18 (tools/REMOVED.md: 「…44をお願い」): お知らせ, 月曜の
// 時刻, the line under them and the お知らせ itself gone; 寝る時刻のお知らせ straight under サイズの目標, as far as under
// another; what was set (settings bd2Week) kept as it was, and nothing of it sent. No sideways scroll at 320 wide; no errors,
// the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-06", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const GONE = ["週のまとめのお知らせ", "月曜の時刻", "毎週月曜の朝に", "先週の平均体重と、その前の週からの変化をお知らせします", "この端末に届きます（先週に2日以上の記録があるとき）"];
const setting = (p, id) => p.evaluate(({ P, id }) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id) || null), { P, id });
// the gear: 週のまとめのお知らせ's own (none now), its heads, what follows サイズの目標 and how far, as far as メンテナンスカロリーの
// 計算 is under 基礎代謝の計算's fields; the sheet's words
const look = (p) => p.evaluate(() => {
  const shown = (n) => !!n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const size = document.getElementById("bd2SizeGoalForm"), next = vis(size.nextElementSibling);
  const ref = document.getElementById("bodyForm"), refNext = vis(ref.nextElementSibling);
  return { bed: document.getElementById("bd3BedForm")?.parentElement.id ?? null, own: document.querySelectorAll("#bd2WeekForm, #bd2WeekOn, #bd2WeekAt, #bd2WeekFoot").length, heads: [...document.querySelectorAll("#bodyGroup .group-head")].map((h) => h.textContent.trim()),
    next: next ? `${next.tagName}:${next.textContent.trim()}` : null, gap: gap(size, next), ref: refNext ? `${refNext.tagName}:${refNext.textContent.trim()}` : null, refGap: gap(ref, refNext),
    sheet: document.getElementById("daySheet").innerText.replace(/\s+/g, ""), side: document.documentElement.scrollWidth - innerWidth };
});
const said = (s) => GONE.filter((w) => s.sheet.includes(w.replace(/\s+/g, "")));
async function device(b, data, here, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = []; p.sent = [];
  await p.context().addInitScript((here) => { window.__pushServer = "https://push.example.test"; if (here) try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} }, here);
  await p.context().route("https://push.example.test/**", (r) => { p.sent.push(r.request().postData() || ""); return here ? r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }) : r.fulfill({ status: 404, contentType: "application/json", body: "{}" }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);
  // (this device's subscription put in once the page is up, as the app keeps it: a reload would look for the browser's own)
  if (here) await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await p.click("#wtSettings"); await wait(p, 900); await p.locator("#bd2SizeGoalForm").scrollIntoViewIfNeeded(); await wait(p, 300);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b, { weights: [{ id: DAY, date: DAY, kg: 62.0, createdAt: T(DAY, "07:30") }] }, true);

  // 1. none of 週のまとめのお知らせ in the gear (its head, お知らせ, 月曜の時刻, the line, its words); 寝る時刻のお知らせ straight
  // under サイズの目標, as far as メンテナンスカロリーの計算 is under 基礎代謝の計算's fields
  let s = await look(p);
  ok(s.own === 0 && !s.heads.includes("週のまとめのお知らせ") && !said(s).length, "1. no 週のまとめのお知らせ (お知らせ, 月曜の時刻, the line), nor its words", { own: s.own, heads: s.heads, said: said(s) });
  // (寝る時刻のお知らせ in 睡眠's own settings since 2026-12-28: サイズと体型写真のお知らせ next here)
  ok(s.heads.includes("サイズの目標") && s.bed === "sleepSetGroup", "1. サイズの目標 and 寝る時刻のお知らせ kept", { heads: s.heads, bed: s.bed });
  ok(s.next === "H3:サイズと体型写真のお知らせ" && s.ref === "H3:メンテナンスカロリーの計算" && s.gap === s.refGap, "1. サイズと体型写真のお知らせ straight under サイズの目標, no gap left", { next: s.next, gap: s.gap, ref: s.ref, refGap: s.refGap });
  ok(!(await setting(p, "bd2Week")), "1. nothing set by the page", await setting(p, "bd2Week"));
  ok(!p.errs.length && !p.real.length, "1. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 2. on at 07:30 from before, this device getting the お知らせ (320 wide): kept as it was; none of it in the gear, nothing of
  // it sent; no sideways scroll
  const WEEK = { id: "bd2Week", on: true, at: "07:30", updatedAt: T("2026-11-20", "09:00") };
  const q = await device(b, { weights: [{ id: "2026-11-30", date: "2026-11-30", kg: 62.4, createdAt: T("2026-11-30", "07:30") }, { id: "2026-12-02", date: "2026-12-02", kg: 62.1, createdAt: T("2026-12-02", "07:30") }, { id: DAY, date: DAY, kg: 62.0, createdAt: T(DAY, "07:30") }], settings: [WEEK] }, true, { viewport: { width: 320, height: 700 } });
  s = await look(q);
  ok(s.own === 0 && !s.heads.includes("週のまとめのお知らせ") && !said(s).length && s.side <= 0, "2. on from before: none of it in the gear; no sideways scroll at 320 wide", { own: s.own, said: said(s), side: s.side });
  ok(JSON.stringify(await setting(q, "bd2Week")) === JSON.stringify(WEEK), "2. what was set kept as it was", await setting(q, "bd2Week"));
  ok(!q.sent.some((x) => /bd2Week|bd2-week|先週の体重/.test(x)), "2. nothing of it sent", q.sent.map((x) => x.slice(0, 80)));
  ok(!q.errs.length && !q.real.length, "2. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
