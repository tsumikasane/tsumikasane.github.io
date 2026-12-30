// バイト 勤務を編集 (the user's call, 2026-12-18: 「勤務の編集の「仮のシフト（まだ確定していない）」を「メモ」の下に移して」):
// 仮のシフト right under メモ (メモ under 場所 since the same day), the last in the sheet's card; no longer between 時給 and
// 日給. Kept: its words, its tick as the shift has it, saved as before (on and off). With a 担当, the last still (担当 under it till 2026-12-21). この日に勤務を
// 入れる (シフトを追加) the same order, its tick saved with the new shift. 320 wide and dark: nothing out sideways. No errors;
// the real notification server never asked. The shifts, the job, the memo, the place, the role and the times are made up
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const at = (s) => new Date(s + "+09:00");
const T = Date.parse("2026-12-01T09:00:00+09:00");
const DAY = "2026-12-12", DAY2 = "2026-12-14", FREE = "2026-12-13";
const shiftsOf = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "shifts") || "[]"), P);
const DATA = {
  shifts: [{ id: "a", date: DAY, start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T, memo: "例のメモ", place: "例の場所A", tentative: true },
    { id: "b", date: DAY2, start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T, role: "例の担当" }],
  settings: [{ id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, fare: 0, cutoff: 0, payday: 25 }], updatedAt: T }],
};
async function open(b, o = {}) {
  const p = await phone(b, at("2026-12-12T23:00:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(900);
  return p;
}
const pick = async (p, d) => { if ((await p.getAttribute(`#bt6Cal button[data-day="${d}"]`, "aria-pressed")) !== "true") { await p.click(`#bt6Cal button[data-day="${d}"]`); await p.waitForTimeout(300); } };
const openShift = async (p, d = DAY, id = "a") => { await pick(p, d); await p.click(`#bt6Cal [data-edit="${id}"]`); await p.waitForTimeout(600); };
// the sheet: its fields in order on screen (by id; 仮のシフト's row by its tick's id), the gap from メモ to 仮のシフト, the room
// under the last, 仮のシフト's words and tick, anything out sideways
const look = (p) => p.evaluate(() => {
  const f = document.getElementById("recForm");
  const kids = [...f.querySelectorAll(":scope > *, :scope > .form-rows > *")].filter((k) => k.getBoundingClientRect().height > 0 && !k.classList.contains("form-rows"));
  const id = (k) => k.id || k.querySelector("input,select,textarea")?.id || "";
  const order = kids.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map(id).filter((n) => n.startsWith("re"))
    .filter((n, i, a) => a.indexOf(n) === i);
  const t = document.getElementById("reShiftTent"), row = t?.closest("label"), m = document.getElementById("reShiftMemo");
  const tr = row?.getBoundingClientRect(), mr = m?.getBoundingClientRect(), last = kids[kids.length - 1];
  return { order, tent: !!t, on: !!t?.checked, words: row?.textContent.replace(/\s+/g, "").trim(),
    gap: tr && mr ? Math.round(tr.top - mr.bottom) : null, left: tr && mr ? Math.round(tr.left - mr.left) : null,
    room: last ? Math.round(f.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom) : null,
    lastIsTent: !!row && kids[kids.length - 1] === row,
    out: [...f.querySelectorAll("*")].filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1); }).length,
    side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
});
// 仮のシフト right under メモ (メモ under 場所), 日給 right after 時給 now
const under = (s, lastOne = true) => { const o = s.order, i = o.indexOf("reShiftTent"), m = o.indexOf("reShiftMemo"), w = o.indexOf("reShiftWage");
  return s.tent && m > 0 && i === m + 1 && o[m - 1] === "reShiftPlace" && o[w + 1] === "reShiftDayPay" && (!lastOne || (i === o.length - 1 && s.lastIsTent)) &&
    s.words === "仮のシフト（まだ確定していない）" && s.gap >= 0 && s.gap <= 24 && s.left >= 0 && s.left <= 24 && s.room >= 0 && s.room <= 24 && s.out === 0 && s.side <= 0; };
(async () => {
  const b = await chromium.launch();
  const all = [];
  // 1. 勤務を編集: 仮のシフト right under メモ, the last; its tick as the shift has it (on)
  let p = await open(b); all.push(p);
  await openShift(p);
  let s = await look(p);
  ok(under(s) && s.on, "1. 勤務を編集: 仮のシフト right under メモ (the last), 日給 after 時給, its tick on as the shift has it", s);
  // 2. ticked off and saved: no longer 仮; opened again, under メモ, off; on again, saved
  await p.click("#reShiftTent"); await p.click("#recSave"); await p.waitForTimeout(700);
  let a = (await shiftsOf(p)).find((x) => x.id === "a");
  ok(a && !a.tentative && a.memo === "例のメモ" && a.place === "例の場所A" && a.start === "17:00" && a.end === "22:00", "2. ticked off and saved: not 仮 now, メモ・場所・times as they were", a);
  await openShift(p);
  s = await look(p);
  ok(under(s) && !s.on, "2. opened again: 仮のシフト under メモ, off", s);
  await p.click("#reShiftTent"); await p.click("#recSave"); await p.waitForTimeout(700);
  a = (await shiftsOf(p)).find((x) => x.id === "a");
  ok(a && a.tentative === true, "2. ticked on again and saved: 仮 again", a);
  // 3. a shift with a 担当: 仮のシフト still right under メモ, the last (担当's pick under it taken out with the job's 担当 at the
  // user's call, 2026-12-21)
  await openShift(p, DAY2, "b");
  s = await look(p);
  ok(under(s) && !s.on && !s.order.includes("reShiftRole"), "3. with a 担当 on the shift: 仮のシフト right under メモ, the last; no 担当 to pick", s);
  await p.click("#sheetCancel"); await p.waitForTimeout(600);
  // 4. この日に勤務を入れる (シフトを追加): the same order; its tick saved with the new shift
  await pick(p, FREE);
  await p.locator("#bt6Cal .bt6-cal-day > button", { hasText: "この日に勤務を入れる" }).click(); await p.waitForTimeout(700);
  s = await look(p);
  ok(under(s) && !s.on, "4. この日に勤務を入れる: 仮のシフト under メモ too (the last, off)", s);
  await p.click("#reShiftTent"); await p.click("#recSave"); await p.waitForTimeout(700);
  const n = (await shiftsOf(p)).find((x) => x.date === FREE);
  ok(n && n.tentative === true, "4. the new shift saved as 仮", n);
  // 5. 320 wide and dark: the same, nothing out sideways
  p = await open(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(p);
  await openShift(p);
  s = await look(p);
  ok(under(s) && s.on, "5. 320 wide and dark: 仮のシフト under メモ, nothing out sideways", s);
  for (const x of all) ok(!x.errs.length && !x.real.length, "no page errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `${fails} FAIL` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + e.message); process.exit(1); });
