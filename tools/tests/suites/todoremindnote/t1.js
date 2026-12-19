// ToDo (the user's call, 2026-11-30): under お知らせ in the gear (時刻のないToDo), 「時刻のないToDoのお知らせ（返事待ち・期限まで毎日
// など）は、その日の 09:00 に届きます。」 (this device getting them) taken out: not there, the foot hidden. Kept: 時刻のないToDo's
// time (put in, kept); with the notifications not set up, what to do. The notification server here one of the test's own;
// no errors
// 2026-12-19 (the user's call, 「116,117をお願い」): what to do when the notifications can't come here taken out too (tools/REMOVED.md):
// the line under it hidden then as well, no words
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-11-30";
const GONE = /時刻のないToDoのお知らせ（返事待ち|に届きます。$/;
const foot = (p) => p.evaluate(() => { const f = document.getElementById("tdRemindFoot"); return f ? { hidden: f.hidden, text: f.textContent } : null; });
const setTime = (p, v) => p.evaluate((v) => { const t = document.getElementById("tdRemindAt"); t.value = v; t.dispatchEvent(new Event("change", { bubbles: true })); }, v);
(async () => {
  const b = await chromium.launch();
  // ---- this device getting them (the server one of the test's own)
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} });
  await p.context().route("https://push.example.test/**", (x) => x.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, {}, "todo");
  // (this device's notifications on: put in once the page has looked for them, as recremind and sync1 do)
  await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  await setTime(p, "09:00"); await p.waitForTimeout(500); // (the part drawn again, this device's notifications on)
  let f = await foot(p);
  ok(f && f.hidden && f.text === "" && !/時刻のないToDoのお知らせ（返事待ち/.test(await p.evaluate(() => document.body.innerText)), "1. this device getting them: no 「時刻のないToDoのお知らせ（…）は、その日の 09:00 に届きます。」, the foot hidden", f);
  await p.locator("#tdRemindForm").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/todoremindnote.png" });
  await setTime(p, "08:30"); await p.waitForTimeout(500);
  const sr = (await ls(p, "settings")).find((x) => x.id === "todoRemind");
  f = await foot(p);
  ok((await p.inputValue("#tdRemindAt")) === "08:30" && sr?.at === "08:30" && f && f.hidden && f.text === "", "2. 時刻のないToDo's time kept and put in (08:30), still no words", { sr, f });
  ok(!p.errs.length, "no page errors", p.errs);
  // ---- the notifications not set up here: what to do taken out too (2026-12-19), the foot hidden
  const q = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await q.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(q, {}, "todo"); await q.waitForTimeout(600);
  await q.click("#todoSettings"); await q.waitForTimeout(900);
  const g = await foot(q);
  ok(g && g.hidden && g.text === "", "3. not set up here: no words either (what to do taken out, 2026-12-19), the foot hidden", g);
  ok(!q.errs.length, "no page errors (not set up)", q.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
