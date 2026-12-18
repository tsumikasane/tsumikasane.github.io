// カレンダー (the user's call, 2026-12-16: 「28、29、30をやって」, the pending 修正案 28–30, tools/REMOVED.md):
// ㉘ the gear's 家計簿のバイト, linked to a job with no wage: no 「時給が入っていないので、給料が 0 円になっています。」 and no
// 「時刻のないバイトの予定 ○件は、勤務になっていません。…」; its 時給 row there as before (a wage put in, saved). ㉙ a plan's 通知:
// no 「通知は最大3つまで設定可能です。」 over them, no 「終日の予定は、その日の ○:○○ を予定時間として通知します。」 under them
// (for an all-day plan too); three at most as before (a fourth: no 「通知は最大3つまでです。…」 either, 2026-12-18), 時刻で決める right under the list. ㉚ 仮の予定's days: under a day with a time,
// no 「○:○○〜○:○○の「○○」と重なっています」 nor 「ほかの予定と重なりません」 (an all-day one's 「この日の予定：…」 too, 2026-12-18);
// a plan moved in 7日 onto another: 「…に移しました」 with nothing after it. The other plans as they were; dark, 320 wide, no
// sideways scroll; no errors; the real notification server never asked. (The labels, the job and the plans here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-16";
const LABELS = [{ id: "l1", name: "遊び", color: "orange", createdAt: 1 }, { id: "l2", name: "ゼミ", color: "blue", createdAt: 2 }];
const EVENTS = [
  { id: "e1", title: "例の予定A", date: today, time: "09:00", endTime: "09:30", labelId: "l2", createdAt: 1 },
  { id: "e2", title: "例の予定B", date: today, time: "10:00", endTime: "11:00", labelId: "l2", createdAt: 2 },
  { id: "e3", title: "例の予定C", date: "2026-12-19", labelId: "l1", createdAt: 3 },
  { id: "e4", title: "例の予定E", date: "2026-12-17", time: "13:00", endTime: "14:00", ten: true, cands: [{ date: today, time: "10:30", endTime: "11:30" }, { date: "2026-12-18", time: "15:00", endTime: "16:00" }, { date: "2026-12-19" }], createdAt: 4 },
  { id: "e5", title: "例の予定D", date: "2026-12-17", time: "15:00", endTime: "16:00", createdAt: 5 },
];
const JOBS = { id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 0, fare: 0, night: true, cutoff: 0, payday: 0 }], updatedAt: T0 };
const LINK = { id: "calendar", jobLink: { by: "label", label: "l1", job: "j1", at: 1 }, updatedAt: T0 };
const GONE = /時給が入っていないので|給料が 0 円|時刻のないバイトの予定|勤務になっていません|最大3つまで設定可能|予定時間として通知|重なっています|重なりません/;
const wait = (p, ms) => p.waitForTimeout(ms);
const nos = (s) => String(s || "").replace(/\s+/g, "");
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id) || {};
const setVal = (p, id, v) => p.evaluate(({ id, v }) => { const t = document.getElementById(id); t.value = v; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); }, { id, v });
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
const openDay = async (p, md) => { await p.click(`#calGrid .cal-day[aria-label^="${md}"]`); await wait(p, 800); };
const said = (p) => p.evaluate(() => window.__said.slice());
const wide = (p) => p.evaluate(() => { const s = document.getElementById("daySheet"); return Math.max(document.documentElement.scrollWidth - innerWidth, s && s.open ? s.scrollWidth - s.clientWidth : 0); });
const alarmView = (p) => p.evaluate(() => { const v = document.getElementById("alarmView"), l = document.getElementById("alarmList");
  return { shown: !!v && !v.hidden, text: v ? v.innerText : "", lead: !!document.getElementById("alarmLead"), allDay: !!document.getElementById("alarmAllDay"),
    n: l ? l.querySelectorAll("button").length : 0, on: l ? [...l.querySelectorAll('button[aria-pressed="true"]')].map((x) => x.textContent) : [], next: l?.nextElementSibling?.id || "" }; });
