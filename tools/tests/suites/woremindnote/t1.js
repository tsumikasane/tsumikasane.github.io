// 運動's gear, 運動のお知らせ (the user's call, 2026-12-08: 「運動ページの設定の「決めた曜日と時刻に、その日のメニューをお知らせ
// します。その日に運動を記録していれば届きません」の文言を削除して」, tools/REMOVED.md): off, the words gone and their line hidden:
// its fields the last of the gear, no room left under them; off again too. On, this device getting them, 「○曜の ○:○○ に、
// この端末に届きます（運動を記録した日は届きません）。」 gone as well (the user's call, 2026-12-08: 「運動ページの設定の「毎日の
// ○:○○ に、この端末に届きます（運動を記録した日は届きません。)」の文言を削除して」, 時刻は○にしています): the line hidden then
// too, no room left, at another time and with a day taken off. Kept: お知らせ, 時刻 and 曜日 (kept as set);
// on with the notifications not set up here, what to do. (With no day, 「曜日を1つ以上選んでください。」: taken out at the
// user's call, 2026-12-17, 保留中の修正案の118; nothing said then either: woremindnoday.) No sideways scroll at
// 320 wide. The notification server here one of the test's own; no errors, the real one never asked
// 2026-12-19 (the user's call, 「116,117をお願い」): what to do when the notifications can't come here taken out too (tools/REMOVED.md):
// the line under it hidden then as well, no words
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-08", NOW = new Date(`${today}T19:00:00+09:00`);
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const GONE = /決めた曜日と時刻に、その日のメニューをお知らせします|その日に運動を記録していれば届きません|に、この端末に届きます|運動を記録した日は届きません/;
const NO_DAY = "曜日を1つ以上選んでください。";
const WD = ["日", "月", "火", "水", "木", "金", "土"];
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
const day = async (p, i) => { await p.click(`#dt7RemindDays button[aria-label="${WD[i]}曜"]`); await wait(p, 300); };
async function device(b, data, here, o = {}) {
  const p = await phone(b, NOW, { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript((here) => { window.__pushServer = "https://push.example.test"; if (here) try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} }, here);
  await p.context().route("https://push.example.test/**", (r) => (here ? r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }) : r.fulfill({ status: 404, contentType: "application/json", body: "{}" })));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1200);
  // (this device's subscription put in once the page is up, as the app keeps it: as the app opens it looks for the browser's own)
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

  // 2. on (this device getting them): kept; no 「毎日の 18:00 に、この端末に届きます（運動を記録した日は届きません）。」, the line
  // hidden, no room left
  await p.locator("#dt7RemindOn").click({ force: true }); await wait(p, 600);
  let set = await setting(p, "woRemind");
  s = await look(p);
  ok(set?.on === true && s.on && !s.off && !s.daysOff && s.pressed === 7, "2. on: kept, 時刻 and 曜日 to be changed", set);
  ok(bare(s), "2. on: no 「毎日の 18:00 に、この端末に届きます（運動を記録した日は届きません）。」, the line hidden, no room left", { foot: s.foot, next: s.next, tail: s.tail });

  // 3. 19:30: kept; still no words
  await p.fill("#dt7RemindAt", "19:30"); await p.dispatchEvent("#dt7RemindAt", "change"); await wait(p, 500);
  set = await setting(p, "woRemind");
  s = await look(p);
  ok(set?.at === "19:30" && s.at === "19:30" && bare(s), "3. 19:30: kept; no 「毎日の 19:30 に、…」, the line hidden", { set, foot: s.foot, tail: s.tail });

  // 4. Sunday taken off: kept; still no words (no 「月・火・水・木・金・土曜の 19:30 に、…」)
  await day(p, 0);
  set = await setting(p, "woRemind");
  s = await look(p);
  ok(JSON.stringify(set?.days) === "[1,2,3,4,5,6]" && s.pressed === 6 && bare(s), "4. Sunday off: kept; no words, the line hidden", { days: set?.days, foot: s.foot });

  // 5. every day taken off: 「曜日を1つ以上選んでください。」 gone too (the user's call, 2026-12-17): no words, the line hidden,
  // no room left; Monday again: kept, still none
  for (const i of [1, 2, 3, 4, 5, 6]) await day(p, i);
  set = await setting(p, "woRemind");
  s = await look(p);
  ok(JSON.stringify(set?.days) === "[]" && bare(s) && !s.text.includes(NO_DAY), "5. no day: no 「曜日を1つ以上選んでください。」 (taken out 2026-12-17), the line hidden, no room left", { days: set?.days, foot: s.foot, tail: s.tail });
  await day(p, 1);
  set = await setting(p, "woRemind");
  s = await look(p);
  ok(JSON.stringify(set?.days) === "[1]" && bare(s), "5. Monday again: kept; no words, the line hidden", { days: set?.days, foot: s.foot });

  // 6. off again: kept (19:30, Monday); no words, the line hidden, no room left
  await p.locator("#dt7RemindOn").click({ force: true }); await wait(p, 600);
  set = await setting(p, "woRemind");
  s = await look(p);
  ok(set?.on === false && set.at === "19:30" && JSON.stringify(set.days) === "[1]" && !s.on && s.at === "19:30" && s.off, "6. off again: kept (19:30, Monday)", set);
  ok(bare(s), "6. off again: no words, the line hidden, no room left", { foot: s.foot, next: s.next, tail: s.tail });
  ok(!p.errs.length && !p.real.length, "6. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 7. on from before (06:30, Monday, Wednesday, Friday), the notifications not set up here (320 wide): no words either (what
  // to do taken out, 2026-12-19), the line hidden; kept as it was; no sideways scroll
  const RM = { id: "woRemind", on: true, at: "06:30", days: [1, 3, 5], updatedAt: T("2026-11-20", "09:00") };
  const q = await device(b, { settings: [RM] }, false, { viewport: { width: 320, height: 700 } });
  s = await look(q);
  ok(s.on && s.at === "06:30" && bare(s), "7. not set up here: no words either (what to do taken out, 2026-12-19), the line hidden", { foot: s.foot, next: s.next, tail: s.tail });
  ok(JSON.stringify(await setting(q, "woRemind")) === JSON.stringify(RM) && s.side <= 0, "7. kept as it was; no sideways scroll at 320 wide", { set: await setting(q, "woRemind"), side: s.side });
  ok(!q.errs.length && !q.real.length, "7. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
