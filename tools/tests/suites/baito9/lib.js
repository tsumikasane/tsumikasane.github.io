const URL0 = process.env.URL0 || "http://localhost:8765/", P = process.env.PFX || "tsumikasane:";
const at = (hm, day = "2026-11-09") => new Date(`${day}T${hm}:00+09:00`);
// a phone, its clock fixed at when (timers still running), Japan's time
async function phone(b, when, o = {}) {
  const { menuFold, ...opts } = o;
  const c = await b.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, timezoneId: "Asia/Tokyo", locale: "ja-JP", ...opts });
  await c.clock.setFixedTime(when);
  // ToDo その9 ② puts a row menu's less used items under ほかの操作 (folded); the tests written before it see the whole
  // menu, as the app shows it once ほかの操作 is pressed. A test of the fold itself: phone(b, when, { menuFold: true })
  if (!menuFold) await c.addInitScript(() => {
    new MutationObserver(() => {
      const more = document.querySelector("#todoMenuGroup .td9-more");
      if (!more) return;
      for (let n = more.nextElementSibling; n; n = n.nextElementSibling) if (n.classList.contains("ask-btn") && !n.classList.contains("danger")) n.hidden = false;
      more.remove();
    }).observe(document, { childList: true, subtree: true });
  });
  const p = await c.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message));
  return p;
}
// stores and settings put in as they would be kept, then the app opened at a page
async function seed(p, data, hash = "home") {
  await p.goto(URL0);
  await p.evaluate(({ data, P }) => { localStorage.clear(); for (const [k, v] of Object.entries(data)) localStorage.setItem(P + k, JSON.stringify(v)); }, { data, P });
  await p.goto(URL0 + "#" + hash); await p.reload(); await p.waitForTimeout(700);
}
const T0 = Date.parse("2026-11-01T09:00:00+09:00");
// a shift opened to be changed: from 勤務カレンダー, its day pressed (the month's list of shifts under the form, where it
// was opened before, was taken out at the user's call, 2026-11-26)
async function openShift(p, id) {
  const d = await p.evaluate(({ P, id }) => (JSON.parse(localStorage.getItem(P + "shifts") || "[]").find((x) => x.id === id) || {}).date, { P, id });
  if (!(await p.$(`#bt6Cal [data-edit="${id}"]`))) { await p.click(`#bt6Cal button[data-day="${d}"]`); await p.waitForTimeout(300); }
  await p.click(`#bt6Cal [data-edit="${id}"]`); await p.waitForTimeout(500);
}
// a shift's row in 勤務カレンダー's day (its day pressed): its times, hours, 仮, メモ and pay (the month's list, with its
// words for each shift, was taken out at the user's call, 2026-11-26)
async function shiftRow(p, id) {
  const d = await p.evaluate(({ P, id }) => (JSON.parse(localStorage.getItem(P + "shifts") || "[]").find((x) => x.id === id) || {}).date, { P, id });
  if (!(await p.$(`#bt6Cal [data-edit="${id}"]`))) { await p.click(`#bt6Cal button[data-day="${d}"]`); await p.waitForTimeout(300); }
  return p.evaluate((id) => document.querySelector(`#bt6Cal li:has([data-edit="${id}"])`)?.innerText.replace(/\s+/g, " ").trim() || "", id);
}
// a shift put in as one is now (the form under the month, where shifts went in before, was taken out at the user's call,
// 2026-11-30): 勤務カレンダー's day pressed (the month shown moved to the day's), この日に勤務を入れる, the sheet シフトを追加
// filled and saved. o: { job, start, end, rest, wage, dayPay, memo, role, tent }
async function addShift(p, date, o = {}) {
  for (let i = 0; i < 24 && !(await p.$(`#bt6Cal button[data-day="${date}"]`)); i++) {
    const cur = await p.evaluate(() => document.querySelector("#bt6Cal button[data-day]")?.dataset.day.slice(0, 7) || "");
    if (!cur) break;
    await p.locator("#monthNav .navbtn", { hasText: cur < date.slice(0, 7) ? "翌月" : "前月" }).click(); await p.waitForTimeout(300);
  }
  if ((await p.getAttribute(`#bt6Cal button[data-day="${date}"]`, "aria-pressed")) !== "true") { await p.click(`#bt6Cal button[data-day="${date}"]`); await p.waitForTimeout(300); }
  await p.locator("#bt6Cal .bt6-cal-day button", { hasText: "この日に勤務を入れる" }).click(); await p.waitForTimeout(500);
  if (o.job) await p.selectOption("#reJob", o.job);
  if (o.start) await p.fill("#reStart", o.start);
  if (o.end) await p.fill("#reEnd", o.end);
  if (o.rest !== undefined) await p.fill("#reRest", String(o.rest));
  if (o.wage !== undefined) await p.fill("#reShiftWage", String(o.wage));
  if (o.dayPay !== undefined) await p.fill("#reShiftDayPay", String(o.dayPay));
  if (o.memo !== undefined) await p.fill("#reShiftMemo", o.memo);
  if (o.role !== undefined) await p.selectOption("#reShiftRole", o.role);
  if (o.tent) await p.evaluate(() => { document.getElementById("reShiftTent").checked = true; });
  await p.click("#recSave"); await p.waitForTimeout(600);
}
module.exports = { URL0, P, at, phone, seed, T0, openShift, shiftRow, addShift };
