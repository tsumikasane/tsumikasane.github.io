// バイト (the user's call, 2026-12-12: 「「週のはじめのお知らせ お知らせ 時刻 週のはじめ（月曜日）に、その週のシフトと時間・
// 見込みの額をまとめてお知らせします。」機能を削除して」): バイトの設定 has no 週のはじめのお知らせ (its heading, お知らせ switch,
// 時刻 and words), and no gap where it was: 家を出る時刻と、前の晩のお知らせ is the last, nothing under it (its switches, their
// words hidden while both are off). What was set (settings bt11: weekOn, weekAt; gap kept too) stays saved when another
// setting is changed, after a reload too. 320 wide and dark too; no errors; the real notification server never asked. (What
// it sent on the week's first day: none, in baito11.)
// (2026-12-12: 家を出る時刻と、前の晩のお知らせ taken out too, at the user's call: 給料日のお知らせ the last in バイトの設定, nothing under it; the other setting changed is 給料日のお知らせ's お知らせ now.)
// (2026-12-12: 給料日のお知らせ taken out too, at the user's call: 月の目標 the last, nothing under it; the other setting changed
// is 出勤前のお知らせ's お知らせ now.)
// (2026-12-12: 出勤前のお知らせ taken out too, at the user's call: the other setting changed is 1週間の上限's 上限 (typed 25) now.)
// (2026-12-19: 1週間の上限 taken out too, at the user's call (「79をお願い」): the other setting changed is 月の目標 (typed 45000) now.)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const JOBS = [{ id: "j1", name: "例のバイト先", wage: 1000, fare: 0, cutoff: 0, payday: 25 }];
const SHIFTS = [{ id: "a1", jobId: "j1", date: "2026-11-30", start: "17:00", end: "22:00", rest: 0, createdAt: T0 }, { id: "a2", jobId: "j1", date: "2026-12-02", start: "17:00", end: "21:00", rest: 0, createdAt: T0 }];
const BT11 = { id: "bt11", weekOn: true, weekAt: "07:30", gap: 9, updatedAt: T0 };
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
  await seed(p, { shifts: SHIFTS, settings: [{ id: "jobs", items: JOBS, updatedAt: T0 }, BT11] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900);
  return p;
}
// the settings
const look = (p) => p.evaluate(() => {
  const dlg = document.querySelector("dialog[open]"), g = document.getElementById("jobGroup"), heads = [...document.querySelectorAll("h3.group-head")];
  const h = (t) => heads.find((x) => x.textContent.trim() === t), form = document.getElementById("bt3AimForm"); // (月の目標, the last now: 給料日のお知らせ's bt3PayForm and bt3PayFoot till it was taken out, 2026-12-12; bt7AlarmForm and bt7AlarmFoot before that)
  const shown = g ? [...g.children].filter((e) => e.getClientRects().length) : [], last = shown[shown.length - 1];
  return { open: !!dlg, ids: ["bt11WeekForm", "bt11WeekOn", "bt11WeekAt", "bt11WeekFoot"].filter((id) => document.getElementById(id)),
    head: heads.some((x) => x.textContent.includes("週のはじめのお知らせ")), words: !!dlg && /週のはじめ（|その週のシフトと時間|毎週.曜日の/.test(dlg.innerText),
    kept: !!document.getElementById("bt3Aim") && !!h("月の目標") /* (出勤前のお知らせ, till it was taken out, 2026-12-12) */,
    last: !!form && last === form, end: last ? Math.round(g.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom) : null,
    wide: document.documentElement.scrollWidth > innerWidth };
});

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. バイトの設定: no 週のはじめのお知らせ (heading, お知らせ, 時刻, words); 月の目標 and 1週間の上限 kept (出勤前のお知らせ, 給料日のお知らせ and 家を出る時刻と、前の晩のお知らせ too, till they were taken out, 2026-12-12)
  await p.click("#moneySettings"); await wait(p, 600);
  const s1 = await look(p);
  ok(s1.open && !s1.ids.length && !s1.head && !s1.words, "1. no 週のはじめのお知らせ (heading, お知らせ, 時刻, words)", s1);
  ok(s1.kept, "1. 月の目標 kept (1週間の上限: taken out, 2026-12-19)", s1);
  // 2. no gap: 月の目標 the last, nothing under it (給料日のお知らせ's switch and 時刻 till it was taken out, 2026-12-12; 家を出る時刻と、前の晩のお知らせ's switches before that)
  ok(s1.last && s1.end === 0, "2. 月の目標, the last: nothing under it", s1);
  // 3. another setting changed (月の目標 typed (1週間の上限's 上限 till it was taken out, 2026-12-19); 出勤前のお知らせ's お知らせ, 給料日のお知らせ's and 前の晩 till they were taken out, 2026-12-12): bt11's weekOn and weekAt stay saved, after a reload too
  await setWeek(p, 45000); await wait(p, 500);
  const e3 = await setting(p, "bt3"), w3 = await setting(p, "bt11");
  ok(e3 && e3.aim === 45000, "3. 月の目標 saved (1週間の上限: taken out, 2026-12-19)", e3);
  ok(w3 && w3.weekOn === true && w3.weekAt === "07:30" && w3.gap === 9, "3. 週のはじめのお知らせ's values (on, 07:30) stay saved", w3);
  await p.keyboard.press("Escape"); await wait(p, 400);
  await p.reload(); await wait(p, 900);
  const r3 = await setting(p, "bt11");
  ok(r3 && r3.weekOn === true && r3.weekAt === "07:30", "3. after a reload: still saved", r3);
  await p.click("#moneySettings"); await wait(p, 600);
  const s3 = await look(p);
  ok(!s3.ids.length && !s3.head && !s3.words, "3. after a reload: still none in the settings", s3);
  ok(!p.errs.length && !p.real.length, "3. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 4. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await q.click("#moneySettings"); await wait(q, 600);
  const s4 = await look(q);
  ok(s4.open && !s4.ids.length && !s4.head && !s4.words && s4.kept && s4.last && s4.end === 0 && !s4.wide, "4. 320 wide, dark: none, no gap, no sideways scroll", s4);
  ok(!q.errs.length && !q.real.length, "4. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
