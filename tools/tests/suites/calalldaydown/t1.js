// カレンダー (the user's call, 2026-12-10: 「カレンダーの予定の「終日予定」を「終了」と「場所」の間に移動させて」): in
// 新しい予定, 終日予定 the last row of 開始 and 終了, under 終了 (and 終了's month or wheels when open), over 場所; over 開始
// till then. The lines between the rows as before (none over 開始, the first now). Tab: 終了 → 終日予定 → 場所. On: no times
// (the 開始 and 終了 rows each a day), still under 終了; off: the times back. A time running into another plan: no line
// (taken out, 2026-12-13); 場所 still under 終日予定. 追加 with it on: an all-day plan. 予定の編集's under 終了 too (2026-12-14); the other plans
// as they were; dark, 320 wide, on one line, no sideways scroll; no errors; the real notification server never asked. (The
// plans here are made up; no labels)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-10";
const EVENTS = [
  { id: "e1", title: "打ち合わせ", date: "2026-12-16", time: "14:00", endTime: "15:00", place: "会議室", memo: "資料", createdAt: 1 },
  { id: "e2", title: "英会話", date: "2026-12-11", time: "10:30", endTime: "11:30", count: true, createdAt: 2 },
];
// 新しい予定, top to bottom (the form's rows, as before)
const ORDER = ["planTitle", "planWhen", "planPlace", "planMemoBtn", "planLabels", "planRepeat", "planAlarmBtn", "アイコン", "planTen", "planCount", "planMany"];
// (in 予定を追加's order since the user's call, 2026-12-19, 「136,137,139をお願い」: 仮の予定, 繰り返し, 通知, ラベル,
// カウントダウン, the アイコン, 場所 and メモ till then)
const ED = ["edTitle", "edWhen", "edPlace", "edMemoBtn", "edLabels", "edRepeat", "edAlarmBtn", "アイコン", "edTen", "edCount"];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const setVal = (p, id, v) => p.evaluate(({ id, v }) => { const t = document.getElementById(id); t.value = v; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); }, { id, v });
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
// a form's rows as they show, top to bottom (as in calmanybottom); a sideways scroll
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
  return { order: rows.map((r) => r.k), room: Object.fromEntries(rows.slice(1).map((r, i) => [r.k, Math.round(r.top - rows[i].bottom)])),
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
}, form);
// the rows of 開始, 終了 and 終日予定 as they show (an open month or wheels as 月 or 時刻), top to bottom: the words, the line
// over each, the times' capsules shown, 終日予定 on one line; then the field under them (場所, or a clash's line) and how
// far 終日予定's row is over it
const when = (p, f) => p.evaluate((f) => {
  const box = document.getElementById(f + "When"), shown = (x) => x.getClientRects().length > 0;
  const rows = [...box.children].filter(shown).map((x) => {
    const r = x.getBoundingClientRect();
    const k = x.classList.contains("when-pick") ? (x.querySelector(".mc-grid") ? "月" : "時刻") : x.firstElementChild.textContent;
    return { k, top: Math.round(r.top), bottom: Math.round(r.bottom), line: getComputedStyle(x).borderTopStyle !== "none", h: Math.round(r.height) };
  });
  let next = box.nextElementSibling;
  while (next && !shown(next)) next = next.nextElementSibling;
  const all = rows.find((r) => r.k === "終日予定"), nr = next?.getBoundingClientRect();
  return { order: rows.map((r) => r.k), lines: rows.map((r) => r.line), under: rows.every((r, i) => !i || r.top >= rows[i - 1].bottom - 1),
    times: [...box.querySelectorAll('.when-pill[data-key$="Time"]')].filter(shown).length, oneLine: !!all && all.h <= 53,
    on: document.getElementById(f + "AllDay").checked, next: next?.id || null, gap: all && nr ? Math.round(nr.top - all.bottom) : null,
    last: shown(box.lastElementChild) && box.lastElementChild.firstElementChild?.id === f + "AllDayLabel" };
}, f);
const focusAt = (p) => p.evaluate(() => document.activeElement?.id || document.activeElement?.dataset?.key || document.activeElement?.tagName);
async function device(b, o = {}) {
  const p = await phone(b, at("13:10", today), { deviceScaleFactor: 1, ...o });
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

  // 1. 新しい予定: 開始, 終了, then 終日予定 (off), the lines between as before; 場所 right under it; the form's rows as before
  await p.click("#calAdd"); await wait(p, 800);
  let w = await when(p, "plan"), x = await look(p, "planForm");
  ok(same(w.order, ["開始", "終了", "終日予定"]) && same(w.lines, [false, true, true]) && w.under && w.last && !w.on && w.times === 2 && w.oneLine && w.next === "planPlace" && w.gap > 0,
    "1. 新しい予定: 開始, 終了, 終日予定 (off) under 終了, a line over 終了 and 終日予定 only; 場所 right under it", w);
  ok(same(x.order, ORDER) && !x.wide, "1a. the form's rows as before, no sideways scroll", x);

  // 2. Tab: 終了's time → 終日予定 → 場所; Shift+Tab back
  await p.focus('#planWhen .when-pill[data-key="EndTime"]');
  const tabs = [];
  for (let i = 0; i < 2; i++) { await p.keyboard.press("Tab"); await wait(p, 150); tabs.push(await focusAt(p)); }
  await p.keyboard.press("Shift+Tab"); await wait(p, 150); tabs.push(await focusAt(p));
  await p.keyboard.press("Shift+Tab"); await wait(p, 150); tabs.push(await focusAt(p));
  ok(same(tabs, ["planAllDay", "planPlace", "planAllDay", "EndTime"]), "2. Tab: 終了 → 終日予定 → 場所; Shift+Tab: 終日予定 → 終了", tabs);

  // 3. 終日予定 on: no times, each row a day, still under 終了; off: the times it had, back
  await p.fill("#planTitle", "説明会"); await setVal(p, "planDate", "2026-12-15"); await setVal(p, "planTime", "13:10"); await setVal(p, "planEndTime", "14:00"); await wait(p, 300);
  await p.click("#planAllDay"); await wait(p, 400);
  w = await when(p, "plan");
  const off = await p.evaluate(() => [document.getElementById("planTime").value, document.getElementById("planEndTime").value]);
  ok(same(w.order, ["開始", "終了", "終日予定"]) && w.on && w.times === 0 && w.last && w.next === "planPlace" && off[0] === "", "3. 終日予定 on: no times, still under 終了, over 場所", { w, off });
  await p.click("#planAllDay"); await wait(p, 400);
  w = await when(p, "plan");
  const back = await p.evaluate(() => [document.getElementById("planTime").value, document.getElementById("planEndTime").value]);
  ok(!w.on && w.times === 2 && same(back, ["13:10", "14:00"]) && same(w.order, ["開始", "終了", "終日予定"]), "3a. off: 13:10 and 14:00 back, the rows as they were", { w, back });

  // 4. 終了's day pressed: its month under 終了, over 終日予定; its time: the wheels there; pressed again: shut
  await p.click('#planWhen .when-pill[data-key="EndDate"]'); await wait(p, 600);
  w = await when(p, "plan");
  ok(same(w.order, ["開始", "終了", "月", "終日予定"]) && w.under && w.last, "4. 終了's day pressed: its month under 終了, 終日予定 under it", w);
  await p.click('#planWhen .when-pill[data-key="EndTime"]'); await wait(p, 600);
  w = await when(p, "plan");
  ok(same(w.order, ["開始", "終了", "時刻", "終日予定"]) && w.under && w.last, "4a. 終了's time: its wheels under 終了, 終日予定 under them", w);
  await p.click('#planWhen .when-pill[data-key="EndTime"]'); await wait(p, 600);
  await p.click('#planWhen .when-pill[data-key="Date"]'); await wait(p, 600);
  w = await when(p, "plan");
  ok(same(w.order, ["開始", "月", "終了", "終日予定"]) && w.under, "4b. 開始's day: its month under 開始, over 終了 and 終日予定", w);
  await p.click('#planWhen .when-pill[data-key="Date"]'); await wait(p, 600);
  w = await when(p, "plan");
  ok(same(w.order, ["開始", "終了", "終日予定"]), "4c. pressed again: shut", w.order);

  // 5. 追加 with 終日予定 on: 説明会 on 12/15, no times
  await p.click("#planAllDay"); await wait(p, 400);
  await p.click("#planSave"); await wait(p, 1000);
  const made = (await ls(p, "events")).filter((e) => e.title === "説明会");
  ok(made.length === 1 && made[0].date === "2026-12-15" && !made[0].time && !made[0].endTime, "5. 追加 with 終日予定 on: 説明会 on 12/15, all day", made);
  await closeSheet(p);

  // 6. a time running into 打ち合わせ: no line any more (taken out at the user's call, 2026-12-13); 場所 straight under 終日予定
  await p.click("#calAdd"); await wait(p, 800);
  await p.fill("#planTitle", "相談"); await setVal(p, "planDate", "2026-12-16"); await setVal(p, "planTime", "14:30"); await setVal(p, "planEndTime", "15:30"); await wait(p, 400);
  w = await when(p, "plan"); x = await look(p, "planForm");
  const clash = await p.evaluate(() => { const c = document.getElementById("planClash"); return { hidden: c.hidden || !c.getClientRects().length, text: c.textContent, any: document.getElementById("planForm").textContent.includes("と重なっています") }; });
  ok(clash.hidden && clash.text === "" && !clash.any && w.next === "planPlace" && w.gap > 0 && w.last && same(x.order.slice(0, 3), ["planTitle", "planWhen", "planPlace"]),
    "6. a time running into 打ち合わせ: no line; 場所 straight under 終日予定", { clash, w, order: x.order });
  await closeSheet(p);
  ok(!(await ls(p, "events")).some((e) => e.title === "相談"), "6a. left without 追加: nothing made");

  // 7. 予定の編集: 終日予定 under 終了 there too (the user's call, 2026-12-14; over 開始 till then; caledalldaydown)
  await p.click('#calGrid .cal-day[aria-label^="12月16日"]'); await wait(p, 800);
  await p.locator("#calDayList .row-btn", { hasText: "打ち合わせ" }).first().click(); await wait(p, 800);
  w = await when(p, "ed"); x = await look(p, "evEdit");
  ok(same(w.order, ["開始", "終了", "終日予定"]) && same(w.lines, [false, true, true]) && w.last && !w.on && same(x.order, ED) && !x.wide, "7. 予定の編集: 終日予定 under 終了 too", { w, x });
  await closeSheet(p);

  // 8. the other plans as they were
  const evs = await ls(p, "events");
  ok(EVENTS.every((e) => same(evs.find((y) => y.id === e.id), e)), "8. 打ち合わせ and 英会話 as they were", evs.filter((e) => ["e1", "e2"].includes(e.id)));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 9. dark, 320 wide: the same rows, 終日予定 on one line under 終了; no sideways scroll
  const q = await device(b, { colorScheme: "dark", viewport: { width: 320, height: 700 } });
  await q.click("#calAdd"); await wait(q, 800);
  w = await when(q, "plan"); x = await look(q, "planForm");
  const dark = await q.evaluate(() => [getComputedStyle(document.getElementById("planAllDayLabel")).color, getComputedStyle(document.getElementById("daySheet")).backgroundColor]);
  ok(same(w.order, ["開始", "終了", "終日予定"]) && w.oneLine && w.last && w.next === "planPlace" && same(x.order, ORDER) && !x.wide && dark[0] !== dark[1],
    "9. dark, 320 wide: 終日予定 on one line under 終了, over 場所; no sideways scroll", { w, x, dark });
  ok(!q.errs.length && !q.real.length, "dark: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
