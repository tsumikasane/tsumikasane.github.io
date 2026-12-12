// バイト (the user's call, 2026-12-12: 「「1週間に働く時間の上限です（留学生は28時間など）。バイトのページに今週の時間が
// 出て、超えるシフトを入れると知らせます。」の文言を削除して」): バイトの設定's 1週間の上限 shows no such words, and no gap:
// its 上限, then 月の目標, spaced as another group (1年の目安's form, then 1週間の上限 (出勤前のお知らせ's form, till it was taken out, 2026-12-12; (シフト希望の締め切り's form, till it was taken out, 2026-12-12); 月の目標's 目標, then 給料日のお知らせ, till it was taken out, 2026-12-12 (週のはじめのお知らせ's words, then 月の時間・週の日数の上限, till it was taken out, 2026-12-12; ページに出すカード before that), 締め日のお知らせ till it was taken out, 2026-12-12). Kept: the 上限 field
// and the hours set; the バイト page's 「今週（○/○〜○/○）は ○時間・上限 ○ 時間まで あと ○」; new hours are saved (after a
// reload too) and shown there. 320 wide and dark too; no errors; the real notification server never asked.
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
  const dlg = document.querySelector("dialog[open]"), heads = [...document.querySelectorAll("h3.group-head")];
  const h = (t) => heads.find((x) => x.textContent.trim() === t), lim = h("1週間の上限"), pay = h("月の目標");
  const form = document.getElementById("bt3WeekForm"), cut = h("1週間の上限"), oa = document.getElementById("jobWallForm") /* (another group: 1年の目安's form, then 1週間の上限 (出勤前のお知らせ's form, its foot hidden, off, till it was taken out, 2026-12-12; (シフト希望の締め切り's form, till it was taken out, 2026-12-12); 月の目標's 目標, then 給料日のお知らせ, till it was taken out, 2026-12-12) */;
  const gap = (a, b) => a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null;
  return { open: !!dlg, words: !!dlg && new RegExp(src).test(dlg.innerText), kept: !!lim && !!form && !!document.getElementById("bt3WeekMax"),
    value: document.getElementById("bt3WeekMax") ? document.getElementById("bt3WeekMax").value : null,
    after: !!form && form.nextElementSibling === pay, gap: gap(form, pay), other: gap(oa, cut),
    wide: document.documentElement.scrollWidth > innerWidth };
}, WORDS.source);
const page = (p) => p.evaluate(() => { const x = document.getElementById("bt3Aim2"); return x && !x.hidden ? x.textContent : ""; });

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. the バイト page: 「今週（○/○〜○/○）は ○時間・上限 20 時間まで あと ○」 kept
  const g1 = await page(p);
  ok(/今週/.test(g1) && /上限\s*20\s*時間まで\s*あと/.test(g1), "1. the バイト page: 今週…・上限 20 時間まで あと … kept", g1);
  // 2. バイトの設定: no words; 上限 kept with its hours
  await p.click("#moneySettings"); await wait(p, 600);
  const s2 = await look(p);
  ok(s2.open && !s2.words, "2. no 「1週間に働く時間の上限です（留学生は28時間など）。…知らせます。」", s2);
  ok(s2.kept && s2.value === "20", "2. 上限 kept, 20", s2);
  // 3. no gap: 上限, then 月の目標, spaced as the others
  ok(s2.after && s2.gap !== null && s2.other !== null && Math.abs(s2.gap - s2.other) <= 1, "3. 上限, then 月の目標: spaced as the others", s2);
  // 4. new hours: saved (after a reload too) and shown on the バイト page
  await p.fill("#bt3WeekMax", "28"); await p.press("#bt3WeekMax", "Tab"); await wait(p, 500);
  const v4 = await setting(p, "bt3");
  ok(v4 && v4.weekMax === 28, "4. 28 saved", v4);
  await p.keyboard.press("Escape"); await wait(p, 400); await p.reload(); await wait(p, 900);
  const r4 = await setting(p, "bt3"), g4 = await page(p);
  ok(r4 && r4.weekMax === 28 && /上限\s*28\s*時間まで\s*あと/.test(g4), "4. after a reload: 28 kept and shown", { r4, g4 });
  ok(!p.errs.length && !p.real.length, "4. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await q.click("#moneySettings"); await wait(q, 600);
  const s5 = await look(q);
  ok(s5.open && !s5.words && s5.kept && s5.after && Math.abs(s5.gap - s5.other) <= 1 && !s5.wide, "5. 320 wide, dark: no words, no gap, no sideways scroll", s5);
  ok(!q.errs.length && !q.real.length, "5. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
