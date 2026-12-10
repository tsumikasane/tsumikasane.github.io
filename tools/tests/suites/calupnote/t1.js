// カレンダー (the user's call, 2026-12-02): under これから届く予定のお知らせ in the gear, 「通知アラーム・朝と前の晩・来週・支度
// のお知らせの、近いものから10件です。」 (this device getting them) taken out, the words only. Then the list itself, with its
// heading, 「これから40日に届く予定のお知らせはありません。」 and, not set up here, 「通知を受け取る設定をすると、これらが届きます
// （下の「通知」から）。」 (the user's call, 2026-12-10, tools/REMOVED.md, calnoupcoming): getting them (a plan tomorrow, 朝の
// 予定のお知らせ on), with nothing to come, and not set up here: none of it in the gear, the words nowhere; 日のスタンプ
// right under 新しい予定と表示, no further off than a heading after a card is elsewhere. No sideways scroll; the
// notification server one of the test's own, the real one never asked; no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-11-30";
const PLAN = { id: "e1", title: "面接", date: "2026-12-01", time: "14:00", endTime: "15:00", createdAt: 1 };
const MORNING = { id: "calMorning", on: true, at: "07:00", updatedAt: 1 };
const GONE = /近いものから10件|通知アラーム・朝と前の晩・来週・支度のお知らせ|これから届く予定のお知らせ|これから40日に届く|これらが届きます/;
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
// the gear: anything of the list (its box, its heading, its words); what shows right under 新しい予定と表示's card and how
// far; and how far a heading sits under a card elsewhere in the gear (the usual room)
const look = (p) => p.evaluate(() => {
  const sheet = document.getElementById("daySheet"), f = document.getElementById("cal17Form");
  let next = f.nextElementSibling;
  while (next && (next.hidden || !next.getBoundingClientRect().height)) next = next.nextElementSibling;
  const usual = [];
  for (const h of sheet.querySelectorAll("h3.group-head")) {
    const prev = h.previousElementSibling;
    if (!prev || prev.hidden || !prev.classList.contains("card") || !h.getBoundingClientRect().height) continue;
    usual.push(Math.round(h.getBoundingClientRect().top - prev.getBoundingClientRect().bottom));
  }
  return { box: !!document.getElementById("cal10Up"), text: document.body.innerText, next: next ? next.textContent.trim().slice(0, 30) : null,
    gap: next ? Math.round(next.getBoundingClientRect().top - f.getBoundingClientRect().bottom) : null, usual, wide: document.documentElement.scrollWidth > innerWidth };
});
(async () => {
  const b = await chromium.launch();

  // A. this device getting them; a plan tomorrow, 朝の予定のお知らせ on (きょうの予定 1件 to come)
  let p = await open(b, { events: [PLAN], settings: [MORNING] }, true);
  let a = await look(p);
  ok(!a.box && !GONE.test(a.text), "1. getting them: no list (taken out, 2026-12-10), the words nowhere (「…近いものから10件です。」 among them)", { box: a.box, said: (a.text.match(GONE) || [null])[0] });
  ok(a.next === "日のスタンプ" && a.gap !== null && a.usual.length && a.gap <= Math.max(...a.usual) + 2, "2–3. 日のスタンプ right under 新しい予定と表示, no further off than a heading after a card elsewhere", { next: a.next, gap: a.gap, usual: a.usual });
  await p.locator("#cal17Form").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calupnote.png" });
  ok(!a.wide, "4. no sideways scroll");
  ok(!p.errs.length && !p.real.length, "A: no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // B. getting them, nothing to come: no 「これから40日に…ありません。」 either
  p = await open(b, { events: [] }, true);
  a = await look(p);
  ok(!a.box && !GONE.test(a.text) && a.next === "日のスタンプ", "5. nothing to come: none of it (no 「これから40日に…ありません。」)", { box: a.box, said: (a.text.match(GONE) || [null])[0], next: a.next });
  ok(!p.errs.length && !p.real.length, "B: no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // C. not set up here: none of it (「通知を受け取る設定をすると、これらが届きます…」 gone with the list); 通知 kept
  p = await open(b, { events: [PLAN], settings: [MORNING] }, false);
  a = await look(p);
  ok(!a.box && !GONE.test(a.text) && a.next === "日のスタンプ", "6–7. not set up here: none of it (its heading, 「通知を受け取る設定をすると、これらが届きます…」)", { box: a.box, said: (a.text.match(GONE) || [null])[0], next: a.next });
  ok(await p.evaluate(() => [...document.querySelectorAll("#daySheet h3.group-head")].some((h) => h.textContent.trim() === "通知")), "7. 通知 kept (where to set them up)");
  ok(!p.errs.length && !p.real.length, "C: no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
