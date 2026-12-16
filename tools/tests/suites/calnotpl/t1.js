// カレンダー (the user's call, 2026-12-16: 「37、38をお願い」, the pending 修正案 37 and 38, tools/REMOVED.md): taken out,
// 37: a repeat's turns (次の回・はじめの回) under its rows in 予定を追加 and 予定を編集; 38: ひな形 in a day's sheet (1日の
// ひな形, and 1週間のひな形 in it). A weekly plan is added, its end put in, and one changed for all its turns as before,
// with no turns listed; the day's sheet keeps its other buttons, まとめて入れる opening as before; the ひな形 kept before
// (dayTpls, weekTpls) stay in the settings, unused; the other plans as they were; dark, 320 wide, no sideways scroll; no
// errors; the real notification server never asked. (The plans and names here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-16";
const LABELS = [{ id: "l1", name: "遊び", color: "orange", createdAt: 1 }, { id: "l2", name: "ゼミ", color: "blue", createdAt: 2 }];
const EVENTS = [
  { id: "e1", title: "例の予定A", date: today, time: "09:00", endTime: "10:00", labelId: "l2", createdAt: 1 },
  { id: "e2", title: "例の予定B", date: "2026-12-02", time: "18:00", endTime: "19:00", labelId: "l1", repeat: "weekly", createdAt: 2 },
];
const DAY = [{ id: "t1", name: "例のひな形", plans: [{ title: "例の予定C", time: "08:00", endTime: "09:00" }] }];
const WEEK = [{ id: "w1", name: "例の週", plans: [{ at: 1, title: "例の予定D", time: "13:00", endTime: "14:00" }] }];
const CAL = { id: "calendar", dayTpls: DAY, weekTpls: WEEK, updatedAt: T0 };
const TOOLS = '["予定を追加","ToDoを追加","文字で送る","まとめて動かす","まとめて入れる"]'; // (シフトを追加: only with a job, none here)
const TURNS = /はじめの回|次の回|ぜんぶで\d+回|あと\d+回/;
const wait = (p, ms) => p.waitForTimeout(ms);
const nos = (s) => String(s || "").replace(/\s+/g, "");
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const cal = async (p) => (await ls(p, "settings")).find((x) => x.id === "calendar") || {};
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
const openDay = async (p, md) => { await p.click(`#calGrid .cal-day[aria-label^="${md}"]`); await wait(p, 900); };
const dayView = (p) => p.evaluate(() => {
  const s = document.getElementById("daySheet"), v = document.getElementById("dayView");
  return { text: v.innerText, tpl: !!document.querySelector("#cal8TplBtn, #cal8TplBox, .cal8-tpl, .cal11-week-head, [data-tpl], [data-wtpl]"),
    tools: [...v.querySelectorAll(".label-tools > button")].filter((x) => !x.hidden).map((x) => x.textContent.trim()),
    wide: Math.max(document.documentElement.scrollWidth - innerWidth, s.scrollWidth - s.clientWidth) };
});
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, labels: LABELS, settings: [CAL] }, "calendar"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  let p = await device(b);

  // 1–2. 予定を追加 with 毎週 and its end: no turns listed; saved weekly to its end as before
  await p.click("#calAdd"); await wait(p, 800);
  await p.fill("#planTitle", "例の予定E");
  await p.selectOption("#planRepeat", "weekly"); await wait(p, 400);
  let f = nos(await p.evaluate(() => document.getElementById("planForm").innerText));
  ok(!(await p.$("#planRepNext, .cal16-next")) && !TURNS.test(f) && (await p.isVisible("#planUntil")), "1. 予定を追加, 毎週: no 次の回・はじめの回 (taken out); いつまで there", f);
  await p.fill("#planUntil", "2026-12-31"); await wait(p, 400);
  f = nos(await p.evaluate(() => document.getElementById("planForm").innerText));
  ok(!TURNS.test(f), "1a. with its end: none still (no ぜんぶで○回)", f);
  await p.click("#planSave"); await wait(p, 900);
  const n = (await ls(p, "events")).find((e) => e.title === "例の予定E");
  ok(n && n.date === today && n.repeat === "weekly" && n.repeatUntil === "2026-12-31", "2. saved, weekly to 12/31", n);
  await closeSheet(p);

  // 3. 予定を編集, a weekly plan begun before, すべての回: its rows, no turns listed; changed as before
  await openDay(p, "12月16日");
  await p.locator("#calDayList .row-btn", { hasText: "例の予定B" }).first().click(); await wait(p, 900);
  await p.evaluate(() => document.querySelector('#edScope button[data-scope="all"]').click()); await wait(p, 400);
  const ed = nos(await p.evaluate(() => document.getElementById("evEdit").innerText));
  ok(!(await p.$("#edRepNext, .cal16-next")) && !TURNS.test(ed) && (await p.isVisible("#edRepeatRows")), "3. 予定を編集, すべての回: its repeat's rows, no 次の回 (taken out)", ed);
  await p.fill("#edTitle", "例の予定F"); await wait(p, 200);
  await p.click("#sheetSave"); await wait(p, 900);
  const e2 = (await ls(p, "events")).find((e) => e.id === "e2");
  ok(e2 && e2.title === "例の予定F" && e2.repeat === "weekly" && e2.date === "2026-12-02", "3a. changed for all its turns as before", e2);
  await closeSheet(p);

  // 4–5. the day's sheet: no ひな形; its other buttons kept; まとめて入れる opens as before, where it was
  await openDay(p, "12月16日");
  let d = await dayView(p);
  ok(!d.tpl && !d.text.includes("ひな形"), "4. no ひな形 (button, box, 1週間のひな形) in the day's sheet (taken out)", d.text.slice(0, 300));
  ok(JSON.stringify(d.tools) === TOOLS, "4a. its other buttons kept", d.tools);
  await p.click("#cal9BulkBtn"); await wait(p, 500);
  const bulk = await p.evaluate(() => { const x = document.getElementById("cal9BulkBox"); return { open: !x.hidden, after: x.previousElementSibling?.id, text: !!document.getElementById("cal9BulkText") }; });
  ok(bulk.open && bulk.text && bulk.after === "cal6DayBox", "5. まとめて入れる opens, where it was (after まとめて動かす's box)", bulk);
  await closeSheet(p);

  // 6–8. the ひな形 kept before stay as they were; the other plans as they were; no errors
  const c = await cal(p);
  ok(JSON.stringify(c.dayTpls) === JSON.stringify(DAY) && JSON.stringify(c.weekTpls) === JSON.stringify(WEEK), "6. the ひな形 kept before (1日・1週間) stay in the settings as they were", c);
  const evs = await ls(p, "events");
  const e1 = evs.find((e) => e.id === "e1");
  ok(e1 && JSON.stringify([e1.title, e1.date, e1.time, e1.endTime, e1.labelId]) === JSON.stringify(["例の予定A", today, "09:00", "10:00", "l2"]) && evs.length === 3 && !evs.some((e) => /例の予定[CD]/.test(e.title)), "7. the other plans as they were; none put from a ひな形", evs.map((e) => e.title));
  ok(!p.errs.length && !p.real.length, "8. no page errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 9. dark, 320 wide: the day's sheet and 予定を追加 with 毎週, without them; no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  await openDay(q, "12月16日");
  d = await dayView(q);
  ok(!d.tpl && !d.text.includes("ひな形") && JSON.stringify(d.tools) === TOOLS && d.wide <= 0, "9. dark, 320 wide: the day's sheet with no ひな形; no sideways scroll", { tools: d.tools, wide: d.wide });
  await closeSheet(q);
  await q.click("#calAdd"); await wait(q, 800);
  await q.selectOption("#planRepeat", "weekly"); await wait(q, 400);
  const w = await q.evaluate(() => { const s = document.getElementById("daySheet"); return { text: document.getElementById("planForm").innerText, wide: Math.max(document.documentElement.scrollWidth - innerWidth, s.scrollWidth - s.clientWidth) }; });
  ok(!TURNS.test(nos(w.text)) && w.wide <= 0, "9a. dark, 320 wide: 予定を追加 with 毎週, no turns listed; no sideways scroll", { wide: w.wide });
  await closeSheet(q);
  ok(!q.errs.length && !q.real.length, "9b. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await q.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
