// 運動's page (the user's call, 2026-12-17, 保留中の修正案の131, tools/REMOVED.md): 「ロング走の推移」 (the 12 weeks to the day
// shown's, each its longest run, a column each; 「いちばん長いのは ○ km（○/○）・この4週は ○ km まで」; 「ロング走は、週に1割くらい
// ずつのばすと、けがをしにくくなります。」 or, a race ahead, 「○○（○○）に向けて、ロング走は ○ まで、週に1割ずつのばすのが目安
// です。」) taken out, the feature with it. Here runs over the 12 weeks and a race ahead (it would have been there, the
// race's line too): no card, nor its words (in what is read out too), today and on a past day (11/29); a run put in as
// before (kept, still none); opened again the same. 「○月のラン」 as it was, and 「ランの強さの配分」 straight under it, as far
// as one card is under another. Kept: the runs, settings races. 320 wide and dark: the same, no sideways scroll; no
// errors, the real notification server never asked. (All here made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-17";
const T = (d, hm = "07:00") => Date.parse(`${d}T${hm}:00+09:00`);
const RUN = (id, date, km, minutes) => ({ id, date, type: "ランニング", km, minutes, createdAt: T(date) });
// the longest 10 km on 11/29, this month 7 + 5 = 12 km; 月の目標 40 km; a race ahead (a half)
const WO = [RUN("r1", "2026-10-11", 4, 26), RUN("r2", "2026-10-25", 6, 38), RUN("r3", "2026-11-08", 8, 50), RUN("r4", "2026-11-29", 10, 62),
  RUN("r5", "2026-12-06", 7, 44), RUN("r6", "2026-12-15", 5, 30)];
const RACES = { id: "races", list: [{ id: "race1", name: "例の予定A", date: "2027-02-21", km: 21.0975 }], updatedAt: T("2026-11-01") };
const GOAL = { id: "runGoal", km: 40, updatedAt: T("2026-11-20") };
const GONE = /ロング走|週でいちばん長いラン|いちばん長いのは|この4週は [\d.]+ km まで|週に1割|に向けて、/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const errs = [], real = [];
async function device(b, o = {}) {
  const p = await phone(b, at("21:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [{ id: "kcalGoal", target: 2000, updatedAt: 1 }, GOAL, RACES], workouts: WO }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1500);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
// the 運動 page: the card (there or not), the words anywhere on it (and in what is read out), 「○月のラン」, the next card
// shown under it, how far under it it is and how far it would be with nothing between, how far the page sticks out
const look = (p) => p.evaluate((src) => {
  const r = (e) => e.getBoundingClientRect(), cs = (e) => getComputedStyle(e), part = document.getElementById("part-workout"), month = document.getElementById("runMonthCard");
  let nx = month.nextElementSibling;
  while (nx && (cs(nx).display === "none" || !nx.offsetHeight)) nx = nx.nextElementSibling;
  const gap = nx ? r(nx).top - r(month).bottom : null, want = nx ? (parseFloat(cs(month.parentElement).rowGap) || 0) + parseFloat(cs(month).marginBottom) + parseFloat(cs(nx).marginTop) : null;
  const read = [...part.querySelectorAll("[aria-label], [title]")].map((e) => (e.getAttribute("aria-label") || "") + " " + (e.getAttribute("title") || "")).join(" ");
  return { card: !!document.querySelector("#dt15Long, .dt15-long, .dt15-l-cols, .dt15-l-col"),
    said: (part.innerText.replace(/\s+/g, " ") + " " + read).match(new RegExp(src))?.[0] ?? null,
    month: month.offsetHeight ? month.innerText.replace(/\s+/g, " ").trim() : null,
    next: nx?.id ?? null, nextHead: nx ? nx.innerText.trim().split("\n")[0] : null, snug: nx ? Math.abs(gap - want) < 0.6 : false, gap, want,
    side: document.documentElement.scrollWidth - innerWidth };
}, GONE.source);
const gone = (s) => !s.card && !s.said;
async function kept(p, tag, more = []) {
  const ws = await ls(p, "workouts"), st = await ls(p, "settings");
  ok(WO.every((w) => J(ws.find((x) => x.id === w.id)) === J(w)) && ws.length === WO.length + more.length && J(st.find((x) => x.id === "races")) === J(RACES),
    `${tag}: the runs and settings races as they were`, { n: ws.length, races: st.find((x) => x.id === "races") });
  return ws;
}
async function run(b, tag, o, full) {
  const p = await device(b, o);
  let s = await look(p);
  ok(gone(s) && s.side <= 0, `${tag}: today: no 「ロング走の推移」 (no columns, no いちばん長いのは, no 週に1割, no race's line)`, s);
  ok(s.month === "12月のラン 12 / 40 km" && s.next === "dt17Zones" && s.nextHead === "ランの強さの配分" && s.snug,
    `${tag}: 「12月のラン 12 / 40 km」, then 「ランの強さの配分」 as far under it as one card is under another`, s);
  await kept(p, tag);
  if (full) {
    // a past day, its 12 weeks with runs (the longest that day's): none of it
    await goDay(p, "2026-11-29", "#sec-diet"); await wait(p, 300);
    s = await look(p);
    ok(gone(s) && /^11月のラン /.test(s.month || "") && s.snug, `${tag}: 11/29: none of it, no room left`, s);
    await goDay(p, DAY, "#sec-diet"); await wait(p, 300);
    // a run put in today (12 km, 75 分, the longest of all): kept, one more; still none
    await p.selectOption("#woType", "ランニング"); await wait(p, 200);
    await p.evaluate(() => { for (const [id, v] of [["woDist", "12"], ["woMin", "75"]]) { const x = document.getElementById(id); x.value = v; for (const t of ["input", "change"]) x.dispatchEvent(new Event(t, { bubbles: true })); } });
    await p.evaluate(() => document.querySelector('#workoutForm button[type="submit"]').click()); await wait(p, 900);
    const ws = await kept(p, `${tag} (a run put in)`, [1]);
    const added = ws.find((w) => !WO.some((x) => x.id === w.id));
    ok(added?.type === "ランニング" && added.km === 12 && added.minutes === 75 && added.date === DAY, `${tag}: a run put in: kept`, added);
    s = await look(p);
    ok(gone(s) && s.month === "12月のラン 24 / 40 km" && s.next === "dt17Zones" && s.snug, `${tag}: then: still none, 「12月のラン 24 / 40 km」, no room left`, s);
    // opened again: the same
    await p.reload(); await wait(p, 1500);
    s = await look(p);
    ok(gone(s) && s.next === "dt17Zones" && s.snug, `${tag}: opened again: none, no room left`, s);
  }
  await done(p);
}
(async () => {
  const b = await chromium.launch();
  await run(b, "393", {}, true);
  await run(b, "320 dark", { viewport: { width: 320, height: 700 }, colorScheme: "dark" }, false);
  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
