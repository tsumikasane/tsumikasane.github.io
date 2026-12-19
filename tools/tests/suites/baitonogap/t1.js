// バイト (the user's call, 2026-12-12: 「バイトの設定の「勤務と勤務のあいだ これより短いと知らせる 時間 前の日の勤務の終わりから
// 次の勤務までが、この時間より短いと、勤務の一覧に出ます（11時間がめやすです。空にすると出しません）。」機能を削除して」):
// バイトの設定 has no 勤務と勤務のあいだ (its heading, これより短いと知らせる・時間 and words), and no gap where it was:
// 休憩の目安, then 週のはじめのお知らせ, spaced as the other groups (休憩の目安 taken out too, 2026-12-12, baitonorest:
// 家を出る時刻と、前の晩のお知らせ's words now, or its switches
// when its words are hidden, 2026-12-12). A shift put in soon after another: it goes in, and
// 「前の勤務の終わりから ○ です。休む時間が ○ 時間より短くなります」 is not said. Kept: the hours saved (gap) stay when
// another setting is changed. 320 wide and dark too; no errors; the real notification server never asked.
// (2026-12-12: 週のはじめのお知らせ taken out too, at the user's call: 家を出る時刻と、前の晩のお知らせ the last in バイトの設定, nothing under it; the other setting changed is 前の晩 now.)
// (2026-12-12: 家を出る時刻と、前の晩のお知らせ taken out too, at the user's call: 給料日のお知らせ the last in バイトの設定, nothing under it; the other setting changed is 給料日のお知らせ's お知らせ now.)
// (2026-12-12: 給料日のお知らせ taken out too, at the user's call: 月の目標 the last in バイトの設定, nothing under it; the other setting changed is 出勤前のお知らせ's お知らせ now.)
// (2026-12-12: 出勤前のお知らせ taken out too, at the user's call: the other setting changed is 1週間の上限's 上限 (typed 25) now.)
// (2026-12-19: 1週間の上限 taken out too, at the user's call (「79をお願い」): the other setting changed is 月の目標 (typed 45000) now.)
const { chromium } = require("playwright");
const { P, at, phone, seed, addShift } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const JOBS = [{ id: "j1", name: "例のバイト先", wage: 1000, fare: 0, cutoff: 0, payday: 25 }];
const SHIFTS = [{ id: "a1", jobId: "j1", date: "2026-11-27", start: "17:00", end: "23:00", rest: 0, createdAt: T0 }];
const BT11 = { id: "bt11", gap: 8, weekOn: false, weekAt: "08:00", updatedAt: T0 };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((s) => s.id === id);
const setWeek = (p, v) => p.$eval("#bt3Aim", (e, v) => { e.value = String(v); e.dispatchEvent(new Event("change", { bubbles: true })); }, v);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.textContent || "", sel);
async function device(b, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { shifts: SHIFTS, settings: [{ id: "jobs", items: JOBS, updatedAt: T0 }, BT11] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900);
  return p;
}
// the settings around where it was
const look = (p) => p.evaluate(() => {
  const dlg = document.querySelector("dialog[open]"), heads = [...document.querySelectorAll("h3.group-head")];
  const h = (t) => heads.find((x) => x.textContent.trim() === t), af = null /* (bt3PayFoot, 給料日のお知らせ's, till it was taken out, 2026-12-12; bt7AlarmFoot, 家を出る時刻と、前の晩のお知らせ's, before that) */, week = null /* (the last now: 週のはじめのお知らせ till it was taken out, 2026-12-12) */; // (bt4RestForm till 2026-12-12)
  const rest = document.getElementById("bt3AimForm"); // (月の目標, the last now: 給料日のお知らせ's switch and 時刻, its words hidden while off, till it was taken out, 2026-12-12)
  const wf = document.getElementById("bt11WeekFoot"), cut = h("月の目標"), oa = document.getElementById("bt3WeekForm") /* (1週間の上限's field, then 月の目標; 週のはじめのお知らせ's words, then 月の時間・週の日数の上限 (ページに出すカード till 2026-12-12), till it was taken out, 2026-12-12) */; // (締め日のお知らせ till 2026-12-12, tools/REMOVED.md)
  const gap = (a, b) => a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null;
  const end = (a) => a ? Math.round(a.parentElement.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom) : null; // (the space under the last)
  return { open: !!dlg, ids: ["bt11Gap", "bt11GapForm"].filter((id) => document.getElementById(id)),
    head: heads.some((x) => x.textContent.includes("勤務と勤務のあいだ")), words: !!dlg && /これより短いと|11時間がめやす|前の日の勤務の終わりから/.test(dlg.innerText),
    kept: !!rest && !!h("月の目標") && !!document.getElementById("bt3Aim"),
    after: !af && !!rest && [...rest.parentElement.children].filter((e) => e.getClientRects().length).pop() === rest, gap: end(rest), other: 0 /* (nothing under it; spaced as 1週間の上限's field, then 月の目標, while 週のはじめのお知らせ came next, till 2026-12-12) */,
    wide: document.documentElement.scrollWidth > innerWidth };
});

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. バイトの設定: no 勤務と勤務のあいだ; 月の目標 kept (週のはじめのお知らせ and 休憩の目安, till 2026-12-12)
  await p.click("#moneySettings"); await wait(p, 600);
  const s1 = await look(p);
  ok(s1.open && !s1.ids.length && !s1.head && !s1.words, "1. no 勤務と勤務のあいだ (heading, これより短いと知らせる・時間, words)", s1);
  ok(s1.kept, "1. 月の目標 kept", s1);
  // 2. no gap: 月の目標 the last, nothing under it (休憩の目安 till 2026-12-12; then 週のはじめのお知らせ, spaced as the others, till 2026-12-12)
  ok(s1.after && s1.gap !== null && s1.other !== null && Math.abs(s1.gap - s1.other) <= 1, "2. 月の目標, the last: nothing under it", s1);
  // 3. another setting changed (月の目標 typed (1週間の上限's 上限 till it was taken out, 2026-12-19) (出勤前のお知らせ's お知らせ till it was taken out, 2026-12-12; 家を出る時刻と、前の晩のお知らせ's 前の晩 till it was taken out, 2026-12-12); 週のはじめのお知らせ's 時刻 till it was taken out, 2026-12-12): the hours saved stay
  await setWeek(p, 45000);
  await wait(p, 500);
  await p.keyboard.press("Escape"); await wait(p, 400); await p.reload(); await wait(p, 900);
  const s3 = await setting(p, "bt11"), e3 = await setting(p, "bt3");
  ok(e3 && e3.aim === 45000 && s3 && s3.gap === 8, "3. 月の目標 saved (1週間の上限: taken out, 2026-12-19); the hours saved (gap) kept", { s3, e3 });
  // 4. a shift put in 7 hours after another's end: it goes in; nothing said of the gap
  await addShift(p, "2026-11-28", { start: "06:00", end: "09:00", rest: 0 });
  const st = await txt(p, "#status"), nw = (await ls(p, "shifts")).find((x) => x.date === "2026-11-28");
  ok(!!nw && nw.start === "06:00", "4. the shift went in", nw);
  ok(!/前の勤務の終わりから|休む時間が/.test(st), "4. nothing said of the gap: " + st);
  ok(!p.errs.length && !p.real.length, "4. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await q.click("#moneySettings"); await wait(q, 600);
  const s5 = await look(q);
  ok(s5.open && !s5.ids.length && !s5.head && !s5.words && s5.kept && s5.after && Math.abs(s5.gap - s5.other) <= 1 && !s5.wide, "5. 320 wide, dark: none, no gap, no sideways scroll", s5);
  ok(!q.errs.length && !q.real.length, "5. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
