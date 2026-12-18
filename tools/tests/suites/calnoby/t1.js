// カレンダー (the user's call, 2026-12-03, asked twice): 移動手段 taken out, the whole of it — in 新しい予定 and the plan
// opened, its field under 移動時間 (電車・バス・車・自転車・徒歩); 「電車で」 before 移動 in a day's list (tools/REMOVED.md).
// None of it in the forms: 帰りの移動時間 right under 移動時間 (under its 出発 line, when that shows), as far from it as the
// rows are from each other there; a new plan saved without one. A plan with one from before (面接 by 電車): its way nowhere
// (移動 30 分・13:30 出発, 支度 as before), a change saved from the form keeping it (the data as it was), 複製 and 前と同じにする
// making new plans without it (their 移動時間 copied). そろそろ支度 as before; the other plans as they were; 320 wide, no
// sideways scroll; no errors; the real notification server never asked.
// 移動時間 itself taken out at the user's call too (2026-12-03, tools/REMOVED.md, calnotravel): 帰りの移動時間 right under 場所
// now, no 移動 nor 出発 said, 支度 from the start; a plan's 移動時間 kept as its 移動手段 is, 複製 and 前と同じにする without it.
// 帰りの移動時間 taken out at the user's call too (2026-12-04, tools/REMOVED.md, calnoback): 帰る時刻 right under 場所 then.
// 帰る時刻, 支度の時間, 締め切り and 持ち物・準備 taken out at the user's calls (2026-12-07, tools/REMOVED.md, calnofields), and
// the plan's 複製: メモ right under 場所 now, no 支度 shown nor そろそろ支度 (面接's kept); 複製 from the day's list held down
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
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
  { id: "e1", title: "面接", date: today, time: "14:00", endTime: "15:00", place: "〇〇ビル", travel: 30, by: "電車", prep: 30, createdAt: 1 },
  { id: "e2", title: "買い物", date: "2026-12-04", time: "15:00", endTime: "16:00", place: "モール", travel: 20, by: "自転車", createdAt: 2 },
  { id: "e3", title: "ゼミ", date: "2026-12-05", time: "10:00", endTime: "11:30", place: "研究棟", createdAt: 3 },
];
const GONE = /移動手段|電車|自転車|バス|徒歩/;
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
// a form (plan / ed): the rows shown from 場所 on and the room above each (from 移動時間 till it was taken out, 2026-12-03);
// anything of 移動手段 in it (its field, a list of the ways, a label naming it, its words)
const form = (p, f) => p.evaluate((f) => {
  // (場所 itself: its row, with 地図 and 経路 beside it, taken out at the user's call, 2026-12-09)
  const place = document.getElementById(f + "Place"), box = place?.parentElement, sheet = document.getElementById("daySheet");
  const shown = (x) => x.getClientRects().length > 0, kids = box ? [...box.children].filter(shown) : [];
  const what = (x) => (x.matches("label") ? "label:" + x.getAttribute("for") : x.id || [...x.querySelectorAll("input, select, textarea, button")].map((y) => y.id).filter(Boolean).join(","));
  const i = kids.indexOf(place);
  const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  const fields = box ? [...box.querySelectorAll("input, select, textarea")] : [];
  return { rows: i < 0 ? [] : kids.slice(i, i + 2).map((x, k, a) => ({ what: what(x), gap: k ? gapOf(a[k - 1], x) : null })),
    room: i > 0 ? gapOf(kids[i - 1], place) : null,
    by: !!document.getElementById(f + "By") || fields.some((x) => x.tagName === "SELECT" && [...x.options].some((o) => /電車|自転車|徒歩/.test(o.textContent)))
      || fields.some((x) => /移動手段/.test((x.placeholder || "") + (x.getAttribute("aria-label") || ""))) || (box ? /移動手段/.test(box.innerText) : false),
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
}, f);
// the rows as they should be: 場所, then メモ right under it (帰りの移動時間 there till it was taken out, 2026-12-04; 帰る時刻
// till it was, 2026-12-07), as far apart as the rows are (as the row over 場所 and 場所)
const rowsOk = (f, x) => JSON.stringify(f.rows.map((r) => r.what)) === JSON.stringify([x + "Place", x + "MemoBtn"]) && f.rows[1].gap > 0 && f.rows[1].gap === f.room;
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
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

  // 1–3. 新しい予定: no 移動手段; メモ right under 場所 (移動時間 and 帰りの移動時間 taken out, 2026-12-03・04; 帰る時刻 and the
  // rest, 2026-12-07); saved without one
  await p.click("#calAdd"); await wait(p, 800);
  let f = await form(p, "plan");
  ok(!f.by, "1. 新しい予定: no 移動手段 (no field, no 電車・自転車・徒歩 to pick, no words of it)", f);
  ok(rowsOk(f, "plan"), "2. 新しい予定: メモ right under 場所 (移動時間, 帰りの移動時間 and 帰る時刻 taken out), as far from it as the rows are from each other there", f);
  await p.fill("#planTitle", "打ち合わせ"); await setVal(p, "planDate", "2026-12-06"); await setVal(p, "planTime", "15:00"); await wait(p, 200);
  await p.fill("#planPlace", "駅前"); await p.dispatchEvent("#planPlace", "change"); await wait(p, 300);
  f = await form(p, "plan");
  ok(!f.by && rowsOk(f, "plan"), "2a. with a place put in: メモ still right under 場所, no 移動手段", f);
  await p.evaluate(() => document.getElementById("planPlace").scrollIntoView({ block: "center" })); await wait(p, 300);
  await p.screenshot({ path: out + "/calnoby.png" });
  await p.click("#planSave"); await wait(p, 900);
  const made = (await ls(p, "events")).find((e) => e.title === "打ち合わせ");
  ok(made && made.date === "2026-12-06" && made.time === "15:00" && made.place === "駅前" && !("travel" in made) && !("by" in made), "3. saved: no 移動手段 (nor 移動時間: taken out)", made);
  await closeSheet(p);

  // 4. the day's list: 面接's way there without 「電車で」 (nor 移動 30 分・13:30 出発 since 移動時間 was taken out; nor 支度
  // since it was, 2026-12-07)
  await openDay(p, "12月3日");
  const list = await txt(p, "#calDayList");
  ok(nos(list).includes("面接") && !/移動|出発|支度/.test(nos(list)) && !GONE.test(list), "4. the day's list: no 電車で, no 移動 nor 出発 (移動時間 taken out), no 支度 (taken out)", list);

  // 5–6. 面接 opened: no 移動手段 (nor 移動時間, nor 支度: taken out, 2026-12-07); saved, its way (and 移動時間, 支度) kept
  await p.locator("#calDayList .row-btn", { hasText: "面接" }).first().click(); await wait(p, 800);
  f = await form(p, "ed");
  const sheet = await txt(p, "#daySheet");
  ok(!f.by && rowsOk(f, "ed") && !GONE.test(sheet),
    "5. 面接 opened: no 移動手段 (no field, no 電車); メモ right under 場所, as far as the rows are", { f, sheet: sheet.match(GONE)?.[0] });
  ok(!(await p.$("#edTravel, #edPrep, #edPrepFoot")) && !/支度|出発/.test(sheet), "5a. no 移動時間 nor 支度の時間 (taken out, 2026-12-03 and 2026-12-07)", sheet.match(/.{0,20}(支度|出発).{0,20}/)?.[0]);
  await p.fill("#edPlace", "〇〇ビル 3階"); await p.click("#sheetSave"); await wait(p, 900);
  const e1 = (await ls(p, "events")).find((e) => e.id === "e1");
  ok(e1 && e1.place === "〇〇ビル 3階" && e1.by === "電車" && e1.travel === 30 && e1.prep === 30 && e1.time === "14:00", "6. saved from the form: its 移動手段 (and 移動時間) kept as they were", e1);
  await closeSheet(p);

  // 7. 複製 of 買い物 (by 自転車; the day's list held down: its menu): 新しい予定 without 移動手段, saved without it (nor its
  // 移動時間, since 2026-12-03)
  await openDay(p, "12月4日");
  await p.locator("#calDayList li[data-ev]", { hasText: "買い物" }).first().dispatchEvent("contextmenu"); await wait(p, 400);
  // (複製 in the long press: taken out at the user's call, 2026-12-18, tools/REMOVED.md; the menu has none now, test calnoplancopy)
  const menu7 = await p.evaluate(() => ({ ks: [...document.querySelectorAll("#cal16MenuGroup [data-k]")].map((b) => b.dataset.k), words: document.getElementById("cal16Menu").innerText }));
  ok(menu7.ks.includes("m-share") && !menu7.ks.includes("m-copy") && !menu7.words.includes("複製"), "7. the long press: no 複製 (taken out, 2026-12-18)", menu7);
  await p.click("#cal16MenuNo"); await wait(p, 400);
  await closeSheet(p);

  // 8. 前と同じにする (面接): 新しい予定 filled from it, saved without 移動手段
  await p.click("#calAdd"); await wait(p, 800);
  await p.fill("#planTitle", "面接"); await wait(p, 400);
  await p.click("#planSame .cal6-same-btn"); await wait(p, 400);
  await setVal(p, "planDate", "2026-12-08"); await wait(p, 200);
  f = await form(p, "plan");
  ok(!(await p.$("#planTravel, #planPrep")) && (await p.inputValue("#planTime")) === "14:00" && (await p.inputValue("#planPlace")) === "〇〇ビル 3階" && !f.by, "8. 前と同じにする: its time and place filled in, no 移動手段 (nor 移動時間, nor 支度)", f);
  await p.click("#planSave"); await wait(p, 900);
  const again = (await ls(p, "events")).find((e) => e.title === "面接" && e.id !== "e1");
  ok(again && again.date === "2026-12-08" && !("travel" in again) && !("prep" in again) && !("by" in again), "8a. saved: no 移動手段 (nor 移動時間, nor 支度)", again);
  await closeSheet(p);

  // 9. what is sent to the notification server (これから届く予定のお知らせ, where it was listed, taken out 2026-12-10): no そろそろ支度 for 面接 (支度の時間 taken out, 2026-12-07), no 出発, no 電車
  await p.click("#calSettings"); await wait(p, 900);
  const xs = await upload(p), up = said(xs);
  ok(!!xs && !/支度|出発/.test(up) && !GONE.test(up), "9. sent: no そろそろ支度 (taken out), no 出発, no 電車", up);
  await closeSheet(p);

  // 10. the other plans as they were (買い物's 移動手段 too)
  const evs = await ls(p, "events");
  ok(["e2", "e3"].every((id, k) => JSON.stringify(evs.find((e) => e.id === id)) === JSON.stringify(EVENTS[k + 1])), "10. 買い物 and ゼミ as they were (買い物's 移動手段 too)", evs.filter((e) => ["e2", "e3"].includes(e.id)));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 11. 320 wide: 新しい予定 and the plan opened, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await q.click("#calAdd"); await wait(q, 800);
  await q.evaluate(() => document.getElementById("planPlace").scrollIntoView({ block: "center" })); await wait(q, 200);
  const nf = await form(q, "plan");
  await closeSheet(q);
  await openPlan(q, "12月3日", "面接");
  const ef = await form(q, "ed");
  ok(!nf.wide && !ef.wide && !nf.by && !ef.by, "11. 320 wide: no sideways scroll, no 移動手段", { nf, ef });
  ok(!q.errs.length && !q.real.length, "320 wide: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
