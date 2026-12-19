// カレンダー (the user's call, 2026-12-09: 「Todoの「ラベル なし …」機能を「メモ」と「ほかの日にも入れる」の間に移して」, the
// screen sent being カレンダー's 新しい予定): in 新しい予定, ラベル (なし, the labels and ＋) right under メモ, over ＋ ほかの日にも
// 入れる; under 通知 till then (tools/REMOVED.md). The form top to bottom: 予定の内容, 開始 and 終了, 場所, メモ, ラベル, ほかの日
// にも入れる, 繰り返し, 通知, アイコン, 仮の予定, カウントダウン, nothing between and as far apart as the rows are. Tab: メモ →
// ラベル (なし, then ＋) → ほかの日にも入れる. A label picked there: 追加 with it, on the day ほかの日にも入れる adds too. The label
// linked to a バイト (家計簿's): no line under ラベル (taken out, 2026-12-16). No labels yet:
// ラベルを作る where they would be. 予定の編集 as it was; the other plans as they were; dark, 320 wide, no sideways scroll; no
// errors; the real notification server never asked. (The labels, the job and the plans here are made up)
// (2026-12-10, the user's call after it: 「カレンダーの予定の「ほかの日にも入れる」をカウントダウンの下に移して」, ほかの日に
// も入れる the last row, under カウントダウン (calmanybottom): 予定の内容, 開始 and 終了, 場所, メモ, ラベル, 繰り返し, 通知,
// アイコン, 仮の予定, カウントダウン, ほかの日にも入れる)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-09";
const LABELS = [{ id: "l1", name: "大学", color: "blue", createdAt: 1 }, { id: "l2", name: "バイト", color: "orange", createdAt: 2 }];
const EVENTS = [
  { id: "e1", title: "打ち合わせ", date: "2026-12-16", time: "14:00", endTime: "15:00", place: "会議室", labelId: "l1", createdAt: 1 },
];
const SETTINGS = [
  { id: "calendar", jobLink: { by: "label", label: "l2", job: "j1" }, updatedAt: 1 },
  { id: "jobs", items: [{ id: "j1", name: "本屋", wage: 1000, cutoff: 0, payday: 25, color: "green" }], updatedAt: 1 },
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
// the label row: its words and what is in it (the labels' names, ＋), all under its head
const labelRow = (p) => p.evaluate(() => {
  const box = document.getElementById("planLabels"), head = document.getElementById("planLabelLabel");
  return { head: head.textContent.trim(), chips: [...box.querySelectorAll("label")].map((l) => l.textContent.trim()), add: !!box.querySelector(".chip-add"),
    make: box.querySelector(":scope > button")?.textContent.trim() || null, under: box.getBoundingClientRect().top >= document.getElementById("planMemoBtn").getBoundingClientRect().bottom };
});
// where the focus is: in the label row, its label's value (なし: "") or ＋; else its id
const focusAt = (p) => p.evaluate(() => {
  const a = document.activeElement;
  if (a?.closest("#planLabels")) return a.matches("input") ? "ラベル:" + a.value : a.matches(".chip-add") ? "ラベル:＋" : "ラベル:" + a.textContent.trim();
  return a?.id || a?.tagName;
});
async function device(b, o = {}, data = { events: EVENTS, labels: LABELS, settings: SETTINGS }) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "calendar"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 新しい予定: ラベル right under メモ, over ほかの日にも入れる; the rest as before; as far apart as the rows are
  await p.click("#calAdd"); await wait(p, 800);
  let x = await look(p, "planForm");
  const row = await labelRow(p);
  ok(same(x.order, ORDER) && evenly(x, ORDER.slice(2)) && !x.wide,
    "1. 新しい予定: 場所, メモ, ラベル, 繰り返し, 通知, アイコン, 仮の予定, カウントダウン, ほかの日にも入れる (the last since 2026-12-10); nothing between, as far apart", x);
  ok(row.head === "ラベル" && same(row.chips, ["なし", "大学", "バイト"]) && row.add && row.under, "1a. its row: ラベル with なし, 大学, バイト and ＋, under メモ", row);

  // 2. Tab: メモ → ラベル (なし, then ＋) → 繰り返し (ほかの日にも入れる, over it till 2026-12-10, at the foot)
  await p.focus("#planMemoBtn");
  const tabs = [];
  for (let i = 0; i < 3; i++) { await p.keyboard.press("Tab"); await wait(p, 150); tabs.push(await focusAt(p)); }
  ok(same(tabs, ["ラベル:", "ラベル:＋", "planRepeat"]), "2. Tab from メモ: ラベル (なし, ＋), then 繰り返し", tabs);

  // 3. 大学 picked there; another day by ほかの日にも入れる; 追加: both with 大学
  await p.fill("#planTitle", "研究発表"); await setVal(p, "planDate", "2026-12-14"); await setVal(p, "planTime", "13:00"); await setVal(p, "planEndTime", "14:00"); await wait(p, 300);
  await p.locator("#planLabels label", { hasText: "大学" }).click(); await wait(p, 300);
  await p.click("#planManyBtn"); await wait(p, 400);
  await p.click('#planManyPick [data-day="2026-12-17"]'); await wait(p, 400);
  await p.click("#planSave"); await wait(p, 900);
  const made = (await ls(p, "events")).filter((e) => e.title === "研究発表").sort((a, c) => a.date.localeCompare(c.date));
  ok(same(made.map((e) => e.date), ["2026-12-14", "2026-12-17"]) && made.every((e) => e.labelId === "l1" && e.time === "13:00" && e.endTime === "14:00"),
    "3. 大学 picked under メモ, 12/17 by ほかの日にも入れる: 追加 puts both, each with 大学", made);
  await closeSheet(p);

  // 4. バイト picked (linked to 本屋): no line under ラベル (「保存すると、家計簿のバイト（…）の勤務になります」: taken out at the
  // user's call, 2026-12-16), the rows as they were; なし: the same
  await p.click("#calAdd"); await wait(p, 800);
  await p.fill("#planTitle", "シフト"); await wait(p, 200);
  await p.locator("#planLabels label", { hasText: "バイト" }).click(); await wait(p, 400);
  x = await look(p, "planForm");
  const hint = await p.evaluate(() => ({ el: !!document.getElementById("cjHint"), said: /家計簿のバイト（本屋）の勤務になります|始まりと終わりの時刻を入れると/.test(document.getElementById("planForm").innerText) }));
  ok(same(x.order, ORDER) && evenly(x, ORDER.slice(2)) && !hint.el && !hint.said,
    "4. バイト picked: no 「保存すると、家計簿のバイト（本屋）の勤務になります」 (taken out, 2026-12-16), the rows as they were", { order: x.order, hint });
  await p.locator("#planLabels label", { hasText: "なし" }).click(); await wait(p, 400);
  x = await look(p, "planForm");
  ok(same(x.order, ORDER) && evenly(x, ORDER.slice(2)), "4a. なし again: the rows as they were, as far apart", x);
  await closeSheet(p);
  ok(!(await ls(p, "events")).some((e) => e.title === "シフト"), "4b. left without 追加: nothing made");

  // 5. 予定の編集 as it was: ラベル under 通知, 場所 and メモ at its foot
  await p.click('#calGrid .cal-day[aria-label^="12月16日"]'); await wait(p, 800);
  await p.locator("#calDayList .row-btn", { hasText: "打ち合わせ" }).first().click(); await wait(p, 800);
  x = await look(p, "evEdit");
  ok(same(x.order, ED) && !x.wide, "5. 予定の編集 in 予定を追加's order (2026-12-19): 場所, メモ, ラベル, 繰り返し, 通知, アイコン, 仮の予定, カウントダウン", x);
  await closeSheet(p);

  // 6. the other plans as they were
  const evs = await ls(p, "events");
  ok(same(evs.find((e) => e.id === "e1"), EVENTS[0]), "6. 打ち合わせ as it was", evs.find((e) => e.id === "e1"));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 7. no labels yet: ラベルを作る where they would be, under メモ, over 繰り返し
  const n = await device(b, {}, { events: EVENTS.map((e) => ({ ...e, labelId: undefined })) });
  await n.click("#calAdd"); await wait(n, 800);
  x = await look(n, "planForm");
  const none = await labelRow(n);
  ok(same(x.order, ORDER) && evenly(x, ORDER.slice(2)) && none.make === "ラベルを作る" && !none.chips.length && none.under, "7. no labels: ラベルを作る under メモ, over 繰り返し, as far apart", { x, none });
  ok(!n.errs.length && !n.real.length, "no labels: no page errors, the real notification server never asked", { errs: n.errs, real: n.real });

  // 8. dark, 320 wide: the same rows; no sideways scroll
  const q = await device(b, { colorScheme: "dark", viewport: { width: 320, height: 700 } });
  await q.click("#calAdd"); await wait(q, 800);
  x = await look(q, "planForm");
  const dark = await labelRow(q);
  ok(same(x.order, ORDER) && !x.wide && same(dark.chips, ["なし", "大学", "バイト"]) && dark.add && dark.under, "8. dark, 320 wide: the same rows, ラベル under メモ; no sideways scroll", { x, dark });
  ok(!q.errs.length && !q.real.length, "dark: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
