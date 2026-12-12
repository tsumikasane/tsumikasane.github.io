// バイト (the user's call, 2026-12-12: 「「「家を出る時刻」は、バイト先の通勤時間を決めた勤務の、出る時刻にお知らせします。
// 「前の晩」は、勤務のある日の前の晩にお知らせします。」の文言を削除して」): バイトの設定's 家を出る時刻と、前の晩のお知らせ
// shows no such words while both are off, its foot hidden, and no gap: its switches, then 週のはじめのお知らせ, spaced as
// another group (1週間の上限's field, then 月の目標 (週のはじめのお知らせ's words, then 月の時間・週の日数の上限, till it was taken out, 2026-12-12; ページに出すカード before that), 締め日のお知らせ till it was taken out, 2026-12-12). Kept: the switches (家を出る時刻, 前の晩) and 時刻;
// turned on, it is saved (after a reload too) and the foot says how it is sent; turned off again, the foot is hidden
// again. 320 wide and dark too; no errors; the real notification server never asked.
// (2026-12-12: 週のはじめのお知らせ taken out too, at the user's call: 家を出る時刻と、前の晩のお知らせ the last in バイトの設定, nothing under it.)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const JOBS = [{ id: "j1", name: "例のバイト先", wage: 1000, fare: 0, cutoff: 0, payday: 25, commute: 30 }];
const SHIFTS = [{ id: "a1", jobId: "j1", date: "2026-11-27", start: "17:00", end: "22:00", rest: 0, createdAt: T0 }];
const WORDS = /バイト先の通勤時間を決めた勤務|出る時刻にお知らせします|勤務のある日の前の晩にお知らせします/;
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
  const dlg = document.querySelector("dialog[open]"), heads = [...document.querySelectorAll("h3.group-head")];
  const h = (t) => heads.find((x) => x.textContent.trim() === t), go = h("家を出る時刻と、前の晩のお知らせ"), week = null /* (the last now: 週のはじめのお知らせ till it was taken out, 2026-12-12) */;
  const form = document.getElementById("bt7AlarmForm"), af = document.getElementById("bt7AlarmFoot");
  const wf = document.getElementById("bt11WeekFoot"), cut = h("月の目標"), oa = document.getElementById("bt3WeekForm") /* (1週間の上限's field, then 月の目標; 週のはじめのお知らせ's words, then 月の時間・週の日数の上限 (ページに出すカード till 2026-12-12), till it was taken out, 2026-12-12) */; // (締め日のお知らせ till 2026-12-12, tools/REMOVED.md)
  const gap = (a, b) => a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null;
  const last = af && !af.hidden ? af : form;
  const end = (a) => a ? Math.round(a.parentElement.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom) : null; // (the space under the last)
  return { open: !!dlg, words: !!dlg && new RegExp(src).test(dlg.innerText), hidden: !!af && af.hidden, foot: af ? af.textContent : null,
    kept: !!go && !!form && ["bt7GoOn", "bt7EveOn", "bt7EveAt"].every((id) => document.getElementById(id)),
    after: !!af && af.nextElementSibling === week && form.nextElementSibling === af, gap: end(last), other: 0 /* (nothing under it; spaced as 1週間の上限's field, then 月の目標, while 週のはじめのお知らせ came next, till 2026-12-12) */,
    wide: document.documentElement.scrollWidth > innerWidth };
}, WORDS.source);

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. both off (as at first): no words, the foot hidden; the switches and 時刻 kept
  await p.click("#moneySettings"); await wait(p, 600);
  const s1 = await look(p);
  ok(s1.open && !s1.words && s1.hidden && s1.foot === "", "1. no 「「家を出る時刻」は、…前の晩にお知らせします。」; the foot hidden", s1);
  ok(s1.kept, "1. 家を出る時刻・前の晩・時刻 kept", s1);
  // 2. no gap: its switches, the last: nothing under them (週のはじめのお知らせ next, spaced as the others, till it was taken out, 2026-12-12)
  ok(s1.after && s1.gap !== null && s1.other !== null && Math.abs(s1.gap - s1.other) <= 1, "2. its switches, the last: nothing under them", s1);
  // 3. 前の晩 on: saved (after a reload too); the foot says how it is sent, not the words taken out
  await p.click("#bt7EveOn"); await wait(p, 800);
  const s3 = await look(p), v3 = await setting(p, "bt7");
  ok(v3 && v3.eveOn === true, "3. 前の晩 on: saved", v3);
  ok(!s3.hidden && s3.foot.length > 0 && !s3.words, "3. the foot shown (how it is sent), not the words taken out", s3);
  await p.keyboard.press("Escape"); await wait(p, 400); await p.reload(); await wait(p, 900);
  const r3 = await setting(p, "bt7");
  ok(r3 && r3.eveOn === true, "3. 前の晩 stays on after a reload", r3);
  // 4. off again: the foot hidden again, no gap
  await p.click("#moneySettings"); await wait(p, 600);
  ok(await p.isChecked("#bt7EveOn"), "4. 前の晩 shown on");
  await p.click("#bt7EveOn"); await wait(p, 600);
  const s4 = await look(p), v4 = await setting(p, "bt7");
  ok(v4 && v4.eveOn === false && s4.hidden && !s4.words && Math.abs(s4.gap - s4.other) <= 1, "4. off again: saved; the foot hidden, no gap", { v4, s4 });
  ok(!p.errs.length && !p.real.length, "4. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await q.click("#moneySettings"); await wait(q, 600);
  const s5 = await look(q);
  ok(s5.open && !s5.words && s5.hidden && s5.kept && s5.after && Math.abs(s5.gap - s5.other) <= 1 && !s5.wide, "5. 320 wide, dark: no words, no gap, no sideways scroll", s5);
  ok(!q.errs.length && !q.real.length, "5. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
