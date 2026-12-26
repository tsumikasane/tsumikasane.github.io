// カレンダー: the month picker's 「今月に戻る」 (under the wheels: back to this month, today in 週, at a press) taken out at
// the user's call (2026-12-03: 「カレンダーの月を選択する画面の「今月に戻る」機能を削除して」). The picker, from the month's
// name in 月 and in 週, as it opens and with the wheels turned: its bar as before (キャンセル and 完了; 「月を選ぶ」 between them: taken out too, 2026-12-03), the year and
// the month on their wheel (年月 on one since 2026-12-27, 案B; one each before) and nothing under it (no button, no card, no words of 今月に戻る), the wheels whole on
// screen; 完了 still goes to the month in the band (in 週, today when it is this month), キャンセル leaves it as it was, and
// back to this month by the wheels; the calendar's tab pressed again still comes back to today (kept). The plans as they
// were; 320 wide, no sideways scroll; no page errors; the real notification server never asked. (キャンセル, on the bar's
// left: taken out at the user's call too, 2026-12-09, calnompcancel: 完了 alone on the bar since, the picker put away
// without it by a tap above it)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DATA = {
  events: [
    { id: "e1", title: "ゼミ", date: "2026-11-10", time: "10:00", endTime: "11:30", createdAt: T0 },
    { id: "e2", title: "旅行", date: "2027-03-12", createdAt: T0 },
  ],
};
const evs = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "events") || "[]"), P);
const look = (p) => p.evaluate(() => {
  const v = document.getElementById("monthView"), sheet = document.getElementById("daySheet"), w = document.getElementById("mpWheels");
  const kids = [...v.children].filter((x) => !x.hidden && x.getBoundingClientRect().height);
  const shown = (id) => { const x = document.getElementById(id); return x && !x.hidden && x.getClientRects().length ? x.textContent.trim() : null; };
  const wr = w.getBoundingClientRect(), sr = sheet.getBoundingClientRect();
  return { open: sheet.open && !v.hidden, title: document.getElementById("sheetTitle").textContent, cancel: shown("sheetCancel"), done: shown("sheetDone"),
    order: kids.map((x) => x.id || x.className), btn: !!document.getElementById("mpToday"), said: /今月に戻る|今月へ/.test(sheet.innerText),
    cols: w.querySelectorAll(".wheel-col").length, band: [...w.querySelectorAll(".wheel-col")].map((c) => c.querySelector(".wheel-item.on")?.textContent),
    whole: wr.height > 100 && wr.top >= sr.top - .5 && wr.bottom <= Math.min(sr.bottom, innerHeight) + .5,
    wide: document.documentElement.scrollWidth > innerWidth || v.scrollWidth > v.clientWidth };
});
const bare = (a) => a.open && JSON.stringify(a.order) === JSON.stringify(["mpWheels"]) && !a.btn && !a.said;
const month = (p) => p.evaluate(() => document.getElementById("calMonthName")?.textContent || "");
const sheetOpen = (p) => p.evaluate(() => document.getElementById("daySheet").open);
const weekDays = (p) => p.evaluate(() => [...document.querySelectorAll("#tgBody .tg-col")].map((c) => c.dataset.day));
const openPicker = async (p) => { await p.click("#calMonthBtn"); await wait(p, 800); return look(p); };
const turn = async (p, y, m) => { await p.click(`#mpYM-${y}-${String(m).padStart(2, "0")}`); await wait(p, 600); }; // (年月 on one wheel since 2026-12-27, 案B)
async function device(b, o = {}) {
  const p = await phone(b, at("10:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => { p.real.push(x.request().url()); return x.abort(); });
  await seed(p, DATA, "calendar"); await wait(p, 600);
  return p;
}
const errs = [], real = [];
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
(async () => {
  const b = await chromium.launch();
  let p = await device(b);
  // 1. from 月 (2026年11月): the bar as before, the wheel at 2026年11月, nothing under them
  let a = await openPicker(p);
  ok(a.open && a.title === "" && a.cancel === null && a.done === "完了" && a.cols === 1 && JSON.stringify(a.band) === '["2026年11月"]', "1. the picker: 完了 alone on its bar (キャンセル: taken out, 2026-12-09; 「月を選ぶ」: taken out too, 2026-12-03), the wheels at 2026年11月", a);
  ok(bare(a), "1. under the wheels: nothing (no 今月に戻る, no card, no words of it)", { order: a.order, btn: a.btn, said: a.said });
  ok(a.whole && !a.wide, "1. the wheels whole on screen, no sideways scroll", a);
  await p.screenshot({ path: out + "/picker-393.png" });
  // 2. turned to 2027年3月: still nothing under them; 完了 goes there
  await turn(p, 2027, 3);
  a = await look(p);
  ok(bare(a) && JSON.stringify(a.band) === '["2027年3月"]', "2. turned to 2027年3月: still nothing under the wheels", a);
  await p.click("#sheetDone"); await wait(p, 800);
  ok((await month(p)).includes("2027年3月") && !(await sheetOpen(p)), "2. 完了: the calendar at 2027年3月", await month(p));
  // 3. a tap above it leaves it as it was (キャンセル, which did the same: taken out, 2026-12-09)
  a = await openPicker(p);
  ok(bare(a) && JSON.stringify(a.band) === '["2027年3月"]', "3. opened again at 2027年3月, nothing under the wheels", a);
  await p.click("#mpYM-2027-08"); await wait(p, 600);
  await p.mouse.click(200, 40); await wait(p, 800);
  ok((await month(p)).includes("2027年3月") && !(await sheetOpen(p)), "3. a tap above it: as it was (2027年3月)", await month(p));
  // 4. back to this month by the wheels
  await openPicker(p); await turn(p, 2026, 11);
  await p.click("#sheetDone"); await wait(p, 800);
  ok((await month(p)).includes("2026年11月") && !(await sheetOpen(p)), "4. back to 2026年11月 by the wheels (2026年, 11月, 完了)", await month(p));
  // 5. from 週: nothing under the wheels either; 完了 on 12月 goes to its 1st, on this month to today
  await p.click('#calViews button[data-view="week"]'); await wait(p, 600);
  a = await openPicker(p);
  ok(bare(a) && a.whole, "5. 週: the picker with nothing under the wheels", a);
  await p.click("#mpYM-2026-12"); await wait(p, 600);
  await p.click("#sheetDone"); await wait(p, 800);
  ok((await weekDays(p)).includes("2026-12-01") && (await month(p)).includes("12月"), "5. 週: 完了 on 12月, its 1st", { days: await weekDays(p), month: await month(p) });
  await openPicker(p); await p.click("#mpYM-2026-11"); await wait(p, 600);
  await p.click("#sheetDone"); await wait(p, 800);
  ok((await weekDays(p)).includes("2026-11-09"), "5. 週: 完了 on this month, today (11/9) on show", await weekDays(p));
  // 6. the calendar's tab pressed again: back to today (kept)
  await openPicker(p); await turn(p, 2027, 3);
  await p.click("#sheetDone"); await wait(p, 800);
  ok(!(await weekDays(p)).includes("2026-11-09"), "6. (gone to 2027年3月)", await weekDays(p));
  await p.click('#menu button[data-tab="calendar"]'); await wait(p, 800);
  ok((await weekDays(p)).includes("2026-11-09") && (await month(p)).includes("2026年11月"), "6. the calendar's tab pressed again: back to today", { days: await weekDays(p), month: await month(p) });
  // 7. the plans as they were
  ok(JSON.stringify(await evs(p)) === JSON.stringify(DATA.events), "7. the plans as they were", await evs(p));
  await done(p);
  // 8. 320 wide
  p = await device(b, { viewport: { width: 320, height: 640 } });
  a = await openPicker(p);
  ok(bare(a) && a.whole && !a.wide, "8. 320 wide: nothing under the wheels, the wheels whole, no sideways scroll", a);
  await p.screenshot({ path: out + "/picker-320.png" });
  await done(p);
  ok(!errs.length && !real.length, "9. no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `${fails} FAIL` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
