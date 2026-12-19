// 運動's 運動カレンダー (the user's call, 2026-12-17, 保留中の修正案の104・105, tools/REMOVED.md): under the days, no key
// (数字はランの km・筋トレ・そのほか, with its little marks) and, for a month of none, no 「この月の運動はまだありません」. Here a
// December of runs, 筋トレ and a walk, and a November of none: neither of them in the card, which ends at the days with no
// room left. Kept: each day's km and marks, a day pressed (it is the day shown), ‹ ›; the 食事 calendar (its own key, 目安以内・
// 目安超え, taken out later at the user's call, 2026-12-19, mealcalnokey); the 運動 as they were. 393 light and 320 dark: no sideways scroll; no errors; the real notification
// server never asked. (All here made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-17";
const T = (d, hm = "18:00") => Date.parse(`${d}T${hm}:00+09:00`);
// December: runs the 2nd (3 km) and 9th (5 km), スクワット the 10th, a walk the 12th; November: none
const WO = [
  { id: "w1", date: "2026-12-02", type: "ランニング", km: 3, minutes: 20, createdAt: T("2026-12-02") },
  { id: "w2", date: "2026-12-09", type: "ランニング", km: 5, minutes: 30, createdAt: T("2026-12-09") },
  { id: "w3", date: "2026-12-10", type: "筋トレ", exercise: "スクワット", kg: 40, reps: 10, sets: 3, createdAt: T("2026-12-10") },
  { id: "w4", date: "2026-12-12", type: "ウォーキング", km: 2, minutes: 30, createdAt: T("2026-12-12") },
];
const MEALS = [{ id: "m1", date: DAY, slot: "朝食", text: "トースト", kcal: 400, at: "07:30", createdAt: T(DAY, "07:30") }];
const WORDS = /数字はランの km|そのほか|この月の運動はまだありません/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const errs = [], real = [];
async function device(b, o = {}) {
  const p = await phone(b, at("19:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { workouts: WO, meals: MEALS, settings: [{ id: "kcalGoal", target: 2000, updatedAt: 1 }] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1500);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
// the card (shown, its words, its month), its key and key marks if any, what is shown after the days, whether the days are its
// last thing, how far it goes on past them, the days (km, 筋トレ, そのほか, picked), the day shown, how far the page sticks out
const look = (p) => p.evaluate(() => {
  const box = document.getElementById("dt4WoCal");
  if (!box) return null;
  const cs = (e) => getComputedStyle(e), r = (e) => e.getBoundingClientRect(), t = (e) => e.innerText.replace(/\s+/g, " ").trim();
  const kids = [...box.children].filter((e) => cs(e).display !== "none"), last = kids[kids.length - 1], grid = box.querySelector(".bd2-cal-grid");
  const after = []; for (let n = grid.nextElementSibling; n; n = n.nextElementSibling) if (cs(n).display !== "none") after.push(t(n));
  return { shown: !box.hidden && box.offsetHeight > 0, card: t(box), ym: t(box.querySelector(".bd2-cal-ym")), key: !!box.querySelector(".dt4-cal-key"), keyMarks: document.querySelectorAll(".dt4-key").length,
    after, lastIsGrid: last === grid, tail: Math.round((r(box).bottom - parseFloat(cs(box).paddingBottom) - parseFloat(cs(box).borderBottomWidth) - r(grid).bottom) * 10) / 10,
    days: Object.fromEntries([...box.querySelectorAll(".dt4-cal-day")].filter((b) => b.classList.contains("did") || b.classList.contains("sel"))
      .map((b) => [b.querySelector(".bd2-cal-n").textContent, [b.querySelector(".bd2-cal-kg")?.textContent ?? null, !!b.querySelector("i.s"), !!b.querySelector("i.o"), b.classList.contains("sel")]])),
    on: document.querySelector("#sec-diet .datenav .dp-btn")?.textContent.trim() ?? null, page: document.getElementById("part-workout").innerText.replace(/\s+/g, " "),
    side: document.documentElement.scrollWidth - innerWidth };
});
const bare = (s) => !!s && s.shown && !s.key && !s.keyMarks && !WORDS.test(s.page) && s.lastIsGrid && !s.after.length && Math.abs(s.tail) < 0.6;
const step = async (p, label) => { await p.click(`#dt4WoCal button[aria-label="${label}"]`); await wait(p, 400); };

async function run(b, tag, o) {
  const p = await device(b, o);
  // 1. December: no key, the card ends at the days; each day's km and marks as before
  let s = await look(p);
  ok(bare(s) && s.ym === "2026年12月", `${tag}: December: no 「数字はランの km・筋トレ・そのほか」, the card ends at the days`, s && { ym: s.ym, key: s.key, keyMarks: s.keyMarks, after: s.after, tail: s.tail, said: (s.page.match(WORDS) || [])[0] });
  ok(J(s?.days) === J({ 2: ["3", false, false, false], 9: ["5", false, false, false], 10: [null, true, false, false], 12: [null, false, true, false], 17: [null, false, false, true] }),
    `${tag}: December: each day's km and marks kept`, s?.days);
  // 2. the 9th pressed: it is the day shown, still no key
  await p.click('#dt4WoCal .dt4-cal-day[aria-label^="12/9"]'); await wait(p, 700);
  s = await look(p);
  ok(s?.days["9"]?.[3] === true && s.on === "2026/12/09" && bare(s), `${tag}: the 9th pressed: the day shown, still no key`, s && { on: s.on, nine: s.days["9"], key: s.key, after: s.after });
  // 3. ‹ November (none): no 「この月の運動はまだありません」, the card ends at the days
  await step(p, "前の月");
  s = await look(p);
  ok(s?.ym === "2026年11月" && bare(s) && !Object.keys(s.days).length, `${tag}: November (none): no 「この月の運動はまだありません」, the card ends at the days`, s && { ym: s.ym, after: s.after, tail: s.tail, days: s.days });
  // 4. › December again: the same; nothing out sideways
  await step(p, "次の月");
  s = await look(p);
  ok(s?.ym === "2026年12月" && bare(s) && s.days["2"]?.[0] === "3" && s.side <= 0, `${tag}: › December again: the same, nothing out sideways`, s && { ym: s.ym, side: s.side, after: s.after });
  // 5. 食事's own calendar kept (its key taken out later, 2026-12-19, at the user's call: mealcalnokey)
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "meal"), P); await p.reload(); await wait(p, 1200);
  const mk = await p.evaluate(() => { const b = document.getElementById("dt7MealCal"); return b ? { shown: !b.hidden, grid: !!b.querySelector(".bd2-cal-grid"), key: !!b.querySelector(".dt4-cal-key") || /目安超え/.test(b.innerText) } : null; });
  ok(mk && mk.shown && mk.grid && !mk.key, `${tag}: 食事カレンダー kept, its key taken out (2026-12-19)`, mk);
  ok(J(await ls(p, "workouts")) === J(WO), `${tag}: the 運動 as they were`);
  await done(p);
}

(async () => {
  const b = await chromium.launch();
  await run(b, "393");
  await run(b, "320 dark", { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
