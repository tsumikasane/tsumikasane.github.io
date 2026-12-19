// バイト (the user's call, 2026-12-12: the line under 「いまはバイトの時間です」, 「○:○○ まで（残り ○ 時間 ○ 分）・○○」 — the time
// left and the shift's memo — taken out; the numbers and words here are made up): while a shift goes on, no ○ まで（残り …）
// and no memo; before it (次のバイト), no memo either; with nothing else to say, no line, so no gap (the card's bottom
// spaced as its top). (休憩 ○ 分 and 仮のシフト on that line: taken out too, 2026-12-19.) Kept: the memo in the shift (勤務カレンダー's day, its sheet).
// 320 wide and dark too; no errors; the real notification server never asked.
const { chromium } = require("playwright");
const { P, phone, seed, shiftRow, openShift } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const T0 = Date.parse("2026-11-01T09:00:00+09:00");
const S = (id, date, o = {}) => ({ id, date, start: "10:00", end: "18:00", rest: 0, jobId: "j1", createdAt: T0, ...o });
const JOBS = { id: "jobs", items: [{ id: "j1", name: "例のバイト先", wage: 1000, fare: 0, night: true, cutoff: 0, payday: 10 }], updatedAt: T0 };
const WORDS = /まで（|残り|例のメモ/;
const wait = (p, ms) => p.waitForTimeout(ms);
async function open(b, hm, shifts, o = {}) {
  const p = await phone(b, new Date(`2026-11-27T${hm}:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { shifts, settings: [JOBS] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 1000);
  return p;
}
// the card: its words, the line under the main one, and the space at its top and bottom
const look = (p) => p.evaluate((src) => {
  const card = document.getElementById("bt3Next");
  if (!card || card.hidden) return { shown: false };
  const kids = [...card.children].filter((e) => !e.hidden && getComputedStyle(e).display !== "none" && e.getBoundingClientRect().height > 0);
  const r = card.getBoundingClientRect(), cs = getComputedStyle(card);
  return { shown: true, text: card.innerText.replace(/\s+/g, " ").trim(), words: new RegExp(src).test(card.innerText),
    sub: [...card.querySelectorAll(":scope > p.sub")].map((e) => e.textContent.replace(/\s+/g, " ").trim()),
    top: Math.round(kids[0].getBoundingClientRect().top - r.top - parseFloat(cs.paddingTop)),
    bottom: Math.round(r.bottom - kids[kids.length - 1].getBoundingClientRect().bottom - parseFloat(cs.paddingBottom)),
    wide: document.documentElement.scrollWidth > innerWidth };
}, WORDS.source);

(async () => {
  const b = await chromium.launch();

  // 1. 12:00, the shift under way (10:00〜18:00, a memo): no 「18:00 まで（残り 6 時間）・例のメモ」; no line, no gap
  let p = await open(b, "12:00", [S("t", "2026-11-27", { memo: "例のメモ" }), S("n", "2026-12-01", { memo: "例のメモB" })]);
  const l1 = await look(p);
  ok(l1.shown && l1.text.startsWith("いまはバイトの時間です") && l1.text.includes("きょう 11/27（金） 10:00〜18:00"), "1. いまはバイトの時間です, the shift kept", l1);
  ok(!l1.words && !l1.sub.length, "1. no 「18:00 まで（残り 6 時間）・例のメモ」, no line", l1);
  ok(Math.abs(l1.bottom - l1.top) <= 2, "1. no gap: the card's bottom spaced as its top", l1);
  // 2. the memo kept in the shift: 勤務カレンダー's day, and its sheet
  const row = await shiftRow(p, "t");
  ok(row.includes("例のメモ"), "2. the memo kept: 勤務カレンダー's day", row);
  await openShift(p, "t");
  ok((await p.inputValue("#reShiftMemo")) === "例のメモ", "2. the memo kept: the shift's sheet");
  ok((await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "shifts")).find((x) => x.id === "t").memo, P)) === "例のメモ", "2. the memo kept: saved");
  ok(!p.errs.length && !p.real.length, "2. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 3. under way with 休憩 45 分 and 仮のシフト: 「休憩 45 分・仮のシフト」 taken out at the user's call, 2026-12-19
  // (tools/REMOVED.md), so no line, without the time left or the memo either
  p = await open(b, "12:00", [S("t", "2026-11-27", { memo: "例のメモ", rest: 45, tentative: true })]);
  const l3 = await look(p);
  ok(l3.shown && !l3.sub.length && !l3.words && Math.abs(l3.bottom - l3.top) <= 2, "3. no 「休憩 45 分・仮のシフト」 (taken out 2026-12-19), no line, no gap", l3);
  ok(!p.errs.length && !p.real.length, "3. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 4. 08:00, before it (次のバイト): no memo either, no line, no gap
  p = await open(b, "08:00", [S("t", "2026-11-27", { memo: "例のメモ" })]);
  const l4 = await look(p);
  ok(l4.shown && l4.text.startsWith("次のバイト") && !l4.words && !l4.sub.length && Math.abs(l4.bottom - l4.top) <= 2, "4. before it: no memo, no line, no gap", l4);
  ok(!p.errs.length && !p.real.length, "4. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. 320 wide, dark: the same, no sideways scroll
  p = await open(b, "12:00", [S("t", "2026-11-27", { memo: "例のメモ" })], { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const l5 = await look(p);
  ok(l5.shown && !l5.words && !l5.sub.length && Math.abs(l5.bottom - l5.top) <= 2 && !l5.wide, "5. 320 wide, dark: no words, no line, no gap, no sideways scroll", l5);
  ok(!p.errs.length && !p.real.length, "5. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
