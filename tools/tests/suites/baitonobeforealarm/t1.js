// バイト (the user's call, 2026-12-12: 「「出勤前のお知らせ お知らせ いつ」機能を削除して」): バイトの設定 has no
// 出勤前のお知らせ (its heading, お知らせ switch, いつ, and its foot), and no gap where it was: 1年の目安, then 月の目標,
// spaced as another group (1週間の上限's field, then 月の目標). What was set (settings bt2Before: on, mins) stays saved when
// another setting is changed, after a reload too. 320 wide and dark too; no errors; the real notification server never
// asked. (What it sent, ○○ からバイト: none, in baito13.)
// (2026-12-19: 1週間の上限 taken out too, at the user's call (「79をお願い」): the other setting changed is 月の目標 (typed 45000) now.)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const JOBS = [{ id: "j1", name: "例のバイト先", wage: 1000, fare: 0, cutoff: 0, payday: 25 }];
const SHIFTS = [{ id: "a1", jobId: "j1", date: "2026-11-27", start: "17:00", end: "22:00", rest: 0, createdAt: T0 }];
const BEFORE = { id: "bt2Before", on: true, mins: 30, updatedAt: T0 };
const WORDS = /出勤前|分前に、この端末に届きます|シフトの始まる前に/;
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((s) => s.id === id);
const setWeek = (p, v) => p.$eval("#bt3Aim", (e, v) => { e.value = String(v); e.dispatchEvent(new Event("change", { bubbles: true })); }, v);
const same = (v) => !!v && v.on === true && v.mins === 30;
async function device(b, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { shifts: SHIFTS, settings: [{ id: "jobs", items: JOBS, updatedAt: T0 }, BEFORE] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900);
  return p;
}
// the settings (バイトの設定 only)
const look = (p) => p.evaluate((src) => {
  const dlg = document.querySelector("dialog[open]"), g = document.getElementById("jobGroup"), heads = g ? [...g.querySelectorAll("h3.group-head")] : [];
  const h = (t) => heads.find((x) => x.textContent.trim() === t), week = h("月の目標") /* (1週間の上限, till it was taken out, 2026-12-19) */, last = document.getElementById("jobWallForm");
  const shown = g ? [...g.children].filter((e) => e.getClientRects().length) : [];
  const gap = (a, b) => a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null;
  return { open: !!dlg, ids: ["bt2BeforeForm", "bt2BeforeOn", "bt2BeforeMins", "bt2BeforeFoot"].filter((id) => document.getElementById(id)),
    head: heads.some((x) => x.textContent.includes("出勤前")), words: !!g && new RegExp(src).test(g.innerText),
    kept: !!h("1年の目安") && !!last && !!week,
    after: !!last && !!week && shown[shown.indexOf(last) + 1] === week, gap: gap(last, week), other: gap(document.getElementById("bt14PeopleBody"), h("1年の目安")) /* (1週間の上限's field, then 月の目標, till it was taken out, 2026-12-19) */,
    wide: document.documentElement.scrollWidth > innerWidth };
}, WORDS.source);

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. バイトの設定: no 出勤前のお知らせ (heading, お知らせ, いつ, foot); 1年の目安 and 月の目標 kept
  await p.click("#moneySettings"); await wait(p, 600);
  const s1 = await look(p);
  ok(s1.open && !s1.ids.length && !s1.head && !s1.words, "1. no 出勤前のお知らせ (heading, お知らせ, いつ, foot)", s1);
  ok(s1.kept, "1. 1年の目安 and 月の目標 kept", s1);
  // 2. no gap: 1年の目安, then 月の目標, spaced as the others
  ok(s1.after && s1.gap !== null && s1.other !== null && Math.abs(s1.gap - s1.other) <= 1, "2. 1年の目安, then 月の目標: spaced as the others", s1);
  // 3. another setting changed (月の目標 typed (1週間の上限's 上限 till it was taken out, 2026-12-19)): bt2Before stays saved, after a reload too; still no gap
  await setWeek(p, 45000); await wait(p, 600);
  const w3 = await setting(p, "bt3"), e3 = await setting(p, "bt2Before"), s3 = await look(p);
  ok(w3 && w3.aim === 45000, "3. 月の目標 saved (1週間の上限: taken out, 2026-12-19)", w3);
  ok(same(e3), "3. 出勤前のお知らせ's values (on, 30分前) stay saved", e3);
  ok(!s3.ids.length && !s3.words && s3.after && Math.abs(s3.gap - s3.other) <= 1, "3. still none of it, still no gap", s3);
  await p.keyboard.press("Escape"); await wait(p, 400);
  await p.reload(); await wait(p, 900);
  const r3 = await setting(p, "bt2Before");
  ok(same(r3), "3. after a reload: still saved", r3);
  await p.click("#moneySettings"); await wait(p, 600);
  const s3b = await look(p);
  ok(!s3b.ids.length && !s3b.head && !s3b.words, "3. after a reload: still none in the settings", s3b);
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
