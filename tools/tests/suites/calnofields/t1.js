// カレンダー：予定の編集の欄 (the user's calls, 2026-12-07: 「カレンダーの予定の編集の「通知アラーム」の名前を「通知」に修正して」;
// 「カレンダーの予定の編集の「帰る時刻」「支度の時間」「締め切り」を入力する機能を削除して」; 「カレンダーの予定の編集の「持ち物・
// 準備 / 持ち物・準備を追加 / このリストをセットにする / 保存 / いまの持ち物・準備のリストを、名前をつけて保存します（同じ名前は
// 上書き）。」機能を削除して」, tools/REMOVED.md). Both forms (新しい予定 and the plan opened): the row 「通知」, its page 「通知」
// at its top; no 帰る時刻, 支度の時間, 締め切り, 持ち物・準備 (nor 持ち物・準備を追加, このリストをセットにする, 保存 and its
// words), メモ right under 場所; a new plan saved with none of them. A plan with them from before (支度 30 分, 帰る 16:30, 支払い
// の締め切り, a list): none shown (at its top, in its form, in the day's list), a change saved from the form keeping them as
// they were; a repeat's list for this turn gone, what was checked kept; 持ち物のセット kept in the settings. Among the notices
// to come: no そろそろ支度, そろそろ帰る時間, 締め切り (the plan's 通知 there); 前の晩's words none (taken out, 2026-12-09). カレンダーで
// できること: 「通知」, nothing found by 支度, 帰る, 締め切り, 持ち物. つみあげる: no きょうの準備 from a list alone; あしたの準備
// without 持ち物. 320 wide, no sideways scroll; no errors; the real notification server never asked
// (カレンダーでできること: taken out at the user's call, 2026-12-09, tools/REMOVED.md, calnohelp: where this looked into it,
// it now finds none of it in the gear)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { toTile } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
// what this device sends the notification server (the test's own) with its notifications on: its alarms (listed in the
// gear's これから届く予定のお知らせ till that was taken out at the user's call, 2026-12-10, calnoupcoming); its
// notifications put on for it and off again after
const upload = async (p) => {
  const n = p.put.length;
  await p.evaluate((P) => { localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })); document.dispatchEvent(new Event("visibilitychange")); }, P);
  for (let i = 0; i < 50 && !p.put.slice(n).some((x) => x.path === "/d/dev1"); i++) await p.waitForTimeout(200);
  await p.waitForTimeout(300); await p.evaluate((P) => localStorage.removeItem(P + "push"), P);
  const last = p.put.slice(n).filter((x) => x.path === "/d/dev1").pop();
  return last ? JSON.parse(last.body).alarms || [] : null;
};
const said = (xs) => (xs || []).map((a) => `${a.title} ${a.body || ""}`).join(" / ");
const today = "2026-12-07", TMR = "2026-12-08";
const EVENTS = [
  { id: "e1", title: "面接", date: TMR, time: "14:00", endTime: "15:00", place: "本社", prep: 30, home: "16:30", due18: { k: "pay", d: TMR },
    checks: [{ id: "c1", text: "履歴書" }, { id: "c2", text: "印鑑", done: true }], alarms: [60], createdAt: 1 },
  { id: "e2", title: "英会話", date: "2026-11-30", time: "18:00", endTime: "19:00", repeat: "weekly", prep: 15, checks: [{ id: "k1", text: "テキスト" }],
    checked: { "2026-11-30": ["k1"] }, createdAt: 2 },
];
const CAL = { id: "calendar", checkSets: [{ id: "s1", name: "旅行", items: ["充電器", "歯ブラシ"] }], updatedAt: 1 };
const IDS = ["Prep", "PrepFoot", "Home", "HomeFoot", "DueKind", "DueDay", "Checks", "ChecksBox", "Sets", "SetName"];
const GONE = ["帰る時刻", "支度", "締め切り", "持ち物", "このリストをセットにする", "名前をつけて保存", "同じ名前は上書き"];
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
const openDay = async (p, md) => { await p.click(`#calGrid .cal-day[aria-label^="${md}"]`); await wait(p, 800); };
const openPlan = async (p, md, title) => { await openDay(p, md); await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await wait(p, 800); };
// a form (plan / ed): its 通知 row's name; 通知アラーム, the fields taken out and their words anywhere in the sheet; from its
// 場所 down, the row under it, what is in it and the room above it (and above 場所); sideways scroll
const form = (p, f) => p.evaluate(({ f, IDS, GONE }) => {
  // (場所 itself: its row, with 地図 and 経路 beside it, taken out at the user's call, 2026-12-09)
  const top = document.getElementById(f + "Place"), box = top?.parentElement, sheet = document.getElementById("daySheet");
  const shown = (x) => x.getClientRects().length > 0, kids = box ? [...box.children].filter(shown) : [], i = kids.indexOf(top);
  const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom), text = sheet.innerText;
  return { label: document.getElementById(f + "AlarmLabel")?.textContent ?? null, old: text.includes("通知アラーム"),
    els: IDS.map((x) => f + x).filter((id) => document.getElementById(id)), said: GONE.filter((w) => text.includes(w)),
    rows: i < 0 ? [] : kids.slice(i, i + 2).map((x, k, a) => ({ what: x.id || [...x.querySelectorAll("input, select, textarea, button")].map((y) => y.id).filter(Boolean).join(","), gap: k ? gapOf(a[k - 1], x) : null })),
    room: i > 0 ? gapOf(kids[i - 1], top) : null,
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
}, { f, IDS, GONE });
const bare = (f) => f.label === "通知" && !f.old && !f.els.length && !f.said.length;
const rowsOk = (f, x) => JSON.stringify(f.rows.map((r) => r.what)) === JSON.stringify([x + "Place", x + "MemoBtn"]) && f.rows[1].gap > 0 && f.rows[1].gap === f.room;
const head = (p) => p.evaluate(() => document.getElementById("sheetTitle").textContent);
async function device(b, hm = "10:00", hash = "calendar", o = {}) {
  const p = await phone(b, at(hm, today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  p.put = []; await p.context().route("https://push.example.test/**", (r) => { const q = r.request(); if (q.method() === "PUT") p.put.push({ path: new URL(q.url()).pathname, body: q.postData() }); return r.fulfill({ status: 404, contentType: "application/json", body: "{}" }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, settings: [CAL] }, hash); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1–2. 新しい予定: 「通知」 (no 通知アラーム); none of 帰る時刻, 支度の時間, 締め切り, 持ち物・準備; メモ right under 場所
  await p.click("#calAdd"); await wait(p, 800);
  let f = await form(p, "plan");
  ok(bare(f), "1. 新しい予定: 「通知」 (no 通知アラーム); no 帰る時刻, 支度の時間, 締め切り, 持ち物・準備 (nor このリストをセットにする, 保存, its words)", f);
  ok(rowsOk(f, "plan"), "2. 新しい予定: メモ right under 場所, as far from it as 場所 from the row over it", f);

  // 3. its 通知 pressed: the page of the choices, 「通知」 at its top; back to the form
  await p.click("#planAlarmBtn"); await wait(p, 600);
  const pg = { head: await head(p), n: await p.locator("#alarmList button[data-min]").count() };
  ok(pg.head === "通知" && pg.n > 0, "3. 通知 pressed: its page, 「通知」 at its top", pg);
  await p.click("#sheetCancel"); await wait(p, 500);
  ok(await p.isVisible("#planTitle"), "3. back to the form");

  // 4. saved: none of them put in
  await p.fill("#planTitle", "説明会"); await setVal(p, "planDate", "2026-12-10"); await wait(p, 200);
  await p.click("#planSave"); await wait(p, 900);
  const made = (await ls(p, "events")).find((e) => e.title === "説明会");
  ok(made && made.date === "2026-12-10" && !["prep", "home", "due18", "checks", "checked"].some((k) => k in made), "4. saved: no 帰る時刻, 支度, 締め切り nor 持ち物・準備 put in", made);
  await closeSheet(p);

  // 5–6. 面接 (tomorrow, with them from before): none of it at its top or in its form; 「通知」 there and at its page's top
  await openPlan(p, "12月8日", "面接");
  f = await form(p, "ed");
  const top = await p.evaluate(() => ({ due: !!document.querySelector("#daySheet .cal18-due-card"), list: !!document.querySelector("#daySheet .cal-checks-head, #daySheet [data-k^='chk-']") }));
  ok(bare(f) && rowsOk(f, "ed") && !top.due && !top.list, "5. 面接 opened: 「通知」; no 締め切り at its top, no 持ち物・準備 to check off, none of them in its form; メモ right under 場所", { f, top });
  await p.click("#edAlarmBtn"); await wait(p, 600);
  ok((await head(p)) === "通知", "6. its 通知 pressed: 「通知」 at its page's top", await head(p));
  await p.click("#sheetCancel"); await wait(p, 500);

  // 7. a change saved from the form (場所): what it had of them kept as it was
  await p.fill("#edPlace", "本社 3階"); await p.click("#sheetSave"); await wait(p, 900);
  const e1 = (await ls(p, "events")).find((e) => e.id === "e1");
  ok(e1 && e1.place === "本社 3階" && ["prep", "home", "due18", "checks", "alarms"].every((k) => JSON.stringify(e1[k]) === JSON.stringify(EVENTS[0][k])),
    "7. a change saved from the form: its 支度, 帰る時刻, 締め切り, 持ち物・準備 and 通知 kept as they were", e1);
  await closeSheet(p);

  // 8. 12月8日's list (the day of its 締め切り too): 面接, no 支度, no 「16:30 に帰る」, no 持ち物・準備 1/2, nothing due over it
  await openDay(p, "12月8日");
  const day = await p.evaluate(() => ({ text: document.getElementById("calDayList")?.innerText || "", due: !!document.getElementById("cal18DueDay") }));
  ok(day.text.includes("面接") && !/支度|帰る|持ち物|締め切り/.test(day.text) && !day.due, "8. 12月8日's list: 面接; no 支度, 帰る, 持ち物・準備, 締め切り", day);
  await closeSheet(p);

  // 9. 英会話 (a repeat, today), its list from before: none for this turn; the plan as it was (what was checked too)
  await openPlan(p, "12月7日", "英会話");
  const en = await p.evaluate(() => ({ list: !!document.querySelector("#daySheet .cal-checks-head, #daySheet [data-k^='chk-']"), text: document.getElementById("daySheet").innerText }));
  ok(!en.list && !/持ち物|支度/.test(en.text), "9. 英会話 (a repeat) opened: no 持ち物・準備 for this turn, no 支度", en.text.slice(0, 300));
  await closeSheet(p);
  const e2 = (await ls(p, "events")).find((e) => e.id === "e2");
  ok(JSON.stringify(e2) === JSON.stringify(EVENTS[1]), "9. 英会話 as it was (its list and what was checked)", e2);

  // 10. the gear: the notices to come (面接's 通知; no そろそろ支度, そろそろ帰る時間 nor 締め切り); 前の晩's words none (taken out, 2026-12-09);
  // 持ち物のセット (旅行) kept in the settings
  await p.click("#calSettings"); await wait(p, 900);
  const g = await p.evaluate(() => ({ eve: document.getElementById("calEveFoot")?.textContent || "" })), xs = await upload(p), up = said(xs);
  ok(!!xs && up.includes("面接") && !/支度|帰る|締め切り/.test(up), "10. sent to the notification server (これから届く予定のお知らせ, where it was listed, taken out 2026-12-10): 面接's 通知; no そろそろ支度, そろそろ帰る時間 nor 締め切り", up);
  ok(g.eve === "", "10. 前の晩's words: none (taken out, 2026-12-09), so no 持ち物 either", g.eve);
  const sets = (await ls(p, "settings")).find((x) => x.id === "calendar")?.checkSets;
  ok(JSON.stringify(sets) === JSON.stringify(CAL.checkSets), "10. 持ち物のセット kept in the settings (旅行)", sets);

  // 11. カレンダーでできること: 「通知」 (no 通知アラーム); nothing found by 支度, 帰る, 締め切り, 持ち物
  ok(await p.evaluate(() => !document.getElementById("cal18Help") && !/できること/.test(document.getElementById("daySheet").innerText)), "11. カレンダーでできること: taken out (2026-12-09), none of it in the gear");
  await closeSheet(p);

  // 12. つみあげる at 9:00 (英会話's list today not checked off; no shift, no weather): no きょうの準備
  const m = await device(b, "09:00", "home");
  ok((await toTile(m, "prep")) === null, "12. つみあげる at 9:00: no きょうの準備 (持ち物・準備 taken out, nothing else for it)", await txt(m, '[data-tile="prep"]'));

  // 13. あしたの準備 (つみあげる, 21:00): 面接 among あしたの予定; no 持ち物 (nor 支度, 帰る, 締め切り) on it
  const n = await device(b, "21:00", "home");
  await n.locator('.tile[data-tile="tomorrow"] .tile-head').click(); await wait(n, 900);
  const tp = await n.evaluate(() => ({ head: document.getElementById("sheetTitle")?.textContent, plans: [...document.querySelectorAll("#tpPlans li")].map((x) => x.textContent.replace(/\s+/g, " ").trim()),
    text: document.getElementById("calPanelBody")?.innerText || "" }));
  ok(tp.head === "あしたの準備" && tp.plans.some((x) => x.includes("面接")) && !/持ち物|支度|帰る|締め切り/.test(tp.text), "13. あしたの準備: 面接 among あしたの予定; no 持ち物・準備 (nor 支度, 帰る, 締め切り)", tp);

  // 14. 320 wide: 新しい予定 and 面接 opened as at 1, 2 and 5; no sideways scroll
  const w = await device(b, "10:00", "calendar", { viewport: { width: 320, height: 700 } });
  await w.click("#calAdd"); await wait(w, 800);
  const fw = await form(w, "plan");
  await closeSheet(w);
  await openPlan(w, "12月8日", "面接");
  const ew = await form(w, "ed");
  ok(bare(fw) && bare(ew) && rowsOk(fw, "plan") && rowsOk(ew, "ed") && !fw.wide && !ew.wide, "14. 320 wide: 「通知」, none of them, メモ right under 場所; no sideways scroll", { fw, ew });
  await closeSheet(w);

  // 15. no errors; the real notification server never asked
  const all = [p, m, n, w];
  ok(all.every((x) => !x.errs.length && !x.real.length), "15. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
