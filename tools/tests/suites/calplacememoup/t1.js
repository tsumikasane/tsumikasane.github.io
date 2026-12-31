// カレンダー (the user's call, 2026-12-09: 「新しい予定の追加の「場所」と「メモ」の位置を移動して欲しくて、「終了」と「他の日にも
// 入れる」の間にこの2つを移動させて」): in 新しい予定, 場所 and メモ under 終了 (and the lines on its time), over ＋ ほかの日にも
// 入れる; at the form's foot, under カウントダウン and the アイコン, till then (tools/REMOVED.md). The form top to bottom: 予定の
// 内容, 開始 and 終了, 場所, メモ, ほかの日にも入れる, 繰り返し, 通知, ラベル, アイコン, 仮の予定, カウントダウン (仮の予定 and
// カウントダウン down at the foot at the user's next call, the same day: calswitchesbottom; 仮の予定 under ほかの日にも入れる and
// カウントダウン over the アイコン till then), nothing between and as far apart as the rows are; 場所 and メモ as wide as 開始 and 終了. Tab: 終了 → 場所 → メモ → ほかの日にも入れる. メモ's
// own page and back, its first lines in its row; a day picked in ほかの日にも入れる, 追加 puts the place and the memo on both
// days. A clash: no line (taken out, 2026-12-13), 場所 still under 終了. 仮の予定 on: no ほかの日にも入れる, 繰り返し right under メモ. 予定の編集 as it was
// (場所 and メモ at its foot); the other plans as they were; dark, 320 wide, no sideways scroll; no errors; the real
// notification server never asked. (2026-12-09, the user's call after it: ラベル up under メモ, over ほかの日にも入れる
// (callabelup): 場所, メモ, ラベル, ほかの日にも入れる, 繰り返し, 通知, アイコン, 仮の予定, カウントダウン; Tab: 終了 → 場所 →
// メモ → ラベル (ラベルを作る: no labels here) → ほかの日にも入れる; 仮の予定 on: 繰り返し right under メモ and ラベル)
// (2026-12-10, the user's call after it: 「カレンダーの予定の「ほかの日にも入れる」をカウントダウンの下に移して」, ほかの日に
// も入れる the last row, under カウントダウン (calmanybottom): 予定の内容, 開始 and 終了, 場所, メモ, ラベル, 繰り返し, 通知,
// アイコン, 仮の予定, カウントダウン, ほかの日にも入れる)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-09";
const EVENTS = [
  { id: "e1", title: "打ち合わせ", date: "2026-12-16", time: "14:00", endTime: "15:00", place: "会議室", memo: "資料", createdAt: 1 },
  { id: "e2", title: "歯医者", date: "2026-12-11", time: "10:00", endTime: "11:00", createdAt: 2 },
];
// 新しい予定, top to bottom: each row by its field (a label's row by the field beside it)
const ORDER = ["planTitle", "planWhen", "planPlace", "planMemoBtn", "planLabels", "planRepeat", "planAlarmBtn", "アイコン", "planTen", "planCount", "planMany"];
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
// above each; 場所's, メモ's and 開始・終了's sides; a sideways scroll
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
  const sides = (id) => { const r = document.getElementById(id)?.getBoundingClientRect(); return r ? [Math.round(r.left), Math.round(r.right)] : null; };
  const f = form === "planForm" ? "plan" : "ed", sheet = document.getElementById("daySheet");
  return {
    order: rows.map((r) => r.k), room: Object.fromEntries(rows.slice(1).map((r, i) => [r.k, Math.round(r.top - rows[i].bottom)])),
    sides: [sides(f + "When"), sides(f + "Place"), sides(f + "MemoBtn")],
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
}, form);
const evenly = (x, ks) => ks.every((k) => x.room[k] > 0 && x.room[k] === x.room[ks[0]]);
const sidesOk = (x) => x.sides.every((s) => s && same(s, x.sides[0]));
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS }, "calendar"); await wait(p, 900);
  return p;
}
const openPlan = async (p, md, title) => {
  await p.click(`#calGrid .cal-day[aria-label^="${md}"]`); await wait(p, 800);
  await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await wait(p, 800);
};
const focusId = (p) => p.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 新しい予定: 場所 and メモ right under 終了, over ほかの日にも入れる, the rest under them as before; as far apart as the rows are
  await p.click("#calAdd"); await wait(p, 800);
  let x = await look(p, "planForm");
  ok(same(x.order, ORDER) && evenly(x, ["planPlace", "planMemoBtn", "planLabels", "planRepeat"]) && sidesOk(x) && !x.wide,
    "1. 新しい予定: 開始・終了, 場所, メモ, ラベル (since 2026-12-09), 繰り返し … アイコン, 仮の予定, カウントダウン, ほかの日にも入れる (since 2026-12-10); nothing between, as far apart; 場所 and メモ as wide as 開始・終了", x);

  // 2. Tab: from 終了 to 場所, メモ, ラベル (ラベルを作る: no labels here; ラベル there since 2026-12-09), 繰り返し (ほかの日にも入れる at the foot since 2026-12-10)
  await p.evaluate(() => [...document.querySelectorAll("#planWhen button, #planWhen input, #planWhen select")].filter((y) => y.getClientRects().length && !y.disabled).pop().focus());
  const tabs = [];
  for (let i = 0; i < 4; i++) { await p.keyboard.press("Tab"); await wait(p, 150); tabs.push(await p.evaluate(() => (document.activeElement?.closest("#planLabels") ? "ラベル:" + document.activeElement.textContent.trim() : null)) || await focusId(p)); }
  ok(same(tabs, ["planPlace", "planMemoBtn", "ラベル:ラベルを作る", "planRepeat"]), "2. Tab from 終了: 場所, メモ, ラベル (ラベルを作る), 繰り返し", tabs);

  // 3–4. a place, then メモ on its own page and back: its first lines in its row, still under 場所
  await p.fill("#planTitle", "勉強会"); await setVal(p, "planDate", "2026-12-18"); await setVal(p, "planTime", "18:00"); await setVal(p, "planEndTime", "19:00"); await wait(p, 300);
  await p.fill("#planPlace", "図書館");
  await p.click("#planMemoBtn"); await wait(p, 600);
  const page = await p.evaluate(() => ({ open: document.getElementById("planView").classList.contains("memo-open"), shown: document.getElementById("planMemo").getClientRects().length > 0, focus: document.activeElement?.id }));
  ok(page.open && page.shown && page.focus === "planMemo", "3. メモ pressed: its own page, the caret in it", page);
  await p.fill("#planMemo", "ノートを持っていく"); await p.click("#memoDone"); await wait(p, 600);
  const back = await p.evaluate(() => { const t = document.getElementById("planMemoText"); return { open: document.getElementById("planView").classList.contains("memo-open"), text: t.textContent, none: t.classList.contains("none"), focus: document.activeElement?.id, place: document.getElementById("planPlace").value }; });
  x = await look(p, "planForm");
  ok(!back.open && back.text === "ノートを持っていく" && !back.none && back.focus === "planMemoBtn" && back.place === "図書館" && same(x.order, ORDER),
    "4. 完了: back in the form, メモ's row showing it under 場所 (the place as typed), the rows as they were", { back, order: x.order });

  // 5–6. ほかの日にも入れる (at the foot since 2026-12-10): a day picked; 追加 puts the place and the memo on both days
  await p.click("#planManyBtn"); await wait(p, 400);
  await p.click('#planManyPick [data-day="2026-12-19"]'); await wait(p, 400);
  const many = await p.evaluate(() => ({ words: document.getElementById("planManyWords").textContent, chips: document.querySelectorAll("#planManyChips .cal3-many-chip").length,
    under: document.getElementById("planManyPick").getBoundingClientRect().top >= document.getElementById("planManyBtn").getBoundingClientRect().bottom }));
  x = await look(p, "planForm");
  ok(many.words === "ほかの日にも入れる（1日）" && many.chips === 1 && many.under && same(x.order, ORDER), "5. ほかの日にも入れる opened at the foot, 12/19 picked: its chip; 場所 and メモ still over it", { many, order: x.order });
  await p.click("#planSave"); await wait(p, 900);
  const made = (await ls(p, "events")).filter((e) => e.title === "勉強会").sort((a, c) => a.date.localeCompare(c.date));
  ok(same(made.map((e) => e.date), ["2026-12-18", "2026-12-19"]) && made.every((e) => e.time === "18:00" && e.endTime === "19:00" && e.place === "図書館" && e.memo === "ノートを持っていく"),
    "6. 追加: on its day and the one picked, each with the place and the memo", made);
  await closeSheet(p);

  // 7–8. 新しい予定 again: empty, the same rows; a time running into 歯医者: no line any more (taken out at the user's call,
  // 2026-12-13), the rows as they are
  await p.click("#calAdd"); await wait(p, 800);
  x = await look(p, "planForm");
  const fresh = await p.evaluate(() => ({ place: document.getElementById("planPlace").value, memo: document.getElementById("planMemo").value, text: document.getElementById("planMemoText").textContent, chips: document.getElementById("planManyChips").children.length }));
  ok(same(x.order, ORDER) && fresh.place === "" && fresh.memo === "" && fresh.text === "メモ" && fresh.chips === 0, "7. 新しい予定 again: empty, 場所 and メモ where they are now", { fresh, order: x.order });
  await p.fill("#planTitle", "相談"); await setVal(p, "planDate", "2026-12-11"); await setVal(p, "planTime", "10:30"); await setVal(p, "planEndTime", "11:30"); await wait(p, 300);
  x = await look(p, "planForm");
  const clash = await p.evaluate(() => { const c = document.getElementById("planClash"); return { hidden: c.hidden || !c.getClientRects().length, text: c.textContent, any: document.getElementById("planForm").textContent.includes("と重なっています") }; });
  ok(clash.hidden && clash.text === "" && !clash.any && same(x.order, ORDER) && evenly(x, ["planPlace", "planMemoBtn", "planLabels", "planRepeat"]),
    "8. a time running into 歯医者: no line; 場所 and メモ straight under 終了", { clash, x });

  // 9–10. 仮の予定 on: 繰り返し right under メモ and ラベル, ほかの日にも入れる at the foot (the user's call, 2026-12-31; gone till then); off: the same
  await p.check("#planTen"); await wait(p, 900);
  x = await look(p, "planForm");
  let i = x.order.indexOf("planMemoBtn");
  ok(i > 0 && x.order[i + 1] === "planLabels" && x.order[i + 2] === "planRepeat" && x.order[x.order.length - 1] === "planMany" && evenly(x, ["planMemoBtn", "planLabels", "planRepeat"]), "9. 仮の予定 on: 繰り返し right under メモ and ラベル, ほかの日にも入れる at the foot", x);
  await p.uncheck("#planTen"); await wait(p, 400);
  x = await look(p, "planForm");
  i = x.order.indexOf("planMemoBtn");
  ok(x.order[i + 1] === "planLabels" && x.order[i + 2] === "planRepeat" && x.order[x.order.length - 1] === "planMany", "10. 仮の予定 off: ほかの日にも入れる at the foot, under カウントダウン", x.order);
  await closeSheet(p);
  ok(!(await ls(p, "events")).some((e) => e.title === "相談"), "10a. left without 追加: nothing made");

  // 11. 予定の編集: 場所 and メモ under 開始・終了・終日予定, as in 予定を追加 (at its foot, under the アイコン, till the user's
  // call, 2026-12-19, 「136,137,139をお願い」), the plan's own there
  await openPlan(p, "12月16日", "打ち合わせ");
  x = await look(p, "evEdit");
  const ed = await p.evaluate(() => ({ place: document.getElementById("edPlace").value, memo: document.getElementById("edMemoText").textContent }));
  ok(same(x.order.slice(1, 4), ["edWhen", "edPlace", "edMemoBtn"]) && x.order.indexOf("edMemoBtn") < x.order.indexOf("edLabels") && ed.place === "会議室" && ed.memo === "資料",
    "11. 予定の編集: 場所 and メモ under 開始・終了, over ラベル (予定を追加's order)", { x, ed });
  await closeSheet(p);

  // 12. the other plans as they were
  const evs = await ls(p, "events");
  ok(EVENTS.every((e) => same(evs.find((y) => y.id === e.id), e)), "12. 打ち合わせ and 歯医者 as they were", evs.filter((e) => ["e1", "e2"].includes(e.id)));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 13. dark, 320 wide: the same rows, no sideways scroll
  const q = await device(b, { colorScheme: "dark", viewport: { width: 320, height: 700 } });
  await q.click("#calAdd"); await wait(q, 800);
  x = await look(q, "planForm");
  const dark = await q.evaluate(() => { const s = getComputedStyle(document.getElementById("planPlace")); return [s.color, s.backgroundColor, getComputedStyle(document.body).backgroundColor]; });
  ok(same(x.order, ORDER) && evenly(x, ["planPlace", "planMemoBtn", "planMany"]) && sidesOk(x) && !x.wide && dark[0] !== dark[1],
    "13. dark, 320 wide: the same rows, as far apart, 場所 and メモ as wide as 開始・終了; no sideways scroll", { x, dark });
  ok(!q.errs.length && !q.real.length, "dark: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
