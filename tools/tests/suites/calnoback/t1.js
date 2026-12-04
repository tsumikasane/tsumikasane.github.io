// カレンダー (the user's call, 2026-12-04, asked twice): 帰りの移動時間 taken out, the whole of it — in 新しい予定 and the
// plan opened, its field under 場所 (なし・10分…3時間) with when it gets you home under it (「○:○ ごろ着きます」); what it
// made: 「帰り ○分・○:○ ごろ着く」 in a day's list and 予定を探す (with 帰る時刻: 「23:30 に帰る・帰り 30 分・00:00 ごろ着く」),
// the band after a plan in 週 and 1日, the free hours after a plan, 帰る時刻's 「（○:○ ごろ着く）」 and そろそろ帰る時間's
// 「（帰りの移動 ○分・○:○ ごろ着く）」 (tools/REMOVED.md). None of it in the forms: 帰る時刻 right under 場所, as far from
// it as the rows are from each other; under it 「○:○ に出る」 alone; a new plan saved without one. The plans with one from
// before: nothing of it shown, busy to their end; a change saved from the form keeping it (the data as it was); 複製 and
// 前と同じにする making new plans without it. カレンダーでできること: 「支度」「支度の時間。」, nothing found by 「帰りの移動」.
// The other plans as they were; 320 wide, no sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-04";
const EVENTS = [
  { id: "e1", title: "面接", date: today, time: "14:00", endTime: "15:00", place: "〇〇ビル", prep: 30, travelBack: 20, createdAt: 1 },
  { id: "e2", title: "飲み会", date: today, time: "19:00", endTime: "22:00", place: "居酒屋", home: "23:30", travelBack: 30, createdAt: 2 },
  { id: "e3", title: "ゼミ", date: "2026-12-07", time: "10:00", endTime: "11:30", place: "研究棟", travelBack: 40, createdAt: 3 },
  { id: "e4", title: "授業", date: today, time: "11:00", endTime: "12:00", createdAt: 4 },
];
const HELP_ROW = ["予定を入れる", "支度", "支度の時間。"];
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
  const place = document.getElementById(f + "Place")?.closest(".cal3-place"), box = place?.parentElement, sheet = document.getElementById("daySheet");
  const shown = (x) => x.getClientRects().length > 0, kids = box ? [...box.children].filter(shown) : [];
  const what = (x) => (x.matches("label") ? "label:" + x.getAttribute("for") : x.id || [...x.querySelectorAll("input, select")].map((y) => y.id).join(","));
  const i = kids.indexOf(place);
  const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  const labels = box ? [...box.querySelectorAll("label, .flabel")].filter(shown).map((x) => x.textContent.trim()) : [];
  return { rows: i < 0 ? [] : kids.slice(i, i + 6).map((x, k, a) => ({ what: what(x), gap: k ? gapOf(a[k - 1], x) : null })),
    back: ["TravelBack", "TravelBackFoot"].some((k) => !!document.getElementById(f + k)) || labels.some((w) => w.includes("帰りの移動"))
      || (box ? /帰りの移動|ごろ着/.test(box.innerText) : false),
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
}, f);
// the rows as they should be: 場所, then 帰る時刻 (its label and field), then the next row (after its foot, when that
// shows), as far apart as the rows are
const rowsOk = (f, x) => {
  const j = f.rows.findIndex((r, k) => k > 2 && r.what.startsWith("label:"));
  return JSON.stringify(f.rows.slice(0, 3).map((r) => r.what)) === JSON.stringify([x + "Place", "label:" + x + "Home", x + "Home"])
    && j > 2 && f.rows[1].gap > 0 && f.rows[1].gap === f.rows[j].gap;
};
const help = (p) => p.evaluate(() => [...document.querySelectorAll("#cal18HelpList section")].filter((s) => s.getClientRects().length).flatMap((s) =>
  [...s.querySelectorAll("dt")].filter((dt) => dt.getClientRects().length).map((dt) => [s.querySelector("h4")?.textContent, dt.textContent, dt.nextElementSibling?.matches("dd") ? dt.nextElementSibling.textContent : null])));
