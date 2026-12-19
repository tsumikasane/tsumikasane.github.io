// ToDo (the user's call, 2026-11-30): under 通知の静かな時間 in the gear, off, 「決めた時間に入るToDoのお知らせ（時刻・前もって・
// 返事待ち・朝のまとめなど）を、終わりの時刻にまとめて届けます。その間の再通知はしません。」 taken out: off, not there, the foot
// hidden. Kept: 静かにする・はじまり・おわり (turned on, kept); on with this device getting them, 「23:00〜07:00 に入るToDoの
// お知らせは、07:00 にまとめて届きます。その間の再通知はしません。」; on with the notifications not set up, what to do. The
// notification server here one of the test's own; no errors
// 2026-12-19 (the user's call, 「116,117をお願い」): what to do when the notifications can't come here taken out too (tools/REMOVED.md):
// the line under it hidden then as well, no words
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-11-30";
const GONE = /決めた時間に入るToDoのお知らせ|終わりの時刻にまとめて届けます/;
const foot = (p) => p.evaluate(() => { const f = document.getElementById("td6QuietFoot"); return f ? { hidden: f.hidden, text: f.textContent } : null; });
(async () => {
  const b = await chromium.launch();
  // ---- the notifications not set up here
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => r.abort());
  await seed(p, {}, "todo"); await p.waitForTimeout(800);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  let f = await foot(p);
  ok(f && f.hidden && f.text === "" && !GONE.test(await p.evaluate(() => document.body.innerText)), "1. off: no 「決めた時間に入るToDoのお知らせ（…）を、終わりの時刻にまとめて届けます。…」, the foot hidden", f);
  ok((await p.evaluate(() => ["td6QuietOn", "td6QuietFrom", "td6QuietTo"].every((id) => document.getElementById(id)))) && !(await p.isChecked("#td6QuietOn")) && (await p.inputValue("#td6QuietFrom")) === "23:00" && (await p.inputValue("#td6QuietTo")) === "07:00", "2. 静かにする (off), はじまり 23:00, おわり 07:00 kept");
  await p.locator("#td6QuietForm").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/todoquietnote.png" });
  await p.click("#td6QuietOn"); await p.waitForTimeout(500);
  f = await foot(p);
  const q = (await ls(p, "settings")).find((x) => x.id === "todoQuiet");
  ok(q?.on === true && f && f.hidden && f.text === "", "3. turned on (kept); with the notifications not set up here, no words either (what to do taken out, 2026-12-19), the foot hidden", { q, f });
  ok(!p.errs.length, "no page errors", p.errs);
  // ---- this device getting them (the server one of the test's own): on, its own words kept
  const r = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await r.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} });
  await r.context().route("https://push.example.test/**", (x) => x.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }));
  await r.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(r, { settings: [{ id: "todoQuiet", on: true, from: "23:00", to: "07:00", updatedAt: 1 }] }, "todo");
  // (this device's notifications on: put in once the page has looked for them, as recremind and sync1 do)
  await r.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await r.click("#todoSettings"); await r.waitForTimeout(900);
  await r.evaluate(() => { const t = document.getElementById("td6QuietTo"); t.value = "07:00"; t.dispatchEvent(new Event("change", { bubbles: true })); }); await r.waitForTimeout(500);
  f = await foot(r);
  ok(f && !f.hidden && f.text === "23:00〜07:00 に入るToDoのお知らせは、07:00 にまとめて届きます。その間の再通知はしません。", "4. on, this device getting them: its own words kept", f);
  ok(!r.errs.length, "no page errors (on)", r.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
