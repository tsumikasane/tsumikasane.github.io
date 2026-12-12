// バイト (the user's call, 2026-12-12: the words under a バイト先 in バイトの設定, 「○月分・1回目（○/○〜○/○）は、○月○日（○）に
// 入ります。○月分・2回目（○/○〜○/○）は、○月○日（○）に入ります。」, taken out; the numbers here are made up): no such line under
// any バイト先, paid twice, paid once or with no 給料日; no 「に入ります」 or 「○月分」 in the forms; no gap (the form, then
// このバイト先を削除, spaced the same in each). Kept: 締め日・給料日 and the second ones, shown, picked, saved, after a reload too.
// 320 wide and dark too; no errors; the real notification server never asked.
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const JOBS = [
  { id: "j1", name: "例のバイト先", wage: 1000, fare: 0, cutoff: 15, payday: 25, cutoff2: 0, payday2: 10 },
  { id: "j2", name: "例のバイト先B", wage: 1100, fare: 0, cutoff: 0, payday: 25 },
  { id: "j3", name: "例のバイト先C", wage: 1200, fare: 0, cutoff: 0, payday: 0 },
];
const SHIFTS = [{ id: "a1", jobId: "j1", date: "2026-11-27", start: "17:00", end: "22:00", rest: 0, createdAt: T0 }];
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const job = async (p, id) => ((await ls(p, "settings")).find((s) => s.id === "jobs") || { items: [] }).items.find((j) => j.id === id);
const val = (p, id, f) => p.inputValue(`#jobForms [data-job="${id}"] [data-f="${f}"]`);
async function device(b, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { shifts: SHIFTS, settings: [{ id: "jobs", items: JOBS, updatedAt: T0 }] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900);
  await p.click("#moneySettings"); await wait(p, 600);
  return p;
}
// each バイト先: no line, no words, the form followed by このバイト先を削除, and the space between them
const look = (p) => p.evaluate(() => {
  const forms = document.getElementById("jobForms"), dlg = document.querySelector("dialog[open]");
  const jobs = [...forms.querySelectorAll(".job-edit")].map((box) => {
    const form = box.querySelector("form"), tools = box.querySelector(".label-tools");
    const shown = [...box.children].filter((e) => !e.hidden && getComputedStyle(e).display !== "none");
    return { id: box.dataset.job, next: shown[shown.indexOf(form) + 1] === tools, gap: Math.round(tools.getBoundingClientRect().top - form.getBoundingClientRect().bottom) };
  });
  return { open: !!dlg, jobs, line: forms.querySelectorAll(".job-when").length, words: /に入ります|働いた分です|\d+月分/.test(forms.innerText),
    wide: document.documentElement.scrollWidth > innerWidth };
});
const clean = (l) => l.open && l.jobs.length === 3 && !l.line && !l.words && l.jobs.every((j) => j.next) && Math.max(...l.jobs.map((j) => j.gap)) - Math.min(...l.jobs.map((j) => j.gap)) <= 1;

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. paid twice, paid once, no 給料日: no 「○月分（・○回目）（…）は、…に入ります。」 anywhere; no gap
  const l1 = await look(p);
  ok(clean(l1), "1. no 「○月分・1回目（…）は、…に入ります。○月分・2回目（…）は、…」 (nor paid once); no gap", l1);
  // 2. 締め日・給料日 and the second ones kept, with their values
  ok((await val(p, "j1", "cutoff")) === "15" && (await val(p, "j1", "payday")) === "25" && (await val(p, "j1", "cutoff2")) === "0" && (await val(p, "j1", "payday2")) === "10"
    && (await val(p, "j2", "payday")) === "25" && (await val(p, "j3", "payday")) === "0", "2. 締め日・給料日・2回目の締め日・2回目の給料日 kept");
  // 3. a 給料日 picked, and the second 締め日 put as なし: saved; still no line, no gap
  await p.selectOption('#jobForms [data-job="j2"] [data-f="payday"]', "10"); await wait(p, 900);
  await p.selectOption('#jobForms [data-job="j1"] [data-f="cutoff2"]', ""); await wait(p, 900);
  const l3 = await look(p), j1 = await job(p, "j1"), j2 = await job(p, "j2");
  ok(clean(l3), "3. picked: still no line, no gap", l3);
  ok(j2 && j2.payday === 10 && j1 && !("cutoff2" in j1) && j1.cutoff === 15 && j1.payday === 25, "3. saved: 給料日 10日; 2回目 なし", { j1, j2 });
  // 4. after a reload: the values kept, no line
  await p.keyboard.press("Escape"); await wait(p, 400); await p.reload(); await wait(p, 900);
  await p.click("#moneySettings"); await wait(p, 600);
  const l4 = await look(p);
  ok(clean(l4) && (await val(p, "j2", "payday")) === "10" && (await val(p, "j1", "cutoff2")) === "", "4. after a reload: kept, no line, no gap", l4);
  ok(!p.errs.length && !p.real.length, "4. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const l5 = await look(q);
  ok(clean(l5) && !l5.wide, "5. 320 wide, dark: no line, no gap, no sideways scroll", l5);
  ok(!q.errs.length && !q.real.length, "5. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
