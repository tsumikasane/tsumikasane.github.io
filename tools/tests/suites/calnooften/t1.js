// カレンダー (the user's call, 2026-12-09: the day's sheet's 「よく使う」, the plans put in twice or more, one more on that
// day at a press, taken out with all of it; tools/REMOVED.md): none in a day's sheet (歯医者, put in twice, not offered),
// no plan added; the gear's よく使うに出さない予定 (戻す) gone with it, 日のスタンプ right under 新しい予定と
// 表示 with no extra room (これから届く予定のお知らせ, there till then, taken out 2026-12-10). What was left out before kept in the calendar's settings as it was (another setting changed
// too); the plans as they were. Kept: the day's 予定を追加 and きょうの記録 (right under the day's card), and the like ones:
// the new plan's よく使う時刻 and 前と同じにする (家計簿's よく使う, kept here at first: taken out at the user's call, 2026-12-19,
// none now). 320 wide, no sideways scroll; no errors; the real
// notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-09"; // a Wednesday
const HIDE = ["英会話\u000118:00\u000119:00\u0001"];
const EVENTS = [
  { id: "e1", title: "歯医者", date: "2026-11-04", time: "10:00", endTime: "11:00", place: "駅前クリニック", createdAt: 1 },
  { id: "e2", title: "歯医者", date: "2026-11-18", time: "10:00", endTime: "11:00", place: "駅前クリニック", createdAt: 2 },
  { id: "e3", title: "英会話", date: "2026-11-20", time: "18:00", endTime: "19:00", place: "駅前", createdAt: 3 },
  { id: "e4", title: "英会話", date: "2026-11-27", time: "18:00", endTime: "19:00", place: "駅前", createdAt: 4 },
  { id: "e5", title: "英会話", date: "2026-12-04", time: "18:00", endTime: "19:00", place: "駅前", createdAt: 5 },
  { id: "e6", title: "ゼミ", date: today, time: "13:00", endTime: "14:30", place: "研究棟", createdAt: 6 },
];
const X = (id, date) => ({ id, date, kind: "out", category: "交通費", amount: 400, memo: "バス", createdAt: T0 });
const DATA = {
  events: EVENTS,
  // (英会話 left out of the day's よく使う before, from the gear)
  settings: [{ id: "calendar", oftenHide: HIDE, updatedAt: 1 }],
  journal: [{ id: today, date: today, text: "発表の準備をした", updatedAt: T0 }],
  expenses: [X("x1", "2026-11-20"), X("x2", "2026-11-27")],
};
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const calSet = async (p) => (await ls(p, "settings")).find((x) => x.id === "calendar") || {};
const wait = (p, ms) => p.waitForTimeout(ms);
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
const openDay = async (p, md) => { await p.click(`#calGrid .cal-day[aria-label^="${md}"]`); await wait(p, 800); };
// the day's sheet: anything of よく使う in it, its list, what is under the day's card
const day = (p) => p.evaluate(() => {
  const v = document.getElementById("dayView"), card = document.getElementById("calDayList").closest(".card"), rec = document.getElementById("cal9Rec"), sheet = document.getElementById("daySheet");
  return { box: !!document.getElementById("dayOften"), often: v.innerText.includes("よく使う"), chips: v.querySelectorAll(".chip-btn.often, .often-head").length, text: v.innerText.replace(/\s+/g, " "),
    list: document.getElementById("calDayList").innerText.replace(/\s+/g, " "), add: !!document.getElementById("dayAdd")?.getClientRects().length,
    rec: rec && rec.getClientRects().length ? rec.innerText.replace(/\s+/g, " ") : null, recAfterCard: !!rec && rec.previousElementSibling === card, recLast: v.lastElementChild === rec,
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
});
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "calendar"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. today's sheet: no よく使う (歯医者, put in twice, not offered); ゼミ in its list, 予定を追加, きょうの記録 right under the
  // day's card, at the sheet's end
  await openDay(p, "12月9日");
  let d = await day(p);
  ok(!d.box && !d.often && !d.chips && !d.text.includes("歯医者"), "1. today's sheet: no よく使う, 歯医者 not offered", d);
  ok(d.list.includes("ゼミ") && d.add, "1a. ゼミ in the day's list, 予定を追加 there", d);
  ok(!!d.rec && d.rec.includes("きょうの記録") && d.rec.includes("日記") && d.recAfterCard && d.recLast, "1b. きょうの記録 (日記) right under the day's card, at the sheet's end", d);
  await closeSheet(p);

  // 2. a day with no plans (12/10): no よく使う either; no plan added
  await openDay(p, "12月10日");
  d = await day(p);
  ok(!d.box && !d.often && !d.chips && !d.text.includes("歯医者") && d.add, "2. 12/10's sheet: no よく使う, 歯医者 not offered, 予定を追加 there", d);
  await closeSheet(p);
  ok(JSON.stringify(await ls(p, "events")) === JSON.stringify(EVENTS), "2a. the plans as they were (none added)");

  // 3. the gear: no よく使うに出さない予定 (nor 戻す for 英会話); 日のスタンプ right under 新しい予定と表示 (これから届く予定のお知らせ: taken out, 2026-12-10)
  await p.click("#calSettings"); await wait(p, 900);
  const g = await p.evaluate(() => {
    const f = document.getElementById("cal17Form"), up = [...document.querySelectorAll("#daySheet h3.group-head")].find((h) => h.textContent === "日のスタンプ");
    const heads = [...document.querySelectorAll("#daySheet h3.group-head")].filter((h) => h.getClientRects().length).map((h) => h.textContent);
    const tt = [...document.querySelectorAll("#daySheet h3.group-head")].find((h) => h.textContent === "授業の時間割"); let c = tt?.previousElementSibling;
    while (c && !c.getClientRects().length) c = c.previousElementSibling;
    return { box: !!document.getElementById("cal9OftenBack"), text: document.getElementById("daySheet").innerText.includes("よく使うに出さない予定"), heads,
      next: up?.previousElementSibling?.id, gap: up && f ? Math.round(up.getBoundingClientRect().top - f.getBoundingClientRect().bottom) : null,
      ref: tt && c && c.matches(".card") ? Math.round(tt.getBoundingClientRect().top - c.getBoundingClientRect().bottom) : null };
  });
  ok(!g.box && !g.text && !g.heads.includes("よく使うに出さない予定"), "3. the gear: no よく使うに出さない予定", g);
  ok(g.heads.indexOf("日のスタンプ") === g.heads.indexOf("新しい予定と表示") + 1 && g.next === "cal17Form" && Number.isFinite(g.gap) && Number.isFinite(g.ref) && Math.abs(g.gap - g.ref) <= 1,
    "3a. 日のスタンプ right under 新しい予定と表示, no more room than before 授業の時間割 (after the card above it)", g);

  // 4. 英会話, left out before, kept in the calendar's settings as it was, another setting changed too (週・日に時限の帯)
  ok(JSON.stringify((await calSet(p)).oftenHide) === JSON.stringify(HIDE), "4. what was left out kept in the settings", await calSet(p));
  await p.check("#cal17Bands"); await wait(p, 500);
  const cs = await calSet(p);
  ok(cs.bands17 === true && JSON.stringify(cs.oftenHide) === JSON.stringify(HIDE), "4a. another setting changed: still kept", cs);
  await closeSheet(p);

  // 5. the like ones kept: the new plan's よく使う時刻 (18:00, three times) and 前と同じにする (歯医者)
  await p.click("#calAdd"); await wait(p, 800);
  ok(await p.isVisible('#planStarts [data-time="18:00"]'), "5. 新しい予定: よく使う時刻 18:00 there");
  await p.fill("#planTitle", "歯医者"); await wait(p, 300);
  ok(await p.isVisible("#planSame") && (await p.locator("#planSame").innerText()).includes("前と同じにする"), "5a. 前と同じにする for 歯医者");
  await p.click("#planSame .cal6-same-btn"); await wait(p, 400);
  const f = { time: await p.inputValue("#planTime"), end: await p.inputValue("#planEndTime"), place: await p.inputValue("#planPlace") };
  ok(f.time === "10:00" && f.end === "11:00" && f.place === "駅前クリニック", "5b. 前と同じにする: filled in as that one", f);
  await closeSheet(p);
  ok(JSON.stringify(await ls(p, "events")) === JSON.stringify(EVENTS), "5c. nothing saved: the plans as they were");

  // 6. 家計簿's よく使う (バス 400 円, put in twice, would have been in it), kept here at first: taken out at the user's call,
  // 2026-12-19, tools/REMOVED.md: none now
  await p.evaluate(() => { location.hash = "money"; }); await p.reload(); await wait(p, 1200);
  const m = await p.evaluate(() => ({ box: !!document.getElementById("exOften"), chips: document.querySelectorAll("#moneyBook .chip-btn.often").length, words: /よく使う/.test(document.getElementById("moneyBook").innerText), book: !!document.getElementById("moneyBook")?.getClientRects().length }));
  ok(m.book && !m.box && !m.chips && !m.words, "6. 家計簿's よく使う: none (taken out 2026-12-19)", m);
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 7. 320 wide: the day's sheet and the gear, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await openDay(q, "12月9日");
  d = await day(q);
  ok(!d.wide && !d.box && !d.often, "7. 320 wide: today's sheet, no sideways scroll, no よく使う", d);
  await closeSheet(q);
  await q.click("#calSettings"); await wait(q, 900);
  const qw = await q.evaluate(() => { const s = document.getElementById("daySheet"); return { wide: document.documentElement.scrollWidth > innerWidth || s.scrollWidth > s.clientWidth, text: s.innerText.includes("よく使うに出さない予定") }; });
  ok(!qw.wide && !qw.text, "7a. 320 wide: the gear, no sideways scroll", qw);
  await closeSheet(q);
  ok(!q.errs.length && !q.real.length, "320 wide: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
