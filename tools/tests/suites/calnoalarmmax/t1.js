// カレンダー (the user's call, 2026-12-18: 「16をお願い」, the pending 修正案 16, tools/REMOVED.md): a plan's 通知 with three
// chosen, a fourth pressed: not taken and nothing said (no 「通知は最大3つまでです。ほかの通知を外してから選んでください。」); one
// taken off, another then taken as before; the form and the saved plan with the three. The same in an open plan's 予定を編集.
// 時刻で決める's own 「時刻で決める通知は3つまでです。…」 kept (not asked for). Dark, 320 wide: the same, no sideways scroll; no
// errors; the real notification server never asked. (The plans here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-18";
const EVENTS = [{ id: "e1", title: "例の予定B", date: "2026-12-21", time: "10:00", endTime: "11:00", alarms: [60, 1440, 4320], createdAt: 1 }];
const GONE = /最大3つ|ほかの通知を外して/;
const wait = (p, ms) => p.waitForTimeout(ms);
const nos = (s) => String(s || "").replace(/\s+/g, "");
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const said = (p) => p.evaluate(() => window.__said.slice());
const unsay = (p) => p.evaluate(() => { window.__said.length = 0; });
const setVal = (p, id, v) => p.evaluate(({ id, v }) => { const t = document.getElementById(id); t.value = v; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); }, { id, v });
const pick = (p, n) => p.evaluate((n) => [...document.querySelectorAll("#alarmList button[data-min]")].find((x) => x.textContent.trim() === n).click(), n);
const on = (p) => p.evaluate(() => [...document.querySelectorAll('#alarmList button[aria-pressed="true"]')].map((x) => x.textContent.trim()));
const toast = (p) => p.evaluate(() => [...document.querySelectorAll(".toast")].filter((t) => t.classList.contains("show") && t.getClientRects().length).map((t) => t.textContent.trim()).join(" "));
const wide = (p) => p.evaluate(() => { const s = document.getElementById("daySheet"); return Math.max(document.documentElement.scrollWidth - innerWidth, s && s.open ? s.scrollWidth - s.clientWidth : 0); });
async function device(b, o = {}) {
  const p = await phone(b, at("10:30", today), { deviceScaleFactor: 1, ...o });
  p.real = []; p.errs = p.errs || [];
  await p.context().addInitScript(() => {
    window.__pushServer = "https://push.example.test";
    window.__said = [];
    addEventListener("DOMContentLoaded", () => {
      for (const id of ["status", "sheetStatus"]) {
        const t = document.getElementById(id);
        if (t) new MutationObserver(() => { const w = t.textContent.trim(); if (w) window.__said.push(w); }).observe(t, { childList: true, characterData: true, subtree: true });
      }
    });
  });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, settings: [{ id: "calendar", updatedAt: T0 }] }, "calendar"); await wait(p, 900);
  return p;
}
async function newPlan(p) {
  await p.click("#calAdd"); await wait(p, 800);
  await p.fill("#planTitle", "例の予定A"); await setVal(p, "planDate", "2026-12-20"); await setVal(p, "planTime", "18:00"); await setVal(p, "planEndTime", "19:00"); await wait(p, 300);
  await p.click("#planAlarmBtn"); await wait(p, 800);
}
(async () => {
  const b = await chromium.launch();
  let p = await device(b);
  // a new plan: three, then a fourth
  await newPlan(p);
  for (const n of ["1時間前", "1日前", "3日前"]) { await pick(p, n); await wait(p, 150); }
  ok(JSON.stringify(await on(p)) === JSON.stringify(["1時間前", "1日前", "3日前"]), "1. three chosen, as before", await on(p));
  const dim = await p.evaluate(() => [...document.querySelectorAll("#alarmList button[data-min]")].filter((x) => x.classList.contains("dim")).length);
  ok(dim > 20, "2. the rest dimmed, as before", dim);
  await unsay(p);
  await pick(p, "17時間前"); await wait(p, 500);
  let s = await said(p), t = await toast(p);
  ok(JSON.stringify(await on(p)) === JSON.stringify(["1時間前", "1日前", "3日前"]), "3. a fourth pressed: not taken (three at most as before)", await on(p));
  ok(!s.some((w) => GONE.test(w)) && !GONE.test(t) && !GONE.test(await p.evaluate(() => document.body.innerText)), "4. nothing said: no 「通知は最大3つまでです。ほかの通知を外してから選んでください。」 (taken out)", { s, t });
  ok(!(await wide(p)), "5. no sideways scroll");
  await pick(p, "1日前"); await wait(p, 200); await pick(p, "17時間前"); await wait(p, 200);
  ok(JSON.stringify(await on(p)) === JSON.stringify(["1時間前", "17時間前", "3日前"]), "6. one taken off, another then taken, as before", await on(p));
  // 時刻で決める: its own 「…3つまでです。」 kept
  const clock = await p.evaluate(() => { const b = document.getElementById("cal15ClockBox"); return !!b && !b.hidden; });
  if (clock) {
    await unsay(p);
    for (const [d, h] of [["0", "08:00"], ["1", "21:00"], ["2", "21:00"], ["3", "21:00"]]) { await p.selectOption("#cal15ClockDay", d); await p.fill("#cal15ClockAt", h); await p.click("#cal15ClockAdd"); await wait(p, 250); }
    s = await said(p);
    const n = await p.evaluate(() => document.querySelectorAll(".cal15-clock-list li").length);
    ok(n === 3 && s.some((w) => w.includes("時刻で決める通知は3つまでです")), "7. 時刻で決める: three at most, its 「時刻で決める通知は3つまでです。…」 kept (not asked for)", { n, s });
    for (let i = 0; i < 3; i++) { await p.click(".cal15-clock-list li .link-btn"); await wait(p, 200); }
  } else ok(false, "7. 時刻で決める there", clock);
  await p.click("#sheetCancel"); await wait(p, 500);
  ok(nos(await p.evaluate(() => document.getElementById("planAlarmText").textContent)) === "1時間前、17時間前、3日前", "8. the form says the three, as before", await p.evaluate(() => document.getElementById("planAlarmText").textContent));
  await p.click("#planSave"); await wait(p, 900);
  const ev = (await ls(p, "events")).find((e) => e.title === "例の予定A");
  ok(ev && JSON.stringify(ev.alarms) === "[60,1020,4320]", "9. saved with the three, as before", ev && ev.alarms);
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 600); }
  // a plan there before: 予定を編集's 通知, the same
  await p.click('#calGrid .cal-day[aria-label^="12月21日"]'); await wait(p, 800);
  await p.locator("#calDayList .row-btn", { hasText: "例の予定B" }).first().click(); await wait(p, 900);
  await p.click("#edAlarmBtn"); await wait(p, 800);
  ok(JSON.stringify(await on(p)) === JSON.stringify(["1時間前", "1日前", "3日前"]), "10. 予定を編集: its three chosen", await on(p));
  await unsay(p);
  await pick(p, "2日前"); await wait(p, 500);
  s = await said(p); t = await toast(p);
  ok(JSON.stringify(await on(p)) === JSON.stringify(["1時間前", "1日前", "3日前"]) && !s.some((w) => GONE.test(w)) && !GONE.test(t), "11. 予定を編集: a fourth not taken, nothing said", { on: await on(p), s, t });
  ok(p.errs.length === 0, "12. no errors", p.errs);
  ok(p.real.length === 0, "13. the real notification server never asked", p.real);
  await p.context().close();
  // dark, 320 wide
  p = await device(b, { colorScheme: "dark", viewport: { width: 320, height: 640 } });
  await newPlan(p);
  for (const n of ["1時間前", "1日前", "3日前"]) { await pick(p, n); await wait(p, 150); }
  await unsay(p);
  await pick(p, "17時間前"); await wait(p, 500);
  s = await said(p); t = await toast(p);
  ok(JSON.stringify(await on(p)) === JSON.stringify(["1時間前", "1日前", "3日前"]) && !s.some((w) => GONE.test(w)) && !GONE.test(t), "14. dark, 320 wide: a fourth not taken, nothing said", { on: await on(p), s, t });
  ok(!(await wide(p)), "15. dark, 320 wide: no sideways scroll");
  ok(p.errs.length === 0 && p.real.length === 0, "16. dark: no errors, the real server never asked", { e: p.errs, r: p.real });
  await p.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
