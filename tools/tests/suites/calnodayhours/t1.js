// カレンダー (the user's call, 2026-12-12: 「「予定 1件・合計 12 時間 55 分」これが表示される機能を削除して」): the line over
// a day's list in its sheet, how many plans the day has and their hours (カレンダー その5 ③), taken out, the whole of it
// (tools/REMOVED.md). A day with plans (two at once among them) and a day with one long plan: no such line, no 「合計」 in the
// sheet; the list, the stamps and この日のメモ as they were; a day with no plans as before; the plans kept as they were; 320
// wide and dark, no sideways scroll; no errors; the real notification server never asked.
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-12";
const EVENTS = [
  { id: "a1", title: "例の予定A", date: "2026-12-14", time: "09:00", endTime: "10:00", createdAt: 1 },
  { id: "a2", title: "例の予定B", date: "2026-12-14", time: "09:30", endTime: "11:00", createdAt: 2 },
  { id: "a3", title: "例の予定C", date: "2026-12-14", time: "13:00", endTime: "14:00", createdAt: 3 },
  { id: "a4", title: "例の予定D", date: "2026-12-15", time: "10:00", endTime: "22:30", createdAt: 4 },
];
const wait = (p, ms) => p.waitForTimeout(ms);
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
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
// the day's sheet: the line, the words over the list, the list, the stamps, the memo
const sheet = (p) => p.evaluate(() => {
  const d = document.getElementById("daySheet"), box = document.getElementById("cal4Day"), list = document.getElementById("calDayList");
  return { open: !!d?.open, line: !!document.querySelector(".cal5-hours"), box: (box?.innerText ?? "").replace(/\s+/g, " ").trim(),
    total: /合計|予定\s*\d+\s*件/.test(d?.innerText ?? ""), list: (list?.innerText ?? "").replace(/\s+/g, ""),
    stamps: !!box?.querySelector(".cal4-stamps"), memo: (d?.innerText ?? "").includes("この日のメモ"),
    wide: document.documentElement.scrollWidth > innerWidth };
});
const kept = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "events") || "[]").map((e) => [e.id, e.title, e.date, e.time, e.endTime].join("|")).sort().join(","), P);
const want = EVENTS.map((e) => [e.id, e.title, e.date, e.time, e.endTime].join("|")).sort().join(",");

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  // 1. a day with three plans (two at once): no line, no 合計; its plans in the list, the stamps and the memo as they were
  await openDay(p, "12月14日");
  let s = await sheet(p);
  ok(s.open && !s.line && !s.total, "1. 12/14 (3 plans): no 「予定 ○件・合計 …」 in its sheet", s);
  ok(["例の予定A", "例の予定B", "例の予定C"].every((t) => s.list.includes(t)) && s.stamps && s.memo, "1. its plans, the stamps and この日のメモ as they were", s);
  await closeSheet(p);
  // 2. a day with one long plan: no line either
  await openDay(p, "12月15日");
  s = await sheet(p);
  ok(s.open && !s.line && !s.total && s.list.includes("例の予定D"), "2. 12/15 (one long plan): no 「予定 1件・合計 …」, the plan there", s);
  await closeSheet(p);
  // 3. a day with no plans: as before
  await openDay(p, "12月16日");
  s = await sheet(p);
  ok(s.open && !s.line && !s.total && s.stamps && s.memo, "3. 12/16 (no plans): as before", s);
  await closeSheet(p);
  // 4. the plans kept as they were
  ok((await kept(p)) === want, "4. the plans kept as they were", await kept(p));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 5. 320 wide and dark: no line, no sideways scroll
  const d = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await openDay(d, "12月14日");
  s = await sheet(d);
  ok(s.open && !s.line && !s.total && !s.wide, "5. 320 dark: no line, no sideways scroll", s);
  ok(!d.errs.length && !d.real.length, "no page errors there, the real notification server never asked", { errs: d.errs, real: d.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
