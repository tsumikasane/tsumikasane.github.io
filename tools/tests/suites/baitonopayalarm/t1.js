// バイト (the user's call, 2026-12-12: 「「給料日のお知らせ お知らせ 時刻」機能を削除して」): バイトの設定 has no 給料日のお知らせ
// (its heading, お知らせ switch, 時刻, and its words), and no gap where it was: 月の目標 is the last, nothing under it. What was
// set (settings bt3: payOn, payAt) stays saved when another setting is changed, after a reload too; 月の目標's amount too.
// Kept: the job's 給料日 and 1週間の上限 (出勤前のお知らせ, till it was taken out, 2026-12-12). 320 wide and dark too; no errors; the real notification server never asked.
// (What it sent, きょうは給料日: none, in baito3 and baito18.)
// (2026-12-12: 出勤前のお知らせ taken out too, at the user's call: the other setting changed is 1週間の上限's 上限 (typed 25, in bt3 too) now.)
// (2026-12-19: 1週間の上限 taken out too, at the user's call (「79をお願い」): the other setting changed is 月の目標 (typed 45000) now.)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const JOBS = [{ id: "j1", name: "例のバイト先", wage: 1000, fare: 0, cutoff: 0, payday: 25 }];
const SHIFTS = [{ id: "a1", jobId: "j1", date: "2026-11-27", start: "17:00", end: "22:00", rest: 0, createdAt: T0 }];
const BT3 = { id: "bt3", aim: 30000, payOn: true, payAt: "08:15", updatedAt: T0 };
const WORDS = /給料日のお知らせ|給料日の .* に、この端末に届きます|給料日の朝などに/;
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
  await seed(p, { shifts: SHIFTS, settings: [{ id: "jobs", items: JOBS, updatedAt: T0 }, BT3] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900);
  return p;
}
// the settings (バイトの設定 only: the calendar has its own お知らせ)
const look = (p) => p.evaluate((src) => {
  const dlg = document.querySelector("dialog[open]"), g = document.getElementById("jobGroup"), heads = g ? [...g.querySelectorAll("h3.group-head")] : [];
  const h = (t) => heads.find((x) => x.textContent.trim() === t), form = document.getElementById("bt3AimForm");
  const shown = g ? [...g.children].filter((e) => e.getClientRects().length) : [], last = shown[shown.length - 1];
  return { open: !!dlg, ids: ["bt3PayForm", "bt3PayOn", "bt3PayAt", "bt3PayFoot"].filter((id) => document.getElementById(id)),
    head: heads.some((x) => x.textContent.includes("給料日のお知らせ")), words: !!g && new RegExp(src).test(g.innerText),
    kept: !!h("月の目標") /* (出勤前のお知らせ, till it was taken out, 2026-12-12) */ && !!document.querySelector('#jobForms [data-job="j1"] [data-f="payday"]'),
    aim: document.getElementById("bt3Aim")?.value ?? null, payday: document.querySelector('#jobForms [data-job="j1"] [data-f="payday"]')?.value ?? null,
    last: !!form && last === form, end: last ? Math.round(g.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom) : null,
    wide: document.documentElement.scrollWidth > innerWidth };
}, WORDS.source);

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. バイトの設定: no 給料日のお知らせ (heading, お知らせ, 時刻, words); 月の目標 (30000), 1週間の上限 and the job's 給料日 (25) kept
  await p.click("#moneySettings"); await wait(p, 600);
  const s1 = await look(p);
  ok(s1.open && !s1.ids.length && !s1.head && !s1.words, "1. no 給料日のお知らせ (heading, お知らせ, 時刻, words)", s1);
  ok(s1.kept && s1.aim === "30000" && s1.payday === "25", "1. 月の目標 (30000) and the job's 給料日 (25) kept (1週間の上限: taken out, 2026-12-19)", s1);
  // 2. no gap: 月の目標 the last, nothing under it
  ok(s1.last && s1.end === 0, "2. 月の目標, the last: nothing under it", s1);
  // 3. another setting changed (月の目標 typed (1週間の上限's 上限 till it was taken out, 2026-12-19), in bt3 too; 出勤前のお知らせ's お知らせ till it was taken out, 2026-12-12): bt3's payOn and payAt stay saved, 月の目標 too, after a reload too
  await setWeek(p, 45000); await wait(p, 600);
  const c3 = await setting(p, "bt3"), g3 = await setting(p, "bt3"), s3a = await look(p);
  ok(c3 && c3.aim === 45000, "3. 月の目標 saved (1週間の上限: taken out, 2026-12-19)", c3);
  ok(g3 && g3.payOn === true && g3.payAt === "08:15" && g3.aim === 45000, "3. 給料日のお知らせ's values (on, 08:15) stay saved; 月の目標 too", g3);
  ok(s3a.last && s3a.end === 0 && !s3a.ids.length && !s3a.words, "3. 月の目標 still the last, nothing under it", s3a);
  await p.keyboard.press("Escape"); await wait(p, 400);
  await p.reload(); await wait(p, 900);
  const r3 = await setting(p, "bt3");
  ok(r3 && r3.payOn === true && r3.payAt === "08:15" && r3.aim === 45000, "3. after a reload: still saved", r3);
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
