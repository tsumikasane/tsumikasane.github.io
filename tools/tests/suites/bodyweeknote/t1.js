// からだ (the user's call, 2026-12-06, asked twice: 「ダイエットのからだページの設定の「毎週月曜の朝に、先週の平均体重と、
// その前の週からの変化をお知らせします。」という文言を削除して」): under 設定's 週のまとめのお知らせ, off, the words gone: the line
// hidden, 寝る時刻のお知らせ straight under the fields, as far as under another (no gap left), off again too. On, this device
// getting them, 「毎週月曜の ○ に、この端末に届きます（先週に2日以上の記録があるとき）。」 taken out too (the user's call,
// 2026-12-07, the words only): the line hidden then as well, no gap. Kept: お知らせ and 月曜の時刻 (kept as set), and on with
// the notifications not set up here, what to do. No sideways scroll at 320 wide. The notification server here one of the
// test's own; no errors, the real one never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-06", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const GONE = ["毎週月曜の朝に", "先週の平均体重と、その前の週からの変化をお知らせします", "この端末に届きます（先週に2日以上の記録があるとき）"];
const ON = (hm) => `毎週月曜の ${hm} に、この端末に届きます（先週に2日以上の記録があるとき）。`;
const setting = (p, id) => p.evaluate(({ P, id }) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id) || null), { P, id });
// 週のまとめのお知らせ: its head, the switch, 月曜の時刻, the line under it, what's next and how far, the sheet's words; and,
// for the gap, 基礎代謝の計算's fields with メンテナンスカロリーの計算 straight under them
const look = (p) => p.evaluate(() => {
  const shown = (n) => !!n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const form = document.getElementById("bd2WeekForm"), f = document.getElementById("bd2WeekFoot"), next = vis(form.nextElementSibling);
  const ref = document.getElementById("bodyForm"), refNext = vis(ref.nextElementSibling);
  return { head: form.previousElementSibling?.textContent.trim(), on: document.getElementById("bd2WeekOn").checked, at: document.getElementById("bd2WeekAt").value,
    off: document.getElementById("bd2WeekAt").disabled, foot: { hidden: f.hidden, shown: shown(f), text: f.textContent }, next: next ? `${next.tagName}:${next.textContent.trim()}` : null,
    gap: gap(form, next), ref: refNext ? `${refNext.tagName}:${refNext.textContent.trim()}` : null, refGap: gap(ref, refNext), sheet: document.getElementById("daySheet").innerText.replace(/\s+/g, ""),
    side: document.documentElement.scrollWidth - innerWidth };
});
const said = (s) => GONE.filter((w) => s.sheet.includes(w));
async function device(b, data, here, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript((here) => { window.__pushServer = "https://push.example.test"; if (here) try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} }, here);
  await p.context().route("https://push.example.test/**", (r) => (here ? r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }) : r.fulfill({ status: 404, contentType: "application/json", body: "{}" })));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);
  // (this device's subscription put in once the page is up, as the app keeps it: a reload would look for the browser's own)
  if (here) await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await p.click("#wtSettings"); await wait(p, 900); await p.locator("#bd2WeekForm").scrollIntoViewIfNeeded(); await wait(p, 300);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b, { weights: [{ id: DAY, date: DAY, kg: 62.0, createdAt: T(DAY, "07:30") }] }, true);

  // 1. off at first: お知らせ off, 08:00 (not to be changed till on); no 「毎週月曜の朝に、先週の平均体重と、その前の週からの
  // 変化をお知らせします。」, the line hidden; 寝る時刻のお知らせ straight under, as far as メンテナンスカロリーの計算 is under
  // 基礎代謝の計算's fields
  let s = await look(p);
  ok(s.head === "週のまとめのお知らせ" && !s.on && s.at === "08:00" && s.off, "1. off: お知らせ, 08:00, as before", { head: s.head, on: s.on, at: s.at, off: s.off });
  ok(s.foot.hidden && !s.foot.shown && s.foot.text === "" && !said(s).length, "1. no 「毎週月曜の朝に、先週の平均体重と、その前の週からの変化をお知らせします。」, the line hidden", { foot: s.foot, said: said(s) });
  ok(s.next === "H3:寝る時刻のお知らせ" && s.ref === "H3:メンテナンスカロリーの計算" && s.gap === s.refGap, "1. 寝る時刻のお知らせ straight under, no gap left", { next: s.next, gap: s.gap, ref: s.ref, refGap: s.refGap });

  // 2. on (this device getting them): kept; no 「毎週月曜の 08:00 に、この端末に届きます（先週に2日以上の記録があるとき）。」
  // (taken out, 2026-12-07): the line hidden, 寝る時刻のお知らせ straight under, no gap
  await p.locator("#bd2WeekOn").click({ force: true }); await wait(p, 600);
  let set = await setting(p, "bd2Week");
  s = await look(p);
  ok(set?.on === true && (set.at ?? "08:00") === "08:00" && s.on && !s.off, "2. on: kept (08:00)", set);
  ok(s.foot.hidden && !s.foot.shown && s.foot.text === "" && !said(s).length && !s.sheet.includes(ON("08:00").replace(/\s+/g, "")), "2. on: no 「毎週月曜の 08:00 に、この端末に届きます（…）。」 (taken out, 2026-12-07), the line hidden", { foot: s.foot, said: said(s) });
  ok(s.next === "H3:寝る時刻のお知らせ" && s.gap === s.refGap, "2. on: 寝る時刻のお知らせ straight under, no gap left", { next: s.next, gap: s.gap, refGap: s.refGap });

  // 3. at 21:30: kept; still no words, the line hidden
  await p.fill("#bd2WeekAt", "21:30"); await p.dispatchEvent("#bd2WeekAt", "change"); await wait(p, 500);
  set = await setting(p, "bd2Week");
  s = await look(p);
  ok(set?.on === true && set.at === "21:30" && s.at === "21:30" && s.foot.hidden && s.foot.text === "" && !said(s).length && !s.sheet.includes(ON("21:30").replace(/\s+/g, "")), "3. 21:30: kept; still no words, the line hidden", { set, foot: s.foot });

  // 4. off again: kept (21:30); still no words, the line hidden, no gap
  await p.locator("#bd2WeekOn").click({ force: true }); await wait(p, 600);
  set = await setting(p, "bd2Week");
  s = await look(p);
  ok(set?.on === false && set.at === "21:30" && !s.on && s.at === "21:30" && s.off, "4. off again: kept (21:30)", set);
  ok(s.foot.hidden && s.foot.text === "" && !said(s).length && s.next === "H3:寝る時刻のお知らせ" && s.gap === s.refGap, "4. off again: no words, the line hidden, no gap", { foot: s.foot, said: said(s), gap: s.gap, refGap: s.refGap });
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 5. on from before, the notifications not set up here (320 wide): what to do still said, the reminder kept as it was; no
  // sideways scroll
  const WEEK = { id: "bd2Week", on: true, at: "07:30", updatedAt: T("2026-11-20", "09:00") };
  const q = await device(b, { settings: [WEEK] }, false, { viewport: { width: 320, height: 700 } });
  s = await look(q);
  ok(s.on && s.at === "07:30" && s.foot.shown && s.foot.text.length > 0 && !s.foot.text.startsWith("毎週月曜") && !s.foot.text.includes("この端末に届きます") && !said(s).length, "5. not set up here: what to do still said", s.foot);
  ok(JSON.stringify(await setting(q, "bd2Week")) === JSON.stringify(WEEK) && s.side <= 0, "5. the reminder kept as it was; no sideways scroll at 320 wide", { set: await setting(q, "bd2Week"), side: s.side });
  ok(!q.errs.length && !q.real.length, "5. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
