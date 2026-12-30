// バイト 勤務を編集 (the user's call, 2026-12-18: 「勤務を編集ページの「メモ」を「場所」の下に移して」): メモ right under 場所
// (仮のシフト under it, the last in the sheet's card, since the user's call the same day), no longer under 休憩 (時給 there now); the same width as 場所, a small gap between.
// Kept: what is in メモ and 場所 as before, saved as before. この日に勤務を入れる (シフトを追加) the same order, its メモ saved.
// 320 wide and dark: nothing out sideways. No errors; the real notification server never asked. The shifts, the job, the
// memo, the place and the times are made up
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const at = (s) => new Date(s + "+09:00");
const T = Date.parse("2026-12-01T09:00:00+09:00");
const DAY = "2026-12-12", FREE = "2026-12-13";
const shiftsOf = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "shifts") || "[]"), P);
const DATA = {
  shifts: [{ id: "a", date: DAY, start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T, memo: "例のメモ", place: "例の場所A" }],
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
const openShift = async (p) => { await pick(p, DAY); await p.click('#bt6Cal [data-edit="a"]'); await p.waitForTimeout(600); };
// the sheet: its rows in order (an id, or a row's label), where メモ is and what is just before it and after 休憩
const look = (p) => p.evaluate(() => {
  const f = document.getElementById("recForm");
  const kids = [...f.querySelectorAll(":scope > *, :scope > .form-rows > *")].filter((k) => k.getBoundingClientRect().height > 0 && !k.classList.contains("form-rows"));
  const name = (k) => k.id || k.querySelector("input,select,textarea")?.id || (k.textContent || "").replace(/\s+/g, " ").trim().slice(0, 12);
  // rows: one name per line on screen (a label and its field side by side count as one)
  const rows = [];
  for (const k of kids.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)) {
    const t = Math.round(k.getBoundingClientRect().top), last = rows[rows.length - 1];
    if (last && Math.abs(last.t - t) < 12) { if (!last.n.startsWith("re")) last.n = name(k); continue; }
    rows.push({ t, n: name(k) });
  }
  const order = rows.map((r) => r.n), m = document.getElementById("reShiftMemo"), pl = document.getElementById("reShiftPlace");
  const mr = m?.getBoundingClientRect(), pr = pl?.getBoundingClientRect();
  return { order, memo: !!m, gap: mr && pr ? Math.round(mr.top - pr.bottom) : null, sameW: mr && pr ? Math.abs(mr.width - pr.width) < 2 && Math.abs(mr.left - pr.left) < 2 : false,
    memoV: m?.value, placeV: pl?.value, placeholder: m?.placeholder,
    room: mr ? Math.round(f.getBoundingClientRect().bottom - mr.bottom) : null,
    out: [...f.querySelectorAll("*")].filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1); }).length,
    side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
});
// (the fields alone, by their ids: at 320 a label sits over its field, a line of its own)
const under = (s) => { const f = s.order.filter((n) => n.startsWith("re")), i = f.indexOf("reShiftMemo"), j = f.indexOf("reShiftPlace"), r = f.indexOf("reRest");
  return s.memo && i > 0 && j > 0 && i === j + 1 && f[i + 1] === "reShiftTent" && i === f.length - 2 && s.order[s.order.length - 1] === "reShiftTent" && f[r + 1] !== "reShiftMemo" && f[r + 1] === "reShiftWage" &&
    f.indexOf("reShiftFare") < j && s.gap >= 0 && s.gap <= 24 && s.sameW && s.placeholder === "メモ" && s.out === 0 && s.side <= 0; };
(async () => {
  const b = await chromium.launch();
  const all = [];
  // 1. 勤務を編集: メモ right under 場所 (仮のシフト under it, the last), 時給 under 休憩 now; what was in メモ and 場所 shown as before
  let p = await open(b); all.push(p);
  await openShift(p);
  let s = await look(p);
  ok(under(s) && s.memoV === "例のメモ" && s.placeV === "例の場所A", "1. 勤務を編集: メモ under 場所 (仮のシフト under it), not under 休憩; メモ・場所 kept", s);
  // 2. メモ changed and saved: kept on the shift, 場所 as it was
  await p.fill("#reShiftMemo", "例のメモ2"); await p.click("#recSave"); await p.waitForTimeout(700);
  let a = (await shiftsOf(p)).find((x) => x.id === "a");
  ok(a.memo === "例のメモ2" && a.place === "例の場所A" && a.start === "17:00" && a.end === "22:00", "2. メモ saved (場所 and the times as they were)", a);
  await openShift(p);
  s = await look(p);
  ok(under(s) && s.memoV === "例のメモ2", "2. opened again: メモ under 場所, the new memo in it", s);
  await p.click("#sheetCancel"); await p.waitForTimeout(600);
  // 3. この日に勤務を入れる (シフトを追加): the same order; its メモ saved with the new shift
  await pick(p, FREE);
  await p.locator("#bt6Cal .bt6-cal-day > button", { hasText: "この日に勤務を入れる" }).click(); await p.waitForTimeout(700);
  s = await look(p);
  ok(under(s) && s.memoV === "", "3. この日に勤務を入れる: メモ under 場所 too (empty)", s);
  await p.fill("#reShiftMemo", "例のメモ3"); await p.click("#recSave"); await p.waitForTimeout(700);
  const n = (await shiftsOf(p)).find((x) => x.date === FREE);
  ok(n && n.memo === "例のメモ3", "3. the new shift saved with its メモ", n);
  // 4. 320 wide and dark: the same, nothing out sideways
  p = await open(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(p);
  await openShift(p);
  s = await look(p);
  ok(under(s), "4. 320 wide and dark: メモ under 場所, nothing out sideways", s);
  for (const x of all) ok(!x.errs.length && !x.real.length, "no page errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + (e.stack || e)); process.exit(1); });