async function finger(p, x, y, { hold = 0, dy = 0, steps = 6 } = {}) {
  const t = (type, pts) => p.cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts });
  await t("touchStart", [{ x, y }]);
  if (hold) await wait(p, hold);
  for (let k = 1; dy && k <= steps; k++) { await t("touchMove", [{ x, y: y + (dy * k) / steps }]); await wait(p, 25); }
  await t("touchEnd", []);
  await wait(p, 700);
}
async function device(b, settings, o = {}) {
  const p = await phone(b, at("10:30", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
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
  await seed(p, { events: EVENTS, labels: LABELS, settings }, "calendar"); await wait(p, 900);
  p.cdp = await p.context().newCDPSession(p);
  return p;
}
(async () => {
  const b = await chromium.launch();
  // ㉘ 家計簿のバイト linked to カフェ with no wage, 例の予定C (遊び) with no time
  let p = await device(b, [JOBS, LINK]);
  await p.click("#calSettings"); await wait(p, 1000);
  let box = await p.evaluate(() => document.getElementById("cjBox")?.innerText || "");
  ok(!/ラベル「遊び」の予定は、/.test(box) && !/の勤務になります。/.test(box) && !!(await p.$("#cjOff")), "㉘ 1. the box: no 「ラベル「遊び」の予定は、カフェの勤務になります。」 (taken out 2026-12-18); つなぐのをやめる kept", nos(box).slice(0, 160));
  ok(!GONE.test(box) && !(await p.$("#cjBox .cj-warn")), "㉘ 2. no 「時給が入っていないので、給料が 0 円になっています。」, no 「時刻のないバイトの予定 ○件は、…」 (taken out)", nos(box).slice(0, 240));
  ok(!!(await p.$("#cjWage")) && /時給/.test(box), "㉘ 3. its 時給 row there as before");
  await p.locator("#cjWage").scrollIntoViewIfNeeded(); await p.fill("#cjWage", "1000"); await p.locator("#cjWage").dispatchEvent("change"); await wait(p, 700);
  const job = ((await setting(p, "jobs")).items || [])[0] || {};
  ok(job.wage === 1000 && (await said(p)).some((w) => w.includes("時給を 1,000 円にしました")), "㉘ 4. a wage put in: saved, said as before", { job, said: await said(p) });
  ok((await ls(p, "events")).find((e) => e.id === "e3")?.time === undefined, "㉘ 5. 例の予定C (no time) as it was");
  await closeSheet(p);
  ok(!p.errs.length && !p.real.length, "㉘ 6. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // ㉙ 予定を追加 → 通知
  p = await device(b, [{ id: "calendar", updatedAt: T0 }]);
  await p.click("#calAdd"); await wait(p, 800);
  await p.fill("#planTitle", "例の予定F"); await setVal(p, "planDate", "2026-12-20"); await setVal(p, "planTime", "18:00"); await wait(p, 300);
  await p.click("#planAlarmBtn"); await wait(p, 800);
  let a = await alarmView(p);
  ok(a.shown && a.n >= 30 && !a.lead && !a.allDay && !GONE.test(a.text), "㉙ 7. 通知: the choices there, no 「通知は最大3つまで設定可能です。」 (taken out)", { ...a, text: nos(a.text).slice(0, 120) });
  ok(a.next === "cal15ClockBox", "㉙ 8. 時刻で決める right under the list, as before", a.next);
  for (const n of ["1時間前", "1日前", "3日前", "17時間前"]) { await p.evaluate((n) => [...document.querySelectorAll("#alarmList button")].find((x) => x.textContent === n).click(), n); await wait(p, 150); }
  a = await alarmView(p);
  ok(JSON.stringify(a.on) === JSON.stringify(["1時間前", "1日前", "3日前"]) && !(await said(p)).some((w) => w.includes("通知は最大3つまでです")), "㉙ 9. three at most as before (a fourth not taken; nothing said since 2026-12-18)", { on: a.on, said: await said(p) });
  await p.click("#sheetCancel"); await wait(p, 500);
  ok(nos(await p.evaluate(() => document.getElementById("planAlarmText").textContent)) === "1時間前、1日前、3日前", "㉙ 10. the form says them");
  // an all-day plan: nothing under the list either
  await setVal(p, "planTime", ""); await setVal(p, "planEndTime", ""); await wait(p, 300);
  await p.click("#planAlarmBtn"); await wait(p, 800);
  a = await alarmView(p);
  ok(a.shown && !a.allDay && !/終日の予定は/.test(a.text) && !GONE.test(a.text), "㉙ 11. an all-day plan's 通知: no 「終日の予定は、その日の ○:○○ を予定時間として通知します。」 (taken out)", nos(a.text).slice(-160));
  await p.click("#sheetCancel"); await wait(p, 400);
  await closeSheet(p);

  // ㉚ 仮の予定 例の予定E opened: its days
  await openDay(p, "12月17日");
  await p.locator("#calDayList .row-btn", { hasText: "例の予定E" }).first().click(); await wait(p, 900);
  const dec = await p.evaluate(() => ({ n: document.querySelectorAll(".cal-decide li").length, notes: [...document.querySelectorAll(".cal-decide .cal15-cand")].map((x) => x.innerText.trim()), text: document.querySelector(".cal-decide")?.innerText || "" }));
  ok(dec.n === 4 && JSON.stringify(dec.notes) === "[]" && !/この日の予定|ほかの予定がありません/.test(dec.text) && !GONE.test(dec.text), "㉚ 12. 仮の予定's 4 days: nothing under any (taken out; the all-day one's 「この日の予定：例の予定C」 too, 2026-12-18)", { ...dec, text: nos(dec.text) });
  await closeSheet(p);

  // ㉚ 7日: 例の予定D held and moved up two hours onto 例の予定E (仮, 13:00〜14:00)
  await p.click('#calViews button[data-view="week"]'); await wait(p, 700);
  const blk = '#tgBody .tg-ev[data-ev="e5|2026-12-17"]';
  await p.locator(blk).scrollIntoViewIfNeeded(); await wait(p, 200);
  const g = await p.locator(blk).boundingBox(), hour = await p.locator(blk).evaluate((x) => x.closest(".tg-col").getBoundingClientRect().height / 24);
  await p.evaluate(() => { window.__said = []; });
  await finger(p, g.x + g.width / 2, g.y + g.height / 2, { hold: 650, dy: -2 * hour });
  const e5 = (await ls(p, "events")).find((e) => e.id === "e5"), w = await said(p);
  ok(e5.date === "2026-12-17" && e5.time === "13:00" && e5.endTime === "14:00", "㉚ 13. moved to 13:00〜14:00 as before", e5);
  ok(w.some((x) => x.includes("「例の予定D」を12月17日（木） 13:00に移しました")) && !w.some((x) => GONE.test(x) || /移しました。/.test(x)), "㉚ 14. said 「…に移しました」, nothing after it (「…と重なっています」 taken out)", w);

  // 15. the other plans as they were
  const evs = await ls(p, "events");
  const keep = (e) => JSON.stringify([e.id, e.title, e.date, e.time, e.endTime, e.labelId || "", !!e.ten, e.cands || null]);
  ok(["e1", "e2", "e3", "e4"].every((id) => keep(evs.find((x) => x.id === id) || {}) === keep(EVENTS.find((x) => x.id === id))), "15. the other plans as they were", evs.map(keep));
  ok(!p.errs.length && !p.real.length, "15. no page errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 16. dark, 320 wide: the box and 通知, nothing of it, no sideways scroll
  const q = await device(b, [JOBS, LINK], { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  await q.click("#calSettings"); await wait(q, 1000);
  box = await q.evaluate(() => document.getElementById("cjBox")?.innerText || "");
  ok(!GONE.test(box) && !!(await q.$("#cjWage")) && (await wide(q)) <= 0, "16. dark, 320 wide: the box without the words, 時給 there; no sideways scroll", { box: nos(box).slice(0, 160), wide: await wide(q) });
  await closeSheet(q);
  await q.click("#calAdd"); await wait(q, 800);
  await q.fill("#planTitle", "例の予定G"); await q.click("#planAlarmBtn"); await wait(q, 800);
  a = await alarmView(q);
  ok(a.shown && !GONE.test(a.text) && (await wide(q)) <= 0, "16a. dark, 320 wide: 通知 without the words; no sideways scroll", { text: nos(a.text).slice(0, 120), wide: await wide(q) });
  await q.click("#sheetCancel"); await wait(q, 400); await closeSheet(q);
  ok(!q.errs.length && !q.real.length, "16b. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await q.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
