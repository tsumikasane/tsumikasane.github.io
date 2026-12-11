// バイト (the user's call, 2026-12-12: 「「代わりの人を探している 代わりのお願いを文字で送る」シフトの編集のこの機能を
// 削除して」): a shift's sheet without 代わりの人を探している and 代わりのお願いを文字で送る (バイト その8 ⑨), the whole of it
// (tools/REMOVED.md). Not in a shift opened nor in one being put in; no room left for them (the rows as far apart as
// ever, nothing under the last); nothing copied or sent. A shift marked as seeking before keeps its mark through a
// change saved, and one not marked gets none. 320 wide and dark, no sideways scroll; no errors; the real notification
// server never asked.
const { chromium } = require("playwright");
const { P, at, phone, seed, openShift } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const S = (id, date, start, end, more = {}) => ({ id, date, start, end, rest: 0, jobId: "j1", createdAt: T0, ...more });
const SHIFTS = [S("a1", "2026-11-27", "17:00", "22:00", { seeking: true }), S("a2", "2026-11-28", "10:00", "15:00", { memo: "例のメモ" })];
const SETTINGS = [{ id: "jobs", items: [{ id: "j1", name: "例のバイト先", wage: 1000, fare: 0, cutoff: 0, payday: 25 }], updatedAt: T0 }];
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
async function device(b, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => {
    window.__pushServer = "https://push.example.test";
    window.__copied = ""; window.__shared = 0;
    Object.defineProperty(navigator, "share", { value: async () => { window.__shared++; }, configurable: true });
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t) => { window.__copied = t; } }, configurable: true });
  });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { shifts: SHIFTS, settings: SETTINGS }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900);
  return p;
}
// the sheet's form: what is in it, and the room between its rows (and under the last)
const sheet = (p) => p.evaluate(() => {
  const f = document.getElementById("recForm"), kids = [...f.querySelectorAll(":scope > *")].filter((k) => k.getClientRects().length);
  const rows = [];
  for (const k of kids) { const r = k.getBoundingClientRect(); const last = rows[rows.length - 1]; if (last && r.top < last.bottom - 1) { last.top = Math.min(last.top, r.top); last.bottom = Math.max(last.bottom, r.bottom); } else rows.push({ top: r.top, bottom: r.bottom }); }
  const gaps = rows.slice(1).map((r, i) => Math.round(r.top - rows[i].bottom));
  const cs = getComputedStyle(f), under = Math.round(f.getBoundingClientRect().bottom - parseFloat(cs.paddingBottom) - parseFloat(cs.borderBottomWidth) - rows[rows.length - 1].bottom);
  return { text: f.innerText.replace(/\s+/g, " "), els: f.querySelectorAll("#reShiftSeek, #bt8SwapSend, .bt8-swap").length,
    btns: [...f.querySelectorAll("button")].map((x) => x.innerText.trim()), gaps, under };
});
const gone = (s) => !s.els && !/代わりの人を探している|代わりのお願い|代わりを探し/.test(s.text) && !s.btns.some((t) => t.includes("代わり"));
const even = (s) => s.gaps.length > 3 && s.gaps.every((g) => g === s.gaps[0]) && s.gaps[0] > 0 && s.under === 0;
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await p.evaluate(() => !!document.querySelector("dialog[open]"))); i++) { await p.keyboard.press("Escape"); await wait(p, 600); } };

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. a shift opened (marked as seeking before): none of it
  await openShift(p, "a1");
  const s1 = await sheet(p);
  ok(gone(s1), "1. a shift opened: no 代わりの人を探している, no 代わりのお願いを文字で送る", s1);
  // 2. no room left: the rows as far apart as ever, nothing under the last
  ok(even(s1), "2. no room left: the rows evenly apart, nothing under the last", { gaps: s1.gaps, under: s1.under });
  // 3. a change saved: the mark kept; nothing copied or sent
  await p.fill("#reRest", "15"); await p.locator("#recSave").click(); await wait(p, 700);
  const a1 = (await ls(p, "shifts")).find((x) => x.id === "a1");
  ok(a1 && a1.rest === 15 && a1.seeking === true, "3. a change saved: its mark kept", a1);
  // 4. one not marked, saved: no mark put on
  await openShift(p, "a2");
  ok(gone(await sheet(p)), "4. another shift: none of it");
  await p.locator("#recSave").click(); await wait(p, 700);
  const a2 = (await ls(p, "shifts")).find((x) => x.id === "a2");
  ok(a2 && !("seeking" in a2) && a2.memo === "例のメモ", "4. saved: no mark put on", a2);
  ok(!(await p.evaluate(() => window.__copied)) && !(await p.evaluate(() => window.__shared)), "4. nothing copied or sent");

  // 5. a shift being put in (この日に勤務を入れる): none of it either
  await p.click('#bt6Cal button[data-day="2026-11-29"]'); await wait(p, 300);
  await p.locator("#bt6Cal .bt6-cal-day button", { hasText: "この日に勤務を入れる" }).click(); await wait(p, 600);
  const s5 = await sheet(p);
  ok(gone(s5) && even(s5), "5. a shift being put in: none of it, no room left", s5);
  await closeSheet(p);

  ok((await ls(p, "shifts")).length === 2, "6. no shift made or lost");
  ok(!p.errs.length, "6. no errors", p.errs);
  ok(!p.real.length, "6. the real notification server never asked", p.real);
  await p.context().close();

  // 7. 320 wide, dark: a shift's sheet, no sideways scroll, none of it
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  await openShift(q, "a1");
  const s7 = await sheet(q), w = await q.evaluate(() => ({ doc: document.documentElement.scrollWidth, form: (() => { const f = document.getElementById("recForm"); return f.scrollWidth - f.clientWidth; })() }));
  ok(gone(s7) && w.doc <= 320 && w.form <= 0, "7. 320 wide, dark: none of it, no sideways scroll", { w, s7 });
  ok(!q.errs.length && !q.real.length, "7. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await q.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
