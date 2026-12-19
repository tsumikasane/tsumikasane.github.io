// バイト (the user's call, 2026-12-12: 「「毎月決めた日に、シフト希望の締め切りをお知らせします。」の文言を削除して」):
// バイトの設定 shows no such words. (2026-12-12, later: シフト希望の締め切り itself taken out too, at the user's call: 「「シフト
// 希望の締め切り お知らせ 毎月 時刻」機能を削除して」, tools/REMOVED.md (baitonoaskalarm). So now: no such heading, no お知らせ・
// 毎月・時刻, and no gap: 出勤前のお知らせ's switch and いつ (1年の目安's 目安・もう1つ・名前 since that was taken out too, 2026-12-12), then 1週間の上限, spaced as another group (1週間の上限's field, then
// 月の目標). Its on and off, 3. and 4., went with it.) 320 wide and dark too; no errors; the real notification server never asked.
// (2026-12-19: 1週間の上限 taken out too, at the user's call (「79をお願い」): 1年の目安, then 月の目標 now, spaced as the others.)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const JOBS = [{ id: "j1", name: "例のバイト先", wage: 1000, fare: 0, cutoff: 0, payday: 25, commute: 30 }];
const SHIFTS = [{ id: "a1", jobId: "j1", date: "2026-11-27", start: "17:00", end: "22:00", rest: 0, createdAt: T0 }];
const WORDS = /毎月決めた日に、シフト希望の締め切りをお知らせします/;
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { shifts: SHIFTS, settings: [{ id: "jobs", items: JOBS, updatedAt: T0 }] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900);
  return p;
}
const look = (p) => p.evaluate((src) => {
  const dlg = document.querySelector("dialog[open]"), g = document.getElementById("jobGroup"), heads = g ? [...g.querySelectorAll("h3.group-head")] : [];
  const h = (t) => heads.find((x) => x.textContent.trim() === t), week = h("月の目標") /* (1週間の上限, till it was taken out, 2026-12-19) */;
  const last = document.getElementById("jobWallForm") /* (1年の目安's, before 1週間の上限 now: 出勤前のお知らせ's bt2BeforeForm and bt2BeforeFoot, till it was taken out, 2026-12-12; シフト希望の締め切り's before that) */;
  const shown = g ? [...g.children].filter((e) => e.getClientRects().length) : [];
  const cut = h("月の目標"), oa = document.getElementById("bt3WeekForm") /* (another group: 1週間の上限's field, then 月の目標) */;
  const gap = (a, b) => a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null;
  return { open: !!dlg, words: !!dlg && new RegExp(src).test(dlg.innerText),
    gone: !heads.some((x) => x.textContent.includes("シフト希望の締め切り")) && !["bt2AskForm", "bt2AskOn", "bt2AskDay", "bt2AskAt", "bt2AskFoot"].some((id) => document.getElementById(id)),
    after: !!last && !!week && shown[shown.indexOf(last) + 1] === week, gap: gap(last, week), other: gap(document.getElementById("bt14PeopleBody"), h("1年の目安")) /* (1週間の上限's field, then 月の目標, till 2026-12-19) */,
    wide: document.documentElement.scrollWidth > innerWidth };
}, WORDS.source);

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. no words; no シフト希望の締め切り (taken out, 2026-12-12)
  await p.click("#moneySettings"); await wait(p, 600);
  const s1 = await look(p);
  ok(s1.open && !s1.words, "1. no 「毎月決めた日に、シフト希望の締め切りをお知らせします。」", s1);
  ok(s1.gone, "1. no シフト希望の締め切り (お知らせ・毎月・時刻: taken out, 2026-12-12)", s1);
  // 2. no gap: 1年の目安, then 月の目標, spaced as the others (出勤前のお知らせ between, till it was taken out, 2026-12-12)
  ok(s1.after && s1.gap !== null && s1.other !== null && Math.abs(s1.gap - s1.other) <= 1, "2. 1年の目安, then 月の目標: spaced as the others", s1);
  // (3., 4. お知らせ turned on and off again: taken out with the switch, 2026-12-12)
  ok(!p.errs.length && !p.real.length, "2. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await q.click("#moneySettings"); await wait(q, 600);
  const s5 = await look(q);
  ok(s5.open && !s5.words && s5.gone && s5.after && Math.abs(s5.gap - s5.other) <= 1 && !s5.wide, "5. 320 wide, dark: no words, none of it, no gap, no sideways scroll", s5);
  ok(!q.errs.length && !q.real.length, "5. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
