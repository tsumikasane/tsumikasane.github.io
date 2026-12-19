// バイト (the user's call, 2026-12-12: 「シフトの編集の「いっしょに入った人（、で区切る）」を入力する場所を削除して」): a shift's
// sheet without its いっしょに入った人 (バイト その10 ②), the whole of it (tools/REMOVED.md). Not in a shift opened nor in one
// being put in; no room left for it (the rows as far apart as ever, nothing under the last). The names put in before are
// kept through a change saved, and one with none gets none; バイト's 「いっしょに入った人（この3か月）」 as it was. 320 wide
// and dark, no sideways scroll; no errors; the real notification server never asked.
const { chromium } = require("playwright");
const { P, at, phone, seed, openShift } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const S = (id, date, start, end, more = {}) => ({ id, date, start, end, rest: 0, jobId: "j1", createdAt: T0, ...more });
const SHIFTS = [S("a1", "2026-11-20", "17:00", "22:00", { with: ["例の人A", "例の人B"] }), S("a2", "2026-11-28", "10:00", "15:00", { memo: "例のメモ" })];
const SETTINGS = [{ id: "jobs", items: [{ id: "j1", name: "例のバイト先", wage: 1000, fare: 0, cutoff: 0, payday: 25 }], updatedAt: T0 }];
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
async function device(b, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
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
  const ph = [...f.querySelectorAll("input, textarea")].map((i) => (i.placeholder || "") + " " + (i.getAttribute("aria-label") || "")).join(" ");
  return { text: f.innerText.replace(/\s+/g, " "), ph, els: f.querySelectorAll("#reShiftWith").length,
    vals: [...f.querySelectorAll("input[type=text], textarea")].map((i) => i.value), gaps, under };
});
const gone = (s) => !s.els && !/いっしょ/.test(s.text + s.ph) && !s.vals.some((v) => /例の人/.test(v));
const even = (s) => s.gaps.length > 3 && s.gaps.every((g) => g === s.gaps[0]) && s.gaps[0] > 0 && s.under === 0;
// at 320 a row's label goes over its field (a smaller gap between them): still no more than the two gaps, nothing under the last
const even320 = (s) => s.gaps.length > 3 && new Set(s.gaps).size <= 2 && Math.min(...s.gaps) > 0 && s.under === 0;
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await p.evaluate(() => !!document.querySelector("dialog[open]"))); i++) { await p.keyboard.press("Escape"); await wait(p, 600); } };

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  const card0 = await txt(p, "#bt10With");

  // 1. a shift opened (with names put in before): no いっしょに入った人
  await openShift(p, "a1");
  const s1 = await sheet(p);
  ok(gone(s1), "1. a shift opened: no いっしょに入った人（、で区切る）", s1);
  // 2. no room left: the rows as far apart as ever, nothing under the last
  ok(even(s1), "2. no room left: the rows evenly apart, nothing under the last", { gaps: s1.gaps, under: s1.under });
  // 3. a change saved: its names kept
  await p.fill("#reRest", "15"); await p.locator("#recSave").click(); await wait(p, 700);
  const a1 = (await ls(p, "shifts")).find((x) => x.id === "a1");
  ok(a1 && a1.rest === 15 && JSON.stringify(a1.with) === JSON.stringify(["例の人A", "例の人B"]), "3. a change saved: its names kept", a1);
  // 4. one with none, saved: none put on
  await openShift(p, "a2");
  ok(gone(await sheet(p)), "4. another shift: no いっしょに入った人");
  await p.locator("#recSave").click(); await wait(p, 700);
  const a2 = (await ls(p, "shifts")).find((x) => x.id === "a2");
  ok(a2 && !("with" in a2) && a2.memo === "例のメモ", "4. saved: no names put on", a2);

  // 5. a shift being put in (この日に勤務を入れる): none of it either
  await p.click('#bt6Cal button[data-day="2026-11-29"]'); await wait(p, 300);
  await p.locator("#bt6Cal .bt6-cal-day button", { hasText: "この日に勤務を入れる" }).click(); await wait(p, 600);
  const s5 = await sheet(p);
  ok(gone(s5) && even(s5), "5. a shift being put in: no いっしょに入った人, no room left", s5);
  await closeSheet(p);

  // 6. バイト's 「いっしょに入った人（この3か月）」: taken out at the user's call, 2026-12-19 (tools/REMOVED.md, baitomapswapgone)
  ok(!card0 && !(await p.$("#bt10With")) && !(await txt(p, "#moneyJob")).includes("いっしょに入った人"), "6. (taken out) いっしょに入った人（この3か月）: gone", card0);
  ok((await ls(p, "shifts")).length === 2, "6. no shift made or lost");
  ok(!p.errs.length, "6. no errors", p.errs);
  ok(!p.real.length, "6. the real notification server never asked", p.real);
  await p.context().close();

  // 7. 320 wide, dark: a shift's sheet, no sideways scroll, none of it
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  await openShift(q, "a1");
  const s7 = await sheet(q), w = await q.evaluate(() => ({ doc: document.documentElement.scrollWidth, form: (() => { const f = document.getElementById("recForm"); return f.scrollWidth - f.clientWidth; })() }));
  ok(gone(s7) && even320(s7) && w.doc <= 320 && w.form <= 0, "7. 320 wide, dark: none of it, no room left, no sideways scroll", { w, s7 });
  ok(!q.errs.length && !q.real.length, "7. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await q.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
