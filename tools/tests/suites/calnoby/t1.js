// カレンダー (the user's call, 2026-12-03, asked twice): 移動手段 taken out, the whole of it — in 新しい予定 and the plan
// opened, its field under 移動時間 (電車・バス・車・自転車・徒歩); 「電車で」 before 移動 in a day's list (tools/REMOVED.md).
// None of it in the forms: 帰りの移動時間 right under 移動時間 (under its 出発 line, when that shows), as far from it as the
// rows are from each other there; a new plan saved without one. A plan with one from before (面接 by 電車): its way nowhere
// (移動 30 分・13:30 出発, 支度 as before), a change saved from the form keeping it (the data as it was), 複製 and 前と同じにする
// making new plans without it (their 移動時間 copied). そろそろ支度 as before; the other plans as they were; 320 wide, no
// sideways scroll; no errors; the real notification server never asked.
// 移動時間 itself taken out at the user's call too (2026-12-03, tools/REMOVED.md, calnotravel): 帰りの移動時間 right under 場所
// now, no 移動 nor 出発 said, 支度 from the start; a plan's 移動時間 kept as its 移動手段 is, 複製 and 前と同じにする without it.
// 帰りの移動時間 taken out at the user's call too (2026-12-04, tools/REMOVED.md, calnoback): 帰る時刻 right under 場所 now
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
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
  const place = document.getElementById(f + "Place")?.closest(".cal3-place"), box = place?.parentElement, sheet = document.getElementById("daySheet");
  const shown = (x) => x.getClientRects().length > 0, kids = box ? [...box.children].filter(shown) : [];
  const what = (x) => (x.matches("label") ? "label:" + x.getAttribute("for") : x.id || [...x.querySelectorAll("input, select")].map((y) => y.id).join(","));
  const i = kids.indexOf(place);
  const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  const fields = box ? [...box.querySelectorAll("input, select, textarea")] : [];
  return { rows: i < 0 ? [] : kids.slice(i, i + 6).map((x, k, a) => ({ what: what(x), gap: k ? gapOf(a[k - 1], x) : null })),
    by: !!document.getElementById(f + "By") || fields.some((x) => x.tagName === "SELECT" && [...x.options].some((o) => /電車|自転車|徒歩/.test(o.textContent)))
      || fields.some((x) => /移動手段/.test((x.placeholder || "") + (x.getAttribute("aria-label") || ""))) || (box ? /移動手段/.test(box.innerText) : false),
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
}, f);
// the rows as they should be: 場所, then 帰る時刻 (its label and field; 帰りの移動時間 there till it was taken out,
// 2026-12-04), then the next row (after its foot, when that shows), as far apart as the rows are
const rowsOk = (f, x) => {
  const j = f.rows.findIndex((r, k) => k > 2 && r.what.startsWith("label:"));
  return JSON.stringify(f.rows.slice(0, 3).map((r) => r.what)) === JSON.stringify([x + "Place", "label:" + x + "Home", x + "Home"])
    && j > 2 && f.rows[1].gap > 0 && f.rows[1].gap === f.rows[j].gap;
};
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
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

  // 1–3. 新しい予定: no 移動手段; 帰る時刻 right under 場所 (移動時間 and 帰りの移動時間 taken out, 2026-12-03・04); saved without one
  await p.click("#calAdd"); await wait(p, 800);
  let f = await form(p, "plan");
  ok(!f.by, "1. 新しい予定: no 移動手段 (no field, no 電車・自転車・徒歩 to pick, no words of it)", f);
  ok(rowsOk(f, "plan"), "2. 新しい予定: 帰る時刻 right under 場所 (移動時間 and 帰りの移動時間 taken out), as far from it as the rows are from each other there", f);
  await p.fill("#planTitle", "打ち合わせ"); await setVal(p, "planDate", "2026-12-06"); await setVal(p, "planTime", "15:00"); await wait(p, 200);
  await p.fill("#planPlace", "駅前"); await p.dispatchEvent("#planPlace", "change"); await wait(p, 300);
  f = await form(p, "plan");
  ok(!f.by && rowsOk(f, "plan"), "2a. with a place put in: 帰る時刻 still right under 場所, no 移動手段", f);
  await p.evaluate(() => document.getElementById("planPlace").scrollIntoView({ block: "center" })); await wait(p, 300);
  await p.screenshot({ path: out + "/calnoby.png" });
  await p.click("#planSave"); await wait(p, 900);
  const made = (await ls(p, "events")).find((e) => e.title === "打ち合わせ");
  ok(made && made.date === "2026-12-06" && made.time === "15:00" && made.place === "駅前" && !("travel" in made) && !("by" in made), "3. saved: no 移動手段 (nor 移動時間: taken out)", made);
  await closeSheet(p);

  // 4. the day's list: 面接's way there without 「電車で」 (nor 移動 30 分・13:30 出発 since 移動時間 was taken out), 支度 from its start
  await openDay(p, "12月3日");
  const list = await txt(p, "#calDayList");
  ok(!/移動|出発/.test(nos(list)) && nos(list).includes("支度30分・13:30から") && !GONE.test(list), "4. the day's list: no 電車で, no 移動 nor 出発 (移動時間 taken out), 支度 from 13:30", list);

  // 5–6. 面接 opened: no 移動手段 (nor 移動時間), its 支度 as it was; saved, its way (and 移動時間) kept
  await p.locator("#calDayList .row-btn", { hasText: "面接" }).first().click(); await wait(p, 800);
  f = await form(p, "ed");
  const sheet = await txt(p, "#daySheet");
  ok(!f.by && rowsOk(f, "ed") && !GONE.test(sheet),
    "5. 面接 opened: no 移動手段 (no field, no 電車); 帰る時刻 right under 場所, as far as the rows are", { f, sheet: sheet.match(GONE)?.[0] });
  ok(!(await p.$("#edTravel")) && (await p.inputValue("#edPrep")) === "30" && (await txt(p, "#edPrepFoot")).startsWith("13:30 から支度") && !(await txt(p, "#edPrepFoot")).includes("出発"),
    "5a. its 支度の時間 as it was, from its start (13:30 から支度; 移動時間 and 13:30 に出発 taken out)", await txt(p, "#edPrepFoot"));
  await p.fill("#edPlace", "〇〇ビル 3階"); await p.click("#sheetSave"); await wait(p, 900);
  const e1 = (await ls(p, "events")).find((e) => e.id === "e1");
  ok(e1 && e1.place === "〇〇ビル 3階" && e1.by === "電車" && e1.travel === 30 && e1.prep === 30 && e1.time === "14:00", "6. saved from the form: its 移動手段 (and 移動時間) kept as they were", e1);
  await closeSheet(p);

  // 7. 複製 of 買い物 (by 自転車): 新しい予定 without 移動手段, saved without it (nor its 移動時間, since 2026-12-03)
  await openPlan(p, "12月4日", "買い物");
  await p.click("#edCopy"); await wait(p, 800);
  f = await form(p, "plan");
  ok((await p.inputValue("#planTitle")) === "買い物" && !(await p.$("#planTravel")) && !f.by, "7. 複製: 新しい予定 with its name, no 移動手段 (nor 移動時間)", f);
  await p.click("#planSave"); await wait(p, 900);
  const copy = (await ls(p, "events")).find((e) => e.title === "買い物" && e.id !== "e2");
  ok(copy && copy.place === "モール" && !("travel" in copy) && !("by" in copy), "7a. the copy saved: no 移動手段 (nor 移動時間)", copy);
  await closeSheet(p);

  // 8. 前と同じにする (面接): 新しい予定 filled from it, saved without 移動手段
  await p.click("#calAdd"); await wait(p, 800);
  await p.fill("#planTitle", "面接"); await wait(p, 400);
  await p.click("#planSame .cal6-same-btn"); await wait(p, 400);
  await setVal(p, "planDate", "2026-12-08"); await wait(p, 200);
  f = await form(p, "plan");
  ok(!(await p.$("#planTravel")) && (await p.inputValue("#planPrep")) === "30" && !f.by, "8. 前と同じにする: its 支度 filled in, no 移動手段 (nor 移動時間)", f);
  await p.click("#planSave"); await wait(p, 900);
  const again = (await ls(p, "events")).find((e) => e.title === "面接" && e.id !== "e1");
  ok(again && again.date === "2026-12-08" && !("travel" in again) && again.prep === 30 && !("by" in again), "8a. saved: no 移動手段 (nor 移動時間)", again);
  await closeSheet(p);

  // 9. これから届く予定のお知らせ (the gear): そろそろ支度 for 面接 at 13:30, from its start (移動時間 taken out), no 電車
  await p.click("#calSettings"); await wait(p, 900);
  const up = await txt(p, "#cal10Up");
  ok(/きょう 13:30 そろそろ支度：面接 14:00から/.test(up) && !/出発/.test(up) && !GONE.test(up), "9. coming: そろそろ支度 at 13:30 (14:00から, no 出発), no 電車", up);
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
