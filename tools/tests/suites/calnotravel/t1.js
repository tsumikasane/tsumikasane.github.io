// カレンダー (the user's call, 2026-12-03, asked twice): 移動時間 taken out, the whole of it — in 新しい予定 and the plan
// opened, its field under 場所 (なし・10分…3時間) with the time to leave under it, and a place's 移動時間 remembered; what
// it made: the time to leave in a day's list (「移動 30 分・13:30 出発」), in 支度 (「（13:30 に出発）」) and そろそろ支度,
// 週's way there, the free hours before a plan, いまから向かいます's 「○:○ごろ着きます」, 移動が間に合わない, and
// つみあげる's きょうの準備 (its 出発, and from two hours before leaving) (tools/REMOVED.md). None of it in the forms:
// 帰りの移動時間 right under 場所, as far from it as the rows are from each other; a new plan saved without one. The plans
// with one from before: nothing of it shown, 支度 from the start; a change saved from the form keeping it (the data as it
// was); 複製 and 前と同じにする making new plans without it. 帰りの移動時間 and its band as before; the other plans as they
// were; the words naming it (the gear's 前の晩のお知らせ, カレンダーでできること, つみあげる's gear; このタイルについて taken out, 2026-12-07);
// 320 wide, no sideways scroll; no errors; the real notification server never asked.
// 帰りの移動時間 taken out at the user's call too (2026-12-04, tools/REMOVED.md, calnoback): 帰る時刻 right under 場所 now; no
// 帰り in a day's list, the free hours to 面接's end, no band after it in 週; its 帰りの移動時間 kept as its 移動時間 is (a change
// saved from the form keeping them), 前と同じにする without it; カレンダーでできること: 「支度」「支度の時間。」
// 帰る時刻, 支度, 持ち物・準備 and the plan's own 複製 taken out at the user's call too (2026-12-07, tools/REMOVED.md,
// calnofields, calnoedcards): メモ right under 場所 now; no 支度 in a day's list, the form nor the notices to come, the free
// hours to 面接's start; 前と同じにする without 支度; 前の晩のお知らせ without 持ち物 (its words taken out, 2026-12-09); きょうの準備 without 持ち物・準備
// (its このタイルについて taken out, 2026-12-07, homenoabout); 複製 from the long press; 面接's 支度 and 持ち物 kept; カレンダーでできること:
// no 支度
// (カレンダーでできること: taken out at the user's call, 2026-12-09, tools/REMOVED.md, calnohelp: where this looked into it,
// it now finds none of it in the gear)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { toTile, part } = require("../homeparts/parts");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
// what this device sends the notification server (the test's own) with its notifications on: its alarms (listed in the
// gear's これから届く予定のお知らせ till that was taken out at the user's call, 2026-12-10, calnoupcoming); its
// notifications put on for it and off again after
const upload = async (p) => {
  const n = p.put.length;
  await p.evaluate((P) => { localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })); document.dispatchEvent(new Event("visibilitychange")); }, P);
  for (let i = 0; i < 50 && !p.put.slice(n).some((x) => x.path === "/d/dev1"); i++) await p.waitForTimeout(200);
  await p.waitForTimeout(300); await p.evaluate((P) => localStorage.removeItem(P + "push"), P);
  const last = p.put.slice(n).filter((x) => x.path === "/d/dev1").pop();
  return last ? JSON.parse(last.body).alarms || [] : null;
};
const said = (xs) => (xs || []).map((a) => `${a.title} ${a.body || ""}`).join(" / ");
const today = "2026-12-03";
const EVENTS = [
  { id: "e1", title: "面接", date: today, time: "14:00", endTime: "15:00", place: "〇〇ビル", travel: 30, prep: 30, travelBack: 20, checks: [{ id: "c1", text: "履歴書" }], createdAt: 1 },
  { id: "e2", title: "買い物", date: "2026-12-04", time: "15:00", endTime: "16:00", place: "モール", travel: 20, createdAt: 2 },
  { id: "e3", title: "ランチ", date: today, time: "11:30", endTime: "12:30", place: "駅前カフェ", travel: 15, createdAt: 3 },
  { id: "e4", title: "授業", date: today, time: "12:30", endTime: "13:45", createdAt: 4 },
];
// (「場所」 「地図や経路を開く。」, 予定を入れる's last: taken out with 場所's 地図 and 経路 at the user's call, 2026-12-09. It was
// 「帰りの移動時間・支度」 till 帰りの移動時間 was taken out, 2026-12-04; 「支度」 till 支度 was, 2026-12-07)
const SHIFT = [{ id: "h1", date: today, start: "17:00", end: "21:00", rest: 0, createdAt: 1 }];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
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
// a form (plan / ed): the rows shown from 場所 on, with the room above each; anything of 移動時間 in it (its field, its
// foot, a label naming it alone, 「…に出発」, 「…までの移動時間を、前と同じ…」)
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
    travel: ["Travel", "TravelFoot", "TravelMemo"].some((k) => !!document.getElementById(f + k)) || labels.includes("移動時間")
      || (box ? /に出発|までの移動時間/.test(box.innerText) : false),
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
}, f);
// the rows as they should be: 場所, then メモ (帰りの移動時間 there till it was taken out, 2026-12-04; 帰る時刻 and the rest
// till 2026-12-07), as far from it as 場所 is from the row over it
const rowsOk = (f, x) => JSON.stringify(f.rows.map((r) => r.what)) === JSON.stringify([x + "Place", x + "MemoBtn"]) && f.rows[1].gap > 0 && f.rows[1].gap === f.room;
const catchShare = (p) => p.evaluate(() => { window.__shared = []; navigator.share = (d) => { window.__shared.push(d); return Promise.resolve(); }; });
const shared = (p) => p.evaluate(() => (window.__shared || []).map((x) => x.text || ""));
async function device(b, hm = "10:00", hash = "calendar", o = {}, more = {}) {
  const p = await phone(b, at(hm, today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  p.put = []; await p.context().route("https://push.example.test/**", (r) => { const q = r.request(); if (q.method() === "PUT") p.put.push({ path: new URL(q.url()).pathname, body: q.postData() }); return r.fulfill({ status: 404, contentType: "application/json", body: "{}" }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, ...more }, hash); await wait(p, 900);
  return p;
}
const openDay = async (p, md) => { await p.click(`#calGrid .cal-day[aria-label^="${md}"]`); await wait(p, 800); };
const openPlan = async (p, md, title) => { await openDay(p, md); await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await wait(p, 800); };
// the long press's menu on a plan in the day's list (the plan's own 複製 taken out, 2026-12-07)
// (the long press's 複製 taken out too, at the user's call, 2026-12-18: what the menu offers)
const held = async (p, md, title) => {
  await openDay(p, md);
  await p.locator("#calDayList li[data-ev]", { hasText: title }).first().dispatchEvent("contextmenu"); await wait(p, 400);
  return p.$$eval("#cal16Menu [data-k]", (a) => a.filter((x) => x.getClientRects().length).map((x) => x.dataset.k));
};
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1–3. 新しい予定: no 移動時間; メモ right under 場所 (帰りの移動時間 taken out too, 2026-12-04; 帰る時刻…, 2026-12-07); saved without one
  await p.click("#calAdd"); await wait(p, 800);
  let f = await form(p, "plan");
  ok(!f.travel, "1. 新しい予定: no 移動時間 (no field, no foot, no label of it)", f);
  ok(rowsOk(f, "plan"), "2. 新しい予定: メモ right under 場所 (帰りの移動時間, 帰る時刻… taken out too), as far from it as 場所 from the row over it", f);
  await p.fill("#planTitle", "打ち合わせ"); await setVal(p, "planDate", "2026-12-06"); await setVal(p, "planTime", "15:00"); await wait(p, 200);
  await p.fill("#planPlace", "駅前"); await p.dispatchEvent("#planPlace", "change"); await wait(p, 300);
  f = await form(p, "plan");
  ok(!f.travel && rowsOk(f, "plan"), "2a. with a time and a place put in: no 移動時間 nor 出発, メモ still right under 場所", f);
  await p.evaluate(() => document.getElementById("planPlace").scrollIntoView({ block: "center" })); await wait(p, 300);
  await p.screenshot({ path: out + "/calnotravel.png" });
  await p.click("#planSave"); await wait(p, 900);
  const made = (await ls(p, "events")).find((e) => e.title === "打ち合わせ");
  ok(made && made.date === "2026-12-06" && made.time === "15:00" && made.place === "駅前" && !("travel" in made), "3. saved: its place, no 移動時間", made);
  await closeSheet(p);

  // 4. the day's list: no 移動 nor 出発 (no 移動が間に合いません after 授業); no 帰り (帰りの移動時間 taken out, 2026-12-04);
  // no 支度 (taken out, 2026-12-07; 面接's from its start, 13:30, till then)
  await openDay(p, "12月3日");
  const list = await txt(p, "#calDayList");
  ok(!/移動|出発|支度/.test(list) && list.includes("面接") && !/帰り|ごろ着く/.test(list),
    "4. the day's list: no 「移動 30 分・13:30 出発」 nor 「移動が間に合いません」; no 支度; no 「帰り 20 分・15:20 ごろ着く」", list);

  // 5. the free hours (文字で送る): from the starts (ランチ's 11:30, not 11:15), 面接 from its start (14:00; from its 支度, 13:30,
  // till that was taken out, 2026-12-07: 13:45〜14:00 under the 30 minutes a gap needs) to its end (15:00; to its way back,
  // 15:20, till 帰りの移動時間 was taken out, 2026-12-04)
  await catchShare(p);
  await p.click("#dayShare"); await wait(p, 200);
  await p.click('#dayShareBox [data-share="free"]'); await wait(p, 400);
  const free = (await shared(p))[0] || "";
  ok(free.startsWith("空いている時間（12/3〜12/9・8時〜22時のうち）\n12月3日（木） 10:00〜11:30、15:00〜22:00\n12月4日（金） 08:00〜15:00、16:00〜22:00\n"),
    "5. the free hours: to ランチ's start (11:30) and 買い物's (15:00), after 面接's end (15:00: no way back)", free);

  // 6–7. 面接 opened: no 移動時間 nor 帰りの移動時間, メモ right under 場所, no 支度, no 移動が間に合わない; saved, its 移動時間,
  // 帰りの移動時間, 支度 and 持ち物 kept
  await p.locator("#calDayList .row-btn", { hasText: "面接" }).first().click(); await wait(p, 800);
  f = await form(p, "ed");
  const sheet = await txt(p, "#daySheet");
  ok(!f.travel && rowsOk(f, "ed") && !/移動時間|出発/.test(sheet), "6. 面接 opened: no 移動時間 nor 帰りの移動時間 (no field, no 13:30 に出発); メモ right under 場所, as far as the rows are", { f, sheet: sheet.match(/移動時間|出発/)?.[0] });
  ok(!(await p.$("#edTravelBack, #edPrep, #edPrepFoot")) && !/支度/.test(sheet) && !(await p.isVisible("#edLate")),
    "6a. no 支度の時間 (taken out, 2026-12-07; 「13:30 から支度」 till then) nor 帰りの移動時間 (taken out); no 移動が間に合わない", { sheet: sheet.match(/.{0,20}支度.{0,20}/)?.[0], late: await txt(p, "#edLate") });
  await p.fill("#edPlace", "〇〇ビル 3階"); await p.click("#sheetSave"); await wait(p, 900);
  const e1 = (await ls(p, "events")).find((e) => e.id === "e1");
  ok(e1 && e1.place === "〇〇ビル 3階" && e1.travel === 30 && e1.prep === 30 && e1.travelBack === 20 && e1.time === "14:00" && JSON.stringify(e1.checks) === JSON.stringify(EVENTS[0].checks),
    "7. saved from the form: its 移動時間, 帰りの移動時間, 支度 and 持ち物・準備 kept as they were", e1);
  await closeSheet(p);

  // 8. ランチ (today, at 駅前カフェ): 待ち合わせの連絡 kept; いまから向かいます without 「○:○ごろ着きます」
  await openPlan(p, "12月3日", "ランチ");
  ok((await txt(p, ".cal12-meet .cal12-head")) === "待ち合わせの連絡（11:30から）", "8. 待ち合わせの連絡 kept (ランチ, at a place)", await txt(p, ".cal12-meet"));
  await catchShare(p);
  for (const w of ["いまから向かいます", "10分おくれます"]) { await p.click(`.cal12-meet [data-msg="${w}"]`); await wait(p, 200); }
  const words = await shared(p);
  ok(JSON.stringify(words) === JSON.stringify(["いまから向かいます。", "すみません、10分ほどおくれます（11:40ごろ着きます）。"]), "8a. its words: いまから向かいます。 (no ごろ着きます by its 移動時間), おくれます as before", words);
  await closeSheet(p);

  // 9. 複製 of 買い物 (the long press's; the plan's own taken out, 2026-12-07; 新しい予定 without 移動時間, saved without
  // it, till the long press's was taken out too at the user's call, 2026-12-18): none in the menu, no copy made
  const menu = await held(p, "12月4日", "買い物");
  ok(!menu.includes("m-copy") && menu.includes("m-del"), "9. the long press's menu: no 複製 (taken out, 2026-12-18)", menu);
  await p.click("#cal16MenuNo"); await wait(p, 400);
  ok((await ls(p, "events")).filter((e) => e.title === "買い物").length === 1, "9a. no copy of 買い物 made");
  await closeSheet(p);

  // 10. 前と同じにする (面接): 新しい予定 filled from it (its time and place; its 支度 till that was taken out, 2026-12-07), saved
  // without 移動時間 nor 帰りの移動時間 (taken out, 2026-12-04), 支度 nor 持ち物
  await p.click("#calAdd"); await wait(p, 800);
  await p.fill("#planTitle", "面接"); await wait(p, 400);
  await p.click("#planSame .cal6-same-btn"); await wait(p, 400);
  await setVal(p, "planDate", "2026-12-08"); await wait(p, 200);
  f = await form(p, "plan");
  ok((await p.inputValue("#planTime")) === "14:00" && (await p.inputValue("#planPlace")) === "〇〇ビル 3階" && !(await p.$("#planTravelBack, #planPrep")) && !f.travel,
    "10. 前と同じにする: its time and place filled in, no 移動時間 nor 帰りの移動時間, no 支度", f);
  await p.click("#planSave"); await wait(p, 900);
  const again = (await ls(p, "events")).find((e) => e.title === "面接" && e.id !== "e1");
  ok(again && again.date === "2026-12-08" && again.time === "14:00" && !("prep" in again) && !("checks" in again) && !("travelBack" in again) && !("travel" in again),
    "10a. saved: no 移動時間 nor 帰りの移動時間, no 支度 nor 持ち物", again);
  await closeSheet(p);

  // 11–13. the gear: no そろそろ支度 (taken out, 2026-12-07; for 面接 at 13:30 till then), no 出発; 前の晩のお知らせ's words
  // taken out (2026-12-09), so neither 出発の時刻 nor 持ち物; カレンダーでできること: 場所 last (「支度」 till 2026-12-07), no 移動時間・出発, no 支度
  await p.click("#calSettings"); await wait(p, 900);
  const xs = await upload(p), up = said(xs);
  ok(!!xs && !/支度|出発/.test(up), "11. sent to the notification server (これから届く予定のお知らせ, where it was listed, taken out 2026-12-10): no そろそろ支度, no 出発", up);
  ok((await txt(p, "#calEveFoot")) === "", "12. 前の晩のお知らせ (off): no words at all (taken out, 2026-12-09), so no 出発の時刻 nor 持ち物", await txt(p, "#calEveFoot"));
  ok(await p.evaluate(() => !document.getElementById("cal18Help") && !/できること/.test(document.getElementById("daySheet").innerText)), "13. カレンダーでできること: taken out (2026-12-09), none of it in the gear");
  await closeSheet(p);

  // 14. 週: no way there (ランチ's, 面接's, 買い物's); no way back (面接's 15:00–15:20 till 帰りの移動時間 was taken out, 2026-12-04)
  await p.click('[data-view="week"]'); await wait(p, 900);
  const bands = await p.evaluate(() => [...document.querySelectorAll(".tg-travel")].filter((x) => x.getClientRects().length).map((x) => [x.classList.contains("cal8-back") ? "back" : "there", Math.round(parseFloat(x.style.top) * 14.4), Math.round(parseFloat(x.style.height) * 14.4)]));
  ok(JSON.stringify(bands) === "[]" && (await p.locator(".tg-ev", { hasText: "面接" }).count()) > 0, "14. 週: no way there, no way back (面接 itself drawn)", bands);
  await p.click('[data-view="month"]'); await wait(p, 700);

  // 15. the other plans as they were (their 移動時間 too)
  const evs = await ls(p, "events");
  ok(["e2", "e3", "e4"].every((id, k) => JSON.stringify(evs.find((e) => e.id === id)) === JSON.stringify(EVENTS[k + 1])), "15. 買い物, ランチ and 授業 as they were (their 移動時間 too)", evs.filter((e) => ["e2", "e3", "e4"].includes(e.id)));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 16–18. つみあげる at 9:00, a shift today: no 出発 on it; きょうの準備 (its バイト there till then, no 出発 nor 持ち物・準備 in
  // it) taken out with its tile at the user's call, 2026-12-15 (homenoprepmissed); a tile's menu with no このタイルについて
  // (taken out at the user's call, 2026-12-07, homenoabout) and the gear without 移動時間 (nor きょうの準備's hours now)
  const m = await device(b, "09:00", "home", {}, { shifts: SHIFT });
  const home9 = await txt(m, "#homeTiles");
  ok((await toTile(m, "prep")) === null && !home9.includes("出発") && !home9.includes("きょうの準備"), "16. つみあげる at 9:00: no 「13:30 に出発（14:00 面接）」, no きょうの準備 (taken out 2026-12-15)", home9.slice(0, 200));
  await part(m, "todo"); // (looked for in both parts, 完了 left showing: back to まだ, ToDo's)
  await m.evaluate(() => document.querySelector('#homeTiles > .tile[data-tile="todo"]').dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }))); await wait(m, 400);
  const about = await m.evaluate(() => ({ menu: !!document.getElementById("h2TileMenu")?.open, items: [...document.querySelectorAll("#h2TileGroup button")].map((x) => x.textContent), guide: !!document.getElementById("h6Guide") }));
  ok(about.menu && !about.items.includes("このタイルについて") && about.items.includes("タイルの設定") && !about.guide, "17. ToDo's menu: no このタイルについて (taken out at the user's call, 2026-12-07)", about);
  await m.keyboard.press("Escape"); await wait(m, 400);
  await m.click("#homeSettings"); await wait(m, 700);
  const gear = await m.evaluate(() => document.getElementById("daySheet")?.innerText || document.body.innerText);
  // (the words after it, 「夜のタイルは、あしたの準備です。…」: taken out at the user's call, 2026-12-07, homeshownote)
  ok(!gear.includes("移動時間") && !gear.includes("出発") && !gear.includes("きょうの準備") && gear.includes("夜のタイル"), "18. つみあげる's gear: no 「…移動時間のある予定の出発2時間前からも出ます。」, 夜のタイル's hours as before (きょうの準備's taken out with its tile, 2026-12-15)", gear.match(/.{0,30}(移動時間|出発).{0,30}/)?.[0]);
  ok(!m.errs.length && !m.real.length, "つみあげる: no page errors, the real notification server never asked", { errs: m.errs, real: m.real });

  // 19. つみあげる at 12:00 (out of the morning's hours, 1 hour 30 before 面接's time to leave): no きょうの準備
  const n = await device(b, "12:00", "home");
  ok((await toTile(n, "prep")) === null, "19. 12:00: no きょうの準備 (not from two hours before leaving)", await txt(n, '[data-tile="prep"]'));
  ok(!n.errs.length && !n.real.length, "12:00: no page errors, the real notification server never asked", { errs: n.errs, real: n.real });

  // 20. 320 wide: 新しい予定 and the plan opened, no sideways scroll
  const q = await device(b, "10:00", "calendar", { viewport: { width: 320, height: 700 } });
  await q.click("#calAdd"); await wait(q, 800);
  await q.evaluate(() => document.getElementById("planPlace").scrollIntoView({ block: "center" })); await wait(q, 200);
  const nf = await form(q, "plan");
  await closeSheet(q);
  await openPlan(q, "12月3日", "面接");
  const ef = await form(q, "ed");
  ok(!nf.wide && !ef.wide && !nf.travel && !ef.travel, "20. 320 wide: no sideways scroll, no 移動時間", { nf, ef });
  ok(!q.errs.length && !q.real.length, "320 wide: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
