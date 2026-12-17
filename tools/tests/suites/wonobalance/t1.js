// 運動 (the user's call, 2026-12-17, 保留中の修正案の103, tools/REMOVED.md): 「食事 ○ kcal − 運動 約 ○ kcal = ○ kcal」 taken
// out, with what it did (the day's 食事, or からだ's 摂取カロリー, less what its 運動 burnt). Here a day with 食事 and a run, a day
// with 食事 and a run with its own 消費カロリー, a day with からだ's 摂取カロリー and a run, and a day with none: on none of them
// the line nor its words, anywhere on the page; its place hidden and empty, taking no room (the next thing as far under the
// form as one thing is under another); 歩数 still straight after it. Kept: the 運動, 食事 and weights as they were. 393 light
// and 320 dark: no sideways scroll; no errors; the real notification server never asked. (All here made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-17", D15 = "2026-12-15", D13 = "2026-12-13", D11 = "2026-12-11";
const T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
// today a run (3 km, 20 分) and 食事 400 + 600; the 15th a run with its 150 kcal put in and 夕食 700; the 13th a run with からだ's
// 摂取カロリー 1,500 kcal; the 11th nothing. 60 kg
const WO = [
  { id: "w1", date: DAY, type: "ランニング", km: 3, minutes: 20, createdAt: T(DAY, "07:00") },
  { id: "w2", date: D15, type: "ランニング", km: 2, minutes: 15, kcal: 150, createdAt: T(D15, "07:00") },
  { id: "w3", date: D13, type: "ランニング", km: 5, minutes: 30, createdAt: T(D13, "07:00") },
];
const WT = [{ id: "2026-12-01", date: "2026-12-01", kg: 60, createdAt: T("2026-12-01", "07:00") }, { id: D13, date: D13, kg: 60, intake: 1500, createdAt: T(D13, "21:00") }];
const MEALS = [
  { id: "m1", date: DAY, slot: "朝食", text: "トースト", kcal: 400, at: "07:30", createdAt: T(DAY, "07:30") },
  { id: "m2", date: DAY, slot: "昼食", text: "うどん", kcal: 600, at: "12:30", createdAt: T(DAY, "12:30") },
  { id: "m3", date: D15, slot: "夕食", text: "カレー", kcal: 700, at: "19:00", createdAt: T(D15, "19:00") },
];
const WORDS = /kcal − 運動|食事 [\d,]+ kcal −|− 運動 (約 )?[\d,]+ kcal|= -?[\d,]+ kcal/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const errs = [], real = [];
async function device(b, o = {}) {
  const p = await phone(b, at("19:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [], workouts: WO, weights: WT, meals: MEALS }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1500);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
// the line (hidden, its words, its height), what is straight after it, the next thing shown after the form (any shown with no
// height on the way), how far under the form it is and how far it would be with nothing between, the page's words
const look = (p) => p.evaluate(() => {
  const cs = (e) => getComputedStyle(e), r = (e) => e.getBoundingClientRect(), bal = document.getElementById("woBalance");
  const form = ((q) => (q && q.offsetHeight ? q : document.getElementById("workoutForm")))(document.getElementById("dt13Quick")), flat = [];
  let nx = form.nextElementSibling;
  while (nx && (cs(nx).display === "none" || !nx.offsetHeight)) { if (cs(nx).display !== "none") flat.push(nx.id || nx.className); nx = nx.nextElementSibling; }
  const gap = nx ? r(nx).top - r(form).bottom : null, want = nx ? (parseFloat(cs(form.parentElement).rowGap) || 0) + parseFloat(cs(form).marginBottom) + parseFloat(cs(nx).marginTop) : null;
  return { shown: !document.getElementById("part-workout").hidden, bal: { hidden: bal.hidden && cs(bal).display === "none", text: bal.textContent, h: bal.offsetHeight },
    after: bal.nextElementSibling?.id ?? null, next: nx?.id ?? null, flat, gap: gap === null ? null : Math.round(gap * 10) / 10, want, snug: nx ? Math.abs(gap - want) < 0.6 : false,
    text: document.body.innerText.replace(/\s+/g, " "), side: document.documentElement.scrollWidth - innerWidth };
});

async function run(b, tag, o) {
  const p = await device(b, o);
  for (const [d, name] of [[DAY, "today (食事 1,000 kcal, a run)"], [D15, "the 15th (夕食 700 kcal, a run of 150 kcal)"], [D13, "the 13th (からだ's 摂取カロリー 1,500 kcal, a run)"], [D11, "the 11th (nothing)"]]) {
    if (d !== DAY) await goDay(p, d, "#sec-diet");
    const s = await look(p);
    ok(s.shown && s.bal.hidden && s.bal.text === "" && s.bal.h === 0 && !WORDS.test(s.text), `${tag}: ${name}: no 「食事 ○ kcal − 運動 約 ○ kcal = ○ kcal」 anywhere`, { bal: s.bal, said: (s.text.match(WORDS) || [])[0] });
    ok(s.next && s.next !== "woBalance" && s.snug && !s.flat.length, `${tag}: ${name}: no room left under the form`, { next: s.next, gap: s.gap, want: s.want, flat: s.flat });
    if (d === DAY) ok(s.after === "dt4Steps", `${tag}: ${name}: 歩数 still straight after its place`, s.after);
  }
  // opened again on today: the same
  await p.reload(); await wait(p, 1200);
  const s = await look(p);
  ok(s.bal.hidden && s.bal.text === "" && !WORDS.test(s.text) && s.side <= 0, `${tag}: opened again: none of it; nothing out sideways`, { bal: s.bal, side: s.side });
  ok(J(await ls(p, "workouts")) === J(WO) && J(await ls(p, "meals")) === J(MEALS) && J(await ls(p, "weights")) === J(WT), `${tag}: the 運動, 食事 and weights as they were`);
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
