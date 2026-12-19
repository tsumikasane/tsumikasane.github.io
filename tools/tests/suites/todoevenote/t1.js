// (2026-12-17, the user's call: on with this device getting them, 「毎晩 ○:○○ に、まだ残っているToDoがあれば、…」 taken out
// too: the foot hidden then; what to do when not set up still said)
// ToDo (the user's call, 2026-11-30): under 夜のお知らせ in the gear, off, 「毎晩、その日までのToDo（きょうやるもふくむ）がまだ残って
// いたら、何件残っているかをお知らせします。」 taken out: off, not there, the foot hidden. Kept: お知らせ and 時刻 (turned on,
// kept); on with the notifications not set up, what to do; on with this device getting them, 「毎晩 21:00 に、まだ残っている
// ToDoがあれば、この端末に届きます。ぜんぶ終わっていれば届きません。」. The notification server here one of the test's own; no errors
// 2026-12-19 (the user's call, 「116,117をお願い」): what to do when the notifications can't come here taken out too (tools/REMOVED.md):
// the line under it hidden then as well, no words
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-11-30";
const GONE = /毎晩、その日までのToDo|何件残っているかをお知らせします/;
const foot = (p) => p.evaluate(() => { const f = document.getElementById("tdEveningFoot"); return f ? { hidden: f.hidden, text: f.textContent } : null; });
(async () => {
  const b = await chromium.launch();
  // ---- the notifications not set up here
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => r.abort());
  await seed(p, {}, "todo"); await p.waitForTimeout(800);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  let f = await foot(p);
  ok(f && f.hidden && f.text === "" && !GONE.test(await p.evaluate(() => document.body.innerText)), "1. off: no 「毎晩、その日までのToDo（きょうやるもふくむ）が…お知らせします。」, the foot hidden", f);
  ok(!(await p.isChecked("#tdEveningOn")) && (await p.inputValue("#tdEveningAt")) === "21:00", "2. お知らせ (off) and 時刻 (21:00) kept");
  await p.locator("#tdEveningOn").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/todoevenote.png" });
  await p.click("#tdEveningOn"); await p.waitForTimeout(500);
  f = await foot(p);
  const se = (await ls(p, "settings")).find((x) => x.id === "tdEvening");
  ok(se?.on === true && f && f.hidden && f.text === "", "3. turned on (kept); with the notifications not set up here, no words either (what to do taken out, 2026-12-19), the foot hidden", { se, f });
  ok(!p.errs.length, "no page errors", p.errs);
  // ---- this device getting them (the server one of the test's own): on, its own words kept
  const r = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await r.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} });
  await r.context().route("https://push.example.test/**", (x) => x.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }));
  await r.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(r, { settings: [{ id: "tdEvening", on: true, at: "21:00", updatedAt: 1 }] }, "todo");
  // (this device's notifications on: put in once the page has looked for them, as recremind and sync1 do)
  await r.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await r.click("#todoSettings"); await r.waitForTimeout(900);
  await r.evaluate(() => { const t = document.getElementById("tdEveningAt"); t.value = "21:00"; t.dispatchEvent(new Event("change", { bubbles: true })); }); await r.waitForTimeout(500);
  f = await foot(r);
  ok(f && f.hidden && f.text === "" && !(await r.evaluate(() => document.body.innerText.includes("この端末に届きます"))) && (await r.isChecked("#tdEveningOn")), "4. on, this device getting them: 「毎晩 21:00 に、まだ残っているToDoがあれば、…」 taken out (2026-12-17), the foot hidden; お知らせ (on) kept", f);
  ok(!r.errs.length, "no page errors (on)", r.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
