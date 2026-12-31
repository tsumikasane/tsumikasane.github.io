// カレンダー (the user's call, 2026-12-10: 「カレンダーの予定の「ほかの日にも入れる」をカウントダウンの下に移して」): in
// 新しい予定, ＋ ほかの日にも入れる the last row, under カウントダウン; under ラベル, over 繰り返し, till then. The form top to
// bottom: 予定の内容, 開始 and 終了, 場所, メモ, ラベル, 繰り返し, 通知, アイコン, 仮の予定, カウントダウン, ほかの日にも入れる,
// nothing between and as far apart as the rows are. Tab: メモ → ラベル → 繰り返し; カウントダウン → ほかの日にも入れる. Pressed
// at the sheet's foot: its month opens under it, in sight. A day picked there: 追加 puts the plan on both days. 仮の予定
// on: as it was (the user's call, 2026-12-31, calmanyten; gone till then). 繰り返し set: no ほかの日にも入れる, カウントダウン
// the last again, no room left. 予定の編集 as it was (no ほかの日にも入れる
// there); the other plans as they were; dark, 320 wide, no sideways scroll; no errors; the real notification server never
// asked. (The plans here are made up; no labels)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-10";
const EVENTS = [
  { id: "e1", title: "打ち合わせ", date: "2026-12-16", time: "14:00", endTime: "15:00", place: "会議室", memo: "資料", createdAt: 1 },
  { id: "e2", title: "英会話", date: "2026-12-11", time: "10:30", endTime: "11:30", count: true, createdAt: 2 },
];
// 新しい予定, top to bottom: each row by its field (a label's row by the field beside it)
const ORDER = ["planTitle", "planWhen", "planPlace", "planMemoBtn", "planLabels", "planRepeat", "planAlarmBtn", "アイコン", "planTen", "planCount", "planMany"];
// 予定の編集, as it was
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
// a form as it shows: its rows top to bottom (the fields side by side in one, or a label and its field under it on a
// narrow screen, taken as one row, named by the last of them: its id, the id of the field in it, or アイコン), the room
// above each; a sideways scroll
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
const evenly = (x, ks) => ks.every((k) => x.room[k] > 0 && x.room[k] === x.room[ks[0]]);
// where the focus is: in the label row, its words; else its id
const focusAt = (p) => p.evaluate(() => {
  const a = document.activeElement;
  return a?.closest("#planLabels") ? "ラベル:" + a.textContent.trim() : a?.id || a?.tagName;
});
// ほかの日にも入れる's month: open, its title, under its button, in sight in the sheet
const month = (p) => p.evaluate(() => {
  const s = document.getElementById("daySheet").getBoundingClientRect(), btn = document.getElementById("planManyBtn"), pick = document.getElementById("planManyPick"), r = pick.getBoundingClientRect();
  return { open: btn.getAttribute("aria-expanded") === "true" && !pick.hidden, title: pick.querySelector(".mc-title")?.textContent || null,
    under: r.top >= btn.getBoundingClientRect().bottom, sight: r.top >= s.top && r.bottom <= Math.min(s.bottom, innerHeight) + 1 };
});
async function device(b, o = {}) {
  const p = await phone(b, at("13:10", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS }, "calendar"); await wait(p, 900);
  return p;
}
const toFoot = (p) => p.evaluate(() => { const s = document.getElementById("daySheet"); s.scrollTop = s.scrollHeight; });
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 新しい予定: ほかの日にも入れる the last row, under カウントダウン; the rest as before; as far apart as the rows are
  await p.click("#calAdd"); await wait(p, 800);
  let x = await look(p, "planForm");
  ok(same(x.order, ORDER) && evenly(x, ["planLabels", "planRepeat", "planAlarmBtn", "アイコン", "planTen", "planCount", "planMany"]) && !x.wide,
    "1. 新しい予定: … メモ, ラベル, 繰り返し, 通知, アイコン, 仮の予定, カウントダウン, ほかの日にも入れる (the last); nothing between, as far apart", x);

  // 2. Tab: メモ → ラベル (ラベルを作る: no labels here) → 繰り返し; カウントダウン → ほかの日にも入れる, and back
  await p.focus("#planMemoBtn");
  const tabs = [];
  for (let i = 0; i < 2; i++) { await p.keyboard.press("Tab"); await wait(p, 150); tabs.push(await focusAt(p)); }
  await p.focus("#planCount"); await p.keyboard.press("Tab"); await wait(p, 150); tabs.push(await focusAt(p));
  await p.keyboard.press("Shift+Tab"); await wait(p, 150); tabs.push(await focusAt(p));
  ok(same(tabs, ["ラベル:ラベルを作る", "planRepeat", "planManyBtn", "planCount"]), "2. Tab: メモ → ラベル → 繰り返し; カウントダウン → ほかの日にも入れる; Shift+Tab back to カウントダウン", tabs);

  // 3. pressed at the sheet's foot: its month opens under it, in sight
  await p.fill("#planTitle", "説明会"); await setVal(p, "planDate", "2026-12-15"); await setVal(p, "planTime", "13:10"); await setVal(p, "planEndTime", "14:00"); await wait(p, 300);
  await toFoot(p); await wait(p, 400);
  await p.click("#planManyBtn"); await wait(p, 1000);
  let m = await month(p);
  const own = await p.evaluate(() => document.querySelector('#planManyPick [data-day="2026-12-15"]')?.disabled ?? null);
  ok(m.open && m.title === "2026年12月" && m.under && m.sight && own === true, "3. ほかの日にも入れる pressed at the foot: 2026年12月 opens under it, in sight; 12/15 its own day", { m, own });

  // 4. 12/22 picked: its chip; 追加 puts 説明会 on both days, the same times
  await p.click('#planManyPick [data-day="2026-12-22"]'); await wait(p, 400);
  const many = await p.evaluate(() => ({ words: document.getElementById("planManyWords").textContent, chips: [...document.querySelectorAll("#planManyChips .cal3-many-chip")].length }));
  x = await look(p, "planForm");
  ok(many.words === "ほかの日にも入れる（1日）" && many.chips === 1 && x.order[x.order.length - 1] === "planMany", "4. 12/22 picked: 「ほかの日にも入れる（1日）」 and its chip, still the last row", { many, order: x.order });
  await p.click("#planSave"); await wait(p, 1000);
  const made = (await ls(p, "events")).filter((e) => e.title === "説明会").sort((a, c) => a.date.localeCompare(c.date));
  ok(same(made.map((e) => e.date), ["2026-12-15", "2026-12-22"]) && made.every((e) => e.time === "13:10" && e.endTime === "14:00" && !e.repeat),
    "4a. 追加: 説明会 on 12/15 and 12/22, each 13:10–14:00", made);
  await closeSheet(p);

  // 5. 新しい予定 again: no days picked, its month shut, the same rows
  await p.click("#calAdd"); await wait(p, 800);
  x = await look(p, "planForm");
  const fresh = await p.evaluate(() => ({ words: document.getElementById("planManyWords").textContent, chips: document.getElementById("planManyChips").children.length,
    open: document.getElementById("planManyBtn").getAttribute("aria-expanded"), pick: document.getElementById("planManyPick").hidden }));
  ok(same(x.order, ORDER) && fresh.words === "ほかの日にも入れる" && fresh.chips === 0 && fresh.open === "false" && fresh.pick, "5. 新しい予定 again: nothing picked, shut, the last row", { fresh, order: x.order });

  // 6. 仮の予定 on: ほかの日にも入れる still the last, under カウントダウン (the user's call, 2026-12-31; gone till then); off: the same
  await p.fill("#planTitle", "合宿"); await setVal(p, "planDate", "2026-12-21"); await wait(p, 300);
  await toFoot(p); await wait(p, 300);
  await p.click("#planTen"); await wait(p, 1000);
  x = await look(p, "planForm");
  ok(same(x.order, ORDER) && evenly(x, ["planTen", "planCount", "planMany"]),
    "6. 仮の予定 on: ほかの日にも入れる still the last, under カウントダウン (候補の日 between them: taken out, 2026-12-26), as far apart", x);
  await p.click("#planTen"); await wait(p, 600);
  x = await look(p, "planForm");
  ok(same(x.order, ORDER) && evenly(x, ["planTen", "planCount", "planMany"]), "6a. 仮の予定 off: the same rows, as far apart", x);

  // 7. 繰り返し 毎週: no ほかの日にも入れる, カウントダウン the last; しない: back
  await setVal(p, "planRepeat", "weekly"); await wait(p, 400);
  x = await look(p, "planForm");
  ok(x.order[x.order.length - 1] === "planCount" && !x.order.includes("planMany"), "7. 繰り返し 毎週: no ほかの日にも入れる, カウントダウン the last", x.order);
  await setVal(p, "planRepeat", ""); await wait(p, 400);
  x = await look(p, "planForm");
  ok(same(x.order, ORDER), "7a. 繰り返し しない: ほかの日にも入れる back, the last", x.order);
  await closeSheet(p);
  ok(!(await ls(p, "events")).some((e) => e.title === "合宿"), "7b. left without 追加: nothing made");

  // 8. 予定の編集 as it was: no ほかの日にも入れる there
  await p.click('#calGrid .cal-day[aria-label^="12月16日"]'); await wait(p, 800);
  await p.locator("#calDayList .row-btn", { hasText: "打ち合わせ" }).first().click(); await wait(p, 800);
  x = await look(p, "evEdit");
  const inEd = await p.evaluate(() => !!document.getElementById("evEdit").querySelector("#planMany, .cal3-many"));
  ok(same(x.order, ED) && !inEd && !x.wide, "8. 予定の編集 as it was, no ほかの日にも入れる in it", { x, inEd });
  await closeSheet(p);

  // 9. the other plans as they were
  const evs = await ls(p, "events");
  ok(EVENTS.every((e) => same(evs.find((y) => y.id === e.id), e)), "9. 打ち合わせ and 英会話 as they were", evs.filter((e) => ["e1", "e2"].includes(e.id)));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 10. dark, 320 wide: the same rows, no sideways scroll; its month opened at the foot, in sight
  const q = await device(b, { colorScheme: "dark", viewport: { width: 320, height: 700 } });
  await q.click("#calAdd"); await wait(q, 800);
  x = await look(q, "planForm");
  const dark = await q.evaluate(() => { const s = getComputedStyle(document.getElementById("planManyBtn")); return [s.color, getComputedStyle(document.getElementById("daySheet")).backgroundColor]; });
  ok(same(x.order, ORDER) && !x.wide && dark[0] !== dark[1], "10. dark, 320 wide: the same rows, ほかの日にも入れる the last; no sideways scroll", { x, dark });
  await toFoot(q); await wait(q, 400);
  await q.click("#planManyBtn"); await wait(q, 1000);
  m = await month(q);
  x = await look(q, "planForm");
  ok(m.open && m.under && m.sight && !x.wide, "10a. dark, 320 wide: its month opened at the foot, under it, in sight; no sideways scroll", { m, wide: x.wide });
  ok(!q.errs.length && !q.real.length, "dark: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
