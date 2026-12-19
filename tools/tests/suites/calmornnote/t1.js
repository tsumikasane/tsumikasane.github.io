// カレンダー (the user's call, 2026-11-30): under 朝の予定のお知らせ in the gear, 「予定がある日は、毎朝 07:00 にこの端末に届き
// ます。」 (on, this device getting them) taken out. On so: not there, the foot hidden; the switch and 時刻 kept, and the
// notification itself (きょうの予定 1件 among those to come); off: the foot hidden too (its own words taken out,
// 2026-12-09); with the notifications not set up, what to do kept (till 2026-12-19, 「116,117をお願い」: the foot hidden then
// too); 前の晩のお知らせ still after it. The notification server
// here one of the test's own; no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
// what this device sent the notification server (the test's own) last: its alarms (listed in the gear's これから届く予定の
// お知らせ till that was taken out at the user's call, 2026-12-10, calnoupcoming)
const put = [];
const upload = async (p) => {
  await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await p.waitForTimeout(2800);
  for (let i = 0; i < 30 && !put.some((x) => x.path === "/d/dev1"); i++) await p.waitForTimeout(200);
  const last = put.filter((x) => x.path === "/d/dev1").pop();
  return last ? JSON.parse(last.body).alarms || [] : null;
};
const said = (xs) => (xs || []).map((a) => `${a.title} ${a.body || ""}`).join(" / ");
const DAY = "2026-11-30";
const DATA = { events: [{ id: "e1", title: "面接", date: "2026-12-01", time: "14:00", endTime: "15:00", createdAt: 1 }], settings: [{ id: "calMorning", on: true, at: "07:00", updatedAt: 1 }] };
const GONE = /予定がある日は、毎朝/;
const foot = (p) => p.evaluate(() => { const f = document.getElementById("calMorningFoot"); return f ? { hidden: f.hidden, text: f.textContent } : null; });
(async () => {
  const b = await chromium.launch();
  // ---- this device getting them (the server one of the test's own)
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} });
  await p.context().route("https://push.example.test/**", (r) => { const q = r.request(); if (q.method() === "PUT") put.push({ path: new URL(q.url()).pathname, body: q.postData() }); return r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => r.abort());
  await seed(p, DATA, "calendar");
  // (this device's notifications on: put in once the page has looked for them, as recremind and sync1 do; the browser here
  // has none, so a page opened afresh would find it gone)
  await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await p.click("#calSettings"); await p.waitForTimeout(900);
  // (the part drawn again, this device's notifications on: its 時刻 put in as it was, as recremind does with a kind)
  await p.evaluate(() => { const t = document.getElementById("calMorningAt"); t.value = "07:00"; t.dispatchEvent(new Event("change", { bubbles: true })); }); await p.waitForTimeout(500);
  let f = await foot(p);
  const body = await p.evaluate(() => document.body.innerText);
  ok(f && f.hidden && f.text === "" && !GONE.test(body), "1. on, this device getting them: no 「予定がある日は、毎朝 07:00 にこの端末に届きます。」, the foot hidden", f);
  ok((await p.isChecked("#calMorningOn")) && (await p.inputValue("#calMorningAt")) === "07:00", "2. the switch (on) and 時刻 (07:00) kept");
  const up = said(await upload(p));
  ok(/きょうの予定 1件/.test(up), "3. the notification itself still sent to the notification server (きょうの予定 1件, the morning of 12/1)", up.slice(0, 200));
  ok(await p.evaluate(() => [...document.querySelectorAll("h3.group-head")].some((h) => h.textContent === "前の晩のお知らせ")), "4. 前の晩のお知らせ still after it");
  await p.locator("#calMorningForm").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calmornnote.png" });
  await p.click("#calMorningOn"); await p.waitForTimeout(500);
  f = await foot(p);
  // (off, its own words 「毎朝、その日の予定とバイトを1つの通知でお知らせします。予定がない日は届きません。」: taken out at the
  // user's call, 2026-12-09, tools/REMOVED.md, calnomornwords)
  ok(f && f.hidden && f.text === "", "5. off: the foot hidden too (its own words taken out, 2026-12-09)", f);
  await p.click("#calMorningOn"); await p.waitForTimeout(500);
  f = await foot(p);
  ok(f && f.hidden && f.text === "", "6. on again: hidden again", f);
  ok(!p.errs.length, "no page errors", p.errs);
  // ---- the notifications not set up here: what to do taken out too (2026-12-19), the foot hidden
  const q = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await q.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => r.abort());
  await seed(q, DATA, "calendar"); await q.waitForTimeout(600);
  await q.click("#calSettings"); await q.waitForTimeout(900);
  const g = await foot(q);
  ok(g && g.hidden && g.text === "", "7. not set up here: no words either (what to do taken out, 2026-12-19), the foot hidden", g);
  ok(!q.errs.length, "no page errors (not set up)", q.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
