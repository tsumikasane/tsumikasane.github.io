// 運動's gear, 運動のお知らせ (the user's call, 2026-12-08: 「運動ページの設定の「決めた曜日と時刻に、その日のメニューをお知らせ
// します。その日に運動を記録していれば届きません」の文言を削除して」, tools/REMOVED.md): off, the words gone and their line hidden:
// its fields the last of the gear, no room left under them; off again too. Kept: お知らせ, 時刻 and 曜日 (kept as set); on, this
// device getting them, 「毎日の 18:00 に、この端末に届きます（運動を記録した日は届きません）。」 (another time said as set); on
// with the notifications not set up here, what to do. No sideways scroll at 320 wide. The notification server here one of the
// test's own; no errors, the real one never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-08", NOW = new Date(`${today}T19:00:00+09:00`);
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const GONE = /決めた曜日と時刻に、その日のメニューをお知らせします|その日に運動を記録していれば届きません/;
const setting = (p, id) => p.evaluate(({ P, id }) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id) || null), { P, id });
// 運動のお知らせ: its head, the switch, 時刻, 曜日, the line under it, what is shown after its fields, how far the gear goes on
// under them (against its padding), the gear's words, how far the page sticks out
const look = (p) => p.evaluate(() => {
  const shown = (n) => !!n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const r = (e) => e.getBoundingClientRect();
  const v = document.getElementById("woSetGroup"), form = document.getElementById("dt7RemindForm"), f = document.getElementById("dt7RemindFoot"), next = vis(form.nextElementSibling);
  const days = [...document.querySelectorAll("#dt7RemindDays button")];
  return { head: form.previousElementSibling?.textContent.trim(), on: document.getElementById("dt7RemindOn").checked, at: document.getElementById("dt7RemindAt").value,
    off: document.getElementById("dt7RemindAt").disabled, days: days.length, daysOff: days.every((x) => x.disabled), pressed: days.filter((x) => x.getAttribute("aria-pressed") === "true").length,
    foot: { hidden: f.hidden, shown: shown(f), text: f.textContent }, next: next ? `${next.tagName}:${next.textContent.trim()}` : null,
    tail: Math.round((r(v).bottom - r(form).bottom - parseFloat(getComputedStyle(v).paddingBottom)) * 10) / 10,
    text: v.innerText.replace(/\s+/g, ""), side: document.documentElement.scrollWidth - innerWidth };
});
// nothing under the fields: the line hidden, no room left
const bare = (s) => s.foot.hidden && !s.foot.shown && s.foot.text === "" && !GONE.test(s.text) && s.next === null && Math.abs(s.tail) < 0.6;
async function device(b, data, here, o = {}) {
  const p = await phone(b, NOW, { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript((here) => { window.__pushServer = "https://push.example.test"; if (here) try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} }, here);
  await p.context().route("https://push.example.test/**", (r) => (here ? r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }) : r.fulfill({ status: 404, contentType: "application/json", body: "{}" })));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1200);
  // (this device's subscription put in once the page is up, as the app keeps it)
  if (here) await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://push.example.org/sub/dev1" })), P);
  await p.click("#wtSettings"); await wait(p, 900); await p.locator("#dt7RemindForm").scrollIntoViewIfNeeded(); await wait(p, 300);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b, {}, true);

  // 1. off at first: お知らせ off, 18:00 and the 7 days (not to be changed till on); no words, the line hidden, no room left
  let s = await look(p);
  ok(s.head === "運動のお知らせ" && !s.on && s.at === "18:00" && s.off && s.days === 7 && s.daysOff && s.pressed === 7, "1. off: お知らせ, 18:00, the 7 days, as before", s);
  ok(bare(s), "1. no 「決めた曜日と時刻に、その日のメニューをお知らせします。その日に運動を記録していれば届きません。」, the line hidden, no room left", { foot: s.foot, next: s.next, tail: s.tail });
  ok(!GONE.test(await p.evaluate(() => document.body.innerText)), "1. not said anywhere");

  // 2. on (this device getting them): kept; what it says then, kept
  await p.locator("#dt7RemindOn").click({ force: true }); await wait(p, 600);
  let set = await setting(p, "woRemind");
  s = await look(p);
  ok(set?.on === true && s.on && !s.off && !s.daysOff, "2. on: kept, 時刻 and 曜日 to be changed", set);
  ok(s.foot.shown && s.foot.text === "毎日の 18:00 に、この端末に届きます（運動を記録した日は届きません）。" && !GONE.test(s.text), "2. on: 「毎日の 18:00 に、この端末に届きます（運動を記録した日は届きません）。」 kept", s.foot);

  // 3. 19:30: kept, said so
  await p.fill("#dt7RemindAt", "19:30"); await p.dispatchEvent("#dt7RemindAt", "change"); await wait(p, 500);
  set = await setting(p, "woRemind");
  s = await look(p);
  ok(set?.at === "19:30" && s.foot.text === "毎日の 19:30 に、この端末に届きます（運動を記録した日は届きません）。", "3. 19:30: kept, said so", { set, foot: s.foot });

  // 4. off again: kept (19:30); no words, the line hidden, no room left
  await p.locator("#dt7RemindOn").click({ force: true }); await wait(p, 600);
  set = await setting(p, "woRemind");
  s = await look(p);
  ok(set?.on === false && set.at === "19:30" && !s.on && s.at === "19:30" && s.off, "4. off again: kept (19:30)", set);
  ok(bare(s), "4. off again: no words, the line hidden, no room left", { foot: s.foot, next: s.next, tail: s.tail });
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 5. on from before, the notifications not set up here (320 wide): what to do still said, kept as it was; no sideways scroll
  const RM = { id: "woRemind", on: true, at: "07:00", days: [1, 3, 5], updatedAt: T("2026-11-20", "09:00") };
  const q = await device(b, { settings: [RM] }, false, { viewport: { width: 320, height: 700 } });
  s = await look(q);
  ok(s.on && s.at === "07:00" && s.foot.shown && s.foot.text.length > 0 && !s.foot.text.includes("この端末に届きます") && !GONE.test(s.text), "5. not set up here: what to do still said", s.foot);
  ok(JSON.stringify(await setting(q, "woRemind")) === JSON.stringify(RM) && s.side <= 0, "5. kept as it was; no sideways scroll at 320 wide", { set: await setting(q, "woRemind"), side: s.side });
  ok(!q.errs.length && !q.real.length, "5. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
