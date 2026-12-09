// カレンダー (the user's call, 2026-12-04, asked twice): 費用 taken out, the whole of it — in 新しい予定 and the plan
// opened, its field under 支度の時間 (「費用 任意 … 円」); what it made: 「費用 ○円（家計簿に記録済み）」 under a plan in a
// day's list and 予定を探す, the card in the plan opened putting it in 家計簿 (the 費目 picked, 「家計簿に入れる」, 「まだ先の
// 予定なので…」) and, once put in, 「家計簿に記録しました」 with 取り消す; 「費用」 in カレンダーでできること (tools/REMOVED.md).
// None of it in the forms: 電話 right under 支度の時間 (締め切り since 電話 was taken out too, 2026-12-04, calnotel), as far
// from it as the rows are from each other; a new plan saved
// without one. The plans with one from before (飲み会, 4,000 円; ライブ, 6,000 円 put in 家計簿 before): nothing of it shown,
// nothing put in 家計簿; a change saved from the form keeping it (the data as it was); 複製 and 前と同じにする making new
// plans without it; the 家計簿 record put in before kept, in 明細. カレンダーでできること's 開いた予定 without 費用, nothing found
// by 「費用」. The other plans as they were; 320 wide, no sideways scroll; no errors; the real notification server never asked.
// (2026-12-07, the user's calls: 帰る時刻, 支度の時間, 締め切り and 持ち物・準備 taken out of the forms, and the plan's 写真 and
// its 複製: メモ right under 場所, as far apart as the rows are; 複製 from the day's list held down (its menu); カレンダーで
// できること's 開いた予定 with リンク its last, 写真・リンク till then)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0, URL0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-04";
const EVENTS = [
  { id: "e1", title: "飲み会", date: today, time: "19:00", endTime: "22:00", place: "居酒屋", cost: 4000, createdAt: 1 },
  { id: "e2", title: "ライブ", date: "2026-12-06", time: "18:00", endTime: "21:00", place: "ホール", cost: 6000, exMade: { "2026-12-06": "x1" }, createdAt: 2 },
  { id: "e3", title: "授業", date: today, time: "11:00", endTime: "12:00", createdAt: 3 },
];
const EXPENSES = [{ id: "x1", date: today, kind: "out", category: "交際費", amount: 6000, memo: "ライブ", createdAt: T0 }];
const COST = /費用|4,000円|6,000円|家計簿に入れる|家計簿に記録/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const ev = async (p, id) => (await ls(p, "events")).find((e) => e.id === id);
const wait = (p, ms) => p.waitForTimeout(ms);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const nos = (s) => String(s || "").replace(/\s+/g, "");
const setVal = (p, id, v) => p.evaluate(({ id, v }) => { const t = document.getElementById(id); t.value = v; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); }, { id, v });
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
// a form (plan / ed): the rows shown from 場所 on, with the room above each, and the room over 場所 (the rows' room there);
// anything of 費用 in it (its field, a label naming it, its 円)
const form = (p, f) => p.evaluate((f) => {
  // (場所 itself: its row, with 地図 and 経路 beside it, taken out at the user's call, 2026-12-09)
  const place = document.getElementById(f + "Place"), box = place?.parentElement, sheet = document.getElementById("daySheet");
  const shown = (x) => x.getClientRects().length > 0, kids = box ? [...box.children].filter(shown) : [];
  const what = (x) => (x.matches("label") ? "label:" + x.getAttribute("for") : x.id || [...x.querySelectorAll("input, select, textarea, button")].map((y) => y.id).filter(Boolean).join(","));
  const i = kids.indexOf(place);
  const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  const labels = box ? [...box.querySelectorAll("label, .flabel")].filter(shown).map((x) => x.textContent.trim()) : [];
  return { rows: i < 0 ? [] : kids.slice(i, i + 2).map((x, k, a) => ({ what: what(x), gap: k ? gapOf(a[k - 1], x) : null })),
    room: i > 0 ? gapOf(kids[i - 1], place) : null,
    cost: !!document.getElementById(f + "Cost") || labels.some((w) => w.includes("費用")) || (box ? /費用/.test(box.innerText) : false),
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
}, f);
// the rows as they should be: 場所, then メモ right under it (支度の時間, 締め切り and 持ち物・準備 there till they were taken
// out, 2026-12-07), as far apart as the rows are (as the row over 場所 and 場所)
const rowsOk = (f, x) => JSON.stringify(f.rows.map((r) => r.what)) === JSON.stringify([x + "Place", x + "MemoBtn"]) && f.rows[1].gap > 0 && f.rows[1].gap === f.room;
const help = (p) => p.evaluate(() => [...document.querySelectorAll("#cal18HelpList section")].filter((s) => s.getClientRects().length).flatMap((s) =>
  [...s.querySelectorAll("dt")].filter((dt) => dt.getClientRects().length).map((dt) => [s.querySelector("h4")?.textContent, dt.textContent, dt.nextElementSibling?.matches("dd") ? dt.nextElementSibling.textContent : null])));
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, expenses: EXPENSES }, "calendar"); await wait(p, 900);
  return p;
}
const openDay = async (p, md) => { await p.click(`#calGrid .cal-day[aria-label^="${md}"]`); await wait(p, 800); };
const openPlan = async (p, md, title) => { await openDay(p, md); await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await wait(p, 800); };
const go = async (p, hash) => { await p.goto(URL0 + "#" + hash); await p.reload(); await wait(p, 1200); }; // (a page opened afresh, the data kept)
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1–3. 新しい予定: no 費用; メモ right under 場所 (支度の時間 and the rest taken out, 2026-12-07); saved without one
  await p.click("#calAdd"); await wait(p, 800);
  let f = await form(p, "plan");
  ok(!f.cost, "1. 新しい予定: no 費用 (no field, no label, no 円)", f);
  ok(rowsOk(f, "plan"), "2. 新しい予定: メモ right under 場所, as far from it as the rows are from each other", f);
  await p.fill("#planTitle", "打ち上げ"); await setVal(p, "planDate", "2026-12-05"); await setVal(p, "planTime", "18:00"); await wait(p, 200);
  await p.fill("#planPlace", "カラオケ店"); await p.dispatchEvent("#planPlace", "change"); await wait(p, 200);
  await p.evaluate(() => document.getElementById("planPlace").scrollIntoView({ block: "center" })); await wait(p, 200);
  await p.click("#planSave"); await wait(p, 900);
  const made = (await ls(p, "events")).find((e) => e.title === "打ち上げ");
  ok(made && made.date === "2026-12-05" && made.time === "18:00" && made.place === "カラオケ店" && !("cost" in made) && !("exMade" in made), "3. saved: its place, no 費用", made);
  await closeSheet(p);

  // 4. the day's list (12/4): no 「費用 4,000円」 under 飲み会; 授業 as before
  await openDay(p, "12月4日");
  const list = await txt(p, "#calDayList");
  ok(nos(list).includes("飲み会") && nos(list).includes("授業") && !COST.test(nos(list)), "4. 12/4's list: 飲み会 without 「費用 4,000円」", list);

  // 5–6. 飲み会 opened: no 費用 (no field, no card, no 家計簿に入れる); saved from the form, its 費用 kept, nothing in 家計簿
  await p.locator("#calDayList .row-btn", { hasText: "飲み会" }).first().click(); await wait(p, 800);
  f = await form(p, "ed");
  const sheet = await txt(p, "#daySheet");
  const card = !!(await p.$(".cal6-money, #cal6MoneyCat, [data-k='money-go'], [data-k='money-undo']"));
  ok(!f.cost && !card && !COST.test(nos(sheet)) && rowsOk(f, "ed"), "5. 飲み会 opened: no 費用 (no field, no card, no 家計簿に入れる); メモ right under 場所", { f, card, sheet: sheet.match(/.{0,20}(費用|家計簿).{0,20}/)?.[0] });
  await p.fill("#edPlace", "居酒屋 2階"); await p.click("#sheetSave"); await wait(p, 900);
  const e1 = await ev(p, "e1");
  const ex1 = await ls(p, "expenses");
  ok(e1 && e1.place === "居酒屋 2階" && e1.cost === 4000 && !e1.exMade && e1.time === "19:00" && JSON.stringify(ex1) === JSON.stringify(EXPENSES), "6. saved from the form: its 費用 (4,000 円) kept as it was; nothing put in 家計簿", { e1, ex1 });
  await closeSheet(p);

  // 7. ライブ (12/6, put in 家計簿 before): no 「費用 6,000円（家計簿に記録済み）」 in its day's list; opened, no
  // 「家計簿に記録しました」 nor 取り消す; its 費用 and the record of it kept
  await openDay(p, "12月6日");
  const list6 = await txt(p, "#calDayList");
  ok(nos(list6).includes("ライブ") && !COST.test(nos(list6)), "7. 12/6's list: ライブ without 「費用 6,000円（家計簿に記録済み）」", list6);
  await p.locator("#calDayList .row-btn", { hasText: "ライブ" }).first().click(); await wait(p, 800);
  const sheet6 = await txt(p, "#daySheet");
  ok(!(await p.$(".cal6-money, [data-k='money-undo']")) && !COST.test(nos(sheet6)) && !/取り消す/.test(sheet6), "7a. ライブ opened: no 「家計簿に記録しました」, no 取り消す", sheet6.match(/.{0,20}(費用|家計簿|取り消す).{0,20}/)?.[0]);
  await closeSheet(p);

  // 8. 複製 (飲み会; the day's list held down: its menu): 新しい予定 with its name and place, no 費用; saved without it
  await openDay(p, "12月4日");
  await p.locator("#calDayList li[data-ev]", { hasText: "飲み会" }).first().dispatchEvent("contextmenu"); await wait(p, 400);
  await p.click('#cal16Menu [data-k="m-copy"]'); await wait(p, 800);
  f = await form(p, "plan");
  ok((await p.inputValue("#planTitle")) === "飲み会" && (await p.inputValue("#planPlace")) === "居酒屋 2階" && !f.cost, "8. 複製: 新しい予定 with its name and place, no 費用", f);
  await p.click("#planSave"); await wait(p, 900);
  const copy = (await ls(p, "events")).find((e) => e.title === "飲み会" && e.id !== "e1");
  ok(copy && copy.place === "居酒屋 2階" && !("cost" in copy), "8a. the copy saved: no 費用", copy);
  await closeSheet(p);

  // 9. 前と同じにする (ライブ): 新しい予定 filled from it (its time and place), saved without 費用
  await p.click("#calAdd"); await wait(p, 800);
  await p.fill("#planTitle", "ライブ"); await wait(p, 400);
  await p.click("#planSame .cal6-same-btn"); await wait(p, 400);
  await setVal(p, "planDate", "2026-12-20"); await wait(p, 200);
  f = await form(p, "plan");
  ok((await p.inputValue("#planTime")) === "18:00" && (await p.inputValue("#planPlace")) === "ホール" && !f.cost, "9. 前と同じにする: its time and place filled in, no 費用", f);
  await p.click("#planSave"); await wait(p, 900);
  const again = (await ls(p, "events")).find((e) => e.title === "ライブ" && e.id !== "e2");
  ok(again && again.date === "2026-12-20" && again.place === "ホール" && !("cost" in again) && !("exMade" in again), "9a. saved: no 費用", again);
  await closeSheet(p);

  // 10. 予定を探す: 飲み会 and ライブ found without their 費用
  await p.click("#calFind"); await wait(p, 700);
  await p.fill("#findText", "飲み会"); await wait(p, 500);
  const f1 = await txt(p, "#findList");
  await p.fill("#findText", "ライブ"); await wait(p, 500);
  const f2 = await txt(p, "#findList");
  ok(nos(f1).includes("飲み会") && nos(f2).includes("ライブ") && !COST.test(nos(f1)) && !COST.test(nos(f2)), "10. 予定を探す: 飲み会 and ライブ without their 費用", { f1, f2 });
  await closeSheet(p);

  // 11–12. カレンダーでできること: 開いた予定 without 費用 (リンク its last: 写真・リンク till 予定の写真 was taken out,
  // 2026-12-07); nothing found by 「費用」
  await p.click("#calSettings"); await wait(p, 900);
  await p.evaluate(() => document.getElementById("cal18Help").scrollIntoView()); await wait(p, 200);
  await p.click("#cal18HelpOpen"); await wait(p, 400);
  const rows = await help(p), opened = rows.filter((r) => r[0] === "開いた予定");
  ok(opened.length > 0 && opened[opened.length - 1][1] === "リンク" && !rows.some((r) => /費用/.test(r[1] + r[2])),
    "11. カレンダーでできること: 開いた予定 without 「費用」「予定の費用を家計簿に入れます。」 (リンク its last)", opened);
  await p.fill("#cal18HelpFind", "費用"); await wait(p, 300);
  const none = await txt(p, "#cal18HelpList");
  ok(none.includes("に合うものはありません"), "12. 「費用」: nothing found", none);
  await closeSheet(p);

  // 13. 家計簿: the record put in for ライブ before kept, in 明細 (6,000 円)
  await go(p, "money");
  const xrow = await p.evaluate(() => document.querySelector('#exList > li[data-ex="x1"]')?.innerText.replace(/\s+/g, " ") ?? null);
  ok(xrow && xrow.includes("ライブ") && xrow.includes("6,000"), "13. 家計簿's 明細: ライブ 6,000 円 (put in before) kept", xrow);
  await go(p, "calendar");

  // 14. the other plans as they were (ライブ's 費用 and its record in 家計簿 too)
  const evs = await ls(p, "events");
  ok(["e2", "e3"].every((id, k) => JSON.stringify(evs.find((e) => e.id === id)) === JSON.stringify(EVENTS[k + 1])) && JSON.stringify(await ls(p, "expenses")) === JSON.stringify(EXPENSES),
    "14. ライブ and 授業 as they were (ライブ's 費用 and its record in 家計簿 too)", evs.filter((e) => ["e2", "e3"].includes(e.id)));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 15. 320 wide: 新しい予定 and the plan opened, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await q.click("#calAdd"); await wait(q, 800);
  await q.evaluate(() => document.getElementById("planPlace").scrollIntoView({ block: "center" })); await wait(q, 200);
  const nf = await form(q, "plan");
  await closeSheet(q);
  await openPlan(q, "12月4日", "飲み会");
  const ef = await form(q, "ed");
  ok(!nf.wide && !ef.wide && !nf.cost && !ef.cost && rowsOk(nf, "plan") && rowsOk(ef, "ed"), "15. 320 wide: no sideways scroll, no 費用, メモ under 場所", { nf, ef });
  ok(!q.errs.length && !q.real.length, "320 wide: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
