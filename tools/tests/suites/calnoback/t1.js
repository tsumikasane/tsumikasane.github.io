// カレンダー (the user's call, 2026-12-04, asked twice): 帰りの移動時間 taken out, the whole of it — in 新しい予定 and the
// plan opened, its field under 場所 (なし・10分…3時間) with when it gets you home under it (「○:○ ごろ着きます」); what it
// made: 「帰り ○分・○:○ ごろ着く」 in a day's list and 予定を探す (with 帰る時刻: 「23:30 に帰る・帰り 30 分・00:00 ごろ着く」),
// the band after a plan in 週 and 1日, the free hours after a plan, 帰る時刻's 「（○:○ ごろ着く）」 and そろそろ帰る時間's
// 「（帰りの移動 ○分・○:○ ごろ着く）」 (tools/REMOVED.md). None of it in the forms: 帰る時刻 right under 場所, as far from
// it as the rows are from each other; under it 「○:○ に出る」 alone; a new plan saved without one. The plans with one from
// before: nothing of it shown, busy to their end; a change saved from the form keeping it (the data as it was); 複製 and
// 前と同じにする making new plans without it. カレンダーでできること: 「支度」「支度の時間。」, nothing found by 「帰りの移動」.
// The other plans as they were; 320 wide, no sideways scroll; no errors; the real notification server never asked.
// (2026-12-07, the user's calls: 帰る時刻, 支度の時間, 締め切り and 持ち物・準備 taken out of the forms, and the plan's 複製: メモ
// right under 場所, as far from it as the rows are; nothing of 帰る時刻 nor 支度 in the day's list, the form or the
// notifications to come, their data kept; 面接 busy from its start; 複製 from the day's list held down (its menu);
// カレンダーでできること's row 「場所」 「地図や経路を開く。」)
// (カレンダーでできること: taken out at the user's call, 2026-12-09, tools/REMOVED.md, calnohelp: where this looked into it,
// it now finds none of it in the gear)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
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
const today = "2026-12-04";
const EVENTS = [
  { id: "e1", title: "面接", date: today, time: "14:00", endTime: "15:00", place: "〇〇ビル", prep: 30, travelBack: 20, createdAt: 1 },
  { id: "e2", title: "飲み会", date: today, time: "19:00", endTime: "22:00", place: "居酒屋", home: "23:30", travelBack: 30, createdAt: 2 },
  { id: "e3", title: "ゼミ", date: "2026-12-07", time: "10:00", endTime: "11:30", place: "研究棟", travelBack: 40, createdAt: 3 },
  { id: "e4", title: "授業", date: today, time: "11:00", endTime: "12:00", createdAt: 4 },
];
const BACK = /帰り|ごろ着/;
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
// a form (plan / ed): the rows shown from 場所 on, with the room above each; anything of 帰りの移動時間 in it (its field, its
// foot, a label naming it, 「…ごろ着きます」, 帰る時刻's 「（…ごろ着く）」)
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
    back: ["TravelBack", "TravelBackFoot"].some((k) => !!document.getElementById(f + k)) || labels.some((w) => w.includes("帰りの移動"))
      || (box ? /帰りの移動|ごろ着/.test(box.innerText) : false),
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
}, f);
// the rows as they should be: 場所, then メモ right under it (帰る時刻: taken out, 2026-12-07), as far apart as the rows are
// (as the row over 場所 and 場所)
const rowsOk = (f, x) => JSON.stringify(f.rows.map((r) => r.what)) === JSON.stringify([x + "Place", x + "MemoBtn"]) && f.rows[1].gap > 0 && f.rows[1].gap === f.room;
const catchShare = (p) => p.evaluate(() => { window.__shared = []; navigator.share = (d) => { window.__shared.push(d); return Promise.resolve(); }; });
const shared = (p) => p.evaluate(() => (window.__shared || []).map((x) => x.text || ""));
const bands = (p) => p.evaluate(() => [...document.querySelectorAll("#tgBody .tg-travel, #tgBody .cal8-back")].filter((x) => x.getClientRects().length).length);
async function device(b, hm = "10:00", o = {}) {
  const p = await phone(b, at(hm, today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  p.put = []; await p.context().route("https://push.example.test/**", (r) => { const q = r.request(); if (q.method() === "PUT") p.put.push({ path: new URL(q.url()).pathname, body: q.postData() }); return r.fulfill({ status: 404, contentType: "application/json", body: "{}" }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS }, "calendar"); await wait(p, 900);
  return p;
}
const openDay = async (p, md) => { await p.click(`#calGrid .cal-day[aria-label^="${md}"]`); await wait(p, 800); };
const openPlan = async (p, md, title) => { await openDay(p, md); await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await wait(p, 800); };
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1–3. 新しい予定: no 帰りの移動時間; メモ right under 場所 (帰る時刻: taken out, 2026-12-07); saved without one
  await p.click("#calAdd"); await wait(p, 800);
  let f = await form(p, "plan");
  ok(!f.back, "1. 新しい予定: no 帰りの移動時間 (no field, no foot, no label of it)", f);
  ok(rowsOk(f, "plan"), "2. 新しい予定: メモ right under 場所, as far from it as the rows are from each other", f);
  await p.fill("#planTitle", "打ち合わせ"); await setVal(p, "planDate", "2026-12-06"); await setVal(p, "planTime", "18:00"); await wait(p, 200);
  await p.fill("#planPlace", "駅前"); await p.dispatchEvent("#planPlace", "change"); await wait(p, 200);
  f = await form(p, "plan");
  ok(!f.back && rowsOk(f, "plan") && !(await p.$("#planHome, #planHomeFoot")), "2a. with a time and a place put in: no ごろ着く, メモ still right under 場所 (no 帰る時刻)", f);
  await p.click("#planSave"); await wait(p, 900);
  const made = (await ls(p, "events")).find((e) => e.title === "打ち合わせ");
  ok(made && made.date === "2026-12-06" && made.time === "18:00" && made.place === "駅前" && !("home" in made) && !("travelBack" in made), "3. saved: its place, no 帰りの移動時間 (nor 帰る時刻)", made);
  await closeSheet(p);

  // 4. the day's list: no 帰り after 面接 (20 分 kept) nor 飲み会 (30 分 kept); no 「23:30 に帰る」 nor 支度 (both taken out,
  // 2026-12-07; their data kept)
  await openDay(p, "12月4日");
  const list = await txt(p, "#calDayList");
  ok(nos(list).includes("面接") && nos(list).includes("飲み会") && !BACK.test(list) && !/に帰る|支度/.test(list), "4. the day's list: no 「帰り 20 分・15:20 ごろ着く」 nor 「帰り 30 分・00:00 ごろ着く」; no 「23:30 に帰る」 nor 支度", list);

  // 5. the free hours (文字で送る): 面接 busy from its start (14:00: its 支度 taken out, 2026-12-07) to its end (15:00, not
  // 15:20), ゼミ (12/7) to its end (11:30, not 12:10)
  await catchShare(p);
  await p.click("#dayShare"); await wait(p, 200);
  await p.click('#dayShareBox [data-share="free"]'); await wait(p, 400);
  const free = (await shared(p))[0] || "";
  ok(free.startsWith("空いている時間（12/4〜12/10・8時〜22時のうち）\n12月4日（金） 10:00〜11:00、12:00〜14:00、15:00〜19:00\n12月5日（土） 08:00〜22:00\n12月6日（日） 08:00〜18:00、19:00〜22:00\n12月7日（月） 08:00〜10:00、11:30〜22:00\n"),
    "5. the free hours: 面接 from its start (14:00), after its end (15:00) and ゼミ's (11:30), no way back after them", free);

  // 6–7. 面接 opened: no 帰りの移動時間, メモ right under 場所, no 支度 (taken out, 2026-12-07); saved, its 帰りの移動時間
  // and 支度 kept
  await p.locator("#calDayList .row-btn", { hasText: "面接" }).first().click(); await wait(p, 800);
  f = await form(p, "ed");
  const sheet = await txt(p, "#daySheet");
  ok(!f.back && rowsOk(f, "ed") && !BACK.test(sheet), "6. 面接 opened: no 帰りの移動時間 (no field, no 15:20 ごろ着きます); メモ right under 場所, as far as the rows are", { f, sheet: sheet.match(/.{0,20}(帰り|ごろ着).{0,20}/)?.[0] });
  ok(!(await p.$("#edPrep, #edPrepFoot")) && !sheet.includes("支度"), "6a. no 支度の時間 (taken out, 2026-12-07)", sheet.match(/.{0,20}支度.{0,20}/)?.[0]);
  await p.fill("#edPlace", "〇〇ビル 3階"); await p.click("#sheetSave"); await wait(p, 900);
  const e1 = await ev(p, "e1");
  ok(e1 && e1.place === "〇〇ビル 3階" && e1.travelBack === 20 && e1.prep === 30 && e1.time === "14:00" && e1.endTime === "15:00", "7. saved from the form: its 帰りの移動時間 (20 分) and 支度 (30 分) kept as they were", e1);
  await closeSheet(p);

  // 8. 飲み会 opened: no 帰りの移動時間, nor 帰る時刻 (taken out, 2026-12-07: no 「23:30 に出る」)
  await openPlan(p, "12月4日", "飲み会");
  f = await form(p, "ed");
  ok(!f.back && !(await p.$("#edHome, #edHomeFoot")) && !/に出る|23:30/.test(await txt(p, "#evEdit")), "8. 飲み会 opened: no 帰りの移動時間 nor 帰る時刻 (no 「23:30 に出る」)", { f, form: await txt(p, "#evEdit") });
  await closeSheet(p);

  // 9. ゼミ (12/7, 40 分): nothing of it in its day's list; 複製 (the day's list held down: its menu): 新しい予定 without it,
  // saved without it
  await openDay(p, "12月7日");
  const list7 = await txt(p, "#calDayList");
  ok(nos(list7).includes("10:00〜11:30") && !BACK.test(list7), "9. 12/7's list: ゼミ without 「帰り 40 分・12:10 ごろ着く」", list7);
  await p.locator("#calDayList li[data-ev]", { hasText: "ゼミ" }).first().dispatchEvent("contextmenu"); await wait(p, 400);
  // (複製 in the long press: taken out at the user's call, 2026-12-18, tools/REMOVED.md; the menu has none now, test calnoplancopy)
  const menu9 = await p.evaluate(() => ({ ks: [...document.querySelectorAll("#cal16MenuGroup [data-k]")].map((b) => b.dataset.k), words: document.getElementById("cal16Menu").innerText }));
  ok(menu9.ks.includes("m-share") && !menu9.ks.includes("m-copy") && !menu9.words.includes("複製"), "9. the long press: no 複製 (taken out, 2026-12-18)", menu9);
  await p.click("#cal16MenuNo"); await wait(p, 400);
  await closeSheet(p);

  // 10. 前と同じにする (面接): 新しい予定 filled from it (its time and place; its 支度 not: taken out, 2026-12-07), saved without
  // 帰りの移動時間
  await p.click("#calAdd"); await wait(p, 800);
  await p.fill("#planTitle", "面接"); await wait(p, 400);
  await p.click("#planSame .cal6-same-btn"); await wait(p, 400);
  await setVal(p, "planDate", "2026-12-08"); await wait(p, 200);
  f = await form(p, "plan");
  ok((await p.inputValue("#planTime")) === "14:00" && (await p.inputValue("#planPlace")) === "〇〇ビル 3階" && !(await p.$("#planPrep")) && !f.back, "10. 前と同じにする: its time and place filled in, no 帰りの移動時間", f);
  await p.click("#planSave"); await wait(p, 900);
  const again = (await ls(p, "events")).find((e) => e.title === "面接" && e.id !== "e1");
  ok(again && again.date === "2026-12-08" && again.time === "14:00" && !("prep" in again) && !("travelBack" in again), "10a. saved: no 帰りの移動時間 (nor 支度)", again);
  await closeSheet(p);

  // 11–13. the gear: no そろそろ帰る時間 (帰る時刻: taken out, 2026-12-07); カレンダーでできること: 「場所」, no 帰りの移動時間
  // (nor 支度); nothing found by 「帰りの移動」
  await p.click("#calSettings"); await wait(p, 900);
  const xs = await upload(p), up = said(xs);
  ok(!!xs && !/そろそろ帰る|に出る予定|ごろ着|帰りの移動|支度/.test(up), "11. sent to the notification server (これから届く予定のお知らせ, where it was listed, taken out 2026-12-10): no そろそろ帰る時間 (帰る時刻 taken out), no 帰りの移動 30 分・00:00 ごろ着く", up);
  ok(await p.evaluate(() => !document.getElementById("cal18Help") && !/できること/.test(document.getElementById("daySheet").innerText)), "12–13. カレンダーでできること: taken out (2026-12-09), none of it in the gear");
  await closeSheet(p);

  // 14. 週 and 1日 (12/4): no band after 面接 nor 飲み会, no 「帰り 30分」 in it; the plans drawn
  await openDay(p, "12月4日"); await closeSheet(p);
  await p.click('[data-view="week"]'); await wait(p, 900);
  const wk = { bands: await bands(p), plans: await p.locator("#tgBody .tg-ev", { hasText: "飲み会" }).count(), day: !!(await p.$('#tgBody .tg-col[data-day="2026-12-04"]')) };
  await p.click('#calDays [data-days="1"]'); await wait(p, 700);
  const one = { bands: await bands(p), plans: await p.locator("#tgBody .tg-ev", { hasText: "飲み会" }).count(), back: BACK.test(await txt(p, "#tgBody")) };
  ok(wk.day && wk.plans > 0 && wk.bands === 0 && one.plans > 0 && one.bands === 0 && !one.back, "14. 週 and 1日: no way back after a plan (面接, 飲み会), the plans drawn", { wk, one });
  await p.click('#calDays [data-days="7"]'); await wait(p, 500);
  await p.click('[data-view="month"]'); await wait(p, 700);

  // 15. 予定を探す: 面接 found without 「帰り 20 分・15:20 ごろ着く」
  await p.click("#calFind"); await wait(p, 700);
  await p.fill("#findText", "面接"); await wait(p, 500);
  const found = await txt(p, "#findList");
  ok(nos(found).includes("面接") && !BACK.test(found), "15. 予定を探す: 面接 without its way back", found);
  await closeSheet(p);

  // 16. the other plans as they were (飲み会's and ゼミ's 帰りの移動時間 too)
  const evs = await ls(p, "events");
  ok(["e2", "e3", "e4"].every((id, k) => JSON.stringify(evs.find((e) => e.id === id)) === JSON.stringify(EVENTS[k + 1])), "16. 飲み会, ゼミ and 授業 as they were (their 帰りの移動時間 too)", evs.filter((e) => ["e2", "e3", "e4"].includes(e.id)));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 17. 320 wide: 新しい予定 and the plan opened, no sideways scroll
  const q = await device(b, "10:00", { viewport: { width: 320, height: 700 } });
  await q.click("#calAdd"); await wait(q, 800);
  await q.evaluate(() => document.getElementById("planPlace").scrollIntoView({ block: "center" })); await wait(q, 200);
  const nf = await form(q, "plan");
  await closeSheet(q);
  await openPlan(q, "12月4日", "飲み会");
  const ef = await form(q, "ed");
  ok(!nf.wide && !ef.wide && !nf.back && !ef.back && rowsOk(nf, "plan") && rowsOk(ef, "ed"), "17. 320 wide: no sideways scroll, no 帰りの移動時間, メモ under 場所", { nf, ef });
  ok(!q.errs.length && !q.real.length, "320 wide: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
