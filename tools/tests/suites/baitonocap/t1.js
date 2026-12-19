// バイト (the user's call, 2026-12-12: 「「月の時間・週の日数の上限 1か月 時間まで 1週間 日まで 決めた上限をこえる勤務を入れると、
// お知らせします（バイト先を合わせて数えます）。」機能を削除して」): バイトの設定 has no 月の時間・週の日数の上限 (its heading,
// 1か月・1週間 and its words); バイト's page has no card of the month's hours and the week's days against them; a shift put in
// past them says nothing of them. No gap: 週のはじめのお知らせ's words are the last, nothing under them (as under the words
// taken out). Kept: 1週間の上限 and 週のはじめのお知らせ; what was set (settings bt17: monthMax, weekDays) stays saved when
// another setting is changed, after a reload too. 320 wide and dark too; no errors; the real notification server never asked.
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
const sh = (id, date) => ({ id, jobId: "j1", date, start: "17:00", end: "22:00", rest: 0, createdAt: T0 });
const SHIFTS = [sh("a1", "2026-11-10"), sh("a2", "2026-11-12"), sh("a3", "2026-11-23"), sh("a4", "2026-11-24"), sh("a5", "2026-11-25")]; // (11月 25 時間, this week 3 日)
const BT17 = { id: "bt17", monthMax: 20, weekDays: 2, updatedAt: T0 };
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
  await seed(p, { shifts: SHIFTS, settings: [{ id: "jobs", items: JOBS, updatedAt: T0 }, BT17, { id: "bt11", weekOn: false, updatedAt: T0 }] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900);
  return p;
}
// バイト's page
const page = (p) => p.evaluate(() => {
  const job = document.getElementById("moneyJob"), t = job ? job.innerText : "";
  return { card: !!document.getElementById("bt17Caps"), words: /上限 20 時間|上限 2 日|時間を .* こえています/.test(t), aim: !!document.getElementById("bt3Aim2"),
    wide: document.documentElement.scrollWidth > innerWidth };
});
// the settings
const look = (p) => p.evaluate(() => {
  const dlg = document.querySelector("dialog[open]"), heads = [...document.querySelectorAll("h3.group-head")];
  const h = (t) => heads.find((x) => x.textContent.trim() === t), wf = document.getElementById("bt3AimForm") /* (月の目標, the last now: bt3PayForm, 給料日のお知らせ's, till it was taken out, 2026-12-12; bt7AlarmForm, 家を出る時刻と、前の晩のお知らせ's, before that) */; // (the last one shown: 月の目標's switch and 時刻, its words hidden while off; 週のはじめのお知らせ's words till it was taken out, 2026-12-12)
  return { open: !!dlg, ids: ["bt17CapForm", "bt17MonthMax", "bt17WeekDays"].filter((id) => document.getElementById(id)),
    head: heads.some((x) => x.textContent.includes("月の時間・週の日数")), words: !!dlg && /決めた上限をこえる勤務|バイト先を合わせて数えます|時間まで|日まで/.test(dlg.innerText),
    kept: !!h("月の目標") && !!document.getElementById("bt3Aim"),
    last: !!wf && [...wf.parentElement.children].filter((e) => e.getClientRects().length).pop() === wf, end: wf ? Math.round(wf.parentElement.getBoundingClientRect().bottom - wf.getBoundingClientRect().bottom) : null,
    wide: document.documentElement.scrollWidth > innerWidth };
});

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. バイト's page: no card of 上限 (11月 25 時間 over 20, this week 3 日 over 2); 月の目標's card kept
  const g1 = await page(p);
  ok(!g1.card && !g1.words, "1. no card of the month's hours and the week's days against 上限", g1);
  // 2. バイトの設定: none of it; 1週間の上限 and 月の目標 kept (週のはじめのお知らせ till it was taken out, 2026-12-12)
  await p.click("#moneySettings"); await wait(p, 600);
  const s2 = await look(p);
  ok(s2.open && !s2.ids.length && !s2.head && !s2.words, "2. no 月の時間・週の日数の上限 (heading, 1か月・1週間, words)", s2);
  ok(s2.kept, "2. 月の目標 kept (1週間の上限: taken out, 2026-12-19)", s2);
  // 3. no gap: 月の目標 the last, nothing under it (週のはじめのお知らせ's words till it was taken out, 2026-12-12)
  ok(s2.last && s2.end === 0, "3. 月の目標, the last: nothing under it", s2);
  // 4. another setting changed (月の目標 typed (1週間の上限's 上限 till it was taken out, 2026-12-19) (出勤前のお知らせ's お知らせ till it was taken out, 2026-12-12) (家を出る時刻と、前の晩のお知らせ's 前の晩 till it was taken out, 2026-12-12); 週のはじめのお知らせ till it was taken out, 2026-12-12): 上限 stays saved, after a reload too
  await setWeek(p, 45000); await wait(p, 500);
  const w4 = await setting(p, "bt3"), s4 = await setting(p, "bt17");
  ok(w4 && w4.aim === 45000 && s4 && s4.monthMax === 20 && s4.weekDays === 2, "4. another setting changed: 上限 (20 時間・2 日) stays saved", { w4, s4 });
  await p.keyboard.press("Escape"); await wait(p, 400);
  await p.reload(); await wait(p, 900);
  const r4 = await setting(p, "bt17"), g4 = await page(p);
  ok(r4 && r4.monthMax === 20 && r4.weekDays === 2 && !g4.card && !g4.words, "4. after a reload: still saved, still no card", { r4, g4 });
  // 5. a shift put in past them (11/27, 5 時間): it goes in; nothing said of 上限
  await p.clock.setFixedTime(at("12:01", today));
  await addShift(p, "2026-11-27", { start: "17:00", end: "22:00", rest: 0 });
  const nw = (await ls(p, "shifts")).find((x) => x.date === "2026-11-27"), st = await txt(p, "#status");
  ok(nw && nw.jobId === "j1", "5. the shift goes in", nw);
  ok(!/上限の 20 時間|上限の 2 日|日になり|時間をこえます|日をこえます/.test(st), "5. nothing said of 上限", st);
  ok(!p.errs.length && !p.real.length, "5. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 6. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const g6 = await page(q);
  await q.click("#moneySettings"); await wait(q, 600);
  const s6 = await look(q);
  ok(!g6.card && !g6.words && !g6.wide, "6. 320 wide, dark: no card, no sideways scroll", g6);
  ok(s6.open && !s6.ids.length && !s6.head && !s6.words && s6.kept && s6.last && s6.end === 0 && !s6.wide, "6. 320 wide, dark: none in the settings, no gap, no sideways scroll", s6);
  ok(!q.errs.length && !q.real.length, "6. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
