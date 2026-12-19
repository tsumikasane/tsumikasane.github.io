// バイト 勤務を編集 (the user's call, 2026-12-18: 「勤務を編集の「実際 任意」の項目を削除して」): the 「実際 任意」 row (実際の始まり〜
// 実際の終わり) is gone from the sheet, and from この日に勤務を入れる (シフトを追加) too. Kept: 予定 始まり〜終わり on one line,
// changed and saved; a shift with 実際 put in before, saved as it is, keeps its times worked, its plan and its pay (its day's mark in 勤務カレンダー: taken out at the user's call, 2026-12-19, 「84、85をお願い」).
// 320 wide and dark: nothing out sideways. No errors; the real notification server never asked. The shifts and the job are made up
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const at = (s) => new Date(s + "+09:00");
const T = Date.parse("2026-12-01T09:00:00+09:00");
const shiftsOf = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "shifts") || "[]"), P);
const DATA = {
  shifts: [{ id: "a", date: "2026-12-12", start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T },
    { id: "w", date: "2026-12-05", start: "17:00", end: "22:30", rest: 0, jobId: "j1", plan: { start: "17:00", end: "22:00" }, createdAt: T + 1 }],
  settings: [{ id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, fare: 0, night: true, cutoff: 0, payday: 25 }], updatedAt: T }],
};
async function open(b, o = {}) {
  const p = await phone(b, at("2026-12-12T23:00:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(900);
  return p;
}
const pick = async (p, d) => { if ((await p.getAttribute(`#bt6Cal button[data-day="${d}"]`, "aria-pressed")) !== "true") { await p.click(`#bt6Cal button[data-day="${d}"]`); await p.waitForTimeout(300); } };
const openShift = async (p, id, d) => { await pick(p, d); await p.click(`#bt6Cal [data-edit="${id}"]`); await p.waitForTimeout(600); };
const save = async (p) => { await p.click("#recSave"); await p.waitForTimeout(700); };
// the sheet: its labels, 実際 anywhere in its text, the 実際 boxes, 予定's values and whether they sit on one line inside it, anything out sideways
const look = (p) => p.evaluate(() => {
  const f = document.getElementById("recForm"), fr = f.getBoundingClientRect(), r = (id) => document.getElementById(id)?.getBoundingClientRect();
  const a = r("reStart"), e = r("reEnd");
  return { labels: [...f.querySelectorAll(".flabel")].map((l) => l.textContent.replace(/\s+/g, " ").trim()),
    word: /実際/.test(f.innerText), boxes: ["reActStart", "reActEnd"].filter((id) => document.getElementById(id)).length,
    ps: document.getElementById("reStart")?.value, pe: document.getElementById("reEnd")?.value,
    line: !!a && !!e && Math.abs(a.top - e.top) < 2 && a.right < e.left && a.left >= fr.left && e.right <= fr.right + 0.5,
    side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
});
const gone = (s) => !s.labels.some((l) => l.startsWith("実際")) && !s.word && s.boxes === 0 && s.labels.includes("予定") && s.line && s.side <= 0;
const cell = (p, d) => p.evaluate((d) => { const c = document.querySelector(`#bt6Cal button[data-day="${d}"]`); return { off: c.classList.contains("off"), label: c.getAttribute("aria-label") }; }, d);
const dayRow = (p, id) => p.evaluate((id) => document.querySelector(`#bt6Cal li:has([data-edit="${id}"])`)?.innerText.replace(/\s+/g, " ").trim() || "", id);
(async () => {
  const b = await chromium.launch();
  // 1. 勤務を編集: no 実際 row (no label, no word, no boxes); 予定 17:00〜22:00 on one line
  let p = await open(b);
  await openShift(p, "a", "2026-12-12");
  let s = await look(p);
  ok(gone(s) && s.ps === "17:00" && s.pe === "22:00", "1. 勤務を編集: no 「実際 任意」 row; 予定 17:00〜22:00 on one line", s);
  // 2. 予定 changed to 18:00〜22:00 and saved: the times follow it, no plan kept beside them
  await p.fill("#reStart", "18:00"); await save(p);
  let a = (await shiftsOf(p)).find((x) => x.id === "a");
  ok(a.start === "18:00" && a.end === "22:00" && !a.plan, "2. 予定 18:00〜22:00 saved: 18:00〜22:00, no plan", a);
  // 3. one with 実際 put in before (17:00〜22:30, 予定 17:00〜22:00): no 実際 row; saved as it is, all kept
  await openShift(p, "w", "2026-12-05");
  s = await look(p);
  ok(gone(s) && s.ps === "17:00" && s.pe === "22:00", "3. 実際 put in before: no 実際 row; 予定 17:00〜22:00", s);
  await save(p);
  const w = (await shiftsOf(p)).find((x) => x.id === "w"), c = await cell(p, "2026-12-05"), row = await dayRow(p, "w");
  ok(w.start === "17:00" && w.end === "22:30" && w.plan?.start === "17:00" && w.plan?.end === "22:00" && !w.changes, "3. saved as it is: 17:00〜22:30 worked, 予定 17:00〜22:00, no 変更", w);
  ok(!c.off && !/予定とちがう/.test(c.label || "") && row.startsWith("17:00〜22:30") && row.includes("5,625 円"), "3. its day not marked (taken out 2026-12-19), 5,625 円 by the time worked", { c, row });
  // 4. この日に勤務を入れる (12/10): no 実際 row; 10:00〜14:00 saved as is
  await pick(p, "2026-12-10");
  await p.locator("#bt6Cal .bt6-cal-day button", { hasText: "この日に勤務を入れる" }).click(); await p.waitForTimeout(600);
  s = await look(p);
  ok(gone(s), "4. この日に勤務を入れる: no 「実際 任意」 row", s);
  await p.fill("#reStart", "10:00"); await p.fill("#reEnd", "14:00"); await save(p);
  const n = (await shiftsOf(p)).find((x) => x.date === "2026-12-10");
  ok(n && n.start === "10:00" && n.end === "14:00" && !n.plan && !n.changes && !(await cell(p, "2026-12-10")).off, "4. saved: 10:00〜14:00, no plan, no mark", n);
  ok(p.errs.length === 0 && p.real.length === 0, "4. no errors, the real server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 5. 320 wide and dark: the same, nothing out sideways
  p = await open(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await openShift(p, "w", "2026-12-05");
  s = await look(p);
  ok(gone(s) && s.ps === "17:00" && s.pe === "22:00", "5. 320 dark: no 実際 row, 予定 on one line, nothing out sideways", s);
  ok(p.errs.length === 0 && p.real.length === 0, "5. no errors, the real server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
