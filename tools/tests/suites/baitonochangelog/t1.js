// バイト 勤務を編集 (the user's call, 2026-12-18: 「変更の記録 ○/○ に変更：前は ○/○（○） ○:○○〜○:○○」を表示する機能を削除して):
// a shift changed before opens with no 変更の記録 under its rows, 仮のシフト the last in the sheet's card with no room left under
// it (メモ moved under 場所, then 仮のシフト under メモ, at the user's calls, 2026-12-18; 場所 the last till then). Kept: a change of 予定 still kept on the shift (changes), shown nowhere, the sheet as before otherwise (予定・実際・
// 休憩・メモ・時給・交通費・場所). 320 wide and dark: nothing out sideways. No errors; the real notification server never
// asked. The shifts, the job and the times are made up
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const at = (s) => new Date(s + "+09:00");
const T = Date.parse("2026-12-01T09:00:00+09:00");
const DAY = "2026-12-12";
const shiftsOf = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "shifts") || "[]"), P);
const DATA = {
  shifts: [{ id: "a", date: DAY, start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T, changes: [{ at: Date.parse("2026-12-08T12:00:00+09:00"), date: "2026-12-10", start: "18:00", end: "21:00" }] }],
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
const openShift = async (p) => {
  if ((await p.getAttribute(`#bt6Cal button[data-day="${DAY}"]`, "aria-pressed")) !== "true") { await p.click(`#bt6Cal button[data-day="${DAY}"]`); await p.waitForTimeout(300); }
  await p.click('#bt6Cal [data-edit="a"]'); await p.waitForTimeout(600);
};
// the sheet: its words, its rows, what is last in it and the room under it, anything out sideways
const look = (p) => p.evaluate(() => {
  const f = document.getElementById("recForm"), kids = [...f.children].filter((k) => k.getBoundingClientRect().height > 0), last = kids[kids.length - 1];
  const all = document.body.innerText;
  return { shown: f.getBoundingClientRect().height > 0, changes: !!document.querySelector(".bt12-changes"),
    words: ["変更の記録", "に変更：前は", "変更あり"].filter((w) => all.includes(w)),
    labels: [...f.querySelectorAll(".flabel")].map((l) => l.textContent.replace(/\s+/g, " ").trim()),
    last: last ? last.id || last.querySelector("input,select,textarea")?.id || last.tagName + "." + last.className : null,
    room: last ? Math.round(f.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom) : null,
    out: [...f.querySelectorAll("*")].filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1); }).length,
    side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
});
const plain = (s) => s.shown && !s.changes && s.words.length === 0 && s.last === "reShiftTent" && s.room >= 0 && s.room <= 24 && s.out === 0 && s.side <= 0 &&
  // (「実際 任意」 was among them: its row was taken out at the user's call on 2026-12-18, tools/REMOVED.md; not there now)
  ["日付", "予定", "休憩", "時給 任意", "日給 任意", "交通費 任意"].every((l) => s.labels.includes(l)) && !s.labels.includes("実際 任意");
(async () => {
  const b = await chromium.launch();
  const all = [];
  // 1. a shift changed before: no 変更の記録 in its sheet, 仮のシフト the last, no room left under it
  let p = await open(b); all.push(p);
  await openShift(p);
  let s = await look(p);
  ok(plain(s), "1. 勤務を編集: no 変更の記録 (its words nowhere), the rows as before, 仮のシフト the last (under メモ, under 場所)", s);
  // 2. its 予定 changed: saved, the change still kept on the shift, the one before kept too
  await p.fill("#reStart", "18:00"); await p.click("#recSave"); await p.waitForTimeout(700);
  const a = (await shiftsOf(p)).find((x) => x.id === "a");
  ok(a.start === "18:00" && a.changes?.length === 2 && a.changes[0].date === "2026-12-10" && a.changes[1].start === "17:00" && a.changes[1].end === "22:00" && a.changes[1].date === DAY,
    "2. 予定 changed: saved, the change kept on the shift (2 now)", a);
  // 3. opened again: still none shown
  await openShift(p);
  s = await look(p);
  ok(plain(s), "3. opened again: no 変更の記録", s);
  // 4. 320 wide and dark: the same, nothing out sideways
  p = await open(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(p);
  await openShift(p);
  s = await look(p);
  ok(plain(s), "4. 320 wide and dark: no 変更の記録, nothing out sideways", s);
  for (const x of all) ok(!x.errs.length && !x.real.length, "no page errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + (e.stack || e)); process.exit(1); });
