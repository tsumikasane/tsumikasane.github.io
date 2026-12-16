// カレンダー (the user's call, 2026-12-16: 「31と32をお願い」, the pending 修正案 31 and 32, tools/REMOVED.md): ㉛ a plan opened,
// with a place, after another plan that day at another place: no 「前の「○○」（○○）からの経路」 (the way there in the map
// app) at the top of it; ㉜ a day with two places or more: no 「地図でつなぐ」 under its list. Kept: 場所 itself, shown in
// the day's rows and in the plan opened, and changed and saved as before; the day's other tools (予定を追加 and the rest);
// the other plans as they were; no link to a map anywhere in the sheet; dark, 320 wide, no sideways scroll; no errors; the
// real notification server never asked. (The labels, the plans and their places here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-16";
const LABELS = [{ id: "l1", name: "遊び", color: "orange", createdAt: 1 }, { id: "l2", name: "ゼミ", color: "blue", createdAt: 2 }];
const EVENTS = [
  { id: "e1", title: "例の予定A", date: today, time: "09:00", endTime: "10:00", place: "例の場所A", labelId: "l2", createdAt: 1 },
  { id: "e2", title: "例の予定B", date: today, time: "13:00", endTime: "14:00", place: "例の場所B", labelId: "l1", createdAt: 2 },
  { id: "e3", title: "例の予定C", date: today, time: "18:00", endTime: "19:00", place: "例の場所C", createdAt: 3 },
  { id: "e4", title: "例の予定D", date: "2026-12-17", time: "10:00", endTime: "11:00", place: "例の場所A", createdAt: 4 },
  { id: "e5", title: "例の予定E", date: "2026-12-17", time: "15:00", endTime: "16:00", place: "例の場所C", createdAt: 5 },
];
const GONE = /からの経路|地図でつなぐ/;
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
const openDay = async (p, md) => { await p.click(`#calGrid .cal-day[aria-label^="${md}"]`); await wait(p, 800); };
const openPlan = async (p, md, title) => { await openDay(p, md); await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await wait(p, 900); };
const sheet = (p) => p.evaluate(() => { const s = document.getElementById("daySheet");
  return { text: s.innerText, way: !!s.querySelector(".cal14-way"), route: !!document.getElementById("cal16Route"),
    maps: [...s.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")).filter((h) => /maps\.(google|apple)|google\.[a-z.]+\/maps/.test(h)),
    wide: Math.max(document.documentElement.scrollWidth - innerWidth, s.scrollWidth - s.clientWidth) }; });
async function device(b, o = {}) {
  const p = await phone(b, at("08:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, labels: LABELS, settings: [{ id: "calendar", updatedAt: T0 }] }, "calendar"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  let p = await device(b);
  // ㉜ 12月16日: three plans at three places
  await openDay(p, "12月16日");
  let s = await sheet(p);
  const rows = await p.evaluate(() => [...document.querySelectorAll("#calDayList .row-btn")].map((x) => x.innerText.replace(/\s+/g, " ").trim()));
  ok(rows.length === 3 && ["例の場所A", "例の場所B", "例の場所C"].every((w, k) => rows[k].includes(w)), "㉜ 1. the day's 3 plans, each with its place as before", rows);
  ok(!s.route && !GONE.test(s.text) && !s.maps.length, "㉜ 2. no 「地図でつなぐ」 under the list, no link to a map (taken out)", { route: s.route, maps: s.maps });
  ok(await p.isVisible("#dayAdd"), "㉜ 3. the day's 予定を追加 there as before");
  await p.evaluate(() => document.getElementById("dayNext").click()); await wait(p, 600);
  s = await sheet(p);
  ok(!s.route && !GONE.test(s.text) && /例の予定D/.test(s.text) && /例の予定E/.test(s.text), "㉜ 4. nor on the next day (2 places)", { route: s.route });
  await closeSheet(p);

  // ㉛ 例の予定B opened (例の予定A, at another place, earlier that day)
  await openPlan(p, "12月16日", "例の予定B");
  s = await sheet(p);
  ok(!s.way && !GONE.test(s.text) && !s.maps.length, "㉛ 5. 例の予定B: no 「前の「例の予定A」（例の場所A）からの経路」 (taken out)", { way: s.way, maps: s.maps });
  ok((await p.inputValue("#edPlace")) === "例の場所B", "㉛ 6. its 場所 there as before", await p.inputValue("#edPlace"));
  await p.fill("#edPlace", "例の場所D"); await p.click("#sheetSave"); await wait(p, 900);
  ok((await ls(p, "events")).find((e) => e.id === "e2")?.place === "例の場所D", "㉛ 7. its place changed and saved as before");
  await closeSheet(p);
  await openPlan(p, "12月16日", "例の予定C");
  s = await sheet(p);
  ok(!s.way && !GONE.test(s.text) && (await p.inputValue("#edPlace")) === "例の場所C", "㉛ 8. 例の予定C (after 例の予定B): none either, its place there", { way: s.way });
  await closeSheet(p);

  // 9. the other plans as they were
  const evs = await ls(p, "events");
  const keep = (e) => JSON.stringify([e.id, e.title, e.date, e.time, e.endTime, e.place, e.labelId || ""]);
  ok(["e1", "e3", "e4", "e5"].every((id) => keep(evs.find((x) => x.id === id) || {}) === keep(EVENTS.find((x) => x.id === id))), "9. the other plans as they were", evs.map(keep));
  ok(!p.errs.length && !p.real.length, "9. no page errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 10. dark, 320 wide: the day and the plan opened, none of it, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  await openDay(q, "12月16日");
  s = await sheet(q);
  ok(!s.route && !GONE.test(s.text) && s.wide <= 0, "10. dark, 320 wide: the day without 地図でつなぐ; no sideways scroll", { route: s.route, wide: s.wide });
  await q.locator("#calDayList .row-btn", { hasText: "例の予定C" }).first().click(); await wait(q, 900);
  s = await sheet(q);
  ok(!s.way && !GONE.test(s.text) && s.wide <= 0, "10a. dark, 320 wide: 例の予定C without the way; no sideways scroll", { way: s.way, wide: s.wide });
  await closeSheet(q);
  ok(!q.errs.length && !q.real.length, "10b. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await q.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
