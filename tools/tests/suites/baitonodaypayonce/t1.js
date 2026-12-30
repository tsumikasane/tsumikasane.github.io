// バイト 勤務を編集 (the user's call, 2026-12-18: 「勤務の編集の「（1回）」の文言を削除して」): 日給's unit is 「円」 now, without
// 「（1回）」 (the words only). Kept: 日給 itself (put in, saved, shown again), 時給's 「円」, 交通費 (its unit 「円」 since its 「（この回）」 went too, 2026-12-18), the unit on the
// 日給 row's line right of its box. この日に勤務を入れる (シフトを追加) the same. 320 wide and dark: nothing out sideways. No errors;
// the real notification server never asked. The shifts, the job and the amounts are made up
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const at = (s) => new Date(s + "+09:00");
const T = Date.parse("2026-12-01T09:00:00+09:00");
const DAY = "2026-12-12", FREE = "2026-12-13";
const shiftsOf = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "shifts") || "[]"), P);
const DATA = {
  shifts: [{ id: "a", date: DAY, start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T }],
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
// the sheet: the units by the 時給, 日給 and 交通費 boxes, 「1回」 anywhere in it, 日給's unit on its box's line right of it, its value,
// anything out sideways
const look = (p) => p.evaluate(() => {
  const f = document.getElementById("recForm"), u = (id) => document.getElementById(id)?.closest(".ffield")?.querySelector(".unit");
  const d = document.getElementById("reShiftDayPay"), du = u("reShiftDayPay"), dr = d?.getBoundingClientRect(), ur = du?.getBoundingClientRect();
  return { wage: u("reShiftWage")?.textContent, day: du?.textContent, fare: u("reShiftFare")?.textContent, value: d?.value,
    once: /1回/.test(f.textContent),
    line: !!(dr && ur && ur.left >= dr.right - 1 && ur.top + ur.height / 2 > dr.top && ur.top + ur.height / 2 < dr.bottom),
    out: [...f.querySelectorAll("*")].filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1); }).length,
    side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
});
const plain = (s) => s.day === "円" && !s.once && s.wage === "円" && s.fare === "円" && s.line && s.out === 0 && s.side <= 0;
(async () => {
  const b = await chromium.launch();
  const all = [];
  // 1. 勤務を編集: 日給's unit 「円」, no 「（1回）」; 時給's 「円」 and 交通費's 「円」 kept
  let p = await open(b); all.push(p);
  await openShift(p);
  let s = await look(p);
  ok(plain(s) && s.value === "", "1. 勤務を編集: 日給 reads 「円」 (no 「（1回）」), 時給 「円」 and 交通費 「円」 kept", s);
  // 2. 日給 put in and saved, shown again when opened
  await p.fill("#reShiftDayPay", "8000"); await p.click("#recSave"); await p.waitForTimeout(700);
  const a = (await shiftsOf(p)).find((x) => x.id === "a");
  ok(a && Number(a.dayPay) === 8000 && a.start === "17:00" && a.end === "22:00", "2. 日給 saved with the shift, the times as they were", a);
  await openShift(p);
  s = await look(p);
  ok(plain(s) && s.value === "8000", "2. opened again: 日給 shown, still 「円」 only", s);
  await p.click("#sheetCancel"); await p.waitForTimeout(600);
  // 3. この日に勤務を入れる (シフトを追加): the same
  await pick(p, FREE);
  await p.locator("#bt6Cal .bt6-cal-day > button", { hasText: "この日に勤務を入れる" }).click(); await p.waitForTimeout(700);
  s = await look(p);
  ok(plain(s), "3. この日に勤務を入れる: 日給 reads 「円」 too", s);
  // 4. 320 wide and dark: the same, nothing out sideways
  p = await open(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(p);
  await openShift(p);
  s = await look(p);
  ok(plain(s), "4. 320 wide and dark: 日給 「円」 on its line, nothing out sideways", s);
  for (const x of all) ok(!x.errs.length && !x.real.length, "no page errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `${fails} FAIL` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + e.message); process.exit(1); });
