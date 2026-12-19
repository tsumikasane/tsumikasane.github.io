// バイト (the user's call, 2026-12-12: 「「年の目安のお知らせ お知らせ 毎月1日の朝に、今年の見込みが年の目安の8割をこえていたら、
// あといくらかをお知らせします。」機能を削除して」): バイトの設定 has no 年の目安のお知らせ (its heading, お知らせ switch and words),
// and no gap where it was: 週のはじめのお知らせ's words (締め日のお知らせ's, till it was taken out too, 2026-12-12), then 月の時間・週の日数の上限 (ページに出すカード till it was taken out, 2026-12-12),
// spaced as another group (1週間の上限, then 月の目標; ページに出すカード's words, then 月の時間・週の日数の上限, till ページに出すカード was taken out, 2026-12-12). Kept: 1年の目安 (目安・もう1つ・名前, and the mark put in); wallChk, saved on, stays saved when another
// setting is changed. 320 wide and dark too; no errors; the real notification server never asked.
// (2026-12-12: 月の時間・週の日数の上限 taken out too, at the user's call: 週のはじめのお知らせ's words the last in バイトの設定, nothing under them.)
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
  await seed(p, { shifts: SHIFTS, settings: [{ id: "jobs", items: JOBS, wall: 90000, updatedAt: T0 }, { id: "bt14", wallChk: true, updatedAt: T0 }, { id: "bt11", weekOn: false, weekAt: "08:00", updatedAt: T0 }] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900);
  return p;
}
// the settings around where it was
const look = (p) => p.evaluate(() => {
  const dlg = document.querySelector("dialog[open]"), heads = [...document.querySelectorAll("h3.group-head")];
  const h = (t) => heads.find((x) => x.textContent.trim() === t), cf = document.getElementById("bt3AimForm") /* (月の目標, the last now: bt3PayForm, 給料日のお知らせ's, till it was taken out, 2026-12-12; bt7AlarmForm, 家を出る時刻と、前の晩のお知らせ's, before that) */ /* (bt11WeekFoot, 週のはじめのお知らせ's words, till 2026-12-12) */ /* (bt12CutFoot, 締め日のお知らせ's, till 2026-12-12) */, cards = null /* (the last now: 月の時間・週の日数の上限 till it was taken out, 2026-12-12; ページに出すカード before that) */;
  const gap = (a, b) => a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null;
  const end = (a) => a ? Math.round(a.parentElement.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom) : null; // (the space under the last)
  const lastShown = (a) => !!a && [...a.parentElement.children].filter((e) => e.getClientRects().length).pop() === a; // (the last one shown: 月の目標's form)
  return { open: !!dlg, ids: ["bt14WallChk", "bt14WallForm", "bt14WallFoot"].filter((id) => document.getElementById(id)),
    head: heads.some((x) => x.textContent.includes("年の目安のお知らせ")), words: !!dlg && /毎月1日の朝に|年の目安の8割|年の目安に近づいて|年の目安をこえる見込み/.test(dlg.innerText),
    kept: !!h("1年の目安") && ["jobWall", "bt6Wall2", "bt6Wall2Name"].every((id) => !!document.getElementById(id)),
    mark: document.getElementById("jobWall") ? document.getElementById("jobWall").value : null,
    after: !!lastShown(cf), gap: end(cf), other: 0 /* (nothing under it, as under 月の時間・週の日数の上限's words till it was taken out, 2026-12-12) */,
    wide: document.documentElement.scrollWidth > innerWidth };
});

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. バイトの設定: no 年の目安のお知らせ; 1年の目安 kept, with the mark put in
  await p.click("#moneySettings"); await wait(p, 600);
  const s1 = await look(p);
  ok(s1.open && !s1.ids.length && !s1.head && !s1.words, "1. no 年の目安のお知らせ (heading, switch, words)", s1);
  ok(s1.kept && Number(s1.mark) === 90000, "1. 1年の目安 kept, with the mark", s1);
  // 2. no gap: 月の目標, the last: nothing under it (週のはじめのお知らせ's words till it was taken out, 2026-12-12)
  ok(s1.after && s1.gap !== null && s1.other !== null && Math.abs(s1.gap - s1.other) <= 1, "2. 月の目標, the last: nothing under it (週のはじめのお知らせ's words till it was taken out, 2026-12-12)", s1);
  // 3. another setting changed (月の目標 typed (1週間の上限's 上限 till it was taken out, 2026-12-19) (出勤前のお知らせ's お知らせ till it was taken out, 2026-12-12) (家を出る時刻と、前の晩のお知らせ's 前の晩 till it was taken out, 2026-12-12) (週のはじめのお知らせ till it was taken out, 2026-12-12); 締め日のお知らせ's till 2026-12-12): wallChk stays saved, after a reload too
  const c0 = await setting(p, "bt3");
  await setWeek(p, 45000); await wait(p, 500);
  const c3 = await setting(p, "bt3");
  ok(c3 && c3.aim === 45000 && c3.aim !== (c0 && c0.aim), "3. 月の目標 changed (1週間の上限: taken out, 2026-12-19)", { c0, c3 });
  await p.keyboard.press("Escape"); await wait(p, 500);
  await p.reload(); await wait(p, 900);
  const w3 = await setting(p, "bt14"), j3 = await setting(p, "jobs");
  ok(w3 && w3.wallChk === true, "3. wallChk stays saved", w3);
  ok(j3 && j3.wall === 90000, "3. the mark stays saved", j3 && j3.wall);
  ok(!p.errs.length && !p.real.length, "3. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 4. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await q.click("#moneySettings"); await wait(q, 600);
  const s4 = await look(q);
  ok(s4.open && !s4.ids.length && !s4.head && !s4.words && s4.kept && s4.after && Math.abs(s4.gap - s4.other) <= 1 && !s4.wide, "4. 320 wide, dark: none, no gap, no sideways scroll", s4);
  ok(!q.errs.length && !q.real.length, "4. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
