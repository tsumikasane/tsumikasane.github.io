// バイト (the user's call, 2026-12-12: 「「「家を出る時刻」は、バイト先の通勤時間を決めた勤務の、出る時刻にお知らせします。
// 「前の晩」は、勤務のある日の前の晩にお知らせします。」の文言を削除して」): バイトの設定's 家を出る時刻と、前の晩のお知らせ
// shows no such words while both are off, its foot hidden, and no gap: its switches, then 週のはじめのお知らせ, spaced as
// another group (1週間の上限's field, then 月の目標 (週のはじめのお知らせ's words, then 月の時間・週の日数の上限, till it was taken out, 2026-12-12; ページに出すカード before that), 締め日のお知らせ till it was taken out, 2026-12-12). Kept: the switches (家を出る時刻, 前の晩) and 時刻;
// turned on, it is saved (after a reload too) and the foot says how it is sent; turned off again, the foot is hidden
// again. 320 wide and dark too; no errors; the real notification server never asked.
// (2026-12-12: 週のはじめのお知らせ taken out too, at the user's call: 家を出る時刻と、前の晩のお知らせ the last in バイトの設定, nothing under it.)
// (2026-12-12: 家を出る時刻と、前の晩のお知らせ itself taken out too, at the user's call (its switches, 時刻 and foot; baitonogoalarm):
// the words stay gone, with all of it; 給料日のお知らせ the last, nothing under it; what was set (bt7) stays saved when another
// setting is changed (給料日のお知らせ's お知らせ), after a reload too.)
// (2026-12-12: 給料日のお知らせ taken out too, at the user's call: 月の目標 the last, nothing under it; the other setting changed
// is 出勤前のお知らせ's お知らせ now.)
// (2026-12-12: 出勤前のお知らせ taken out too, at the user's call: the other setting changed is 1週間の上限's 上限 (typed 25) now.)
// (2026-12-19: 1週間の上限 taken out too, at the user's call (「79をお願い」): the other setting changed is 月の目標 (typed 45000) now.)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const JOBS = [{ id: "j1", name: "例のバイト先", wage: 1000, fare: 0, cutoff: 0, payday: 25, commute: 30 }];
const BT7 = { id: "bt7", eveOn: true, eveAt: "21:00", updatedAt: T0 };
const SHIFTS = [{ id: "a1", jobId: "j1", date: "2026-11-27", start: "17:00", end: "22:00", rest: 0, createdAt: T0 }];
const WORDS = /バイト先の通勤時間を決めた勤務|出る時刻にお知らせします|勤務のある日の前の晩にお知らせします/;
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((s) => s.id === id);
const setWeek = (p, v) => p.$eval("#bt3Aim", (e, v) => { e.value = String(v); e.dispatchEvent(new Event("change", { bubbles: true })); }, v);
async function device(b, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { shifts: SHIFTS, settings: [{ id: "jobs", items: JOBS, updatedAt: T0 }, BT7] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900);
  return p;
}
const look = (p) => p.evaluate((src) => {
  const dlg = document.querySelector("dialog[open]"), g = document.getElementById("jobGroup"), heads = g ? [...g.querySelectorAll("h3.group-head")] : [];
  const form = document.getElementById("bt3AimForm"); // (月の目標, the last now; bt3PayForm and bt3PayFoot, 給料日のお知らせ's, till 2026-12-12; bt7AlarmForm and bt7AlarmFoot before that)
  const shown = g ? [...g.children].filter((e) => e.getClientRects().length) : [], last = shown[shown.length - 1];
  return { open: !!dlg, words: !!dlg && new RegExp(src).test(dlg.innerText),
    gone: !heads.some((x) => x.textContent.includes("家を出る時刻")) && !["bt7AlarmForm", "bt7GoOn", "bt7EveOn", "bt7EveAt", "bt7AlarmFoot"].some((id) => document.getElementById(id)),
    after: !!form && last === form, gap: last ? Math.round(g.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom) : null, other: 0,
    wide: document.documentElement.scrollWidth > innerWidth };
}, WORDS.source);

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. no 「「家を出る時刻」は、…前の晩にお知らせします。」, and none of 家を出る時刻と、前の晩のお知らせ (taken out with it, 2026-12-12)
  await p.click("#moneySettings"); await wait(p, 600);
  const s1 = await look(p);
  ok(s1.open && !s1.words && s1.gone, "1. no 「「家を出る時刻」は、…前の晩にお知らせします。」; 家を出る時刻と、前の晩のお知らせ gone too (2026-12-12)", s1);
  // 2. no gap: 月の目標 the last, nothing under it (給料日のお知らせ till 2026-12-12; 家を出る時刻と、前の晩のお知らせ's switches before that)
  ok(s1.after && s1.gap !== null && Math.abs(s1.gap - s1.other) <= 1, "2. 月の目標, the last: nothing under it", s1);
  // 3. another setting changed (月の目標 typed (1週間の上限's 上限 till it was taken out, 2026-12-19); 出勤前のお知らせ's お知らせ, 給料日のお知らせ's and 前の晩 till they were taken out, 2026-12-12): bt7 stays saved, after a reload too
  await setWeek(p, 45000); await wait(p, 800);
  const s3 = await look(p), v3 = await setting(p, "bt3"), g3 = await setting(p, "bt7");
  ok(v3 && v3.aim === 45000 && g3 && g3.eveOn === true && g3.eveAt === "21:00", "3. 月の目標 saved (1週間の上限: taken out, 2026-12-19); bt7 (前の晩 on, 21:00) stays saved", { v3, g3 });
  ok(!s3.words && s3.gone && s3.after && Math.abs(s3.gap - s3.other) <= 1, "3. 月の目標 still the last, nothing under it; still none of it", s3);
  await p.keyboard.press("Escape"); await wait(p, 400); await p.reload(); await wait(p, 900);
  const r3 = await setting(p, "bt7");
  ok(r3 && r3.eveOn === true && r3.eveAt === "21:00", "3. bt7 stays saved after a reload", r3);
  // 4. emptied again (0): no gap, still none
  await p.click("#moneySettings"); await wait(p, 600);
  await setWeek(p, 0); await wait(p, 600);
  const s4 = await look(p), v4 = await setting(p, "bt3");
  ok(v4 && v4.aim === undefined && !s4.words && s4.gone && s4.after && Math.abs(s4.gap - s4.other) <= 1, "4. emptied again: saved; no gap, still none", { v4, s4 });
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
