// カレンダー (the user's call, 2026-12-09: 「カウントダウンと仮の予定のボタンを一番下に移して」): in 新しい予定, 仮の予定 and
// カウントダウン the last rows, under the アイコン; 仮の予定 under メモ and カウントダウン under ラベル till then (tools/REMOVED.md).
// The form top to bottom: 予定の内容, 開始 and 終了, 場所, メモ, ほかの日にも入れる, 繰り返し, 通知, ラベル, アイコン, 仮の予定,
// カウントダウン, nothing between and as far apart as the rows are. Tab: the アイコン's last → 仮の予定 → カウントダウン. 仮の予定
// on at the form's foot: its 候補の日 right under it, over カウントダウン, in sight; no ほかの日にも入れる, no room left for it.
// 追加 with 仮の予定 and カウントダウン on: a 仮 plan with its other day, counted down to. 繰り返し set: no 仮の予定, カウントダウン
// right under the アイコン. Typing with 仮の予定 on, filled in again as the app starts again: the sheet at its top, not taken
// down to the 候補の日. 予定の編集 as it was; the other plans as they were; dark, 320 wide, no sideways scroll; no errors; the
// real notification server never asked. (2026-12-09, the user's call after it: ラベル up under メモ, over ほかの日にも入れる
// (callabelup): 予定の内容, 開始 and 終了, 場所, メモ, ラベル, ほかの日にも入れる, 繰り返し, 通知, アイコン, 仮の予定, カウントダウン)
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
  { id: "e2", title: "歯医者", date: "2026-12-11", time: "10:00", endTime: "11:00", count: true, createdAt: 2 },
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
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS }, "calendar"); await wait(p, 900);
  return p;
}
const toFoot = (p) => p.evaluate(() => { const s = document.getElementById("daySheet"); s.scrollTop = s.scrollHeight; });
const focusId = (p) => p.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 新しい予定: 仮の予定 and カウントダウン the last rows, under the アイコン; the rest as before; as far apart as the rows are
  await p.click("#calAdd"); await wait(p, 800);
  let x = await look(p, "planForm");
  ok(same(x.order, ORDER) && evenly(x, ["planLabels", "planRepeat", "planAlarmBtn", "アイコン", "planTen", "planCount", "planMany"]) && !x.wide,
    "1. 新しい予定: … メモ, ラベル (since 2026-12-09), 繰り返し, 通知, アイコン, 仮の予定, カウントダウン, ほかの日にも入れる (the last since 2026-12-10); nothing between, as far apart", x);

  // 2. Tab: from the アイコン's last to 仮の予定, then カウントダウン, then ほかの日にも入れる (since 2026-12-10)
  await p.evaluate(() => [...document.querySelectorAll("#planMarks button")].pop().focus());
  const tabs = [];
  for (let i = 0; i < 3; i++) { await p.keyboard.press("Tab"); await wait(p, 150); tabs.push(await focusId(p)); }
  ok(same(tabs, ["planTen", "planCount", "planManyBtn"]), "2. Tab from the アイコン's last: 仮の予定, カウントダウン, ほかの日にも入れる", tabs);

  // 3. 仮の予定 on, at the form's foot: its 候補の日 right under it, over カウントダウン, in sight; no ほかの日にも入れる
  await p.fill("#planTitle", "合宿の日程"); await setVal(p, "planDate", "2026-12-19"); await setVal(p, "planTime", "10:00"); await setVal(p, "planEndTime", "11:00"); await wait(p, 300);
  await toFoot(p); await wait(p, 400);
  await p.click("#planTen"); await wait(p, 1000);
  x = await look(p, "planForm");
  const cands = await p.evaluate(() => {
    const s = document.getElementById("daySheet").getBoundingClientRect(), c = document.getElementById("planCands").getBoundingClientRect(), add = document.querySelector("#planCands > .link-btn").getBoundingClientRect();
    return { sight: c.top >= s.top && add.bottom <= Math.min(s.bottom, innerHeight) + 1, rows: [...document.querySelectorAll("#planCandList li")].map((li) => [...li.querySelectorAll("input")].map((i) => i.value)) };
  });
  ok(same(x.order, ["planTitle", "planWhen", "planPlace", "planMemoBtn", "planLabels", "planRepeat", "planAlarmBtn", "アイコン", "planTen", "planCands", "planCount"]) && evenly(x, ["planRepeat", "アイコン", "planTen", "planCands", "planCount"]) &&
    cands.sight && same(cands.rows, [["2026-12-20", "10:00", "11:00"]]), "3. 仮の予定 on: 候補の日 (12/20 to begin with) right under it, over カウントダウン, in sight; no ほかの日にも入れる, no room left", { x, cands });

  // 4. カウントダウン on, 追加: a 仮 plan with its other day, counted down to
  await p.click("#planCount"); await wait(p, 300);
  await p.click("#planSave"); await wait(p, 1000);
  const made = (await ls(p, "events")).filter((e) => e.title === "合宿の日程");
  ok(made.length === 1 && made[0].date === "2026-12-19" && made[0].time === "10:00" && made[0].endTime === "11:00" && made[0].ten === true && made[0].count === true &&
    same(made[0].cands, [{ date: "2026-12-20", time: "10:00", endTime: "11:00" }]), "4. 追加 with 仮の予定 and カウントダウン on: 仮, its other day 12/20, counted down to", made);
  await closeSheet(p);

  // 5. 新しい予定 again: 仮の予定 and カウントダウン off, the same rows
  await p.click("#calAdd"); await wait(p, 800);
  x = await look(p, "planForm");
  const fresh = await p.evaluate(() => ({ ten: document.getElementById("planTen").checked, count: document.getElementById("planCount").checked, cands: document.getElementById("planCands").hidden }));
  ok(same(x.order, ORDER) && !fresh.ten && !fresh.count && fresh.cands, "5. 新しい予定 again: 仮の予定 and カウントダウン off, at the foot", { fresh, order: x.order });

  // 6–7. 繰り返し 毎週: no 仮の予定, カウントダウン right under the アイコン, no room left; しない: 仮の予定 back between them
  await p.fill("#planTitle", "練習"); await setVal(p, "planRepeat", "weekly"); await wait(p, 400);
  x = await look(p, "planForm");
  ok(same(x.order.slice(-2), ["アイコン", "planCount"]) && !x.order.includes("planTen") && !x.order.includes("planMany") && evenly(x, ["アイコン", "planCount"]),
    "6. 繰り返し 毎週: no 仮の予定, カウントダウン right under the アイコン, no room left", x);
  await setVal(p, "planRepeat", ""); await wait(p, 400);
  x = await look(p, "planForm");
  ok(same(x.order, ORDER), "7. 繰り返し しない: 仮の予定 back between the アイコン and カウントダウン", x.order);
  await closeSheet(p);
  ok(!(await ls(p, "events")).some((e) => e.title === "練習"), "7a. left without 追加: nothing made");

  // 8. 予定の編集 in 予定を追加's order (2026-12-19): 仮の予定 and カウントダウン at its foot, under the アイコン
  await p.click('#calGrid .cal-day[aria-label^="12月16日"]'); await wait(p, 800);
  await p.locator("#calDayList .row-btn", { hasText: "打ち合わせ" }).first().click(); await wait(p, 800);
  x = await look(p, "evEdit");
  ok(same(x.order, ED) && !x.wide, "8. 予定の編集 in 予定を追加's order: 場所, メモ, ラベル, 繰り返し, 通知, アイコン, 仮の予定, カウントダウン", x);
  await closeSheet(p);

  // 9. the other plans as they were
  const evs = await ls(p, "events");
  ok(EVENTS.every((e) => same(evs.find((y) => y.id === e.id), e)), "9. 打ち合わせ and 歯医者 as they were", evs.filter((e) => ["e1", "e2"].includes(e.id)));

  // 9a. typing with 仮の予定 on, the app gone and started again: the form filled in again, its sheet open at its top (not
  // taken down to the 候補の日, as a press would)
  await p.click("#calAdd"); await wait(p, 800);
  await p.fill("#planTitle", "下書きの予定"); await toFoot(p); await wait(p, 400);
  await p.click("#planTen"); await wait(p, 1000);
  await p.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await p.reload(); await wait(p, 1800);
  const back = await p.evaluate(() => ({ open: document.getElementById("daySheet").open, title: document.getElementById("planTitle").value, ten: document.getElementById("planTen").checked,
    cands: !document.getElementById("planCands").hidden, top: document.getElementById("daySheet").scrollTop }));
  ok(back.open && back.title === "下書きの予定" && back.ten && back.cands && back.top < 5, "9a. typing with 仮の予定 on, filled in again at a new start: the sheet at its top, not taken to the 候補の日", back);
  await closeSheet(p);
  ok(!(await ls(p, "events")).some((e) => e.title === "下書きの予定"), "9b. left without 追加: nothing made");
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 10. dark, 320 wide: the same rows, 仮の予定's 候補の日 in sight; no sideways scroll
  const q = await device(b, { colorScheme: "dark", viewport: { width: 320, height: 700 } });
  await q.click("#calAdd"); await wait(q, 800);
  x = await look(q, "planForm");
  const dark = await q.evaluate(() => { const s = getComputedStyle(document.getElementById("planCount").closest(".ffield").previousElementSibling); return [s.color, getComputedStyle(document.getElementById("daySheet")).backgroundColor]; });
  ok(same(x.order, ORDER) && !x.wide && dark[0] !== dark[1], "10. dark, 320 wide: the same rows, ほかの日にも入れる the last; no sideways scroll", { x, dark });
  await toFoot(q); await wait(q, 400);
  await q.click("#planTen"); await wait(q, 1000);
  x = await look(q, "planForm");
  const sight = await q.evaluate(() => { const s = document.getElementById("daySheet").getBoundingClientRect(), c = document.getElementById("planCands").getBoundingClientRect(), add = document.querySelector("#planCands > .link-btn").getBoundingClientRect(); return c.top >= s.top && add.bottom <= Math.min(s.bottom, innerHeight) + 1; });
  ok(same(x.order.slice(-3), ["planTen", "planCands", "planCount"]) && sight && !x.wide, "10a. dark, 320 wide, 仮の予定 on: 候補の日 under it, over カウントダウン, in sight", { x, sight });
  ok(!q.errs.length && !q.real.length, "dark: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
