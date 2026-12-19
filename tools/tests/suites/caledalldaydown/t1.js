// カレンダー (the user's call, 2026-12-14: 「「終日予定」を「終了」と「仮の予定」の間に移して」): in 予定を編集, 終日予定
// the last row of 開始 and 終了, under 終了 (and 終了's month or wheels when open), over 仮の予定; over 開始 till then. The
// lines between the rows as before (none over 開始, the first now). Tab: 終了 → 終日予定 → 仮の予定. On: no times, still
// under 終了, with だいたいの時間 (a one-day all-day plan's, as before) right under it; off: the times back. 保存 with it on: an all-day plan. An all-day plan opened: 終日予定 on, the same rows.
// Opened again after a reload: the same. 予定を追加 as it was (終日予定 under 終了, over 場所). Dark, 320 wide, on one line,
// no sideways scroll; no errors; the real notification server never asked. (The plans here are made up; no labels)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-14";
const EVENTS = [
  { id: "e1", title: "例の予定A", date: "2026-12-16", time: "14:00", endTime: "15:00", memo: "例のメモ", createdAt: 1 },
  { id: "e2", title: "例の予定B", date: "2026-12-17", createdAt: 2 },
];
// 予定を編集, top to bottom (the form's rows, as before)
// (in 予定を追加's order since the user's call, 2026-12-19, 「136,137,139をお願い」: 仮の予定, 繰り返し, 通知, ラベル,
// カウントダウン, the アイコン, 場所 and メモ till then)
const ED = ["edTitle", "edWhen", "edPlace", "edMemoBtn", "edLabels", "edRepeat", "edAlarmBtn", "アイコン", "edTen", "edCount"];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
// a form's rows as they show, top to bottom (as in calalldaydown); a sideways scroll
const look = (p, form) => p.evaluate((form) => {
  const shown = (x) => x.getClientRects().length > 0;
  const flat = (x) => [...x.children].flatMap((c) => (getComputedStyle(c).display === "contents" ? flat(c) : [c]));
  const name = (x) => (x.classList.contains("cal7-marks-row") ? "アイコン" : x.id || x.querySelector("input, select, button")?.id || x.textContent.trim());
  const rows = [];
  for (const x of flat(document.getElementById(form)).filter(shown)) {
    const r = x.getBoundingClientRect(), last = rows[rows.length - 1];
    if (last && (r.top < last.bottom - 1 || last.label)) Object.assign(last, { k: name(x), top: Math.min(last.top, r.top), bottom: Math.max(last.bottom, r.bottom), label: false });
    else rows.push({ k: name(x), top: r.top, bottom: r.bottom, label: x.classList.contains("flabel") });
  }
  const sheet = document.getElementById("daySheet");
  return { order: rows.map((r) => r.k), wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
}, form);
// the rows of 開始, 終了 and 終日予定 as they show (an open month or wheels as 月 or 時刻), top to bottom: the words, the line
// over each, the times' capsules shown, 終日予定 on one line and the last; then what shows next in the form (仮の予定's
// words, or 場所) and how far 終日予定's row is over it
const when = (p, f, form) => p.evaluate(({ f, form }) => {
  const box = document.getElementById(f + "When"), shown = (x) => x.getClientRects().length > 0;
  const rows = [...box.children].filter(shown).map((x) => {
    const r = x.getBoundingClientRect();
    const k = x.classList.contains("when-pick") ? (x.querySelector(".mc-grid") ? "月" : "時刻") : x.firstElementChild.textContent;
    return { k, top: Math.round(r.top), bottom: Math.round(r.bottom), line: getComputedStyle(x).borderTopStyle !== "none", h: Math.round(r.height) };
  });
  const flat = (x) => [...x.children].flatMap((c) => (getComputedStyle(c).display === "contents" ? flat(c) : [c]));
  const all = flat(document.getElementById(form)), i = all.indexOf(box), next = all.slice(i + 1).find(shown);
  const allDay = rows.find((r) => r.k === "終日予定"), nr = next?.getBoundingClientRect();
  return { order: rows.map((r) => r.k), lines: rows.map((r) => r.line), under: rows.every((r, i) => !i || r.top >= rows[i - 1].bottom - 1),
    times: [...box.querySelectorAll('.when-pill[data-key$="Time"]')].filter(shown).length, oneLine: !!allDay && allDay.h <= 53,
    on: document.getElementById(f + "AllDay").checked, next: next ? next.id || next.htmlFor || next.textContent.trim() : null,
    gap: allDay && nr ? Math.round(nr.top - allDay.bottom) : null,
    last: shown(box.lastElementChild) && box.lastElementChild.firstElementChild?.id === f + "AllDayLabel" };
}, { f, form });
const focusAt = (p) => p.evaluate(() => document.activeElement?.id || document.activeElement?.dataset?.key || document.activeElement?.tagName);
const open = async (p, day, title) => {
  await p.click(`#calGrid .cal-day[aria-label^="${day}"]`); await wait(p, 800);
  await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await wait(p, 800);
};
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS }, "calendar"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 予定を編集: 開始, 終了, then 終日予定 (off), the lines between as before; 場所 right under it (仮の予定 till 予定の編集 took
  // 予定を追加's order, 2026-12-19); the form's rows in that order
  await open(p, "12月16日", "例の予定A");
  let w = await when(p, "ed", "evEdit"), x = await look(p, "evEdit");
  ok(same(w.order, ["開始", "終了", "終日予定"]) && same(w.lines, [false, true, true]) && w.under && w.last && !w.on && w.times === 2 && w.oneLine && w.next === "edPlace" && w.gap >= 0,
    "1. 予定を編集: 開始, 終了, 終日予定 (off) under 終了, a line over 終了 and 終日予定 only; 場所 right under it", w);
  ok(same(x.order, ED) && !x.wide, "1a. the form's rows in 予定を追加's order, no sideways scroll", x);

  // 2. Tab: 終了's time → 終日予定 → 場所 (仮の予定 till 2026-12-19); Shift+Tab back
  await p.focus('#edWhen .when-pill[data-key="EndTime"]');
  const tabs = [];
  for (let i = 0; i < 2; i++) { await p.keyboard.press("Tab"); await wait(p, 150); tabs.push(await focusAt(p)); }
  await p.keyboard.press("Shift+Tab"); await wait(p, 150); tabs.push(await focusAt(p));
  await p.keyboard.press("Shift+Tab"); await wait(p, 150); tabs.push(await focusAt(p));
  ok(same(tabs, ["edAllDay", "edPlace", "edAllDay", "EndTime"]), "2. Tab: 終了 → 終日予定 → 場所; Shift+Tab: 終日予定 → 終了", tabs);

  // 3. 終日予定 on: no times, still under 終了; off: 14:00 and 15:00 back
  await p.click("#edAllDay"); await wait(p, 400);
  w = await when(p, "ed", "evEdit");
  const off = await p.evaluate(() => [document.getElementById("edTime").value, document.getElementById("edEndTime").value]);
  ok(same(w.order, ["開始", "終了", "終日予定"]) && w.on && w.times === 0 && w.last && w.next === "edPart" && off[0] === "", "3. 終日予定 on: no times, still under 終了, だいたいの時間 under it (as before)", { w, off });
  await p.click("#edAllDay"); await wait(p, 400);
  w = await when(p, "ed", "evEdit");
  const back = await p.evaluate(() => [document.getElementById("edTime").value, document.getElementById("edEndTime").value]);
  ok(!w.on && w.times === 2 && same(back, ["14:00", "15:00"]) && same(w.order, ["開始", "終了", "終日予定"]), "3a. off: 14:00 and 15:00 back, the rows as they were", { w, back });

  // 4. 終了's day pressed: its month under 終了, over 終日予定; its time: the wheels there; 開始's day: over 終了; again: shut
  await p.click('#edWhen .when-pill[data-key="EndDate"]'); await wait(p, 600);
  w = await when(p, "ed", "evEdit");
  ok(same(w.order, ["開始", "終了", "月", "終日予定"]) && w.under && w.last, "4. 終了's day pressed: its month under 終了, 終日予定 under it", w);
  await p.click('#edWhen .when-pill[data-key="EndTime"]'); await wait(p, 600);
  w = await when(p, "ed", "evEdit");
  ok(same(w.order, ["開始", "終了", "時刻", "終日予定"]) && w.under && w.last, "4a. 終了's time: its wheels under 終了, 終日予定 under them", w);
  await p.click('#edWhen .when-pill[data-key="EndTime"]'); await wait(p, 600);
  await p.click('#edWhen .when-pill[data-key="Date"]'); await wait(p, 600);
  w = await when(p, "ed", "evEdit");
  ok(same(w.order, ["開始", "月", "終了", "終日予定"]) && w.under, "4b. 開始's day: its month under 開始, over 終了 and 終日予定", w);
  await p.click('#edWhen .when-pill[data-key="Date"]'); await wait(p, 600);
  w = await when(p, "ed", "evEdit");
  ok(same(w.order, ["開始", "終了", "終日予定"]), "4c. pressed again: shut", w.order);

  // 5. 保存 with 終日予定 on: 例の予定A on 12/16, all day, its memo kept
  await p.click("#edAllDay"); await wait(p, 400);
  await p.click("#sheetSave"); await wait(p, 1000);
  let a = (await ls(p, "events")).find((e) => e.id === "e1");
  ok(a && a.date === "2026-12-16" && !a.time && !a.endTime && a.title === "例の予定A" && a.memo === "例のメモ", "5. 保存 with 終日予定 on: 例の予定A on 12/16, all day", a);
  await closeSheet(p);

  // 6. 例の予定B (all day) opened: 終日予定 on, the same rows
  await open(p, "12月17日", "例の予定B");
  w = await when(p, "ed", "evEdit");
  ok(same(w.order, ["開始", "終了", "終日予定"]) && w.on && w.times === 0 && w.last && w.next === "edPart", "6. an all-day plan opened: 終日予定 on, under 終了, だいたいの時間 under it", w);
  await closeSheet(p);
  ok(same((await ls(p, "events")).find((e) => e.id === "e2"), EVENTS[1]), "6a. 例の予定B as it was");

  // 7. 予定を追加 as it was: 終日予定 under 終了, over 場所
  await p.click("#calAdd"); await wait(p, 800);
  w = await when(p, "plan", "planForm");
  ok(same(w.order, ["開始", "終了", "終日予定"]) && same(w.lines, [false, true, true]) && w.last && !w.on && w.next === "planPlace", "7. 予定を追加 as it was: 終日予定 under 終了, over 場所", w);
  await closeSheet(p);

  // 8. a reload, then 例の予定A opened again: still all day, the same rows
  await p.reload(); await wait(p, 1200);
  await open(p, "12月16日", "例の予定A");
  w = await when(p, "ed", "evEdit");
  ok(same(w.order, ["開始", "終了", "終日予定"]) && w.on && w.last && w.next === "edPart", "8. after a reload: 例の予定A all day, 終日予定 under 終了", w);
  await closeSheet(p);
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 9. dark, 320 wide: the same rows, 終日予定 on one line under 終了; no sideways scroll
  const q = await device(b, { colorScheme: "dark", viewport: { width: 320, height: 700 } });
  await open(q, "12月16日", "例の予定A");
  w = await when(q, "ed", "evEdit"); x = await look(q, "evEdit");
  const dark = await q.evaluate(() => [getComputedStyle(document.getElementById("edAllDayLabel")).color, getComputedStyle(document.getElementById("daySheet")).backgroundColor]);
  ok(same(w.order, ["開始", "終了", "終日予定"]) && w.oneLine && w.last && w.next === "edPlace" && same(x.order, ED) && !x.wide && dark[0] !== dark[1],
    "9. dark, 320 wide: 終日予定 on one line under 終了, over 場所; no sideways scroll", { w, x, dark });
  ok(!q.errs.length && !q.real.length, "dark: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
