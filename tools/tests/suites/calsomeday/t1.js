// カレンダー's 予定の検索, its 日にち未定の予定 (the user's call, 2026-12-02: 「カレンダーの予定検索の「日にち未定の予定 追加
// いつか行きたい・やりたいけれど、日にちが決まっていない予定をメモしておけます。」を削除して」, asked twice): putting one in by name
// (its field and 追加) and the words under them taken out, and nothing of it there while it holds nothing (its heading
// too). Kept: a plan put off with 日にち未定に戻す（延期） (その14 ⑨) listed there as before, as 日にち未定の予定（1）, with
// 日を決める and 削除 (and no field, 追加 or words); 日を決める's plan added, the list gone again; 削除 the same. 予定の時間
// not there (taken out 2026-12-02, as 空き時間を探す and これからの予定 were); no errors.
// 日にち未定に戻す（延期） taken out too at the user's call (2026-12-07, tools/REMOVED.md, calnoedcards): not offered in the
// plan opened, the plan left on the calendar; the plans put off with it before kept in the list as before (日を決める, 削除)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-02";
const C = (d) => Date.parse(`${d}T20:00:00+09:00`);
const EVENTS = [
  { id: "e1", title: "歯医者", date: "2026-12-08", time: "16:00", endTime: "16:30", createdAt: C("2026-11-20") },
  { id: "e2", title: "ゼミ発表", date: "2026-12-10", time: "13:00", endTime: "14:30", createdAt: C("2026-11-21") },
  { id: "e3", title: "クリスマス", date: "2026-12-24", createdAt: C("2026-11-22") },
];
const WORDS = /いつか行きたい|やりたいけれど|日にちが決まっていない予定|メモしておけます/;
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const someday = async (p) => ((await ls(p, "settings")).find((x) => x.id === "calendar") || {}).someday || [];
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
const openFind = async (p) => { await closeSheet(p); await p.click("#calFind"); await wait(p, 800); };
const openPlan = async (p, md, title) => {
  await closeSheet(p);
  await p.evaluate((md) => [...document.querySelectorAll(".cal-day")].find((x) => x.getAttribute("aria-label").startsWith(md)).click(), md); await wait(p, 700);
  await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await wait(p, 700);
};
const isHead = (h) => h.startsWith("日にち未定の予定");
// what 予定の検索 shows of it
const find = (p) => p.evaluate(() => {
  const f = document.getElementById("findView"), card = f.querySelector(".cal5-some");
  return { shown: !f.hidden, heads: [...f.querySelectorAll("h3.group-head")].map((h) => h.textContent), text: f.innerText,
    field: !!document.getElementById("cal5SomeText") || !!f.querySelector(".cal5-some-add, #findList input"),
    add: [...f.querySelectorAll("button")].some((b) => b.textContent.trim() === "追加"),
    card: !!card, rows: card ? [...card.querySelectorAll(".cal5-some-row .text")].map((x) => x.textContent) : [],
    go: card ? card.querySelectorAll(".cal5-some-go").length : 0, del: card ? [...card.querySelectorAll("button.del")].map((b) => b.getAttribute("aria-label")) : [] };
});
// a plan put off before (日にち未定に戻す（延期）, till that was taken out, 2026-12-07): off the calendar, in the list
const OFF = (e, k) => ({ events: EVENTS.filter((x) => x.id !== e.id), settings: [{ id: "calendar", someday: [{ id: "s" + k, t: e.title, at: C("2026-11-25") }], updatedAt: C("2026-11-25") }] });
async function device(b, data) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1 });
  await seed(p, data, "calendar"); await wait(p, 800);
  return p;
}
(async () => {
  const b = await chromium.launch();
  let p = await device(b, { events: EVENTS });
  const errs = [];
  // 1. 予定の検索, nothing put off: nothing of 日にち未定の予定 (no heading, field, 追加 or words)
  await openFind(p);
  let v = await find(p);
  ok(v.shown && !v.card && !v.field && !v.add && !v.heads.some(isHead) && !v.text.includes("日にち未定") && !WORDS.test(v.text), "1. 予定の検索: no 日にち未定の予定, field, 追加 or words", { heads: v.heads, card: v.card, field: v.field, add: v.add });
  // 2. 予定の時間 (空き時間を探す and これからの予定, then 予定の時間 too: taken out at the user's call, 2026-12-02,
  // tools/REMOVED.md): not there
  ok(!v.heads.includes("予定の時間"), "2. 予定の時間: taken out too", v.heads);
  await p.locator("#findView").screenshot({ path: out + "/calsomeday-empty.png" }).catch(() => {});
  // 3. 歯医者 opened: no 日にち未定に戻す（延期） (その14 ⑨, taken out at the user's call, 2026-12-07); on the calendar still
  await openPlan(p, "12月8日", "歯医者");
  const sheet = await p.evaluate(() => document.getElementById("daySheet").innerText);
  ok(!(await p.$("#cal14Later, #cal14LaterCard")) && !/日にち未定に戻す|延期/.test(sheet), "3. 日にち未定に戻す（延期）: not offered", sheet.match(/.{0,20}(日にち未定|延期).{0,20}/)?.[0]);
  ok((await ls(p, "events")).some((e) => e.id === "e1") && !(await someday(p)).length, "3. 歯医者 on the calendar still, nothing in 日にち未定", await someday(p));
  errs.push(...p.errs);
  // 4. 歯医者 put off before: 予定の検索: 日にち未定の予定（1）, 歯医者 with 日を決める and 削除; no field, 追加 or words
  p = await device(b, OFF(EVENTS[0], 1));
  await openFind(p);
  v = await find(p);
  ok(v.heads.includes("日にち未定の予定（1）") && JSON.stringify(v.rows) === '["歯医者"]' && v.go === 1 && JSON.stringify(v.del) === '["「歯医者」を削除"]', "4. 日にち未定の予定（1）: 歯医者, 日を決める and 削除", { heads: v.heads, rows: v.rows, go: v.go, del: v.del });
  ok(!v.field && !v.add && !WORDS.test(v.text), "4. no field, 追加 or words", { field: v.field, add: v.add });
  await p.locator("#findView").screenshot({ path: out + "/calsomeday-one.png" }).catch(() => {});
  // 5. 日を決める: a new plan of that name, today's; added, it goes from the list
  await p.locator(".cal5-some-go", { hasText: "日を決める" }).first().click(); await wait(p, 800);
  ok((await p.inputValue("#planTitle")) === "歯医者" && (await p.inputValue("#planDate")) === today, "5. 日を決める: a new plan of that name, today");
  await p.click("#planSave"); await wait(p, 900);
  ok((await ls(p, "events")).some((e) => e.title === "歯医者" && e.date === today) && !(await someday(p)).length, "5. added, and gone from the list", await someday(p));
  // 6. 予定の検索: nothing of it again
  await openFind(p);
  v = await find(p);
  ok(!v.card && !v.heads.some(isHead) && !v.field && !v.add && !WORDS.test(v.text), "6. the list empty again: nothing of it", v.heads);
  errs.push(...p.errs);
  // 7. ゼミ発表 put off before, and 削除 in the list (pressed twice): gone; 予定の検索 opened again, nothing of it left
  p = await device(b, OFF(EVENTS[1], 2));
  await openFind(p);
  ok(JSON.stringify((await find(p)).rows) === '["ゼミ発表"]', "7. ゼミ発表 put off, listed");
  const del = p.locator(".cal5-some button.del").first();
  await del.click(); await wait(p, 300); await del.click(); await wait(p, 900);
  ok(!(await someday(p)).length, "7. 削除: gone from the list", await someday(p));
  await openFind(p);
  v = await find(p);
  ok(!v.card && !v.heads.some(isHead) && !v.field && !WORDS.test(v.text), "7. 予定の検索 again: nothing of it left", v.heads);
  errs.push(...p.errs);
  ok(!errs.length, "no page errors", errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
