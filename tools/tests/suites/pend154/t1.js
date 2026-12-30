// ルーティーン's この1年 (the user's call, 2026-12-19, 「154,155をお願い」: 「この1年」のカレンダーも「1個でもできたら達成」の
// 1色にする, its four steps before): a day with one item done, two, or all, the same colour (lv4), no lighter step (lv1〜lv3)
// anywhere; that colour the 達成カレンダー's 達成; a day with none no colour, an お休みの日 with none outlined alone. Today
// checked takes the colour, unchecked loses it. A day pressed, that day. What VoiceOver reads as it was. 320 wide and dark
// the same. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-19", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-10-01") }, { id: "r2", name: "読書", order: 1, createdAt: T("2026-10-01") }, { id: "r3", name: "単語", order: 2, createdAt: T("2026-10-01") }];
const day = (d, done, extra = {}) => ({ id: d, date: d, done, at: Object.fromEntries(done.map((id) => [id, T(d, "07:10")])), updatedAt: T(d, "07:10"), ...extra });
const DAYS = [day("2026-10-15", ["r2"]), day("2026-11-10", ["r1", "r3"]), day("2026-12-01", ["r1"]), day("2026-12-02", ["r1", "r2"]), day("2026-12-03", ["r1", "r2", "r3"]),
  day("2026-12-04", []), day("2026-12-05", [], { rest: true }), day("2026-12-06", ["r3"], { rest: true })];
const DONE = ["2026-10-15", "2026-11-10", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-06"];
const wait = (p, ms) => p.waitForTimeout(ms);
const shot = (p, sel, name) => process.env.SHOTS ? p.locator(sel).screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { routines: ITEMS, routineDays: DAYS }, "routine"); await wait(p, 900);
  return p;
}
// the year card: each day's classes and colours, the 達成カレンダー's 達成 colour, what VoiceOver reads
const look = (p, days) => p.evaluate((days) => {
  const wrap = document.getElementById("rt3YearWrap"), cell = (d) => wrap?.querySelector(`[data-d="${d}"]`);
  const of = {};
  for (const d of days) {
    const c = cell(d);
    of[d] = c ? { lv: [...c.classList].filter((k) => /^lv|^rest$/.test(k)).join("+"), bg: getComputedStyle(c).backgroundColor, ring: getComputedStyle(c).boxShadow } : null;
  }
  const cal = document.querySelector("#rtCal .rtc-d.lv4"), grid = wrap?.firstElementChild;
  return { card: !!document.getElementById("rt3YearCard") && !document.getElementById("rt3YearCard").hidden, of,
    steps: wrap ? wrap.querySelectorAll(".lv1, .lv2, .lv3").length : -1, lv4: wrap ? wrap.querySelectorAll(".lv4").length : -1,
    lv4bgs: wrap ? [...new Set([...wrap.querySelectorAll(".lv4")].map((c) => getComputedStyle(c).backgroundColor))] : [],
    calBg: cal ? getComputedStyle(cal).backgroundColor : null, aria: grid?.getAttribute("aria-label") || "",
    wide: document.documentElement.scrollWidth > innerWidth };
}, days);

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  await p.locator("#rt3YearCard").scrollIntoViewIfNeeded().catch(() => {}); await wait(p, 300);
  // 1. one item, two, all: the same colour, lv4; no lighter step anywhere
  const l1 = await look(p, [...DONE, "2026-12-04", "2026-12-05", today]);
  ok(l1.card, "1. この1年 there", l1.card);
  ok(DONE.every((d) => l1.of[d]?.lv === "lv4"), "1. 1 of 3, 2 of 3, 3 of 3 (and one on an お休みの日): each lv4", DONE.map((d) => [d, l1.of[d]?.lv]));
  ok(l1.steps === 0 && l1.lv4 === DONE.length, "1. no lv1〜lv3 anywhere; lv4 on the six days done alone", { steps: l1.steps, lv4: l1.lv4 });
  // 2. that one colour, the 達成カレンダー's 達成
  ok(l1.lv4bgs.length === 1 && l1.lv4bgs[0] === l1.calBg, "2. one colour, the 達成カレンダー's", { year: l1.lv4bgs, cal: l1.calBg });
  // 3. a day with none: no colour; an お休みの日 with none: its outline alone
  ok(l1.of["2026-12-04"]?.lv === "lv0" && l1.of["2026-12-04"].bg !== l1.calBg, "3. none: no colour", l1.of["2026-12-04"]);
  ok(l1.of["2026-12-05"]?.lv === "rest" && l1.of["2026-12-05"].bg === "rgba(0, 0, 0, 0)" && l1.of["2026-12-05"].ring !== "none", "3. お休みの日 with none: outlined alone", l1.of["2026-12-05"]);
  // 4. what VoiceOver reads as it was
  ok(/^この1年で、ぜんぶできた日 \d+ 日、チェックした日 \d+ 日$/.test(l1.aria), "4. read out as before", l1.aria);
  // 5. today: checked, the colour; unchecked, none
  ok(l1.of[today]?.lv === "lv0", "5. today, nothing yet: no colour", l1.of[today]);
  await p.locator('#rtList li[data-rt="r3"] .check').click(); await wait(p, 500);
  const l5 = await look(p, [today]);
  ok(l5.of[today]?.lv.split("+").includes("lv4") && l5.of[today].bg === l1.calBg, "5. one checked: the colour", l5.of[today]);
  await p.locator('#rtList li[data-rt="r3"] .check').click(); await wait(p, 500);
  const l5b = await look(p, [today]);
  ok(l5b.of[today]?.lv === "lv0", "5. unchecked: none again", l5b.of[today]);
  // 6. a day pressed: that day
  await p.locator('#rt3YearWrap [data-d="2026-12-02"]').click(); await wait(p, 150); await p.locator('#rt3YearWrap button[data-d="2026-12-02"]').click(); await wait(p, 600);
  ok((await p.textContent("#rtHead")) === "12月2日（水）のルーティーン", "6. 2日 pressed: that day", await p.textContent("#rtHead"));
  await shot(p, "#rt3YearCard", "pend154-year");
  ok(!p.errs.length && !p.real.length, "6. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 7. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await q.locator("#rt3YearCard").scrollIntoViewIfNeeded().catch(() => {}); await wait(q, 300);
  const l7 = await look(q, [...DONE, "2026-12-04"]);
  ok(DONE.every((d) => l7.of[d]?.lv === "lv4") && l7.steps === 0 && l7.lv4bgs.length === 1 && l7.lv4bgs[0] === l7.calBg && l7.of["2026-12-04"]?.bg !== l7.calBg && !l7.wide,
    "7. 320 wide, dark: the same one colour, the 達成カレンダー's; none apart; no sideways scroll", { lv: DONE.map((d) => l7.of[d]?.lv), steps: l7.steps, bgs: l7.lv4bgs, cal: l7.calBg, none: l7.of["2026-12-04"], wide: l7.wide });
  await shot(q, "#rt3YearCard", "pend154-year-dark");
  ok(!q.errs.length && !q.real.length, "7. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + (e && e.stack || e)); process.exit(1); });
