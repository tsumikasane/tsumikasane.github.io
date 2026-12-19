// バイト (the user's call, 2026-12-12: 「バイトの設定の「仮のシフトのたしかめ お知らせ 仮のシフトの2日前の夜に、まだ仮のままなら
// お知らせします。」機能を削除して」): バイトの設定 has no 仮のシフトのたしかめ (its heading, お知らせ switch and words), and no gap
// where it was: 年の目安のお知らせ's words, then 月の時間・週の日数の上限 (ページに出すカード till it was taken out, 2026-12-12), spaced as the other groups (年の目安のお知らせ taken out too,
// 2026-12-12 (baitonowallalarm): 締め日のお知らせ's words, then 週のはじめのお知らせ's as 締め日のお知らせ was taken out too, 2026-12-12). Kept: the まだ仮のシフト card and its
// 確定にする; tentChk, saved on, stays saved when the settings are saved again. 320 wide too; no errors; the real notification
// server never asked.
// (2026-12-12: 月の時間・週の日数の上限 taken out too, at the user's call: 週のはじめのお知らせ's words the last in バイトの設定, nothing under them.)
// (2026-12-12: 週のはじめのお知らせ taken out too, at the user's call: 家を出る時刻と、前の晩のお知らせ the last in バイトの設定, nothing under it; the other setting changed is 前の晩 now.)
// (2026-12-12: 家を出る時刻と、前の晩のお知らせ taken out too, at the user's call: 給料日のお知らせ the last in バイトの設定, nothing under it; the other setting changed is 給料日のお知らせ's お知らせ now.)
// (2026-12-12: 給料日のお知らせ taken out too, at the user's call: 月の目標 the last in バイトの設定, nothing under it; the other setting changed is 出勤前のお知らせ's お知らせ now.)
// (2026-12-12: 出勤前のお知らせ taken out too, at the user's call: the other setting changed is 1週間の上限's 上限 (typed 25) now.)
// (2026-12-19: the まだ仮のシフト card taken out too, at the user's call (「78をお願い」, baitopassgone): none on the page; the 仮
// kept, made 確定 from 給料の見込み's ぜんぶ確定にする instead.)
// (2026-12-19: 1週間の上限 taken out too, at the user's call (「79をお願い」): the other setting changed is 月の目標 (typed 45000) now.)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const JOBS = [{ id: "j1", name: "例のバイト先", wage: 1000, fare: 0, cutoff: 0, payday: 25 }];
const SHIFTS = [{ id: "a1", jobId: "j1", date: "2026-11-20", start: "17:00", end: "22:00", rest: 0, createdAt: T0 },
  { id: "t1", jobId: "j1", date: "2026-11-28", start: "17:00", end: "22:00", rest: 0, tentative: true, createdAt: T0 }];
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((s) => s.id === id);
const setWeek = (p, v) => p.$eval("#bt3Aim", (e, v) => { e.value = String(v); e.dispatchEvent(new Event("change", { bubbles: true })); }, v); // (1週間の上限 typed: the other setting changed, since 出勤前のお知らせ was taken out, 2026-12-12)
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
async function device(b, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { shifts: SHIFTS, settings: [{ id: "jobs", items: JOBS, updatedAt: T0 }, { id: "bt16", tentChk: true, hide: [], updatedAt: T0 }] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900);
  return p;
}
// the settings around where it was
const look = (p) => p.evaluate(() => {
  const dlg = document.querySelector("dialog[open]"), heads = [...document.querySelectorAll("h3.group-head")];
  const h = (t) => heads.find((x) => x.textContent.trim() === t), wf = document.getElementById("bt3AimForm") /* (月の目標, the last now: bt3PayForm, 給料日のお知らせ's, till it was taken out, 2026-12-12; bt7AlarmForm, 家を出る時刻と、前の晩のお知らせ's, before that) */ /* (bt11WeekFoot, 週のはじめのお知らせ's words, till 2026-12-12) */, cards = null /* (the last now: 月の時間・週の日数の上限 till it was taken out, 2026-12-12; ページに出すカード before that) */; // (bt14WallFoot, then bt12CutFoot, till 2026-12-12)
  const gap = (a, b) => a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null;
  const end = (a) => a ? Math.round(a.parentElement.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom) : null; // (the space under the last)
  const lastShown = (a) => !!a && [...a.parentElement.children].filter((e) => e.getClientRects().length).pop() === a; // (the last one shown: 月の目標's form)
  return { open: !!dlg, ids: ["bt16TentChk", "bt16TentForm", "bt16TentFoot"].filter((id) => document.getElementById(id)),
    head: heads.some((x) => x.textContent.includes("仮のシフトのたしかめ")), words: !!dlg && /仮のシフトの2日前|まだ仮のままならお知らせ/.test(dlg.innerText),
    next: lastShown(wf), wallWords: wf ? wf.textContent : null, gap: end(wf), other: 0 /* (nothing under it, as under 月の時間・週の日数の上限's words till it was taken out, 2026-12-12) */,
    wide: document.documentElement.scrollWidth > innerWidth };
});

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. the まだ仮のシフト card on the page: taken out, 2026-12-19 (baitopassgone); 給料の見込み's 仮のシフト 1 回 kept
  ok(!(await p.$("#bt16Tent")) && !(await txt(p, "#moneyJob")).includes("まだ仮のシフト") && (await txt(p, "#jobSum .bt6-tent")).includes("仮のシフト 1 回をふくみます"), "1. no まだ仮のシフト card (taken out 2026-12-19); 給料の見込み's kept", await txt(p, "#jobSum .bt6-tent"));
  // 2. バイトの設定: no 仮のシフトのたしかめ, no gap where it was
  await p.click("#moneySettings"); await wait(p, 600);
  const s2 = await look(p);
  ok(s2.open && !s2.ids.length && !s2.head && !s2.words, "2. no 仮のシフトのたしかめ (heading, switch, words)", s2);
  ok(s2.next && s2.wallWords && s2.gap !== null && s2.other !== null && Math.abs(s2.gap - s2.other) <= 1, "2. 月の目標, the last: nothing under it (週のはじめのお知らせ's words till it was taken out, 2026-12-12)", s2);
  // 3. settings saved again (月の目標 typed (1週間の上限's 上限 till it was taken out, 2026-12-19) (出勤前のお知らせ's お知らせ till it was taken out, 2026-12-12) (家を出る時刻と、前の晩のお知らせ's 前の晩 till 2026-12-12; 週のはじめのお知らせ till it was taken out, 2026-12-12); a card put away, till カードを選ぶ was taken out, 2026-12-12): tentChk stays saved on
  const w0 = await setting(p, "bt3");
  await setWeek(p, 45000); await wait(p, 500);
  const w3 = await setting(p, "bt3"), s3 = await setting(p, "bt16");
  ok(w3 && w3.aim === 45000 && JSON.stringify(w3) !== JSON.stringify(w0) && s3 && s3.tentChk === true && JSON.stringify(s3.hide) === "[]", "3. settings saved again: tentChk stays saved", { w0, w3, s3 });
  await p.keyboard.press("Escape"); await wait(p, 500);
  // 4. 確定 from 給料の見込み's ぜんぶ確定にする (the card's 確定にする: gone with it, 2026-12-19)
  await p.click("#jobSum .bt6-tent .link-btn"); await wait(p, 500);
  const t1 = (await ls(p, "shifts")).find((x) => x.id === "t1");
  ok(t1 && !t1.tentative && !(await p.$("#jobSum .bt6-tent")), "4. ぜんぶ確定にする: made 確定, its line gone", t1);
  ok(!p.errs.length && !p.real.length, "4. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await q.click("#moneySettings"); await wait(q, 600);
  const s5 = await look(q);
  ok(s5.open && !s5.ids.length && !s5.head && !s5.words && s5.next && Math.abs(s5.gap - s5.other) <= 1 && !s5.wide, "5. 320 wide, dark: none, no gap, no sideways scroll", s5);
  ok(!q.errs.length && !q.real.length, "5. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
