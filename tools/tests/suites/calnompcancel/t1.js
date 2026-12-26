// カレンダー: the month picker's キャンセル (on its bar's left: put it away, the calendar as it was) taken out at the user's
// call (2026-12-09: 「この画面の「キャンセル」ボタンを削除して」, the screen sent being the month picker: the year and the month on
// wheels, from the month's name). The picker, from 月 and from 週, as it opens, with the wheels turned and opened by keys:
// 完了 alone on its bar, on the right as before, no キャンセル anywhere on the sheet; the bar as high as before, the wheels
// where they were and whole on screen; a screen reader still names it 月を選ぶ. Put away without 完了 (pulled down by its
// bar, a tap above it, Esc): the calendar as it was; 完了: the month in the band, as before. A new plan keeps its キャンセル (ルーティーン's 日付を選ぶ, a like
// sheet, kept its too, till it was taken out at the user's call, 2026-12-16). The plans as they were; dark, 320 wide, no sideways scroll; no page errors;
// the real notification server never asked. (The plans here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-09";
const DATA = {
  events: [
    { id: "e1", title: "歯医者", date: "2026-12-15", time: "10:00", endTime: "11:00", createdAt: T0 },
    { id: "e2", title: "英会話", date: "2027-03-12", time: "19:00", endTime: "20:00", createdAt: T0 },
  ],
  routines: [{ id: "r1", name: "ストレッチ", createdAt: T0 }],
};
const evs = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "events") || "[]"), P);
// the sheet's bar as it shows: the words on it, where 完了 sits, any キャンセル on the sheet, the wheels under it
const bar = (p) => p.evaluate(() => {
  const sheet = document.getElementById("daySheet"), head = document.getElementById("sheetHead"), t = document.getElementById("sheetTitle");
  const shown = (x) => !!x && !x.hidden && x.getClientRects().length > 0 && getComputedStyle(x).visibility !== "hidden";
  const r = (x) => x.getBoundingClientRect(), hr = r(head), sr = r(sheet), w = document.getElementById("mpWheels"), d = document.getElementById("sheetDone");
  return { open: sheet.open, month: !document.getElementById("monthView").hidden,
    words: [...head.children].filter((x) => shown(x) && x.textContent.trim()).map((x) => x.textContent.trim()), title: t.textContent, label: t.getAttribute("aria-label"),
    cancel: [...sheet.querySelectorAll("button")].filter((x) => shown(x) && /キャンセル/.test(x.textContent)).length, said: /キャンセル/.test(sheet.innerText),
    right: shown(d) && hr.right - r(d).right < 40 && r(d).left > hr.left + hr.width / 2,
    head: Math.round(hr.height), wheelsTop: Math.round(r(w).top - hr.bottom),
    whole: r(w).height > 100 && r(w).top >= sr.top - .5 && r(w).bottom <= Math.min(sr.bottom, innerHeight) + .5,
    band: [...w.querySelectorAll(".wheel-col")].map((c) => c.querySelector(".wheel-item.on")?.textContent),
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth,
    focus: document.activeElement?.id || document.activeElement?.tagName };
});
const bare = (a) => a.open && a.month && JSON.stringify(a.words) === '["完了"]' && a.title === "" && !a.cancel && !a.said && a.right;
const named = async (p, name) => p.getByRole("dialog", { name, exact: true }).count();
const month = (p) => p.evaluate(() => document.getElementById("calMonthName")?.textContent || "");
const sheetOpen = (p) => p.evaluate(() => document.getElementById("daySheet").open);
const weekDays = (p) => p.evaluate(() => [...document.querySelectorAll("#tgBody .tg-col")].map((c) => c.dataset.day));
const openPicker = async (p) => { await p.click("#calMonthBtn"); await wait(p, 800); return bar(p); };
const turn = async (p, y, m) => { await p.click(`#mpYM-${y}-${String(m).padStart(2, "0")}`); await wait(p, 600); }; // (年月 on one wheel since 2026-12-27, 案B)
// pulled down by its bar (where no button is), as a finger does on iPhone
const pullDown = async (p) => {
  const h = await p.locator("#sheetHead").boundingBox();
  const x = h.x + h.width / 2, y = h.y + 8;
  await p.mouse.move(x, y); await p.mouse.down();
  for (let i = 1; i <= 10; i++) { await p.mouse.move(x, y + i * 40); await wait(p, 16); }
  await p.mouse.up(); await wait(p, 900);
};
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (x) => x.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => { p.real.push(x.request().url()); return x.abort(); });
  await seed(p, DATA, "calendar"); await wait(p, 600);
  return p;
}
const errs = [], real = [];
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
(async () => {
  const b = await chromium.launch();
  try {
    let p = await device(b);
    // 1. from 月 (2026年12月): 完了 alone on the bar, on the right; no キャンセル on the sheet; the bar and the wheels as before
    let a = await openPicker(p);
    ok(bare(a) && JSON.stringify(a.band) === '["2026年12月"]', "1. 月: 完了 alone on the bar, on the right, no キャンセル on the sheet; the wheels at 2026年12月", a);
    ok(a.head >= 52 && a.head <= 64 && a.wheelsTop >= 0 && a.wheelsTop <= 24 && a.whole && !a.wide, "1. the bar as high as before, the wheels under it and whole on screen, no sideways scroll", a);
    ok(a.label === "月を選ぶ" && (await named(p, "月を選ぶ")) === 1, "1. a screen reader still names the sheet 月を選ぶ", { label: a.label, named: await named(p, "月を選ぶ") });
    // 2. turned to 2027年3月: still no キャンセル; pulled down by its bar: put away, the calendar as it was
    await turn(p, 2027, 3);
    a = await bar(p);
    ok(bare(a) && JSON.stringify(a.band) === '["2027年3月"]', "2. turned to 2027年3月: still 完了 alone on the bar", a);
    await pullDown(p);
    ok(!(await sheetOpen(p)) && (await month(p)).includes("2026年12月"), "2. pulled down by its bar: put away, as it was (2026年12月)", await month(p));
    // 3. a tap above it: put away, as it was
    await openPicker(p); await turn(p, 2027, 3);
    await p.mouse.click(200, 40); await wait(p, 900);
    ok(!(await sheetOpen(p)) && (await month(p)).includes("2026年12月"), "3. a tap above it: put away, as it was (2026年12月)", await month(p));
    // 4. by keys: Enter on the month's name opens it, the title focused, 完了 the next; Esc: as it was, back on the month's name
    await p.focus("#calMonthBtn"); await p.keyboard.press("Enter"); await wait(p, 800);
    a = await bar(p);
    ok(bare(a) && a.focus === "sheetTitle", "4. by keys: 完了 alone on the bar, the title focused", a);
    await p.keyboard.press("Tab"); await wait(p, 200);
    ok((await bar(p)).focus === "sheetDone", "4. Tab: 完了 next", (await bar(p)).focus);
    await p.keyboard.press("Escape"); await wait(p, 900);
    a = await bar(p);
    ok(!a.open && (await month(p)).includes("2026年12月") && a.focus === "calMonthBtn", "4. Esc: as it was (2026年12月), back on the month's name", { month: await month(p), focus: a.focus });
    // 5. 完了 still goes to the month in the band; back to this month by the wheels
    await openPicker(p); await turn(p, 2027, 3);
    await p.click("#sheetDone"); await wait(p, 800);
    ok(!(await sheetOpen(p)) && (await month(p)).includes("2027年3月"), "5. 完了: the calendar at 2027年3月", await month(p));
    await openPicker(p); await turn(p, 2026, 12);
    await p.click("#sheetDone"); await wait(p, 800);
    ok((await month(p)).includes("2026年12月"), "5. back to 2026年12月 by the wheels and 完了", await month(p));
    // 6. from 週: 完了 alone too; Esc: as it was; 完了 on 2027年3月: its 1st
    await p.click('#calViews button[data-view="week"]'); await wait(p, 700);
    const was = await weekDays(p);
    a = await openPicker(p);
    ok(bare(a) && a.whole && a.label === "月を選ぶ", "6. 週: 完了 alone on the bar, no キャンセル on the sheet", a);
    await turn(p, 2027, 3);
    await p.keyboard.press("Escape"); await wait(p, 900);
    ok(!(await sheetOpen(p)) && JSON.stringify(await weekDays(p)) === JSON.stringify(was) && was.includes(today), "6. 週: Esc, as it was (this week)", { was, now: await weekDays(p) });
    await openPicker(p); await turn(p, 2027, 3);
    await p.click("#sheetDone"); await wait(p, 800);
    ok((await weekDays(p)).includes("2027-03-01"), "6. 週: 完了 on 2027年3月, its 1st", await weekDays(p));
    await p.click('#calViews button[data-view="month"]'); await wait(p, 700);
    // 7. a new plan keeps キャンセル and 追加 on its bar; キャンセル drops it
    await p.click("#calAdd"); await wait(p, 900);
    a = await bar(p);
    ok(a.open && !a.month && a.words[0] === "キャンセル" && a.words.includes("追加"), "7. a new plan: キャンセル and 追加 on its bar, as before", a.words);
    await p.click("#sheetCancel"); await wait(p, 900);
    ok(!(await sheetOpen(p)), "7. its キャンセル: put away");
    // 8. the plans as they were
    ok(JSON.stringify(await evs(p)) === JSON.stringify(DATA.events), "8. the plans as they were", await evs(p));
    await done(p);
    // 9. ルーティーン's 日付を選ぶ (a like sheet): its キャンセル taken out too (the user's call, 2026-12-16, tools/REMOVED.md;
    // dpnocancel): 日付を選ぶ and 完了 on its bar; a tap above it puts it away
    p = await device(b);
    await seed(p, DATA, "routine"); await wait(p, 900);
    await p.click("#sec-routine .datenav .dp-btn"); await wait(p, 800);
    a = await bar(p);
    ok(a.open && !a.month && JSON.stringify(a.words) === '["日付を選ぶ","完了"]', "9. ルーティーン's 日付を選ぶ: 日付を選ぶ and 完了 on its bar (キャンセル taken out too, 2026-12-16)", a.words);
    await p.mouse.click(200, 40); await wait(p, 900);
    ok(!(await sheetOpen(p)), "9. a tap above it: put away");
    await done(p);
    // 10. dark, 320 wide: the same; no sideways scroll
    p = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
    a = await openPicker(p);
    ok(bare(a) && a.whole && !a.wide && a.head >= 52 && a.head <= 64, "10. dark, 320 wide: 完了 alone on the bar, the wheels whole, no sideways scroll", a);
    await p.keyboard.press("Escape"); await wait(p, 900);
    ok(!(await sheetOpen(p)) && (await month(p)).includes("2026年12月"), "10. dark, 320 wide: Esc, as it was", await month(p));
    await done(p);
    ok(!errs.length && !real.length, "11. no page errors, the real notification server never asked", { errs, real });
  } catch (e) {
    console.log("FAIL Error " + (e && e.message ? e.message : e));
    fails++;
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
