// 運動's 「曜日のくせ」 (the user's call, 2026-12-17, 保留中の修正案の106, tools/REMOVED.md): 「歩数がいちばん少ないのは○曜（平均
// ○ 歩）」 and the words under the card, 「棒は、その曜日に運動した日の割合です。少ない曜日に、軽い運動の予定を入れてみましょう。」,
// taken out. Here 8 weeks of runs on 火・木・土 and 3 weeks of 歩数 (日 the fewest), the same with no runs (歩数 alone), and a
// day picked on the wheels: on none of them either words, anywhere on the page. The card ends at 「運動しやすいのは…曜・少ない
// のは…曜」 (no 「・」 left at its end), or, with nothing to say, at the weekdays. Kept: each weekday's bar, days and 歩数; the
// records as they were. 393 light and 320 dark: no sideways scroll; no errors; the real notification server never asked.
// (All here made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-17", D10 = "2026-12-10";
const T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const add = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const wdOf = (d) => new Date(d + "T12:00:00Z").getUTCDay();
// runs on 火・木・土 the 8 weeks to today; 歩数 the 21 days to today (日 4,200, the fewest)
const STEPS = [4200, 8000, 7600, 8300, 7900, 8100, 9000];
const WO = [], BD = [];
for (let i = 55; i >= 0; i--) { const d = add(DAY, -i); if ([2, 4, 6].includes(wdOf(d))) WO.push({ id: `w${i}`, date: d, type: "ランニング", km: 3, minutes: 20, createdAt: T(d, "07:00") }); }
for (let i = 20; i >= 0; i--) { const d = add(DAY, -i); BD.push({ id: d, date: d, steps: STEPS[wdOf(d)], createdAt: T(d, "22:00") }); }
const WORDS = /歩数がいちばん少ない|棒は、その曜日|軽い運動の予定を入れて/;
const SAY = "運動しやすいのは火・木・土曜・少ないのは日・月・水・金曜";
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const errs = [], real = [];
async function device(b, data, o = {}) {
  const p = await phone(b, at("19:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [], ...data }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1500);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
// the card (shown), its lines' words, what it ends at and how far its inside goes on past that, each weekday's row, the page's
// words, how far the page sticks out
const look = (p) => p.evaluate(() => {
  const box = document.getElementById("dt13Wd");
  if (!box) return null;
  const cs = (e) => getComputedStyle(e), r = (e) => e.getBoundingClientRect(), last = box.lastElementChild;
  const inner = r(box).bottom - parseFloat(cs(box).borderBottomWidth) - parseFloat(cs(box).paddingBottom);
  return { shown: !box.hidden && cs(box).display !== "none" && box.offsetHeight > 0, ps: [...box.querySelectorAll(":scope > p")].map((e) => e.innerText.replace(/\s+/g, "")),
    last: last?.className ?? null, end: last ? Math.round((inner - r(last).bottom) * 10) / 10 : null,
    rows: [...box.querySelectorAll(".dt13-wd-list li")].map((li) => li.innerText.replace(/\s+/g, " ").trim()),
    text: document.body.innerText.replace(/\s+/g, " "), side: document.documentElement.scrollWidth - innerWidth };
});
const row = (s, k) => (s?.rows || []).find((x) => x.startsWith(k + " ")) || null;

async function run(b, tag, o) {
  // 1. runs and 歩数, today
  let p = await device(b, { workouts: WO, bodyDays: BD }, o);
  let s = await look(p);
  ok(s?.shown && !WORDS.test(s.text), `${tag}: today: no 「歩数がいちばん少ないのは○曜（平均 ○ 歩）」 nor 「棒は、その曜日に運動した日の割合です。…」 anywhere`, s && (s.text.match(WORDS) || [])[0]);
  ok(J(s?.ps) === J([SAY]) && s.last === "sub" && Math.abs(s.end) < 0.6, `${tag}: today: the card ends at 「${SAY}」 (no 「・」 after it)`, s && { ps: s.ps, last: s.last, end: s.end });
  ok(s?.rows.length === 7 && row(s, "日") === "日 0/8 4,200 歩" && row(s, "火") === "火 8/8 7,600 歩" && row(s, "土") === "土 8/8 9,000 歩" && row(s, "水") === "水 0/8 8,300 歩",
    `${tag}: today: each weekday's days and 歩数 as before`, s?.rows);
  ok(s?.side <= 0, `${tag}: today: nothing out sideways`, s?.side);
  // 2. the 10th, picked on the wheels (歩数 the 14 days to it): none of it, the card ending at its line
  await goDay(p, D10, "#sec-diet");
  s = await look(p);
  ok(s?.shown && !WORDS.test(s.text) && s.ps.length === 1 && /^運動しやすいのは火・木・土曜・少ないのは.+曜$/.test(s.ps[0]) && s.last === "sub" && Math.abs(s.end) < 0.6 && row(s, "日") === "日 0/8 4,200 歩",
    `${tag}: the 10th: none of it, the card ending at its line, 日's 歩数 as before`, s && { ps: s.ps, last: s.last, end: s.end, rows: s.rows, said: (s.text.match(WORDS) || [])[0] });
  ok(J(await ls(p, "workouts")) === J(WO) && J(await ls(p, "bodyDays")) === J(BD), `${tag}: the runs and 歩数 as they were`);
  await done(p);
  // 3. 歩数 alone (no runs): none of it; nothing to say, the card ends at the weekdays
  p = await device(b, { workouts: [], bodyDays: BD }, o);
  s = await look(p);
  ok(s?.shown && !WORDS.test(s.text) && !s.ps.length && s.last === "dt13-wd-list" && Math.abs(s.end) < 0.6 && row(s, "日") === "日 0/8 4,200 歩",
    `${tag}: 歩数 alone: none of it, no line, the card ending at the weekdays`, s && { ps: s.ps, last: s.last, end: s.end, rows: s.rows, said: (s.text.match(WORDS) || [])[0] });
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
