// カレンダー (the user's call, 2026-11-30): under カウントダウンのお知らせ in the gear, 「カウントダウンにした予定（カレンダーの
// 下の「月・週」の右に「あと何日」が出る予定）を、30日前・7日前・3日前の20:00に通知で届けます。」 taken out. On (this device
// getting them) and off: not there, the foot hidden; the switch, 時刻 and いつ kept, and the notification itself (「旅行」まで、
// あと30日 among those to come); with the notifications not set up, what to do kept (till 2026-12-19, 「116,117をお願い」: now
// the foot hidden then too); ゴミの日 still after it. The
// notification server here one of the test's own; no errors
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
const DATA = { events: [{ id: "e1", title: "旅行", date: "2026-12-31", count: true, createdAt: 1 }], settings: [{ id: "calendar", count12: { on: true, at: "20:00", days: [30, 7, 3] }, updatedAt: 1 }] };
const GONE = /カウントダウンにした予定（カレンダーの下|に通知で届けます/;
const foot = (p) => p.evaluate(() => { const f = document.getElementById("cal12CountFoot"); return f ? { hidden: f.hidden, text: f.textContent } : null; });
(async () => {
  const b = await chromium.launch();
  // ---- this device getting them (the server one of the test's own)
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} });
  await p.context().route("https://push.example.test/**", (r) => { const q = r.request(); if (q.method() === "PUT") put.push({ path: new URL(q.url()).pathname, body: q.postData() }); return r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => r.abort());
  await seed(p, DATA, "calendar");
  // (this device's notifications on: put in once the page has looked for them, as recremind and sync1 do)
  await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await p.click("#calSettings"); await p.waitForTimeout(900);
  // (the part drawn again, this device's notifications on: its 時刻 put in as it was)
  await p.evaluate(() => { const t = document.getElementById("cal12CountAt"); t.value = "20:00"; t.dispatchEvent(new Event("change", { bubbles: true })); }); await p.waitForTimeout(500);
  let f = await foot(p);
  const body = await p.evaluate(() => document.body.innerText);
  ok(f && f.hidden && f.text === "" && !GONE.test(body), "1. on, this device getting them: no 「カウントダウンにした予定（…）を、30日前・7日前・3日前の20:00に通知で届けます。」, the foot hidden", f);
  const kept = await p.evaluate(() => ({ on: document.getElementById("cal12CountOn")?.checked, at: document.getElementById("cal12CountAt")?.value, days: [...document.querySelectorAll("#cal12CountDays button")].map((x) => x.textContent + (x.getAttribute("aria-pressed") === "true" ? "*" : "")) }));
  ok(kept.on === true && kept.at === "20:00" && kept.days.join() === "30日前*,7日前*,3日前*,前の日", "2. the switch, 時刻 (20:00) and いつ (30日前・7日前・3日前) kept", kept);
  const up = said(await upload(p));
  ok(/「旅行」まで、あと30日/.test(up), "3. the notification itself still sent to the notification server (「旅行」まで、あと30日)", up.slice(0, 200));
  ok(await p.evaluate(() => [...document.querySelectorAll("h3.group-head")].some((h) => h.textContent === "ゴミの日")), "4. ゴミの日 still after it");
  await p.locator("#cal12CountForm").scrollIntoViewIfNeeded().catch(() => {});
  await p.screenshot({ path: out + "/calcountnote.png" });
  await p.click("#cal12CountOn"); await p.waitForTimeout(500);
  f = await foot(p);
  ok(f && f.hidden && f.text === "" && !GONE.test(await p.evaluate(() => document.body.innerText)), "5. off: not there either, the foot hidden", f);
  ok(!p.errs.length, "no page errors", p.errs);
  // ---- the notifications not set up here: what to do taken out too (2026-12-19), the foot hidden
  const q = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await q.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => r.abort());
  await seed(q, DATA, "calendar"); await q.waitForTimeout(600);
  await q.click("#calSettings"); await q.waitForTimeout(900);
  const g = await foot(q);
  ok(g && g.hidden && g.text === "" && !(await q.evaluate(() => document.body.innerText)).includes("通知を受け取るには、この端末で通知をオンにしてください。"), "6. not set up here: no 「通知を受け取るには、…」 either (taken out, 2026-12-19), the foot hidden", g);
  ok(!q.errs.length, "no page errors (not set up)", q.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
