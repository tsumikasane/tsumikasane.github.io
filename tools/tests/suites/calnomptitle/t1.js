// カレンダー: the words 「月を選ぶ」 in the middle of the month picker's bar taken out at the user's call (2026-12-03:
// 「カレンダーの月を選ぶの「月を選ぶ」の文言を削除して」: the words alone; the picker and what it does stay). The picker, from
// 月 and from 週, with the wheels turned and opened by keys: キャンセル and 完了 alone on its bar, nothing between them and
// 「月を選ぶ」 nowhere on the sheet; キャンセル on the left and 完了 on the right on one line, the bar and the wheels where
// they were, the wheels whole on screen. A screen reader still names the sheet 月を選ぶ. 完了 goes to the month in the band,
// キャンセル and Esc leave it as it was. The sheets opened after it keep their words on the bar (a day's plans, the
// calendar's settings, ルーティーン's 日付を選ぶ). The plans as they were; 320 wide, no sideways scroll; no page errors;
// the real notification server never asked. (キャンセル, on the bar's left: taken out at the user's call too, 2026-12-09,
// calnompcancel: 完了 alone on the bar since, the picker put away without it by a tap above it or Esc)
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
  routines: [{ id: "r1", name: "ストレッチ", createdAt: T0 }],
};
const evs = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "events") || "[]"), P);
// the sheet's bar as it shows: the words on it, where its buttons sit, the title's own words and its name for screen readers
const bar = (p) => p.evaluate(() => {
  const sheet = document.getElementById("daySheet"), head = document.getElementById("sheetHead"), t = document.getElementById("sheetTitle");
  const shown = [...head.children].filter((x) => !x.hidden && x.getClientRects().length && x.textContent.trim());
  const r = (x) => x.getBoundingClientRect(), hr = r(head), sr = r(sheet), w = document.getElementById("mpWheels");
  const c = document.getElementById("sheetCancel"), d = document.getElementById("sheetDone");
  const mv = document.getElementById("monthView");
  return { open: sheet.open, month: !mv.hidden, words: shown.map((x) => x.textContent.trim()), title: t.textContent, label: t.getAttribute("aria-label"),
    said: /月を選ぶ/.test(sheet.innerText), head: Math.round(hr.height),
    sides: c.hidden && !d.hidden && hr.right - r(d).right < 40 && r(d).left > hr.left + hr.width / 2, // (完了 alone, on the right: キャンセル taken out, 2026-12-09)
    wheelsTop: Math.round(r(w).top - hr.bottom), whole: r(w).height > 100 && r(w).top >= sr.top - .5 && r(w).bottom <= Math.min(sr.bottom, innerHeight) + .5,
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth, focus: document.activeElement?.id || document.activeElement?.tagName };
});
const named = async (p, name) => p.getByRole("dialog", { name, exact: true }).count();
const bare = (a) => a.open && a.month && JSON.stringify(a.words) === '["完了"]' && a.title === "" && !a.said && a.sides;
const month = (p) => p.evaluate(() => document.getElementById("calMonthName")?.textContent || "");
const sheetOpen = (p) => p.evaluate(() => document.getElementById("daySheet").open);
const openPicker = async (p) => { await p.click("#calMonthBtn"); await wait(p, 800); return bar(p); };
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
  // 1. from 月: 完了 alone on the bar, nothing beside it; the bar and the wheels where they were
  let a = await openPicker(p);
  ok(bare(a), "1. 月: 完了 alone on the bar, on the right, nothing beside it (no 「月を選ぶ」 on the sheet)", a);
  ok(a.head >= 52 && a.head <= 64 && a.wheelsTop >= 0 && a.wheelsTop <= 24 && a.whole && !a.wide, "1. the bar as high as before, the wheels under it and whole on screen, no sideways scroll", a);
  // 2. a screen reader still names it 月を選ぶ
  ok(a.label === "月を選ぶ" && (await named(p, "月を選ぶ")) === 1, "2. a screen reader still names the sheet 月を選ぶ", { label: a.label, named: await named(p, "月を選ぶ") });
  await p.screenshot({ path: out + "/picker-393.png" });
  // 3. turned to 2027年3月: still nothing between them; 完了 goes there
  await p.click("#mpY-2027"); await wait(p, 500); await p.click("#mpM-3"); await wait(p, 600);
  a = await bar(p);
  ok(bare(a), "3. turned to 2027年3月: still 完了 alone on the bar", a);
  await p.click("#sheetDone"); await wait(p, 800);
  ok((await month(p)).includes("2027年3月") && !(await sheetOpen(p)), "3. 完了: the calendar at 2027年3月", await month(p));
  // 4. a tap above it leaves it as it was (キャンセル, which did the same: taken out, 2026-12-09)
  a = await openPicker(p);
  ok(bare(a), "4. opened again: 完了 alone on the bar", a);
  await p.click("#mpM-8"); await wait(p, 600);
  await p.mouse.click(200, 40); await wait(p, 800);
  ok((await month(p)).includes("2027年3月") && !(await sheetOpen(p)), "4. a tap above it: as it was (2027年3月)", await month(p));
  // 5. by keys: Enter on the month's name opens it, the title focused (no words, still named); Esc leaves it as it was
  await p.focus("#calMonthBtn"); await p.keyboard.press("Enter"); await wait(p, 800);
  a = await bar(p);
  ok(bare(a) && a.focus === "sheetTitle" && (await named(p, "月を選ぶ")) === 1, "5. by keys: opened with 完了 alone on the bar, the title focused, still named 月を選ぶ", a);
  await p.keyboard.press("ArrowDown"); await wait(p, 300);
  await p.keyboard.press("Escape"); await wait(p, 800);
  ok((await month(p)).includes("2027年3月") && !(await sheetOpen(p)), "5. Esc: as it was (2027年3月)", await month(p));
  // 6. back to this month by the wheels; from 週 too, 完了 alone
  await openPicker(p); await p.click("#mpY-2026"); await wait(p, 500); await p.click("#mpM-11"); await wait(p, 600);
  await p.click("#sheetDone"); await wait(p, 800);
  ok((await month(p)).includes("2026年11月"), "6. back to 2026年11月 by the wheels", await month(p));
  await p.click('#calViews button[data-view="week"]'); await wait(p, 600);
  a = await openPicker(p);
  ok(bare(a) && a.label === "月を選ぶ" && a.whole, "6. 週: 完了 alone on the bar, still named 月を選ぶ", a);
  await p.keyboard.press("Escape"); await wait(p, 800);
  await p.click('#calViews button[data-view="month"]'); await wait(p, 600);
  // 7. the sheets opened after it keep their words: a day's plans, the calendar's settings
  await p.click('#calGrid .cal-day[aria-label^="11月10日"]'); await wait(p, 800);
  a = await bar(p);
  ok(a.open && !a.month && a.title.includes("11月10日") && a.label === null && (await named(p, a.title)) === 1, "7. a day's plans after it: its date on the bar, named by it", a);
  await p.keyboard.press("Escape"); await wait(p, 800);
  await p.click("#calSettings"); await wait(p, 800);
  a = await bar(p);
  ok(a.open && a.title === "設定" && a.words.includes("設定") && a.label === null && (await named(p, "設定")) === 1, "7. the calendar's settings: 設定 on the bar, as before", a);
  await p.keyboard.press("Escape"); await wait(p, 800);
  // 8. the plans as they were
  ok(JSON.stringify(await evs(p)) === JSON.stringify(DATA.events), "8. the plans as they were", await evs(p));
  await done(p);
  // 9. ルーティーン's 日付を選ぶ keeps its words (a like sheet; kept)
  p = await device(b);
  await seed(p, DATA, "routine"); await wait(p, 900);
  await p.click("#sec-routine .datenav .dp-btn"); await wait(p, 700);
  a = await bar(p);
  ok(a.open && a.title === "日付を選ぶ" && JSON.stringify(a.words) === '["日付を選ぶ","完了"]' && a.label === null, "9. ルーティーン's 日付を選ぶ: its words on the bar (its キャンセル taken out, 2026-12-16)", a);
  await p.mouse.click(200, 40); await wait(p, 700);
  await done(p);
  // 10. 320 wide
  p = await device(b, { viewport: { width: 320, height: 640 } });
  a = await openPicker(p);
  ok(bare(a) && a.whole && !a.wide, "10. 320 wide: 完了 alone on the bar, the wheels whole, no sideways scroll", a);
  await p.screenshot({ path: out + "/picker-320.png" });
  await done(p);
  ok(!errs.length && !real.length, "11. no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `${fails} FAIL` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
