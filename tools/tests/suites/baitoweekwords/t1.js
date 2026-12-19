// バイト (the user's call, 2026-12-12: 「「1週間に働く時間の上限です（留学生は28時間など）。バイトのページに今週の時間が
// 出て、超えるシフトを入れると知らせます。」の文言を削除して」): バイトの設定's 1週間の上限 shows no such words, and no gap:
// its 上限, then 月の目標, spaced as another group (1年の目安's form, then 1週間の上限 (出勤前のお知らせ's form, till it was taken out, 2026-12-12; (シフト希望の締め切り's form, till it was taken out, 2026-12-12); 月の目標's 目標, then 給料日のお知らせ, till it was taken out, 2026-12-12 (週のはじめのお知らせ's words, then 月の時間・週の日数の上限, till it was taken out, 2026-12-12; ページに出すカード before that), 締め日のお知らせ till it was taken out, 2026-12-12). Kept: the 上限 field
// and the hours set; the バイト page's 「今週（○/○〜○/○）は ○時間・上限 ○ 時間まで あと ○」; new hours are saved (after a
// reload too) and shown there. 320 wide and dark too; no errors; the real notification server never asked.
// (2026-12-19: 1週間の上限 itself taken out at the user's call (「79をお願い」, tools/REMOVED.md): its heading and 上限 field,
// the バイト page's 「今週（○〜○）は ○ 時間・上限 ○ 時間まで あと ○ 時間」. Now: none of them, no gap where they were
// (1年の目安, then 月の目標, spaced as the others); what was set (settings bt3's weekMax) stays saved, when 月の目標 is
// typed too, after a reload too.)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const JOBS = [{ id: "j1", name: "例のバイト先", wage: 1000, fare: 0, cutoff: 0, payday: 25 }];
const SHIFTS = [{ id: "a1", jobId: "j1", date: "2026-11-24", start: "17:00", end: "22:00", rest: 0, createdAt: T0 }];
const WORDS = /1週間に働く時間の上限です|留学生は28時間|超えるシフトを入れると知らせます/;
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((s) => s.id === id);
async function device(b, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { shifts: SHIFTS, settings: [{ id: "jobs", items: JOBS, updatedAt: T0 }, { id: "bt3", weekMax: 20, updatedAt: T0 }] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900);
  return p;
}
const look = (p) => p.evaluate((src) => {
  const dlg = document.querySelector("dialog[open]"), g = document.getElementById("jobGroup"), heads = g ? [...g.querySelectorAll("h3.group-head")] : [];
  const h = (t) => heads.find((x) => x.textContent.trim() === t), wall = document.getElementById("jobWallForm"), aim = h("月の目標");
  const gap = (a, b) => a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null;
  return { open: !!dlg, words: !!dlg && new RegExp(src).test(dlg.innerText),
    gone: !heads.some((x) => x.textContent.includes("1週間の上限")) && !document.getElementById("bt3WeekForm") && !document.getElementById("bt3WeekMax"),
    kept: !!h("1年の目安") && !!wall && !!aim && !!document.getElementById("bt3Aim"),
    after: !!wall && wall.nextElementSibling === aim, gap: gap(wall, aim), other: gap(document.getElementById("bt14PeopleBody"), h("1年の目安")),
    wide: document.documentElement.scrollWidth > innerWidth };
}, WORDS.source);
// the バイト page: anything with 今週 … 上限 (the line, kept till 2026-12-19, was in 月の目標's card, #bt3Aim2)
const page = (p) => p.evaluate(() => { const x = document.getElementById("moneyJob") || document.body; return x.innerText.replace(/\s+/g, " "); });

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. the バイト page: no 「今週（○/○〜○/○）は ○ 時間・上限 20 時間まで あと ○ 時間」
  const g1 = await page(p);
  ok(!/上限\s*20\s*時間|今週（[^）]*）は/.test(g1) && !(await p.$("#bt3Aim2 .bt3-week")), "1. the バイト page: no 今週…・上限 20 時間まで あと … (taken out 2026-12-19)", g1.slice(0, 300));
  // 2. バイトの設定: no 1週間の上限 (heading, 上限, words); 1年の目安 and 月の目標 kept
  await p.click("#moneySettings"); await wait(p, 600);
  const s2 = await look(p);
  ok(s2.open && !s2.words && s2.gone, "2. no 1週間の上限 (heading, 上限, words)", s2);
  ok(s2.kept, "2. 1年の目安 and 月の目標 kept", s2);
  // 3. no gap: 1年の目安, then 月の目標, spaced as the others
  ok(s2.after && s2.gap !== null && s2.other !== null && Math.abs(s2.gap - s2.other) <= 1, "3. 1年の目安, then 月の目標: spaced as the others", s2);
  // 4. what was set stays saved: 月の目標 typed (bt3 saved again), weekMax 20 still there, after a reload too
  await p.fill("#bt3Aim", "45000"); await p.press("#bt3Aim", "Tab"); await wait(p, 500);
  const v4 = await setting(p, "bt3");
  ok(v4 && v4.aim === 45000 && v4.weekMax === 20, "4. 月の目標 45000 saved; 1週間の上限's 20 stays saved", v4);
  await p.keyboard.press("Escape"); await wait(p, 400); await p.reload(); await wait(p, 900);
  const r4 = await setting(p, "bt3"), g4 = await page(p);
  ok(r4 && r4.weekMax === 20 && r4.aim === 45000 && !/上限\s*20\s*時間/.test(g4), "4. after a reload: still saved, still not shown", { r4 });
  ok(!p.errs.length && !p.real.length, "4. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const g5 = await page(q);
  await q.click("#moneySettings"); await wait(q, 600);
  const s5 = await look(q);
  ok(!/上限\s*20\s*時間/.test(g5) && s5.open && !s5.words && s5.gone && s5.kept && s5.after && Math.abs(s5.gap - s5.other) <= 1 && !s5.wide, "5. 320 wide, dark: none of it, no gap, no sideways scroll", s5);
  ok(!q.errs.length && !q.real.length, "5. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
