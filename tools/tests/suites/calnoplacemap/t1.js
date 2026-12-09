// カレンダー (the user's call, 2026-12-09): 場所's 地図 and 経路 taken out (カレンダー その3 ⑩), the whole of it — beside 場所
// in 新しい予定 and the plan opened, 地図 (the place in the map app) and 経路 (the way there by train), and 「場所」
// 「地図や経路を開く。」 in カレンダーでできること (tools/REMOVED.md). 場所 itself kept, and what a plan has there. Neither form
// with them, a place typed or one from before: no ids, no links; 場所 as wide as メモ, メモ right under it, as far apart as the
// rows are; Tab from 場所 to メモ. The place saved as typed, new or changed. カレンダーでできること: 予定を入れる without 「場所」,
// nothing found by 「経路」, 地図でつなぐ by 「地図」. Kept, alike: 前の予定からの経路 (その14 ⑤) and the day's 地図でつなぐ (その16 ④).
// The other plans as they were; dark; 320 wide, no sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-09";
const EVENTS = [
  { id: "e1", title: "面接", date: "2026-12-15", time: "14:00", endTime: "15:00", place: "駅前の銀行", memo: "書類を持っていく", createdAt: 1 },
  { id: "e2", title: "歯医者", date: "2026-12-11", time: "10:00", endTime: "11:00", place: "駅前クリニック", createdAt: 2 },
  { id: "e3", title: "夕食", date: "2026-12-11", time: "19:00", endTime: "21:00", place: "レストラン", createdAt: 3 },
];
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
// a form (plan / ed) at its 場所: anything of 地図 and 経路 (their ids, the old row, a link beside 場所 or named so in the
// sheet), the row after it and the room above and under it, its sides and メモ's, its value; a sideways scroll
const look = (p, f) => p.evaluate((f) => {
  const inp = document.getElementById(f + "Place"), box = inp?.parentElement, sheet = document.getElementById("daySheet"), memo = document.getElementById(f + "MemoBtn");
  const shown = (x) => x.getClientRects().length > 0, kids = box ? [...box.children].filter(shown) : [], i = kids.indexOf(inp);
  const what = (x) => (x ? x.id || [...x.querySelectorAll("input, select, textarea, button")].map((y) => y.id).filter(Boolean).join(",") : null);
  const r = (x) => x.getBoundingClientRect(), gapOf = (a, c) => Math.round(r(c).top - r(a).bottom), sides = (x) => (x ? [Math.round(r(x).left), Math.round(r(x).right)] : null);
  const links = [...sheet.querySelectorAll("a")].filter(shown);
  return {
    gone: ["PlaceMap", "PlaceRoute"].filter((k) => document.getElementById(f + k)).length + document.querySelectorAll(".cal3-place").length,
    beside: links.filter((a) => /^(地図|経路)$/.test(a.textContent.trim()) || (box?.contains(a) && /maps\.apple\.com|google\.com\/maps/.test(a.getAttribute("href") || ""))).map((a) => a.textContent.trim()),
    next: what(kids[i + 1]), gap: kids[i + 1] ? gapOf(inp, kids[i + 1]) : null, room: i > 0 ? gapOf(kids[i - 1], inp) : null,
    sides: sides(inp), memo: sides(memo), value: inp?.value ?? null,
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
}, f);
const formOk = (x, f) => x.gone === 0 && !x.beside.length && x.next === f + "MemoBtn" && x.gap > 0 && x.gap === x.room
  && JSON.stringify(x.sides) === JSON.stringify(x.memo) && !x.wide;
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
const atPlace = async (p, f) => { await p.evaluate((f) => document.getElementById(f + "Place").scrollIntoView({ block: "center" }), f); await wait(p, 200); };
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1–3. 新しい予定: no 地図 nor 経路, a place typed too; 場所 as wide as メモ, メモ right under it; Tab from 場所 to メモ
  await p.click("#calAdd"); await wait(p, 800);
  await atPlace(p, "plan");
  let x = await look(p, "plan");
  ok(formOk(x, "plan"), "1. 新しい予定: no 地図 nor 経路; 場所 as wide as メモ, メモ right under it, as far apart as the rows are", x);
  await p.fill("#planTitle", "相談"); await setVal(p, "planDate", "2026-12-16"); await wait(p, 200);
  await p.fill("#planPlace", "駅前の銀行"); await p.dispatchEvent("#planPlace", "change"); await wait(p, 300);
  x = await look(p, "plan");
  ok(formOk(x, "plan") && x.value === "駅前の銀行", "2. a place typed: still no 地図 nor 経路, the row as it was", x);
  await p.focus("#planPlace"); await p.keyboard.press("Tab"); await wait(p, 200);
  const nextFocus = await p.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);
  ok(nextFocus === "planMemoBtn", "3. Tab from 場所: メモ next (nothing between)", nextFocus);
  await p.click("#planSave"); await wait(p, 900);
  const made = (await ls(p, "events")).find((e) => e.title === "相談");
  ok(made && made.date === "2026-12-16" && made.place === "駅前の銀行", "4. saved: its place, as typed", made);
  await closeSheet(p);

  // 5–6. 面接, with a place from before: its place there, no 地図 nor 経路; a change saved keeps the rest as it was
  await openPlan(p, "12月15日", "面接");
  await atPlace(p, "ed");
  x = await look(p, "ed");
  ok(formOk(x, "ed") && x.value === "駅前の銀行", "5. 面接 opened: its place there; no 地図 nor 経路; メモ right under 場所", x);
  await p.fill("#edPlace", "市役所"); await p.dispatchEvent("#edPlace", "change"); await wait(p, 300);
  x = await look(p, "ed");
  ok(formOk(x, "ed") && x.value === "市役所", "5a. another place typed: still none", x);
  await p.click("#sheetSave"); await wait(p, 900);
  const e1 = await ev(p, "e1");
  ok(e1 && e1.place === "市役所" && e1.memo === "書類を持っていく" && e1.time === "14:00" && e1.date === "2026-12-15", "6. saved from the form: the place changed, the rest as it was", e1);
  await closeSheet(p);

  // 7. kept, alike: 前の予定からの経路 (夕食, after 歯医者 the same day at another place)
  await openPlan(p, "12月11日", "夕食");
  const way = await p.evaluate(() => { const a = document.querySelector('.cal14-way [data-k="way"]'); return a && a.getClientRects().length ? [a.getAttribute("href"), a.textContent.trim()] : null; });
  ok(way && way[0].startsWith("https://www.google.com/maps/dir/?api=1&origin=" + encodeURIComponent("駅前クリニック") + "&destination=" + encodeURIComponent("レストラン"))
    && way[1].includes("歯医者") && way[1].endsWith("からの経路"), "7. kept: 前の「歯医者」（駅前クリニック）からの経路", way);
  x = await look(p, "ed");
  ok(formOk(x, "ed") && x.value === "レストラン", "7a. 夕食's form: no 地図 nor 経路 beside its 場所", x);
  await closeSheet(p);

  // 8. kept, alike: the day's 地図でつなぐ (12月11日: 駅前クリニック → レストラン)
  await openDay(p, "12月11日");
  const route = await p.evaluate(() => { const a = document.getElementById("cal16Route"); return a ? { shown: a.getClientRects().length > 0, href: a.getAttribute("href"), text: a.textContent.trim() } : null; });
  ok(route && route.shown && route.text === "地図でつなぐ" && route.href === "https://www.google.com/maps/dir/" + ["駅前クリニック", "レストラン"].map(encodeURIComponent).join("/"), "8. kept: 地図でつなぐ for the day", route);
  await closeSheet(p);

  // 9–11. カレンダーでできること: 予定を入れる without 「場所」 「地図や経路を開く。」; 「経路」: nothing; 「地図」: 地図でつなぐ
  await p.click("#calSettings"); await wait(p, 900);
  await p.evaluate(() => document.getElementById("cal18Help").scrollIntoView()); await wait(p, 200);
  await p.click("#cal18HelpOpen"); await wait(p, 400);
  const rows = await help(p);
  ok(rows.some((r) => r[0] === "予定を入れる") && !rows.some((r) => r[0] === "予定を入れる" && r[1] === "場所") && !rows.some((r) => /地図や経路/.test(r[1] + r[2])),
    "9. カレンダーでできること: 予定を入れる without 「場所」 「地図や経路を開く。」", rows.filter((r) => r[0] === "予定を入れる"));
  await p.fill("#cal18HelpFind", "経路"); await wait(p, 300);
  const none = { rows: await help(p), text: await txt(p, "#cal18HelpList") };
  ok(!none.rows.length && none.text === "「経路」に合うものはありません。", "10. 「経路」: nothing found", none);
  await p.fill("#cal18HelpFind", "地図"); await wait(p, 300);
  const maps = await help(p);
  ok(maps.some((r) => r[0] === "日のリスト" && r[1] === "地図でつなぐ") && !maps.some((r) => r[1] === "場所" || /地図や経路/.test(r[2] || "")), "11. 「地図」: 地図でつなぐ (kept), no 場所", maps);
  await closeSheet(p);

  // 12. the other plans as they were
  const evs = await ls(p, "events");
  ok(["e2", "e3"].every((id, k) => JSON.stringify(evs.find((e) => e.id === id)) === JSON.stringify(EVENTS[k + 1])), "12. 歯医者 and 夕食 as they were", evs.filter((e) => ["e2", "e3"].includes(e.id)));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 13. dark: the same, both forms
  const d = await device(b, { colorScheme: "dark" });
  await d.click("#calAdd"); await wait(d, 800);
  await d.fill("#planPlace", "駅前の銀行"); await d.dispatchEvent("#planPlace", "change"); await atPlace(d, "plan");
  const dn = await look(d, "plan");
  await closeSheet(d);
  await openPlan(d, "12月15日", "面接"); await atPlace(d, "ed");
  const de = await look(d, "ed");
  ok(formOk(dn, "plan") && formOk(de, "ed") && de.value === "駅前の銀行", "13. dark: no 地図 nor 経路, the rows as in light", { dn, de });
  ok(!d.errs.length && !d.real.length, "dark: no page errors, the real notification server never asked", { errs: d.errs, real: d.real });

  // 14. 320 wide: 新しい予定 and the plan opened, no sideways scroll, 場所 as wide as メモ
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await q.click("#calAdd"); await wait(q, 800);
  await q.fill("#planPlace", "駅前の銀行"); await q.dispatchEvent("#planPlace", "change"); await atPlace(q, "plan");
  const nf = await look(q, "plan");
  await closeSheet(q);
  await openPlan(q, "12月15日", "面接"); await atPlace(q, "ed");
  const ef = await look(q, "ed");
  ok(formOk(nf, "plan") && formOk(ef, "ed"), "14. 320 wide: no sideways scroll, no 地図 nor 経路, 場所 as wide as メモ", { nf, ef });
  ok(!q.errs.length && !q.real.length, "320 wide: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
