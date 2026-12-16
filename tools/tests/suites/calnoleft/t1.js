// カレンダー (the user's call, 2026-12-11: 「「あと1時間13分」予定までに時間表示機能を削除して」): the time till one of
// today's plans (カレンダー その6 ⑨: 「あと1時間13分」「あと10分」 by the plan in a day's list) taken out, the whole of it
// (tools/REMOVED.md). Today's plans still to come: no 「あと…」 by them, and no room left for it (the row as tall as the
// same plan on another day); (終わり and いま: taken out too at the user's call, 2026-12-16, tools/REMOVED.md, so none by
// any of today's plans, nor after a plan's time comes with the list left open); 予定を探す without it too; the plans as they were; 320 wide and dark, no sideways scroll; no errors; the real
// notification server never asked.
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-11", next = "2026-12-12";
const EVENTS = [
  { id: "a1", title: "例の予定A", date: today, time: "09:00", endTime: "09:30", createdAt: 1 },
  { id: "a2", title: "例の予定B", date: today, time: "10:00", endTime: "11:00", createdAt: 2 },
  { id: "a3", title: "例の予定C", date: today, time: "11:43", endTime: "12:30", createdAt: 3 },
  { id: "a4", title: "例の予定C", date: next, time: "11:43", endTime: "12:30", createdAt: 4 },
  { id: "a5", title: "例の予定D", date: today, time: "10:40", endTime: "10:50", createdAt: 5 },
  { id: "a6", title: "例の予定E", date: today, time: "20:00", endTime: "21:00", createdAt: 6 },
];
const wait = (p, ms) => p.waitForTimeout(ms);
const nos = (s) => String(s || "").replace(/\s+/g, "");
async function device(b, o = {}) {
  const p = await phone(b, at("10:30", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS }, "calendar"); await wait(p, 900);
  return p;
}
const openDay = async (p, md) => { await p.click(`#calGrid .cal-day[aria-label^="${md}"]`); await wait(p, 800); };
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
// a day's rows: the words, the row's height, and the badge (shown or not)
const rows = (p) => p.evaluate(() => [...document.querySelectorAll("#calDayList li")].map((li) => {
  const n = li.querySelector(".cal6-now"), w = li.querySelector(".cal6-row");
  return { t: li.innerText.replace(/\s+/g, ""), h: Math.round(li.getBoundingClientRect().height * 10) / 10,
    badge: n ? n.textContent : null, shown: !!(w && w.getClientRects().length && w.getBoundingClientRect().height > 0) };
}));
const row = (rs, title) => rs.find((r) => r.t.includes(title));
const kept = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "events") || "[]").map((e) => [e.id, e.title, e.date, e.time, e.endTime].join("|")).sort().join(","), P);
const want = EVENTS.map((e) => [e.id, e.title, e.date, e.time, e.endTime].join("|")).sort().join(",");

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. today's sheet at 10:30: no 終わり by A, no いま by B (taken out, 2026-12-16); C, D and E with no あと…; no badge at all
  await openDay(p, "12月11日");
  let r = await rows(p);
  const A = row(r, "例の予定A"), B = row(r, "例の予定B"), C = row(r, "例の予定C"), D = row(r, "例の予定D"), E = row(r, "例の予定E");
  ok(A && B && !/終わり|いま/.test(A.t + B.t) && r.every((x) => !x.badge && !x.shown), "1. no 終わり, no いま (taken out, 2026-12-16)", { A, B });
  ok(!r.some((x) => /あと/.test(x.t)), "1. no 「あと…」 by any of today's plans", r.map((x) => x.t));
  ok(C && D && E && [C, D, E].every((x) => !x.shown && !x.badge), "1. the plans to come: no badge shown", { C, D, E });
  await closeSheet(p);

  // 2. no room left for it: today's C as tall as the same plan tomorrow
  await openDay(p, "12月12日");
  const C2 = row(await rows(p), "例の予定C");
  ok(C2 && C && C2.h > 0 && C.h === C2.h, "2. no room left: today's 例の予定C as tall as tomorrow's", { today: C?.h, next: C2?.h });
  await closeSheet(p);

  // 3. D's time comes with the list open (10:41): still no いま there (taken out, 2026-12-16), no あと… by the others
  await openDay(p, "12月11日");
  await p.clock.setFixedTime(at("10:41", today));
  await wait(p, 31500);
  r = await rows(p);
  const D3 = row(r, "例の予定D");
  ok(D3 && !D3.t.includes("いま") && !D3.shown && !D3.badge, "3. 例の予定D: no いま when its time comes (taken out, 2026-12-16)", D3);
  ok(!r.some((x) => /あと/.test(x.t)), "3. still no 「あと…」", r.map((x) => x.t));
  await closeSheet(p);

  // 4. 予定を探す: no あと… there either
  await p.click("#calFind"); await wait(p, 800);
  await p.fill("#findText", "例の予定"); await wait(p, 600);
  const found = await p.evaluate(() => document.getElementById("findList")?.innerText || "");
  ok(/例の予定C/.test(found) && !/あと|いま|終わり/.test(found), "4. 予定を探す: the plans found, no 「あと…」, no いま・終わり", nos(found));
  await p.keyboard.press("Escape"); await wait(p, 600);

  // 5. the plans as they were
  ok((await kept(p)) === want, "5. the plans kept as they were");
  ok(!p.errs.length, "5. no errors", p.errs);
  ok(!p.real.length, "5. the real notification server never asked", p.real);
  await p.context().close();

  // 6. 320 wide, dark: today's sheet, no sideways scroll, no あと…
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  await openDay(q, "12月11日");
  const w = await q.evaluate(() => { const s = document.getElementById("daySheet"); return { doc: document.documentElement.scrollWidth, sheet: s.scrollWidth - s.clientWidth, list: document.getElementById("calDayList").innerText }; });
  ok(w.doc <= 320 && w.sheet <= 0 && !/あと|いま|終わり/.test(w.list) && /例の予定B/.test(w.list), "6. 320 wide, dark: no sideways scroll, no 「あと…」, no いま・終わり", { doc: w.doc, sheet: w.sheet, list: nos(w.list) });
  ok(!q.errs.length && !q.real.length, "6. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await q.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
