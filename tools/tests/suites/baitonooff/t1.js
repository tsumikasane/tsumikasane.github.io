// バイト (the user's call, 2026-12-12: 「バイトの編集の「代わり 任意 この勤務に行かなかったとき 休んだ 代わってもらった
// なくなった」機能を削除して」): a shift's sheet without its 代わり (「だれの代わりに入ったか」, バイト その13 ⑥) and without
// 「この勤務に行かなかったとき」 (代わってくれた人's name, 休んだ・代わってもらった・なくなった, その5 ⑥), the whole of it
// (tools/REMOVED.md). Not in a shift opened nor in one being put in; no room left for them (the rows as far apart as
// ever, nothing under the last). What was put in before is kept: a shift's 代わり name through a change saved, the
// shifts not gone to (休んだ…) in the month's block with もどす, and 代わりの貸し借り (代わりの人を探している:
// taken out too, the same day, baitonoseek). 320
// wide and dark, no sideways scroll; no errors; the real notification server never asked.
const { chromium } = require("playwright");
const { P, at, phone, seed, openShift } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const S = (id, date, start, end, more = {}) => ({ id, date, start, end, rest: 0, jobId: "j1", createdAt: T0, ...more });
const SHIFTS = [S("a1", "2026-11-16", "17:00", "22:00", { coverFor: "例の人A" }), S("a2", "2026-11-20", "17:00", "22:00", { memo: "例のメモ" }), S("a3", "2026-11-27", "17:00", "22:00")];
const OFF = { id: "f1", why: "swap", at: T0, by: "例の人B", shift: S("n9", "2026-11-12", "17:00", "22:00") };
const SETTINGS = [{ id: "jobs", items: [{ id: "j1", name: "例のバイト先", wage: 1000, fare: 0, cutoff: 0, payday: 25 }], updatedAt: T0 }, { id: "bt5Off", items: [OFF], updatedAt: T0 }];
const wait = (p, ms) => p.waitForTimeout(ms);
const nos = (s) => String(s || "").replace(/\s+/g, "");
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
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
  return { text: f.innerText.replace(/\s+/g, " "), labels: [...f.querySelectorAll(".flabel")].map((l) => l.innerText.replace(/\s+/g, " ").trim()),
    els: f.querySelectorAll("#reShiftCover, #bt13SwapBy, [data-off], .bt5-off, .bt5-off-btns").length,
    btns: [...f.querySelectorAll("button")].map((x) => x.innerText.trim()), seek: !!f.querySelector("#reShiftSeek"), gaps, under };
});
const gone = (s) => !s.els && !s.labels.some((l) => l.startsWith("代わり")) && !/だれの代わりに入ったか|この勤務に行かなかったとき|代わってくれた人/.test(s.text) && !s.btns.some((t) => ["休んだ", "代わってもらった", "なくなった"].includes(t));
const even = (s) => s.gaps.length > 3 && s.gaps.every((g) => g === s.gaps[0]) && s.gaps[0] > 0 && s.under === 0;
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await p.evaluate(() => !!document.querySelector("dialog[open]"))); i++) { await p.keyboard.press("Escape"); await wait(p, 600); } };

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. a shift opened (its 代わり put in before): no 代わり, no この勤務に行かなかったとき; 代わりの人を探している kept
  await openShift(p, "a1");
  const s1 = await sheet(p);
  ok(gone(s1), "1. a shift opened: no 代わり, no この勤務に行かなかったとき (休んだ・代わってもらった・なくなった)", s1);
  // (代わりの人を探している, kept here till the user's call of 2026-12-12 took it out too: baitonoseek)
  ok(!s1.seek && !/代わりの人を探している/.test(s1.text), "1. 代わりの人を探している: taken out too (2026-12-12)", s1.text);
  // 2. no room left: the rows as far apart as ever, nothing under the last
  ok(even(s1), "2. no room left: the rows evenly apart, nothing under the last", { gaps: s1.gaps, under: s1.under });
  // 3. a change saved: its 代わり name kept
  await p.fill("#reRest", "30"); await p.locator("#recSave").click(); await wait(p, 700);
  const a1 = (await ls(p, "shifts")).find((x) => x.id === "a1");
  ok(a1 && a1.rest === 30 && a1.coverFor === "例の人A", "3. a change saved: 代わり's name kept", a1);

  // 4. a shift being put in (この日に勤務を入れる): none of it either
  await p.click('#bt6Cal button[data-day="2026-11-28"]'); await wait(p, 300);
  await p.locator("#bt6Cal .bt6-cal-day button", { hasText: "この日に勤務を入れる" }).click(); await wait(p, 600);
  const s4 = await sheet(p);
  ok(gone(s4) && even(s4), "4. a shift being put in: none of it, no room left", s4);
  await closeSheet(p);

  // 5. what was made before: kept (6. below). The month's 行かなかった勤務 with もどす, and 代わりの貸し借り, that showed it:
  // taken out at the user's call, 2026-12-19 (tools/REMOVED.md, baitomapswapgone)
  const sum = nos(await txt(p, "#jobSum"));
  ok(!sum.includes("行かなかった勤務") && !sum.includes("もどす") && !(await p.$("#jobSum .bt5-off-back")), "5. (taken out) the month's 行かなかった勤務 and もどす gone", sum);
  ok(!(await p.$("#bt13Swap")) && !nos(await txt(p, "#moneyJob")).includes("代わりの貸し借り"), "5. (taken out) 代わりの貸し借り gone");

  // 6. the data as it was (a1's 休憩 aside)
  const sh = await ls(p, "shifts"), st = (await ls(p, "settings")).find((x) => x.id === "bt5Off");
  ok(sh.length === 3 && sh.find((x) => x.id === "a2").memo === "例のメモ" && st && JSON.stringify(st.items) === JSON.stringify([OFF]), "6. the shifts and the ones not gone to kept", { sh, st });
  ok(!p.errs.length, "6. no errors", p.errs);
  ok(!p.real.length, "6. the real notification server never asked", p.real);
  await p.context().close();

  // 7. 320 wide, dark: a shift's sheet, no sideways scroll, none of it
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  await openShift(q, "a2");
  const s7 = await sheet(q), w = await q.evaluate(() => ({ doc: document.documentElement.scrollWidth, form: (() => { const f = document.getElementById("recForm"); return f.scrollWidth - f.clientWidth; })() }));
  ok(gone(s7) && w.doc <= 320 && w.form <= 0, "7. 320 wide, dark: none of it, no sideways scroll", { w, s7 });
  ok(!q.errs.length && !q.real.length, "7. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await q.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
