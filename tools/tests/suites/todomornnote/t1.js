// (2026-12-17, the user's call: on with this device getting them, 「毎朝 ○:○○ に、この端末に届きます。…」 taken out too: the foot
// hidden then; what to do when not set up still said)
// ToDo (the user's call, 2026-11-30): under 朝のまとめのお知らせ in the gear, off, 「毎朝、その日までの期限のToDo（期限切れもふくむ）
// を、1つの通知でお知らせします。」 taken out: off, not there, the foot hidden. Kept: お知らせ and 時刻 (turned on, kept); on
// with the notifications not set up, what to do; on with this device getting them, 「毎朝 07:30 に、この端末に届きます。お知らせ
// を付けた時刻のないToDoも、この通知にまとまります。」. The notification server here one of the test's own; no errors
// 2026-12-19 (the user's call, 「116,117をお願い」): what to do when the notifications can't come here taken out too (tools/REMOVED.md):
// the line under it hidden then as well, no words
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-11-30";
const GONE = /毎朝、その日までの期限のToDo|1つの通知でお知らせします/;
const foot = (p) => p.evaluate(() => { const f = document.getElementById("tdMorningFoot"); return f ? { hidden: f.hidden, text: f.textContent } : null; });
(async () => {
  const b = await chromium.launch();
  // ---- the notifications not set up here
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => r.abort());
  await seed(p, {}, "todo"); await p.waitForTimeout(800);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  let f = await foot(p);
  ok(f && f.hidden && f.text === "" && !GONE.test(await p.evaluate(() => document.body.innerText)), "1. off: no 「毎朝、その日までの期限のToDo（期限切れもふくむ）を、1つの通知でお知らせします。」, the foot hidden", f);
  ok(!(await p.isChecked("#tdMorningOn")) && (await p.inputValue("#tdMorningAt")) === "07:30", "2. お知らせ (off) and 時刻 (07:30) kept");
  await p.locator("#tdMorningForm").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/todomornnote.png" });
  await p.click("#tdMorningOn"); await p.waitForTimeout(500);
  f = await foot(p);
  const sm = (await ls(p, "settings")).find((x) => x.id === "tdMorning");
  ok(sm?.on === true && f && f.hidden && f.text === "", "3. turned on (kept); with the notifications not set up here, no words either (what to do taken out, 2026-12-19), the foot hidden", { sm, f });
  ok(!p.errs.length, "no page errors", p.errs);
  // ---- this device getting them (the server one of the test's own): on, its own words kept
  const r = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await r.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} });
  await r.context().route("https://push.example.test/**", (x) => x.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }));
  await r.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(r, { settings: [{ id: "tdMorning", on: true, at: "07:30", updatedAt: 1 }] }, "todo");
  // (this device's notifications on: put in once the page has looked for them, as recremind and sync1 do)
  await r.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await r.click("#todoSettings"); await r.waitForTimeout(900);
  await r.evaluate(() => { const t = document.getElementById("tdMorningAt"); t.value = "07:30"; t.dispatchEvent(new Event("change", { bubbles: true })); }); await r.waitForTimeout(500);
  f = await foot(r);
  ok(f && f.hidden && f.text === "" && !(await r.evaluate(() => document.body.innerText.includes("この端末に届きます"))) && (await r.isChecked("#tdMorningOn")) && (await r.inputValue("#tdMorningAt")) === "07:30", "4. on, this device getting them: 「毎朝 07:30 に、この端末に届きます。…」 taken out (2026-12-17), the foot hidden; お知らせ (on) and 時刻 kept", f);
  ok(!r.errs.length, "no page errors (on)", r.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
