// カレンダー (the user's call, 2026-11-30): under 1日のふりかえりのお知らせ in the gear, 「予定のあった日の20:30に「きょうの予定の
// ふりかえり」を通知で届けます。きょうの予定をぜんぶふりかえっていれば届きません。」 taken out. On (this device getting them)
// and off: not there, the foot hidden; the switch and 時刻 kept, and the notification itself (きょうの予定のふりかえり among
// those to come); with the notifications not set up, what to do kept; 過ぎた日 still after it. The notification server
// here one of the test's own; no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? "", sel);
const DAY = "2026-11-30";
const DATA = { events: [{ id: "e1", title: "面接", date: DAY, time: "14:00", endTime: "15:00", createdAt: 1 }], settings: [{ id: "calendar", review14: { on: true, at: "20:30" }, updatedAt: 1 }] };
const GONE = /を通知で届けます。きょうの予定をぜんぶふりかえっていれば届きません/;
const foot = (p) => p.evaluate(() => { const f = document.getElementById("cal14ReviewFoot"); return f ? { hidden: f.hidden, text: f.textContent } : null; });
(async () => {
  const b = await chromium.launch();
  // ---- this device getting them (the server one of the test's own)
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => r.abort());
  await seed(p, DATA, "calendar");
  // (this device's notifications on: put in once the page has looked for them, as recremind and sync1 do)
  await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await p.click("#calSettings"); await p.waitForTimeout(900);
  // (the part drawn again, this device's notifications on: its 時刻 put in as it was)
  await p.evaluate(() => { const t = document.getElementById("cal14ReviewAt"); t.value = "20:30"; t.dispatchEvent(new Event("change", { bubbles: true })); }); await p.waitForTimeout(500);
  let f = await foot(p);
  const body = await p.evaluate(() => document.body.innerText);
  ok(f && f.hidden && f.text === "" && !GONE.test(body), "1. on, this device getting them: no 「予定のあった日の20:30に…届きません。」, the foot hidden", f);
  ok((await p.isChecked("#cal14ReviewOn")) && (await p.inputValue("#cal14ReviewAt")) === "20:30", "2. the switch (on) and 時刻 (20:30) kept");
  const up = await txt(p, "#cal10Up");
  ok(/きょうの予定のふりかえり/.test(up), "3. the notification itself still to come (きょうの予定のふりかえり)", up.slice(0, 200));
  ok(await p.evaluate(() => [...document.querySelectorAll("h3.group-head")].some((h) => h.textContent === "過ぎた日")), "4. 過ぎた日 still after it");
  await p.locator("#cal14ReviewForm").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calreviewnote.png" });
  await p.click("#cal14ReviewOn"); await p.waitForTimeout(500);
  f = await foot(p);
  ok(f && f.hidden && f.text === "" && !GONE.test(await p.evaluate(() => document.body.innerText)), "5. off: not there either, the foot hidden", f);
  ok(!p.errs.length, "no page errors", p.errs);
  // ---- the notifications not set up here: what to do, kept
  const q = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await q.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => r.abort());
  await seed(q, DATA, "calendar"); await q.waitForTimeout(600);
  await q.click("#calSettings"); await q.waitForTimeout(900);
  const g = await foot(q);
  ok(g && !g.hidden && g.text === "通知を受け取るには、この端末で通知をオンにしてください。", "6. not set up here: what to do still said", g);
  ok(!q.errs.length, "no page errors (not set up)", q.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
