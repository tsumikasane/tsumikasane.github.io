// カレンダー (the user's call, 2026-12-09): 「夜中の ○時の予定です。」 and its 「午後の ○ にする」 taken out, the words and
// what showed them (その11 ⑤ 夜中の時刻: under the time of 新しい予定 and of the plan opened, a start from 0:00 to 4:59
// said, and the same time in the afternoon at a press; tools/REMOVED.md). 新しい予定 at 2:00, 4:59 and 0:30: nothing
// under the time (no 夜中の…, no 午後の … にする), the time as it was put in and the end moving with it as it did; saved at
// 2:00. A night plan from before (1:30) opened: nothing either; changed to 1:15 and saved. ⑥'s 「…には、もう「…」（…）が
// あります」 gone too (taken out, 2026-12-16); the overlap's 「…と重なっています」 gone (taken out, 2026-12-13). The other plans as they were; 320 wide, no sideways
// scroll; no errors; the real notification server never asked.
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-09";
const EVENTS = [
  { id: "e1", title: "夜行バス", date: "2026-12-12", time: "01:30", endTime: "06:00", createdAt: 1 },
  { id: "e2", title: "天体観測", date: "2026-12-15", time: "02:00", endTime: "04:00", createdAt: 2 },
  { id: "e3", title: "ゼミ", date: today, time: "11:00", endTime: "12:00", createdAt: 3 },
];
const NIGHT = /夜中の|午後の\s*\d/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const ev = async (p, id) => (await ls(p, "events")).find((e) => e.id === id);
const wait = (p, ms) => p.waitForTimeout(ms);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const setVal = (p, id, v) => p.evaluate(({ id, v }) => { const t = document.getElementById(id); t.value = v; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); }, { id, v });
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
// a form (plan / ed): anything of the night note in it (its box, its button, its words shown), its time and end, and
// whether the page or the sheet scrolls sideways
const night = (p, f) => p.evaluate((f) => {
  const sheet = document.getElementById("daySheet"), shown = (x) => x.getClientRects().length > 0;
  const said = [...sheet.querySelectorAll(".plan-clash")].filter(shown).map((x) => x.innerText.replace(/\s+/g, " ").trim());
  return { box: !!document.getElementById(f + "Night") || !!document.querySelector('.cal11-night, [data-k="night-pm"]'),
    said, words: sheet.innerText.replace(/\s+/g, " ").match(/.{0,12}(夜中の|午後の\s*\d).{0,16}/)?.[0] || null,
    time: document.getElementById(f + "Time").value, end: document.getElementById(f + "EndTime").value,
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
}, f);
const none = (n) => !n.box && !n.words && !n.said.some((s) => NIGHT.test(s)) && !n.wide;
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

  // 1–3. 新しい予定 at 2:00, 4:59 and 0:30: nothing under the time; the time as put in, the end moving with it
  await p.click("#calAdd"); await wait(p, 800);
  await p.fill("#planTitle", "流星群"); await setVal(p, "planDate", "2026-12-14"); await wait(p, 200);
  await setVal(p, "planTime", "02:00"); await wait(p, 300);
  let n = await night(p, "plan");
  ok(none(n) && n.time === "02:00" && n.end === "03:00", "1. 新しい予定 at 2:00: no 夜中の 2時の予定です。 nor 午後の 14:00 にする; 2:00〜3:00 as put in", n);
  await setVal(p, "planTime", "04:59"); await wait(p, 300);
  n = await night(p, "plan");
  ok(none(n) && n.time === "04:59" && n.end === "05:59", "2. at 4:59: nothing; 4:59〜5:59", n);
  await setVal(p, "planTime", "00:30"); await wait(p, 300);
  n = await night(p, "plan");
  ok(none(n) && n.time === "00:30" && n.end === "01:30", "2a. at 0:30: nothing; 0:30〜1:30", n);

  // 3. saved at 2:00, as it was put in
  await setVal(p, "planTime", "02:00"); await wait(p, 300);
  await p.click("#planSave"); await wait(p, 900);
  const made = (await ls(p, "events")).find((e) => e.title === "流星群");
  ok(made && made.date === "2026-12-14" && made.time === "02:00" && made.endTime === "03:00", "3. saved at 2:00〜3:00 (not in the afternoon)", made);
  await closeSheet(p);

  // 4. 新しい予定 named as 天体観測 on its day: ⑥ 「…には、もう「天体観測」（…）があります」 not shown (taken out, 2026-12-16); at 3:00 the overlap's
  // 「…の「天体観測」と重なっています」 not shown (taken out at the user's call, 2026-12-13); no night note with them
  await p.click("#calAdd"); await wait(p, 800);
  await p.fill("#planTitle", "天体観測"); await setVal(p, "planDate", "2026-12-15"); await wait(p, 300);
  const dup = await txt(p, "#planForm");
  await setVal(p, "planTime", "03:00"); await wait(p, 300);
  n = await night(p, "plan");
  ok(!(await p.$("#planDup")) && !/には、もう「天体観測」/.test(dup || ""), "4. ⑥ (taken out, 2026-12-16) nothing said for the same plan", dup);
  ok(!(await p.isVisible("#planClash")) && (await txt(p, "#planClash")) === "" && none(n) && n.time === "03:00", "4a. at 3:00: no 「…と重なっています」 (taken out); no night note", { clash: await txt(p, "#planClash"), n });
  await closeSheet(p);
  ok(!(await ls(p, "events")).some((e) => e.title === "天体観測" && e.id !== "e2"), "4b. closed without saving: no new 天体観測");

  // 5–6. 夜行バス (1:30, from before) opened: nothing under its time; changed to 1:15: nothing; saved at 1:15
  await openPlan(p, "12月12日", "夜行バス");
  n = await night(p, "ed");
  ok(none(n) && n.time === "01:30", "5. 夜行バス opened (1:30): no 夜中の 1時30分の予定です。 nor 午後の 13:30 にする", n);
  await setVal(p, "edTime", "01:15"); await wait(p, 300);
  n = await night(p, "ed");
  ok(none(n) && n.time === "01:15", "5a. changed to 1:15: nothing", n);
  await p.click("#sheetSave"); await wait(p, 900);
  const e1 = await ev(p, "e1");
  ok(e1 && e1.time === "01:15" && e1.date === "2026-12-12" && e1.title === "夜行バス", "6. saved at 1:15 (not in the afternoon)", e1);
  await closeSheet(p);

  // 7. the other plans as they were; no errors
  const evs = await ls(p, "events");
  ok(["e2", "e3"].every((id, k) => JSON.stringify(evs.find((e) => e.id === id)) === JSON.stringify(EVENTS[k + 1])), "7. 天体観測 and ゼミ as they were", evs.filter((e) => ["e2", "e3"].includes(e.id)));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 8. 320 wide: 新しい予定 at 2:00 and 夜行バス opened, nothing under the time, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await q.click("#calAdd"); await wait(q, 800);
  await setVal(q, "planTime", "02:00"); await wait(q, 300);
  await q.evaluate(() => document.getElementById("planTime").closest(".when-row, div")?.scrollIntoView({ block: "center" })); await wait(q, 200);
  const nf = await night(q, "plan");
  await closeSheet(q);
  await openPlan(q, "12月12日", "夜行バス");
  const ef = await night(q, "ed");
  ok(none(nf) && none(ef) && nf.time === "02:00" && ef.time === "01:30", "8. 320 wide: nothing under the time, no sideways scroll", { nf, ef });
  ok(!q.errs.length && !q.real.length, "320 wide: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
