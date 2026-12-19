// バイト (the user's call, 2026-12-12: 「「1月〜12月に入る給料の合計が、この金額まであといくらかを出します。扶養や税金の「壁」の
// 金額を入れておくと便利です。」この文言を削除して」): バイトの設定's 1年の目安 has no words under it, and no gap where they
// were: 1年の目安's 目安・もう1つ・名前, then 1週間の上限 (出勤前のお知らせ, till it was taken out, 2026-12-12), spaced as another group (休憩の目安, then 週のはじめのお知らせ;
// 1週間の上限's field, then 月の目標 (週のはじめのお知らせ's words, then 月の時間・週の日数の上限, till it was taken out, 2026-12-12; ページに出すカード before that): 締め日のお知らせ from when 休憩の目安 was taken out till it was taken out too, 2026-12-12).
// Kept: 目安・もう1つ・名前 as they were; a mark put in is saved, and 「○年の給料」 no longer asks for one. 320 wide and dark
// too; no errors; the real notification server never asked.
// (2026-12-19: 1週間の上限 taken out too, at the user's call (「79をお願い」): 1年の目安, then 月の目標 now, spaced as the others.)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const JOBS = [{ id: "j1", name: "例のバイト先", wage: 1000, fare: 0, cutoff: 0, payday: 25 }];
const SHIFTS = [{ id: "a1", jobId: "j1", date: "2026-11-20", start: "17:00", end: "22:00", rest: 0, createdAt: T0 }];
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
// the settings around where they were
const look = (p) => p.evaluate(() => {
  const dlg = document.querySelector("dialog[open]"), heads = [...document.querySelectorAll("h3.group-head")];
  const h = (t) => heads.find((x) => x.textContent.trim() === t), f = document.getElementById("jobWallForm"), before = h("月の目標") /* (1週間の上限, till it was taken out, 2026-12-19; 出勤前のお知らせ, till 2026-12-12) */;
  const rest = document.getElementById("bt11WeekFoot"), week = h("月の目標"), rest2 = document.getElementById("bt3WeekForm") /* (1週間の上限's field, then 月の目標; 週のはじめのお知らせ's words, then 月の時間・週の日数の上限, till it was taken out, 2026-12-12) */; // (bt4RestForm, 週のはじめのお知らせ till 2026-12-12; 締め日のお知らせ, then, till it was taken out too)
  const gap = (a, b) => a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null;
  return { open: !!dlg, words: !!dlg && /1月〜12月に入る給料|この金額まであといくら|「壁」の金額/.test(dlg.innerText),
    kept: !!h("1年の目安") && ["jobWall", "bt6Wall2", "bt6Wall2Name"].every((id) => !!document.getElementById(id)),
    after: !!f && f.nextElementSibling === before, gap: gap(f, before), other: gap(document.getElementById("bt14PeopleBody"), h("1年の目安")) /* (1週間の上限's field, then 月の目標, till 2026-12-19) */,
    wide: document.documentElement.scrollWidth > innerWidth };
});

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. バイトの設定: no words under 1年の目安; 目安・もう1つ・名前 kept
  await p.click("#moneySettings"); await wait(p, 600);
  const s1 = await look(p);
  ok(s1.open && !s1.words, "1. no words under 1年の目安", s1);
  ok(s1.kept, "1. 1年の目安's 目安・もう1つ・名前 kept", s1);
  // 2. no gap: 1年の目安, then 月の目標, spaced as the others (出勤前のお知らせ, till it was taken out, 2026-12-12)
  ok(s1.after && s1.gap !== null && s1.other !== null && Math.abs(s1.gap - s1.other) <= 1, "2. 1年の目安, then 月の目標: spaced as the others", s1);
  // 3. a mark put in: saved, and 「○年の給料」 no longer asks for one
  await p.fill("#jobWall", "500000"); await p.press("#jobWall", "Enter"); await wait(p, 500);
  const j3 = await setting(p, "jobs");
  ok(j3 && j3.wall === 500000, "3. the mark saved", j3 && j3.wall);
  await p.keyboard.press("Escape"); await wait(p, 600);
  const ask = await p.evaluate(() => [...document.querySelectorAll("#jobYear button")].some((x) => x.innerText.includes("1年の目安を決める")));
  ok(!ask, "3. 「○年の給料」 no longer asks for a mark");
  ok(!p.errs.length && !p.real.length, "3. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 4. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await q.click("#moneySettings"); await wait(q, 600);
  const s4 = await look(q);
  ok(s4.open && !s4.words && s4.kept && s4.after && Math.abs(s4.gap - s4.other) <= 1 && !s4.wide, "4. 320 wide, dark: no words, no gap, no sideways scroll", s4);
  ok(!q.errs.length && !q.real.length, "4. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
