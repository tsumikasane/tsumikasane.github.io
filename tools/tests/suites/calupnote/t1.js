// カレンダー (the user's call, 2026-12-02): under これから届く予定のお知らせ in the gear, 「通知アラーム・朝と前の晩・来週・支度
// のお知らせの、近いものから10件です。」 (this device getting them) taken out, the words only. Getting them: not there, no foot
// under the list at all; the heading and the list kept (きょうの予定 1件), and with nothing to come, 「これから40日に届く予定の
// お知らせはありません。」; the next heading no further off than a heading after a card is elsewhere. Not set up here: what to do
// (「通知を受け取る設定をすると、これらが届きます（下の「通知」から）。」) kept. No sideways scroll; the notification server
// one of the test's own, the real one never asked; no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-11-30";
const PLAN = { id: "e1", title: "面接", date: "2026-12-01", time: "14:00", endTime: "15:00", createdAt: 1 };
const MORNING = { id: "calMorning", on: true, at: "07:00", updatedAt: 1 };
const GONE = /近いものから10件|通知アラーム・朝と前の晩・来週・支度のお知らせ/;
const KEPT = "通知を受け取る設定をすると、これらが届きます（下の「通知」から）。";
async function open(b, data, getting) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript((on) => { window.__pushServer = "https://push.example.test"; if (on) try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} }, getting);
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "calendar"); await p.waitForTimeout(600);
  // (this device's notifications on: put in once the page has looked for them, as calmornnote and recremind do)
  if (getting) await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await p.click("#calSettings"); await p.waitForTimeout(900);
  return p;
}
// the list's part: its heading, what is in it, any foot under it; and how far the next heading is from it
const look = (p) => p.evaluate(() => {
  const box = document.getElementById("cal10Up");
  if (!box) return null;
  const kids = [...box.children], last = kids[kids.length - 1];
  let next = box.nextElementSibling;
  while (next && (next.hidden || !next.getBoundingClientRect().height)) next = next.nextElementSibling;
  return { head: box.querySelector("h3.group-head")?.textContent || "", text: box.innerText.replace(/\s+/g, " ").trim(),
    feet: [...box.querySelectorAll("p, .group-foot")].map((x) => x.textContent), kinds: kids.map((x) => x.tagName + "." + x.className),
    gap: next && last ? Math.round(next.getBoundingClientRect().top - last.getBoundingClientRect().bottom) : null, next: next ? next.textContent.slice(0, 30) : null };
});
// how far a heading sits under a card elsewhere in the gear (the usual room)
const usual = (p) => p.evaluate(() => {
  const gaps = [];
  for (const h of document.querySelectorAll("#daySheet h3.group-head")) {
    const prev = h.previousElementSibling;
    if (h.closest("#cal10Up") || !prev || prev.hidden || !prev.classList.contains("card") || !h.getBoundingClientRect().height) continue;
    gaps.push(Math.round(h.getBoundingClientRect().top - prev.getBoundingClientRect().bottom));
  }
  return gaps;
});
(async () => {
  const b = await chromium.launch();

  // A. this device getting them; a plan tomorrow, 朝の予定のお知らせ on (きょうの予定 1件 to come)
  let p = await open(b, { events: [PLAN], settings: [MORNING] }, true);
  let a = await look(p);
  const body = await p.evaluate(() => document.body.innerText);
  ok(a && !a.feet.length && !GONE.test(body), "1. getting them: no 「通知アラーム・朝と前の晩・来週・支度のお知らせの、近いものから10件です。」, no foot under the list", a && { feet: a.feet, kinds: a.kinds });
  ok(a && a.head === "これから届く予定のお知らせ" && /きょうの予定 1件/.test(a.text), "2. the heading and the list kept (きょうの予定 1件)", a && a.text.slice(0, 200));
  const room = await usual(p);
  ok(a && a.gap !== null && room.length && a.gap <= Math.max(...room) + 2, "3. the next heading no further off than a heading after a card elsewhere", { gap: a && a.gap, next: a && a.next, usual: room });
  await p.locator("#cal10Up").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calupnote.png" });
  ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), "4. no sideways scroll");
  ok(!p.errs.length && !p.real.length, "A: no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // B. getting them, nothing to come: the empty card kept, still no foot
  p = await open(b, { events: [] }, true);
  a = await look(p);
  ok(a && /これから40日に届く予定のお知らせはありません。/.test(a.text) && !a.feet.length && !GONE.test(a.text), "5. nothing to come: 「これから40日に…ありません。」 kept, no foot", a);
  ok(!p.errs.length && !p.real.length, "B: no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // C. not set up here: what to do, kept
  p = await open(b, { events: [PLAN], settings: [MORNING] }, false);
  a = await look(p);
  ok(a && a.feet.length === 1 && a.feet[0] === KEPT && !GONE.test(a.text), "6. not set up here: 「通知を受け取る設定をすると、これらが届きます（下の「通知」から）。」 kept", a && a.feet);
  ok(a && a.head === "これから届く予定のお知らせ", "7. the heading kept (not set up)", a && a.head);
  ok(!p.errs.length && !p.real.length, "C: no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