const catchShare = (p) => p.evaluate(() => { window.__shared = []; navigator.share = (d) => { window.__shared.push(d); return Promise.resolve(); }; });
const shared = (p) => p.evaluate(() => (window.__shared || []).map((x) => x.text || ""));
const bands = (p) => p.evaluate(() => [...document.querySelectorAll("#tgBody .tg-travel, #tgBody .cal8-back")].filter((x) => x.getClientRects().length).length);
async function device(b, hm = "10:00", o = {}) {
  const p = await phone(b, at(hm, today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS }, "calendar"); await wait(p, 900);
  return p;
}
const openDay = async (p, md) => { await p.click(`#calGrid .cal-day[aria-label^="${md}"]`); await wait(p, 800); };
const openPlan = async (p, md, title) => { await openDay(p, md); await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await wait(p, 800); };
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1–3. 新しい予定: no 帰りの移動時間; 帰る時刻 right under 場所, 「21:00 に出る」 alone under it; saved without one
  await p.click("#calAdd"); await wait(p, 800);
  let f = await form(p, "plan");
  ok(!f.back, "1. 新しい予定: no 帰りの移動時間 (no field, no foot, no label of it)", f);
  ok(rowsOk(f, "plan"), "2. 新しい予定: 帰る時刻 right under 場所, as far from it as the rows are from each other", f.rows);
  await p.fill("#planTitle", "打ち合わせ"); await setVal(p, "planDate", "2026-12-06"); await setVal(p, "planTime", "18:00"); await wait(p, 200);
  await p.fill("#planPlace", "駅前"); await p.dispatchEvent("#planPlace", "change"); await wait(p, 200);
  await setVal(p, "planHome", "21:00"); await wait(p, 200);
  f = await form(p, "plan");
  ok(!f.back && rowsOk(f, "plan") && (await txt(p, "#planHomeFoot")) === "21:00 に出る", "2a. with a time, a place and 帰る時刻 put in: 「21:00 に出る」 alone (no ごろ着く), 帰る時刻 still right under 場所", { f, foot: await txt(p, "#planHomeFoot") });
  await p.click("#planSave"); await wait(p, 900);
  const made = (await ls(p, "events")).find((e) => e.title === "打ち合わせ");
  ok(made && made.date === "2026-12-06" && made.time === "18:00" && made.place === "駅前" && made.home === "21:00" && !("travelBack" in made), "3. saved: its place and 帰る時刻, no 帰りの移動時間", made);
  await closeSheet(p);

  // 4. the day's list: no 帰り after 面接 (20 分 kept) nor 飲み会 (30 分 kept); 「23:30 に帰る」 alone; 支度 as before
  await openDay(p, "12月4日");
  const list = await txt(p, "#calDayList");
  ok(!BACK.test(list) && nos(list).includes("23:30に帰る") && nos(list).includes("支度30分・13:30から"), "4. the day's list: no 「帰り 20 分・15:20 ごろ着く」 nor 「帰り 30 分・00:00 ごろ着く」; 「23:30 に帰る」, 支度 from 13:30", list);

  // 5. the free hours (文字で送る): 面接 busy to its end (15:00, not 15:20), ゼミ (12/7) to its end (11:30, not 12:10)
  await catchShare(p);
  await p.click("#dayShare"); await wait(p, 200);
  await p.click('#dayShareBox [data-share="free"]'); await wait(p, 400);
  const free = (await shared(p))[0] || "";
  ok(free.startsWith("空いている時間（12/4〜12/10・8時〜22時のうち）\n12月4日（金） 10:00〜11:00、12:00〜13:30、15:00〜19:00\n12月5日（土） 08:00〜22:00\n12月6日（日） 08:00〜18:00、19:00〜22:00\n12月7日（月） 08:00〜10:00、11:30〜22:00\n"),
    "5. the free hours: after 面接's end (15:00) and ゼミ's (11:30), no way back after them", free);

  // 6–7. 面接 opened: no 帰りの移動時間, 帰る時刻 right under 場所, 支度 as it was; saved, its 帰りの移動時間 kept
  await p.locator("#calDayList .row-btn", { hasText: "面接" }).first().click(); await wait(p, 800);
  f = await form(p, "ed");
  const sheet = await txt(p, "#daySheet");
  ok(!f.back && rowsOk(f, "ed") && !BACK.test(sheet), "6. 面接 opened: no 帰りの移動時間 (no field, no 15:20 ごろ着きます); 帰る時刻 right under 場所, as far as the rows are", { f, sheet: sheet.match(/.{0,20}(帰り|ごろ着).{0,20}/)?.[0] });
  ok((await p.inputValue("#edPrep")) === "30" && (await txt(p, "#edPrepFoot")).startsWith("13:30 から支度"), "6a. its 支度の時間 as it was (13:30 から支度)", await txt(p, "#edPrepFoot"));
  await p.fill("#edPlace", "〇〇ビル 3階"); await p.click("#sheetSave"); await wait(p, 900);
  const e1 = await ev(p, "e1");
  ok(e1 && e1.place === "〇〇ビル 3階" && e1.travelBack === 20 && e1.prep === 30 && e1.time === "14:00" && e1.endTime === "15:00", "7. saved from the form: its 帰りの移動時間 (20 分) kept as it was", e1);
  await closeSheet(p);

  // 8. 飲み会 opened: 帰る時刻 with 「23:30 に出る」 alone (no 「（00:00 ごろ着く）」), no 帰りの移動時間
  await openPlan(p, "12月4日", "飲み会");
  f = await form(p, "ed");
  ok(!f.back && (await p.inputValue("#edHome")) === "23:30" && (await txt(p, "#edHomeFoot")) === "23:30 に出る", "8. 飲み会 opened: 「23:30 に出る」 alone, no 帰りの移動時間", { f, foot: await txt(p, "#edHomeFoot") });
  await closeSheet(p);

  // 9. ゼミ (12/7, 40 分): nothing of it in its day's list; 複製: 新しい予定 without it, saved without it
  await openDay(p, "12月7日");
  const list7 = await txt(p, "#calDayList");
  ok(nos(list7).includes("10:00〜11:30") && !BACK.test(list7), "9. 12/7's list: ゼミ without 「帰り 40 分・12:10 ごろ着く」", list7);
  await p.locator("#calDayList .row-btn", { hasText: "ゼミ" }).first().click(); await wait(p, 800);
  await p.click("#edCopy"); await wait(p, 800);
  f = await form(p, "plan");
  ok((await p.inputValue("#planTitle")) === "ゼミ" && (await p.inputValue("#planPlace")) === "研究棟" && !f.back, "9a. 複製: 新しい予定 with its name and place, no 帰りの移動時間", f);
  await p.click("#planSave"); await wait(p, 900);
  const copy = (await ls(p, "events")).find((e) => e.title === "ゼミ" && e.id !== "e3");
  ok(copy && copy.place === "研究棟" && !("travelBack" in copy), "9b. the copy saved: no 帰りの移動時間", copy);
  await closeSheet(p);

  // 10. 前と同じにする (面接): 新しい予定 filled from it (支度), saved without 帰りの移動時間
  await p.click("#calAdd"); await wait(p, 800);
  await p.fill("#planTitle", "面接"); await wait(p, 400);
  await p.click("#planSame .cal6-same-btn"); await wait(p, 400);
  await setVal(p, "planDate", "2026-12-08"); await wait(p, 200);
  f = await form(p, "plan");
  ok((await p.inputValue("#planPrep")) === "30" && !f.back, "10. 前と同じにする: its 支度 filled in, no 帰りの移動時間", f);
  await p.click("#planSave"); await wait(p, 900);
  const again = (await ls(p, "events")).find((e) => e.title === "面接" && e.id !== "e1");
  ok(again && again.date === "2026-12-08" && again.prep === 30 && !("travelBack" in again), "10a. saved: no 帰りの移動時間", again);
  await closeSheet(p);

  // 11–13. the gear: そろそろ帰る時間 for 飲み会 at 23:15, 「23:30 に出る予定です」 alone; カレンダーでできること: 「支度」, no
  // 帰りの移動時間; nothing found by 「帰りの移動」
  await p.click("#calSettings"); await wait(p, 900);
  const up = await txt(p, "#cal10Up");
  ok(/きょう 23:15 そろそろ帰る時間：飲み会 23:30 に出る予定です/.test(up) && !/ごろ着|帰りの移動/.test(up), "11. coming: そろそろ帰る時間 at 23:15, 「23:30 に出る予定です」 (no 帰りの移動 30 分・00:00 ごろ着く)", up);
  await p.evaluate(() => document.getElementById("cal18Help").scrollIntoView()); await wait(p, 200);
  await p.click("#cal18HelpOpen"); await wait(p, 400);
  const rows = await help(p);
  ok(rows.some((r) => JSON.stringify(r) === JSON.stringify(HELP_ROW)) && !rows.some((r) => /帰りの移動/.test(r[1] + r[2])),
    "12. カレンダーでできること: 「支度」「支度の時間。」, no 帰りの移動時間", rows.filter((r) => /移動|支度/.test(r[1] + r[2])));
  await p.fill("#cal18HelpFind", "帰りの移動"); await wait(p, 300);
  const none = await txt(p, "#cal18HelpList");
  ok(none.includes("に合うものはありません"), "13. 「帰りの移動」: nothing found", none);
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
  ok(!nf.wide && !ef.wide && !nf.back && !ef.back && rowsOk(nf, "plan") && rowsOk(ef, "ed"), "17. 320 wide: no sideways scroll, no 帰りの移動時間, 帰る時刻 under 場所", { nf, ef });
  ok(!q.errs.length && !q.real.length, "320 wide: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
