// カレンダー (the user's call, 2026-12-04, asked twice): 電話番号 taken out, the whole of it — in 新しい予定 and the plan
// opened, its field over 持ち物・準備 (「電話番号」); what it made: 「電話をかける（…）」 at the top of the plan opened (a
// tel: link); 「電話」 and 「電話をかける」 in カレンダーでできること's 「場所・電話・締め切り」 (tools/REMOVED.md). None of it in
// the forms: 締め切り right under 支度の時間 and 持ち物・準備 under it, as far apart as the rows are; a new plan saved without
// one. The plan with one from before (面接, 03-1234-5678): no 電話をかける at its top (写真 first), no tel: link nor its number
// anywhere in it; a change saved from the form keeping it (the data as it was); 複製 and 前と同じにする making new plans
// without it. カレンダーでできること: 「場所・締め切り」 (「地図や経路を開く、申込や支払いの締め切り。」), nothing found by
// 「電話」. The other plans as they were; 320 wide, no sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-04";
const EVENTS = [
  { id: "e1", title: "面接", date: "2026-12-08", time: "14:00", endTime: "15:00", place: "本社", tel: "03-1234-5678", memo: "履歴書を持っていく", createdAt: 1 },
  { id: "e2", title: "歯医者", date: today, time: "17:00", endTime: "17:30", place: "駅前クリニック", tel: "06-9999-0000", createdAt: 2 },
  { id: "e3", title: "ゼミ", date: today, time: "11:00", endTime: "12:00", createdAt: 3 },
];
const ROW = ["予定を入れる", "場所・締め切り", "地図や経路を開く、申込や支払いの締め切り。"];
const TEL = /電話|03-1234-5678|06-9999-0000/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const ev = async (p, id) => (await ls(p, "events")).find((e) => e.id === id);
const wait = (p, ms) => p.waitForTimeout(ms);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const setVal = (p, id, v) => p.evaluate(({ id, v }) => { const t = document.getElementById(id); t.value = v; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); }, { id, v });
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
// a form (plan / ed): the rows shown from 支度の時間's label on, with the room above each, and the room between 帰る時刻's
// field and 支度の時間's (the rows' room there); anything of a phone number in it (its field, a tel field, a label, a
// placeholder or words naming it)
const form = (p, f) => p.evaluate((f) => {
  const place = document.getElementById(f + "Place")?.closest(".cal3-place"), box = place?.parentElement, sheet = document.getElementById("daySheet");
  const shown = (x) => x.getClientRects().length > 0, kids = box ? [...box.children].filter(shown) : [];
  const what = (x) => (x.matches("label") ? "label:" + x.getAttribute("for") : x.id || [...x.querySelectorAll("input, select")].map((y) => y.id).join(","));
  const i = kids.findIndex((x) => what(x) === "label:" + f + "Prep");
  const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  const home = document.getElementById(f + "Home")?.closest(".ffield"), prep = document.getElementById(f + "Prep")?.closest(".ffield");
  const fields = box ? [...box.querySelectorAll("input, select, textarea")] : [];
  return { rows: i < 0 ? [] : kids.slice(i, i + 4).map((x, k, a) => ({ what: what(x), gap: k ? gapOf(a[k - 1], x) : null })),
    room: home && prep ? gapOf(home, prep) : null,
    tel: !!document.getElementById(f + "Tel") || fields.some((x) => x.type === "tel" || /電話/.test((x.placeholder || "") + (x.getAttribute("aria-label") || "")))
      || (box ? /電話/.test(box.innerText) : false),
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
}, f);
// the rows as they should be: 支度の時間 (its label and field), then 締め切り, then 持ち物・準備, as far apart as the rows are
// (and, with the labels beside the fields, as 帰る時刻's field and 支度の時間's are; 320 wide, the labels over them)
const rowsOk = (f, x, side = true) => JSON.stringify(f.rows.map((r) => r.what)) === JSON.stringify(["label:" + x + "Prep", x + "Prep", x + "DueKind," + x + "DueDay", x + "Checks"])
  && f.rows[2].gap > 0 && f.rows[2].gap === f.rows[3].gap && (!side || f.rows[2].gap === f.room);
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
const openDay = async (p, md) => { await p.click(`#calGrid .cal-day[aria-label^="${md}"]`); await wait(p, 800); };
const openPlan = async (p, md, title) => { await openDay(p, md); await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await wait(p, 800); };
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1–3. 新しい予定: no phone number; 締め切り right under 支度の時間, 持ち物・準備 under it; saved without one
  await p.click("#calAdd"); await wait(p, 800);
  let f = await form(p, "plan");
  ok(!f.tel, "1. 新しい予定: no phone number (no field, no 電話番号)", f);
  ok(rowsOk(f, "plan"), "2. 新しい予定: 締め切り right under 支度の時間 and 持ち物・準備 under it, as far apart as the rows are", f);
  await p.fill("#planTitle", "説明会"); await setVal(p, "planDate", "2026-12-15"); await wait(p, 200);
  await p.fill("#planPlace", "ホール"); await p.dispatchEvent("#planPlace", "change"); await wait(p, 200);
  await p.click("#planSave"); await wait(p, 900);
  const made = (await ls(p, "events")).find((e) => e.title === "説明会");
  ok(made && made.date === "2026-12-15" && made.place === "ホール" && !("tel" in made), "3. saved: its place, no phone number", made);
  await closeSheet(p);

  // 4–5. 面接 (with 03-1234-5678 from before) opened: no 電話をかける at its top (写真 first), no tel: link nor its number;
  // its form without the field, 締め切り right under 支度の時間
  await openPlan(p, "12月8日", "面接");
  const top = await p.evaluate(() => [...document.querySelectorAll("#daySheet .card")].filter((x) => x.getClientRects().length)[0]?.className);
  const sheet = await txt(p, "#daySheet");
  const links = await p.evaluate(() => [...document.querySelectorAll('#daySheet a[href^="tel:"], #daySheet .cal11-quick, #daySheet [data-k="tel"]')].map((x) => x.outerHTML.slice(0, 80)));
  ok(top === "card pad cal13-ph" && !links.length && !TEL.test(sheet), "4. 面接 opened: no 電話をかける（03-1234-5678） (写真 at its top), no tel: link, no number", { top, links, sheet: sheet.match(/.{0,20}(電話|03-1234).{0,20}/)?.[0] });
  f = await form(p, "ed");
  ok(!f.tel && rowsOk(f, "ed"), "5. its form: no phone number; 締め切り right under 支度の時間, 持ち物・準備 under it", f);

  // 6. a change saved from the form: its phone number kept as it was
  await p.fill("#edPlace", "本社 3階"); await p.click("#sheetSave"); await wait(p, 900);
  const e1 = await ev(p, "e1");
  ok(e1 && e1.place === "本社 3階" && e1.tel === "03-1234-5678" && e1.memo === "履歴書を持っていく" && e1.time === "14:00", "6. saved from the form: its phone number kept as it was", e1);
  await closeSheet(p);

  // 7. 複製 (面接): 新しい予定 with its name and place, no phone number; saved without it
  await openPlan(p, "12月8日", "面接");
  await p.click("#edCopy"); await wait(p, 800);
  f = await form(p, "plan");
  ok((await p.inputValue("#planTitle")) === "面接" && (await p.inputValue("#planPlace")) === "本社 3階" && !f.tel, "7. 複製: 新しい予定 with its name and place, no phone number", f);
  await p.click("#planSave"); await wait(p, 900);
  const copy = (await ls(p, "events")).find((e) => e.title === "面接" && e.id !== "e1");
  ok(copy && copy.place === "本社 3階" && !("tel" in copy), "7a. the copy saved: no phone number", copy);
  await closeSheet(p);

  // 8. 前と同じにする (歯医者): 新しい予定 filled from it (its time and place), saved without its phone number
  await p.click("#calAdd"); await wait(p, 800);
  await p.fill("#planTitle", "歯医者"); await wait(p, 400);
  await p.click("#planSame .cal6-same-btn"); await wait(p, 400);
  await setVal(p, "planDate", "2026-12-18"); await wait(p, 200);
  f = await form(p, "plan");
  ok((await p.inputValue("#planTime")) === "17:00" && (await p.inputValue("#planPlace")) === "駅前クリニック" && !f.tel, "8. 前と同じにする: its time and place filled in, no phone number", f);
  await p.click("#planSave"); await wait(p, 900);
  const again = (await ls(p, "events")).find((e) => e.title === "歯医者" && e.id !== "e2");
  ok(again && again.date === "2026-12-18" && again.place === "駅前クリニック" && !("tel" in again), "8a. saved: no phone number", again);
  await closeSheet(p);

  // 9–10. カレンダーでできること: 「場所・締め切り」, no 電話 in it; nothing found by 「電話」, the row by 「締め切り」
  await p.click("#calSettings"); await wait(p, 900);
  await p.evaluate(() => document.getElementById("cal18Help").scrollIntoView()); await wait(p, 200);
  await p.click("#cal18HelpOpen"); await wait(p, 400);
  const rows = await help(p);
  ok(rows.some((r) => JSON.stringify(r) === JSON.stringify(ROW)) && !rows.some((r) => /電話/.test(r[1] + r[2])),
    "9. カレンダーでできること: 「場所・締め切り」 「地図や経路を開く、申込や支払いの締め切り。」, no 電話 in it", rows.filter((r) => /場所|電話/.test(r[1] + r[2])));
  await p.fill("#cal18HelpFind", "電話"); await wait(p, 300);
  const none = await txt(p, "#cal18HelpList");
  await p.fill("#cal18HelpFind", "締め切り"); await wait(p, 300);
  const dues = (await help(p)).map((r) => r[1]);
  ok(none.includes("に合うものはありません") && dues.includes(ROW[1]), "10. 「電話」: nothing found; 「締め切り」: 場所・締め切り", { none, dues });
  await closeSheet(p);

  // 11. the other plans as they were (歯医者's phone number too)
  const evs = await ls(p, "events");
  ok(["e2", "e3"].every((id, k) => JSON.stringify(evs.find((e) => e.id === id)) === JSON.stringify(EVENTS[k + 1])), "11. 歯医者 and ゼミ as they were (歯医者's phone number too)", evs.filter((e) => ["e2", "e3"].includes(e.id)));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 12. 320 wide: 新しい予定 and the plan opened, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await q.click("#calAdd"); await wait(q, 800);
  await q.evaluate(() => document.getElementById("planDueKind").scrollIntoView({ block: "center" })); await wait(q, 200);
  const nf = await form(q, "plan");
  await closeSheet(q);
  await openPlan(q, "12月8日", "面接");
  const ef = await form(q, "ed");
  ok(!nf.wide && !ef.wide && !nf.tel && !ef.tel && rowsOk(nf, "plan", false) && rowsOk(ef, "ed", false), "12. 320 wide: no sideways scroll, no phone number, 締め切り under 支度の時間", { nf, ef });
  ok(!q.errs.length && !q.real.length, "320 wide: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
