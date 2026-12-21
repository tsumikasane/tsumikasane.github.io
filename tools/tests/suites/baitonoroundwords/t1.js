// バイト (the user's call, 2026-12-12: the words under 時間の数え方 in a バイト先 of バイトの設定, 「時間の数え方は、出勤を切り上げ・
// 退勤を切り捨てて数えるお店に合わせます。」, taken out; the values here are made up): not there; no gap (時間の数え方's row, then
// the next row, spaced as 終電 and 時間の数え方 (お店から駅まで between them till 2026-12-21)). Kept: 時間の数え方 itself (picked, saved, after a reload too) and what it does,
// 端数の切り捨て（○分ごと） in 給料の内訳 (the month's 「○分ごとに数えて：…」 taken out too, 2026-12-19). 320 wide and dark too; no errors; the real notification server never asked.
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const JOBS = [{ id: "j1", name: "例のバイト先", wage: 1000, fare: 0, cutoff: 0, payday: 25, round: 10 }];
const SHIFTS = [{ id: "a1", jobId: "j1", date: "2026-11-20", start: "10:07", end: "17:53", rest: 0, createdAt: T0 }];
const WORDS = /お店に合わせます|出勤を切り上げ|切り捨てて数える/;
const wait = (p, ms) => p.waitForTimeout(ms);
const job = (p) => p.evaluate((P) => ((JSON.parse(localStorage.getItem(P + "settings") || "[]").find((s) => s.id === "jobs") || { items: [] }).items.find((j) => j.id === "j1")), P);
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
const openSet = async (p) => { await p.click("#moneySettings"); await wait(p, 600); };
// the job's form: the words, and the space between rows (a row: its label and its field)
const look = (p) => p.evaluate((src) => {
  const box = document.querySelector('#jobForms [data-job="j1"]'), dlg = document.querySelector("dialog[open]");
  if (!box) return { open: !!dlg, box: false };
  const row = (f) => { const fld = box.querySelector(`[data-f="${f}"]`), ff = fld.closest(".ffield"), lb = box.querySelector(`label[for="${fld.id}"]`);
    const a = ff.getBoundingClientRect(), c = lb.getBoundingClientRect(); return { top: Math.min(a.top, c.top), bottom: Math.max(a.bottom, c.bottom), ff }; };
  const rd = row("round"), nextLabel = rd.ff.nextElementSibling, nl = nextLabel.getBoundingClientRect(), nf = nextLabel.nextElementSibling.getBoundingClientRect();
  const tr = row("lastTrain"); // (お店から駅まで, the row between them: taken out, 2026-12-21)
  return { open: !!dlg, box: true, words: new RegExp(src).test(box.innerText), note: !!box.querySelector(".bt15-form-note"),
    next: nextLabel.className, after: Math.round(Math.min(nl.top, nf.top) - rd.bottom), usual: Math.round(rd.top - tr.bottom),
    wide: document.documentElement.scrollWidth > innerWidth };
}, WORDS.source);

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  // 0. the month's 「10分ごとに数えて：…」 on the バイト page: taken out at the user's call, 2026-12-19, tools/REMOVED.md; what
  // 時間の数え方 does kept, 端数の切り捨て（10分ごと） in 給料の内訳
  const sum = await p.evaluate(() => document.getElementById("jobSum")?.innerText.replace(/\s+/g, " ") || "");
  const cut = await p.evaluate(() => [...document.querySelectorAll("#jobSum details.bt9-parts li")].map((li) => li.textContent.replace(/\s+/g, " ").trim()).find((x) => x.startsWith("端数の切り捨て")) || "");
  ok(!/分ごとに数えて/.test(sum) && /^端数の切り捨て（10分ごと）\s*−[\d,]+\s*円$/.test(cut), "0. no 「10分ごとに数えて：…」 (taken out 2026-12-19); 端数の切り捨て（10分ごと） kept", { sum: sum.slice(0, 300), cut });
  await openSet(p);

  // 1. no 「時間の数え方は、出勤を切り上げ・退勤を切り捨てて数えるお店に合わせます。」
  const l1 = await look(p);
  ok(l1.open && l1.box && !l1.words && !l1.note, "1. no 「時間の数え方は、…お店に合わせます。」", l1);
  // 2. no gap: 時間の数え方's row, then the next row (a label), spaced as 終電 and 時間の数え方
  ok(/flabel/.test(l1.next) && Math.abs(l1.after - l1.usual) <= 1, "2. no gap: the next row right under it", l1);
  // 3. 時間の数え方 kept: its value shown, another picked and saved, after a reload too
  ok((await p.inputValue('#jobForms [data-job="j1"] [data-f="round"]')) === "10", "3. 時間の数え方 kept: 10分ごと");
  await p.selectOption('#jobForms [data-job="j1"] [data-f="round"]', "30"); await wait(p, 900);
  ok((await job(p)).round === 30, "3. 30分ごと picked: saved", await job(p));
  await p.keyboard.press("Escape"); await wait(p, 400); await p.reload(); await wait(p, 900); await openSet(p);
  const l3 = await look(p);
  ok((await p.inputValue('#jobForms [data-job="j1"] [data-f="round"]')) === "30" && !l3.words && Math.abs(l3.after - l3.usual) <= 1, "3. after a reload: 30分ごと, no words, no gap", l3);
  ok(!p.errs.length && !p.real.length, "3. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 4. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await openSet(q);
  const l4 = await look(q);
  ok(l4.open && !l4.words && !l4.note && Math.abs(l4.after - l4.usual) <= 1 && !l4.wide, "4. 320 wide, dark: no words, no gap, no sideways scroll", l4);
  ok(!q.errs.length && !q.real.length, "4. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
