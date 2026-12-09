// カレンダー (the user's call, 2026-12-03, asked twice): a plan's 予約番号 taken out, the whole of it — the field to put it
// in (新しい予定 and the plan opened, under the phone number), 「予約番号 … コピー」 at the top of the plan opened, and
// 「予約番号：…」 in 文字で送る (tools/REMOVED.md). None of it in the forms: 締め切り right under the phone number, as far
// from it as the rows are from each other there; a new plan saved with its phone number and 締め切り, no 予約番号. A plan
// with a 予約番号 from before: none of it shown (電話をかける, then 写真, at its top), 文字で送る without it and the rest
// there; a change saved from the form keeping its 予約番号 (the data as it was); 複製 opening 新しい予定 without it.
// カレンダーでできること: 「場所・電話・締め切り」 (予約番号 and 予約番号をコピー out of it; URL too, taken out 2026-12-03),
// nothing found by 「予約番号」.
// (電話番号 taken out too, at the user's call, 2026-12-04, calnotel: 締め切り right under 支度の時間 now; a new plan saved with
// its 締め切り alone; 写真 at the top of 面接, no 電話をかける; 複製 without a phone number; the row 「場所・締め切り」)
// (支度, 締め切り, 持ち物・準備, 写真 and the plan's own 文字で送る and 複製 taken out too, at the user's call, 2026-12-07,
// calnofields, calnoedcards: メモ right under 場所 now; a new plan saved with neither 締め切り nor 予約番号; no 写真 at the
// top of 面接; 文字で送る and 複製 from the long press; カレンダーでできること's row 「場所」, nothing found by 「締め切り」)
// The other plan as it was; 320 wide, no sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03";
const EVENTS = [
  { id: "e1", title: "ゼミ", date: today, time: "10:00", endTime: "11:30", place: "研究棟", createdAt: 1 },
  { id: "e2", title: "面接", date: "2026-12-08", time: "14:00", endTime: "15:00", place: "本社", tel: "03-1234-5678", resv: "AB-1234", memo: "履歴書を持っていく", createdAt: 2 },
];
// (「場所」 「地図や経路を開く。」: taken out with 場所's 地図 and 経路 at the user's call, 2026-12-09. URL: taken out,
// 2026-12-03; 電話, 電話をかける: with the phone number, 2026-12-04; 締め切り: 2026-12-07)
const putOk = (rows) => rows.some((r) => r[0] === "予定を入れる") && !rows.some((r) => r[0] === "予定を入れる" && r[1] === "場所");
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const setVal = (p, id, v) => p.evaluate(({ id, v }) => { const t = document.getElementById(id); t.value = v; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); }, { id, v });
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
// a form (plan / ed) from its 場所 down (from its 支度の時間 till that was taken out, 2026-12-07; from its 費用 till 2026-12-04;
// from its URL till 2026-12-03): the row under it, what is in it and the room above it (and above 場所); 予約番号 anywhere in it
const form = (p, f) => p.evaluate((f) => {
  // (場所 itself: its row, with 地図 and 経路 beside it, taken out at the user's call, 2026-12-09)
  const top = document.getElementById(f + "Place"), box = top?.parentElement, sheet = document.getElementById("daySheet");
  const shown = (x) => x.getClientRects().length > 0, kids = box ? [...box.children].filter(shown) : [], i = kids.indexOf(top);
  const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  const fields = box ? [...box.querySelectorAll("input, select, textarea")] : [];
  return { rows: i < 0 ? [] : kids.slice(i, i + 2).map((x, k, a) => ({ what: x.id || [...x.querySelectorAll("input, select, textarea, button")].map((y) => y.id).filter(Boolean).join(","), gap: k ? gapOf(a[k - 1], x) : null })),
    room: i > 0 ? gapOf(kids[i - 1], top) : null,
    resv: !!document.getElementById(f + "Resv") || fields.some((x) => /予約/.test((x.placeholder || "") + (x.getAttribute("aria-label") || "") + x.id)) || /予約番号/.test(sheet.innerText),
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
}, f);
const help = (p) => p.evaluate(() => [...document.querySelectorAll("#cal18HelpList section")].filter((s) => s.getClientRects().length).flatMap((s) =>
  [...s.querySelectorAll("dt")].filter((dt) => dt.getClientRects().length).map((dt) => [s.querySelector("h4")?.textContent, dt.textContent, dt.nextElementSibling?.matches("dd") ? dt.nextElementSibling.textContent : null])));
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS }, "calendar"); await wait(p, 900);
  return p;
}
const rowsOk = (f, x) => JSON.stringify(f.rows.map((r) => r.what)) === JSON.stringify([x + "Place", x + "MemoBtn"]) && f.rows[1].gap > 0 && f.rows[1].gap === f.room;
// the long press's menu on a plan in the day's list (the plan's own 文字で送る and 複製 taken out, 2026-12-07)
const hold = async (p, md, title, k) => {
  await p.click(`#calGrid .cal-day[aria-label^="${md}"]`); await wait(p, 800);
  await p.locator("#calDayList li[data-ev]", { hasText: title }).first().dispatchEvent("contextmenu"); await wait(p, 400);
  await p.click(`#cal16Menu [data-k="m-${k}"]`); await wait(p, 800);
};
const openPlan = async (p, md, title) => {
  await p.click(`#calGrid .cal-day[aria-label^="${md}"]`); await wait(p, 800);
  await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await wait(p, 800);
};
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1–3. 新しい予定: no 予約番号; メモ right under 場所 (締め切り under 支度の時間 till they were taken out, 2026-12-07);
  // saved without one
  await p.click("#calAdd"); await wait(p, 800);
  let f = await form(p, "plan");
  ok(!f.resv, "1. 新しい予定: no 予約番号 (no field, no word)", f);
  ok(rowsOk(f, "plan"), "2. 新しい予定: メモ right under 場所 (支度 and 締め切り taken out), as far from it as 場所 from the row over it", f);
  await p.fill("#planTitle", "コンサート"); await setVal(p, "planDate", "2026-12-20"); await wait(p, 200);
  await p.evaluate(() => document.getElementById("planPlace").scrollIntoView({ block: "center" })); await wait(p, 300);
  await p.screenshot({ path: out + "/calnoresv.png" });
  await p.click("#planSave"); await wait(p, 900);
  const made = (await ls(p, "events")).find((e) => e.title === "コンサート");
  ok(made && made.date === "2026-12-20" && !("tel" in made) && !("due18" in made) && !("resv" in made),
    "3. saved: no 予約番号 (nor a phone number nor 締め切り: taken out)", made);
  await closeSheet(p);

  // 4–6. 面接, with a 予約番号 from before: none of it shown; no 写真 at its top (taken out, 2026-12-07; 電話をかける over it
  // till that was taken out, 2026-12-04); the form as 新しい予定's
  await openPlan(p, "12月8日", "面接");
  const top = await p.evaluate(() => [...document.querySelectorAll("#daySheet .card")].filter((x) => x.getClientRects().length).slice(0, 2).map((x) => x.className));
  const shown = await txt(p, "#daySheet");
  ok(!(await p.$(".cal15-resv, [data-k='resv-copy']")) && !/予約番号|AB-1234/.test(shown), "4. the plan opened: no 予約番号, no コピー of it", shown);
  ok(!(await p.$("#daySheet .cal13-ph")) && !(await p.$("#daySheet .cal11-quick")), "5. at its top: no 写真 (taken out), no 電話をかける (taken out)", top);
  f = await form(p, "ed");
  ok(!f.resv && rowsOk(f, "ed") && !(await p.$("#edTel")), "6. its form: no 予約番号, メモ right under 場所 (no phone number, 支度 nor 締め切り: taken out)", f);
  await closeSheet(p);

  // 7. 文字で送る (the long press's): no 予約番号, the rest there
  await p.evaluate(() => { window.__shared = []; navigator.share = (d) => { window.__shared.push(d); return Promise.resolve(); }; });
  await hold(p, "12月8日", "面接", "share");
  const said = (await p.evaluate(() => window.__shared))[0]?.text || "";
  ok(said.startsWith("面接\n") && said.includes("\n場所：本社") && said.includes("履歴書を持っていく") && !/予約番号|AB-1234/.test(said), "7. 文字で送る (the long press): no 予約番号; name, place and memo there", said);

  // 8. a change saved from the form: its 予約番号 kept as it was
  await wait(p, 600); // (the click a long press ends in is let go for a moment)
  await p.locator("#calDayList .row-btn", { hasText: "面接" }).first().click(); await wait(p, 800);
  await p.fill("#edPlace", "本社 3階"); await p.click("#sheetSave"); await wait(p, 900);
  const e2 = (await ls(p, "events")).find((e) => e.id === "e2");
  ok(e2 && e2.place === "本社 3階" && e2.resv === "AB-1234" && e2.tel === "03-1234-5678" && e2.memo === "履歴書を持っていく", "8. saved from the form: its 予約番号 kept as it was", e2);
  await closeSheet(p);

  // 9. 複製 (the long press's): 新しい予定 opened from it, no 予約番号 in it
  await hold(p, "12月8日", "面接", "copy");
  f = await form(p, "plan");
  ok((await p.inputValue("#planTitle")) === "面接" && !(await p.$("#planTel")) && !f.resv, "9. 複製 (the long press): 新しい予定 with its name, no 予約番号 (nor a phone number: taken out)", f);
  await closeSheet(p);

  // 10–11. カレンダーでできること: 「場所」 (URL: taken out, 2026-12-03; 電話, 2026-12-04; 締め切り, 2026-12-07); nothing found
  // by 「予約番号」 nor 「締め切り」
  await p.click("#calSettings"); await wait(p, 900);
  await p.evaluate(() => document.getElementById("cal18Help").scrollIntoView()); await wait(p, 200);
  await p.click("#cal18HelpOpen"); await wait(p, 400);
  const rows = await help(p);
  ok(putOk(rows) && !rows.some((r) => /予約番号/.test(r[1] + r[2])),
    "10. カレンダーでできること: 予約番号 not in it (nor 「場所」, 2026-12-09)", rows.filter((r) => /場所|予約/.test(r[1] + r[2])));
  await p.fill("#cal18HelpFind", "予約番号"); await wait(p, 300);
  const none = await txt(p, "#cal18HelpList");
  await p.fill("#cal18HelpFind", "締め切り"); await wait(p, 300);
  const dues = await txt(p, "#cal18HelpList");
  ok(none.includes("に合うものはありません") && dues.includes("に合うものはありません"), "11. 「予約番号」, 「締め切り」: nothing found", { none, dues });
  await closeSheet(p);

  // 12. the other plan as it was
  const e1 = (await ls(p, "events")).find((e) => e.id === "e1");
  ok(JSON.stringify(e1) === JSON.stringify(EVENTS[0]), "12. ゼミ as it was", e1);
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 13. 320 wide: 新しい予定 and the plan opened, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await q.click("#calAdd"); await wait(q, 800);
  await q.locator("#planPlace").scrollIntoViewIfNeeded();
  const nf = await form(q, "plan");
  await closeSheet(q);
  await openPlan(q, "12月8日", "面接");
  const ef = await form(q, "ed");
  ok(!nf.wide && !ef.wide && !nf.resv && !ef.resv, "13. 320 wide: no sideways scroll, no 予約番号", { nf, ef });
  ok(!q.errs.length && !q.real.length, "320 wide: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
