// 目標 (the user's call, 2026-12-01, asked as 天気's; the words are in 目標's gear only): under 見直しのお知らせ, off,
// 「週に1回、進行中の目標とその進み具合を、1つの通知でお知らせします。」 taken out: not there, the foot hidden, no gap left. Kept:
// お知らせ (off at first), 曜日 and 時刻; on, this device getting them, 「毎週日曜日の 20:00 に、この端末に届きます。」 (曜日 and 時刻
// as set); on, the notifications not set up here, what to do. The notification server here one of the test's own; no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01";
const GONE = "進行中の目標とその進み具合を";
const look = (p) => p.evaluate(() => {
  const form = document.getElementById("goalReviewForm"), head = form?.previousElementSibling, f = document.getElementById("goalReviewFoot"), box = form?.closest("dialog") || document.body;
  const shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  let ref = null; // (another card with a head right under it)
  for (const x of form?.parentElement?.children || []) {
    if (x === form || !shown(x) || !x.matches("form.add, ul.card, div.card")) continue;
    const n = vis(x.nextElementSibling);
    if (n && n.matches("h3.group-head")) { ref = { at: x.id || x.className, gap: gap(x, n) }; break; }
  }
  const next = vis(form?.nextElementSibling), wd = document.getElementById("goalReviewWd");
  return { head: head?.textContent || "", on: !!document.getElementById("goalReviewOn")?.checked, wd: wd?.selectedOptions[0]?.textContent, at: document.getElementById("goalReviewAt")?.value,
    foot: f ? { hidden: f.hidden, shown: shown(f), text: f.textContent } : null, text: box.innerText, next: next ? `${next.tagName}:${next.textContent.trim()}` : null, gap: gap(form, next), ref };
});
(async () => {
  const b = await chromium.launch();
  // ---- this device getting them (the server one of the test's own)
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} });
  await p.context().route("https://push.example.test/**", (x) => x.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, {}, "goal"); await p.waitForTimeout(800);
  await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await p.click("#goalSettings"); await p.waitForTimeout(800);
  let s = await look(p);
  ok(s.head === "見直しのお知らせ" && !s.on && s.wd === "日曜日" && s.at === "20:00", "1a. 見直しのお知らせ, お知らせ (off at first), 曜日 (日曜日) and 時刻 (20:00) still there", { head: s.head, on: s.on, wd: s.wd, at: s.at });
  ok(!s.text.includes(GONE) && s.foot && s.foot.hidden && !s.foot.shown && s.foot.text === "", "1b. off: no 「週に1回、進行中の目標とその進み具合を、1つの通知でお知らせします。」, the foot hidden", s.foot);
  ok(s.next === "H3:マスの期限のお知らせ" && s.ref && s.gap === s.ref.gap, "1c. マスの期限のお知らせ under it, as far as under another card", { next: s.next, gap: s.gap, ref: s.ref });
  await p.locator("#goalReviewForm").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/goalreviewnote.png" });
  // 2. on: kept; this device getting them, when
  await p.locator("#goalReviewOn").click({ force: true }); await p.waitForTimeout(400);
  let set = (await ls(p, "settings")).find((x) => x.id === "goalReview");
  s = await look(p);
  ok(set?.on === true && s.foot && !s.foot.hidden && s.foot.text === "毎週日曜日の 20:00 に、この端末に届きます。", "2. on: kept, 「毎週日曜日の 20:00 に、この端末に届きます。」 still said", { set, foot: s.foot });
  // 3. 土曜日: kept, said so
  await p.selectOption("#goalReviewWd", "6"); await p.waitForTimeout(400);
  set = (await ls(p, "settings")).find((x) => x.id === "goalReview");
  s = await look(p);
  ok(set?.wd === 6 && s.foot?.text === "毎週土曜日の 20:00 に、この端末に届きます。", "3. 土曜日: kept, 「毎週土曜日の 20:00 に、…」", { set, foot: s.foot });
  // 4. off again: no words, hidden
  await p.locator("#goalReviewOn").click({ force: true }); await p.waitForTimeout(400);
  s = await look(p);
  ok(!s.on && s.foot?.hidden && s.foot.text === "" && !s.text.includes(GONE), "4. off again: no words, hidden", s.foot);
  ok(!p.errs.length, "no page errors", p.errs);
  // ---- the notifications not set up here: on, what to do, kept
  const q = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await q.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(q, {}, "goal"); await q.waitForTimeout(800);
  await q.click("#goalSettings"); await q.waitForTimeout(800);
  await q.locator("#goalReviewOn").click({ force: true }); await q.waitForTimeout(600);
  s = await look(q);
  ok(s.on && s.foot && !s.foot.hidden && s.foot.text.length > 0 && !s.foot.text.includes(GONE) && !s.foot.text.startsWith("毎週"), "5. not set up here: on, what to do still said", s.foot);
  ok(!q.errs.length, "no page errors (not set up)", q.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
