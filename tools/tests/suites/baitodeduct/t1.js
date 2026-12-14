// バイト (the user's call, 2026-12-14: 「「1回ごとに引かれる額」を入力できる機能を削除して」): バイトの設定's job form has no
// 1回ごとに引かれる額 (its row), the pay no longer takes it off (a shift by the hour, a shift by the day, the month's 見込み and
// its 給料の内訳, with no 引かれる額 line), and the deduct saved before stays saved as the form is saved and after a reload.
// 320 wide and dark too; no errors; the real notification server never asked.
const { chromium } = require("playwright");
const { P, at, phone, seed, shiftRow } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const JOBS = [{ id: "j1", name: "カフェ", wage: 1000, fare: 0, night: true, cutoff: 0, payday: 25, deduct: 300 }];
const SHIFTS = [
  { id: "a1", jobId: "j1", date: "2026-11-20", start: "17:00", end: "22:00", rest: 0, createdAt: T0 },
  { id: "a2", jobId: "j1", date: "2026-11-21", start: "17:00", end: "22:00", rest: 0, dayPay: 6000, createdAt: T0 },
];
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const job = async (p) => ((await ls(p, "settings")).find((s) => s.id === "jobs") || { items: [] }).items.find((j) => j.id === "j1");
const F = '#jobForms [data-job="j1"]';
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
// the job's form in バイトの設定
const form = (p) => p.evaluate((F) => {
  const f = document.querySelector(F), dlg = document.querySelector("dialog[open]");
  return { open: !!dlg, field: !!(f && f.querySelector('[data-f="deduct"]')), id: !!document.querySelector('[id$="Deduct"]'),
    words: !!dlg && /引かれる額|1回ごとに/.test(dlg.innerText), kept: !!(f && f.querySelector('[data-f="ot"]') && f.querySelector('[data-f="bandFrom"]') && f.querySelector('[data-f="autoIn"]')),
    wide: document.documentElement.scrollWidth > innerWidth };
}, F);
// the month's 見込み, its notes and its 給料の内訳
const month = (p) => p.evaluate(() => {
  const b = document.querySelector('#jobSum .job-block[data-pay="j1|2026-11"]');
  const d = b && b.querySelector("details.bt9-parts"); if (d) d.open = true;
  return { pay: b ? b.querySelector(".job-pay").innerText.replace(/\s+/g, "") : "", text: b ? b.innerText.replace(/\s+/g, " ") : "",
    parts: d ? [...d.querySelectorAll("li")].map((li) => li.innerText.replace(/\s+/g, " ").trim()) : [] };
});

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. バイトの設定: the job's form has no 1回ごとに引かれる額; its other rows kept
  await p.click("#moneySettings"); await wait(p, 600);
  const s1 = await form(p);
  ok(s1.open && !s1.field && !s1.id && !s1.words, "1. no 1回ごとに引かれる額 (its row and field)", s1);
  ok(s1.kept, "1. the form's other rows kept (残業・時間帯・自動で収入に)", s1);
  await p.keyboard.press("Escape"); await wait(p, 500);

  // 2. the pay no longer takes 300 off: 5 時間 × 1,000 = 5,000 (was 4,700); 日給 6,000 (was 5,700); the month 11,000 (was 10,400)
  const r1 = await shiftRow(p, "a1"), r2 = await shiftRow(p, "a2");
  ok(r1.includes("5,000 円") && r2.includes("6,000 円"), "2. each shift: nothing taken off", { r1, r2 });
  const m2 = await month(p);
  ok(m2.pay === "11,000円" && !m2.text.includes("引かれる額"), "2. the month: 11,000 円, no 引かれる額", m2);
  ok(m2.parts.includes("合計 11,000 円") && !m2.parts.some((x) => x.includes("引かれる額")), "2. 給料の内訳: no 引かれる額", m2.parts);

  // 3. the form saved (残業 turned off): the deduct saved before stays, after a reload too
  await p.click("#moneySettings"); await wait(p, 600);
  await p.locator(`${F} [data-f="ot"]`).uncheck({ force: true }); await wait(p, 900);
  const j3 = await job(p);
  ok(j3 && j3.ot === false && j3.deduct === 300, "3. the form saved: deduct kept", j3);
  await p.keyboard.press("Escape"); await wait(p, 500);
  await p.reload(); await wait(p, 900);
  const j3b = await job(p), m3 = await month(p);
  ok(j3b && j3b.deduct === 300 && m3.pay === "11,000円", "3. after a reload: deduct kept, still not taken off", { j3b, pay: m3.pay });
  ok(!p.errs.length && !p.real.length, "3. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 4. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const m4 = await month(q);
  await q.click("#moneySettings"); await wait(q, 600);
  const s4 = await form(q);
  ok(s4.open && !s4.field && !s4.words && s4.kept && !s4.wide && m4.pay === "11,000円", "4. 320 wide, dark: no row, nothing taken off, no sideways scroll", { s4, pay: m4.pay });
  ok(!q.errs.length && !q.real.length, "4. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
