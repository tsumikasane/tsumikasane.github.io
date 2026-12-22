// 運動's 「休養日」: its words under the 14 days, 「色のついた日が運動した日です（この14日）。」, taken out at the user's call, 2026-12-17
// (保留中の修正案の107), and the card itself, 機能ごと, 2026-12-23 (tools/REMOVED.md). Here 14 days with rests (a run every other
// day, none yet today), a day picked on the wheels, and 8 days of runs in a row: on none of them the card nor its words; no gap
// left where it was; 今週の運動 and the records as they were. 393 light and 320 dark: no sideways scroll; no errors; the real
// notification server never asked. (All here made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-17", D12 = "2026-12-12";
const T = (d, hm = "07:00") => Date.parse(`${d}T${hm}:00+09:00`);
const R = (d) => ({ id: "w" + d.slice(5).replace("-", ""), date: d, type: "ランニング", km: 3, minutes: 20, createdAt: T(d) });
// a run every other day to yesterday (the 8th to the 16th), none yet today
const SOME = ["2026-12-08", "2026-12-10", "2026-12-12", "2026-12-14", "2026-12-16"].map(R);
// a run each day, the 10th to today (8 in a row)
const ROW = ["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", DAY].map(R);
const WORDS = /色のついた日が|休養日|日続けて運動|休んでいます|この7日の休み|前の休みは|軽い運動から始めて|週に1〜2日は休むと/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const errs = [], real = [];
async function device(b, workouts, o = {}) {
  const p = await phone(b, at("19:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [], workouts }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1500);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
// the card, 運動's cards showing and the rooms between them, the page's words, how far the page sticks out
const look = (p) => p.evaluate(() => {
  const part = document.getElementById("part-workout"), kids = [...part.children].filter((e) => !e.hidden && e.getClientRects().length > 0 && !e.classList.contains("sr-only"));
  const gaps = kids.slice(1).map((k, i) => Math.round(k.getBoundingClientRect().top - kids[i].getBoundingClientRect().bottom));
  return { card: !!document.querySelector("#dt12Rest, .dt12-rest, .dt12-rest-days"), ids: kids.map((k) => k.id), even: Math.max(...gaps) - Math.min(...gaps) <= 1, week: document.getElementById("dt5WoGoal")?.innerText.replace(/\s+/g, " ").trim() ?? null,
    text: document.body.innerText.replace(/\s+/g, " "), side: document.documentElement.scrollWidth - innerWidth };
});
const said = (s) => ({ card: s.card, m: (s.text.match(WORDS) || [])[0], ids: s.ids, even: s.even, side: s.side });
const gone = (s) => !s.card && !WORDS.test(s.text) && s.ids.length > 5 && s.even && s.side <= 0;

async function run(b, tag, o) {
  // 1. rests in the 14 days, today: no card, none of its words, no gap left; 今週の運動 before where it was
  let p = await device(b, SOME, o);
  let s = await look(p);
  ok(gone(s), `${tag}: today: no 「休養日」, nor its words, no gap left`, said(s));
  ok(/^今週の運動/.test(s.week || ""), `${tag}: today: 今週の運動 kept`, s.week);
  // 2. the 12th, picked on the wheels: the same
  await goDay(p, D12, "#sec-diet");
  s = await look(p);
  ok(gone(s), `${tag}: the 12th: none of it`, said(s));
  ok(J(await ls(p, "workouts")) === J(SOME), `${tag}: the runs as they were`);
  await done(p);
  // 3. 8 days of runs in a row (「8 日続けて運動しています。…」 before): none of it
  p = await device(b, ROW, o);
  s = await look(p);
  ok(gone(s) && /^今週の運動/.test(s.week || ""), `${tag}: 8 in a row: none of it`, said(s));
  // 今週の運動, then 曜日のくせ where there is one, as they came with 休養日 between
  const at = s.ids.indexOf("dt5WoGoal"), wd = s.ids.indexOf("dt13Wd");
  ok(at > 0 && (wd < 0 || wd === at + 1), `${tag}: the card after 休養日 straight under 今週の運動`, s.ids);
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
