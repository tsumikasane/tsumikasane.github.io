// バイト (the user's call, 2026-12-12: 「「給料日の朝などに、その月の給料の見込みをお知らせします（給料日を決めたバイト先）。」
// の文言を削除して」): バイトの設定's 給料日のお知らせ shows no such words while off, its foot hidden, and no gap: its switch
// and 時刻, then 家を出る時刻と、前の晩のお知らせ, spaced as another group (1週間の上限's field, then 月の目標 (週のはじめのお知らせ's words, then 月の時間・週の日数の上限, till it was taken out, 2026-12-12; ページに出すカード before that), 締め日のお知らせ till it was taken out, 2026-12-12).
// Kept: the switch (お知らせ) and 時刻; turned on, it is saved (after a reload too) and the foot says how it is sent; turned
// off again, the foot is hidden again. 320 wide and dark too; no errors; the real notification server never asked.
// (2026-12-12: 家を出る時刻と、前の晩のお知らせ taken out too, at the user's call: 給料日のお知らせ the last in バイトの設定, nothing under it.)
// (2026-12-12: 給料日のお知らせ itself taken out too, at the user's call (its switch, 時刻 and foot; baitonopayalarm): the words
// stay gone, with all of it; 月の目標 the last, nothing under it. The on/off steps went with the switch.)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const JOBS = [{ id: "j1", name: "例のバイト先", wage: 1000, fare: 0, cutoff: 0, payday: 25, commute: 30 }];
const SHIFTS = [{ id: "a1", jobId: "j1", date: "2026-11-27", start: "17:00", end: "22:00", rest: 0, createdAt: T0 }];
const WORDS = /給料日の朝などに|その月の給料の見込みをお知らせします|給料日を決めたバイト先/;
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((s) => s.id === id);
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
  const form = document.getElementById("bt3AimForm"); // (月の目標, the last now: 給料日のお知らせ's switch and 時刻, then its foot, till it was taken out, 2026-12-12)
  const shown = g ? [...g.children].filter((e) => e.getClientRects().length) : [], last = shown[shown.length - 1];
  return { open: !!dlg, words: !!dlg && new RegExp(src).test(dlg.innerText),
    gone: !heads.some((x) => x.textContent.includes("給料日のお知らせ")) && !["bt3PayForm", "bt3PayOn", "bt3PayAt", "bt3PayFoot"].some((id) => document.getElementById(id)),
    after: !!form && last === form, gap: last ? Math.round(g.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom) : null, other: 0,
    wide: document.documentElement.scrollWidth > innerWidth };
}, WORDS.source);

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. no 「給料日の朝などに、…（給料日を決めたバイト先）。」, and none of 給料日のお知らせ (taken out with it, 2026-12-12)
  await p.click("#moneySettings"); await wait(p, 600);
  const s1 = await look(p);
  ok(s1.open && !s1.words && s1.gone, "1. no 「給料日の朝などに、…（給料日を決めたバイト先）。」; 給料日のお知らせ gone too (2026-12-12)", s1);
  // 2. no gap: 月の目標 the last, nothing under it (給料日のお知らせ's switch and 時刻 till it was taken out, 2026-12-12)
  ok(s1.after && s1.gap !== null && Math.abs(s1.gap - s1.other) <= 1, "2. 月の目標, the last: nothing under it", s1);
  // (3., 4. お知らせ turned on and off again: taken out with the switch, 2026-12-12)
  ok(!p.errs.length && !p.real.length, "4. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await q.click("#moneySettings"); await wait(q, 600);
  const s5 = await look(q);
  ok(s5.open && !s5.words && s5.gone && s5.after && Math.abs(s5.gap - s5.other) <= 1 && !s5.wide, "5. 320 wide, dark: none, no gap, no sideways scroll", s5);
  ok(!q.errs.length && !q.real.length, "5. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
