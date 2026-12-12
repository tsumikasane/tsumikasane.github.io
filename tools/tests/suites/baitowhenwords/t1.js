// バイト (the user's call, 2026-12-12: 「「12月分は、12/1〜12/31に働いた分です。」の文言を削除して」): バイトの設定's
// バイト先 with no 給料日 shows no 「○月分は、○/○〜○/○に働いた分です。」 under its form, the line hidden, and no gap: the
// form, then このバイト先を削除, spaced as in a バイト先 whose line is shown (the line, then このバイト先を削除).
// Kept: 締め日・給料日 and their saved values; with a 給料日, the line 「○月分（○/○〜○/○）は、○月○日（○）に入ります。」 (picked
// live, saved, after a reload too); 決めない again hides it again; paid twice with the second 給料日 決めない, only the first
// part's line. 320 wide and dark too; no errors; the real notification server never asked.
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const JOBS = [
  { id: "j1", name: "例のバイト先", wage: 1000, fare: 0, cutoff: 0, payday: 0 },
  { id: "j2", name: "例のバイト先B", wage: 1100, fare: 0, cutoff: 15, payday: 25 },
];
const SHIFTS = [{ id: "a1", jobId: "j1", date: "2026-11-27", start: "17:00", end: "22:00", rest: 0, createdAt: T0 }];
const WORDS = /働いた分です/;
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const job = async (p, id) => ((await ls(p, "settings")).find((s) => s.id === "jobs") || { items: [] }).items.find((j) => j.id === id);
async function device(b, o = {}, jobs = JOBS) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { shifts: SHIFTS, settings: [{ id: "jobs", items: jobs, updatedAt: T0 }] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900);
  return p;
}
const look = (p, id) => p.evaluate(({ id, src }) => {
  const dlg = document.querySelector("dialog[open]"), box = document.querySelector(`.job-edit[data-job="${id}"]`);
  if (!box) return { open: !!dlg, box: false };
  const form = box.querySelector("form"), line = box.querySelector(".job-when"), tools = box.querySelector(".label-tools");
  const gap = (a, b) => a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null;
  return { open: !!dlg, box: true, words: !!dlg && new RegExp(src).test(dlg.innerText), hidden: !!line && line.hidden, line: line ? line.textContent.replace(/\s+/g, " ").trim() : null,
    kept: ["cutoff", "payday"].every((f) => box.querySelector(`[data-f="${f}"]`)), gap: gap(line && !line.hidden ? line : form, tools),
    wide: document.documentElement.scrollWidth > innerWidth };
}, { id, src: WORDS.source });

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  await p.click("#moneySettings"); await wait(p, 600);

  // 1. 給料日 決めない: no 「○月分は、…に働いた分です。」, the line hidden; 締め日・給料日 kept
  const a1 = await look(p, "j1"), b1 = await look(p, "j2");
  ok(a1.open && a1.box && !a1.words && a1.hidden && a1.line === "", "1. no 「11月分は、11/1〜11/30に働いた分です。」; the line hidden", a1);
  ok(a1.kept && (await p.inputValue('[data-job="j1"] [data-f="payday"]')) === "0" && (await p.inputValue('[data-job="j1"] [data-f="cutoff"]')) === "0", "1. 締め日・給料日 kept (末日・決めない)");
  // 2. no gap: the form, then このバイト先を削除, spaced as the line and このバイト先を削除 in the other バイト先
  ok(b1.box && !b1.hidden && a1.gap !== null && b1.gap !== null && Math.abs(a1.gap - b1.gap) <= 1, "2. no gap: spaced as in a バイト先 whose line is shown", { a1, b1 });
  // 3. the other バイト先, with a 給料日: its line kept
  ok(/^12月分（11\/16〜12\/15）は、\s*12月25日（金）に入ります。$/.test(b1.line), "3. with a 給料日: 「12月分（11/16〜12/15）は、12月25日（金）に入ります。」 kept", b1);
  // 4. a 給料日 picked: the line shown at once and saved; after a reload too
  await p.selectOption('[data-job="j1"] [data-f="payday"]', "25"); await wait(p, 900);
  const a4 = await look(p, "j1"), v4 = await job(p, "j1");
  ok(!a4.hidden && /^11月分（11\/1〜11\/30）は、\s*12月25日（金）に入ります。$/.test(a4.line) && !a4.words, "4. 給料日 25日: 「11月分（11/1〜11/30）は、12月25日（金）に入ります。」", a4);
  ok(v4 && v4.payday === 25, "4. saved", v4);
  await p.keyboard.press("Escape"); await wait(p, 400); await p.reload(); await wait(p, 900);
  await p.click("#moneySettings"); await wait(p, 600);
  const r4 = await look(p, "j1");
  ok(!r4.hidden && /12月25日（金）に入ります。/.test(r4.line), "4. after a reload too", r4);
  // 5. 決めない again: hidden again, no words, no gap; saved
  await p.selectOption('[data-job="j1"] [data-f="payday"]', "0"); await wait(p, 900);
  const a5 = await look(p, "j1"), b5 = await look(p, "j2"), v5 = await job(p, "j1");
  ok(a5.hidden && !a5.words && Math.abs(a5.gap - b5.gap) <= 1 && v5 && v5.payday === 0, "5. 決めない again: hidden, no words, no gap; saved", { a5, v5 });
  // 6. paid twice, the second 給料日 決めない: only the first part's line
  await p.selectOption('[data-job="j2"] [data-f="cutoff2"]', "0"); await wait(p, 900);
  const b6 = await look(p, "j2");
  ok(!b6.hidden && !b6.words && /^11月分・1回目（11\/1〜11\/15）は、\s*11月25日（水）に入ります。$/.test(b6.line), "6. paid twice, the second 給料日 決めない: only 1回目's line", b6);
  ok(!p.errs.length && !p.real.length, "6. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 7. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await q.click("#moneySettings"); await wait(q, 600);
  const a7 = await look(q, "j1"), b7 = await look(q, "j2");
  ok(a7.open && !a7.words && a7.hidden && Math.abs(a7.gap - b7.gap) <= 1 && !a7.wide, "7. 320 wide, dark: no words, no gap, no sideways scroll", { a7, b7 });
  ok(!q.errs.length && !q.real.length, "7. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
