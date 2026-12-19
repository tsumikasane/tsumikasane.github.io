// バイト (the user's call, 2026-12-12: 「「ページに出すカード カードを選ぶ 使わないカードをしまうと、バイトのページが短くなります。」
// 機能を削除して」): バイトの設定 has no ページに出すカード (its heading, カードを選ぶ and its words), and no gap where it was:
// 週のはじめのお知らせ's words, the last, nothing under them (月の時間・週の日数の上限 after them till it was taken out too,
// 2026-12-12; spaced as 1週間の上限, then 月の目標, till then). バイト's page has
// no 「ページに出すカードを選ぶ」 at its foot, and no rule to hide cards: those put away before (勤務カレンダー, これから届くお知らせ)
// show as the others (これから届くお知らせ itself taken out at the user's call, 2026-12-19, baitoalarmsgone: not there at
// all). What was put away (settings bt16: hide) stays saved when another setting is changed. 320 wide and dark
// too; no errors; the real notification server never asked.
// (2026-12-12: 週のはじめのお知らせ taken out too, at the user's call: 家を出る時刻と、前の晩のお知らせ the last in バイトの設定, nothing under it; the other setting changed is 前の晩 now.)
// (2026-12-12: 家を出る時刻と、前の晩のお知らせ taken out too, at the user's call: 給料日のお知らせ the last in バイトの設定, nothing under it; the other setting changed is 給料日のお知らせ's お知らせ now.)
// (2026-12-12: 給料日のお知らせ taken out too, at the user's call: 月の目標 the last in バイトの設定, nothing under it; the other setting changed is 出勤前のお知らせ's お知らせ now.)
// (2026-12-12: 出勤前のお知らせ taken out too, at the user's call: the other setting changed is 1週間の上限's 上限 (typed 25) now.)
// (2026-12-19: 1週間の上限 taken out too, at the user's call (「79をお願い」): the other setting changed is 月の目標 (typed 45000) now.)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const JOBS = [{ id: "j1", name: "例のバイト先", wage: 1000, fare: 0, cutoff: 0, payday: 25 }];
const SHIFTS = [{ id: "a1", jobId: "j1", date: "2026-11-20", start: "17:00", end: "22:00", rest: 0, createdAt: T0 }];
const BT16 = { id: "bt16", hide: ["bt6Cal", "bt10AlarmsCard"], updatedAt: T0 }, BT11 = { id: "bt11", weekOn: false, weekAt: "08:00", updatedAt: T0 };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((s) => s.id === id);
const setWeek = (p, v) => p.$eval("#bt3Aim", (e, v) => { e.value = String(v); e.dispatchEvent(new Event("change", { bubbles: true })); }, v); // (1週間の上限 typed: the other setting changed, since 出勤前のお知らせ was taken out, 2026-12-12)
async function device(b, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { shifts: SHIFTS, settings: [{ id: "jobs", items: JOBS, updatedAt: T0 }, BT16, BT11] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900);
  return p;
}
// the page: no way to the cards at its foot, every card as its own drawing says
const page = (p) => p.evaluate(() => {
  const job = document.getElementById("moneyJob"), shows = (id) => { const x = document.getElementById(id); return !!x && !x.hidden && getComputedStyle(x).display !== "none"; };
  return { link: !!document.getElementById("bt16CardsLink") || job.innerText.includes("ページに出すカード"), rule: !!document.getElementById("bt16HideCss"),
    cal: shows("bt6Cal"), alarms: shows("bt10AlarmsCard"), wide: document.documentElement.scrollWidth > innerWidth };
});
// the settings around where it was
const look = (p) => p.evaluate(() => {
  const dlg = document.querySelector("dialog[open]"), heads = [...document.querySelectorAll("h3.group-head")];
  const h = (t) => heads.find((x) => x.textContent.trim() === t), wf = document.getElementById("bt3AimForm") /* (月の目標, the last now: bt3PayForm, 給料日のお知らせ's, till it was taken out, 2026-12-12; bt7AlarmForm, 家を出る時刻と、前の晩のお知らせ's, before that) */; // (the last one shown: 月の目標's switch and 時刻, its words hidden while off; 週のはじめのお知らせ's words till it was taken out, 2026-12-12; then 月の時間・週の日数の上限 before that)
  const end = (a) => a ? Math.round(a.parentElement.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom) : null; // (the space under the last)
  return { open: !!dlg, ids: ["bt16CardsBox", "bt16Cards", "bt16CardsHead"].filter((id) => document.getElementById(id)),
    head: heads.some((x) => x.textContent.includes("ページに出すカード")), words: !!dlg && /カードを選ぶ|使わないカードをしまう|バイトのページが短く/.test(dlg.innerText),
    kept: !!h("月の目標") && !!document.getElementById("bt3Aim"),
    after: !!wf && [...wf.parentElement.children].filter((e) => e.getClientRects().length).pop() === wf, gap: end(wf), other: 0, // (as under 月の時間・週の日数の上限's words till it was taken out, 2026-12-12)
    wide: document.documentElement.scrollWidth > innerWidth };
});

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. バイト's page: no 「ページに出すカードを選ぶ」; the cards put away before show
  const g1 = await page(p);
  ok(!g1.link && !g1.rule, "1. no 「ページに出すカードを選ぶ」, no rule to hide cards", g1);
  ok(g1.cal && !g1.alarms, "1. 勤務カレンダー (put away before) shows (これから届くお知らせ itself taken out, 2026-12-19, baitoalarmsgone)", g1);
  // 2. バイトの設定: no ページに出すカード; 月の目標 kept (週のはじめのお知らせ and 月の時間・週の日数の上限 till they were taken out too, 2026-12-12)
  await p.click("#moneySettings"); await wait(p, 600);
  const s2 = await look(p);
  ok(s2.open && !s2.ids.length && !s2.head && !s2.words, "2. no ページに出すカード (heading, カードを選ぶ, words)", s2);
  ok(s2.kept, "2. 月の目標 kept", s2);
  // 3. no gap: 月の目標, the last, nothing under it (週のはじめのお知らせ's words till it was taken out, 2026-12-12; then 月の時間・週の日数の上限 before that)
  ok(s2.after && s2.gap !== null && Math.abs(s2.gap - s2.other) <= 1, "3. 月の目標, the last: nothing under it", s2);
  // 4. another setting changed (月の目標 typed (1週間の上限's 上限 till it was taken out, 2026-12-19) (出勤前のお知らせ's お知らせ till it was taken out, 2026-12-12) (家を出る時刻と、前の晩のお知らせ's 前の晩 till it was taken out, 2026-12-12); 週のはじめのお知らせ till it was taken out, 2026-12-12): what was put away stays saved, after a reload too
  const c0 = await setting(p, "bt3");
  await setWeek(p, 45000); await wait(p, 500);
  const c4 = await setting(p, "bt3");
  ok(c4 && c4.aim === 45000 && c4.aim !== (c0 && c0.aim), "4. 月の目標 changed (1週間の上限: taken out, 2026-12-19)", { c0, c4 });
  await p.keyboard.press("Escape"); await wait(p, 500);
  await p.reload(); await wait(p, 900);
  const k4 = await setting(p, "bt16");
  ok(k4 && JSON.stringify(k4.hide) === JSON.stringify(["bt6Cal", "bt10AlarmsCard"]), "4. what was put away (bt16's hide) stays saved", k4);
  const g4 = await page(p);
  ok(g4.cal && !g4.alarms && !g4.link, "4. after a reload: the cards show, no link", g4);
  ok(!p.errs.length && !p.real.length, "4. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const g5 = await page(q);
  await q.click("#moneySettings"); await wait(q, 600);
  const s5 = await look(q);
  ok(!g5.link && g5.cal && !g5.alarms && !g5.wide, "5. 320 wide, dark: the page the same, no sideways scroll", g5);
  ok(s5.open && !s5.ids.length && !s5.head && !s5.words && s5.kept && s5.after && Math.abs(s5.gap - s5.other) <= 1 && !s5.wide, "5. 320 wide, dark: none in the settings, no gap, no sideways scroll", s5);
  ok(!q.errs.length && !q.real.length, "5. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
