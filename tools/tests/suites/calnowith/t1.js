// カレンダー (the user's call, 2026-12-03, asked twice): いっしょの人 taken out, the whole of it — in 新しい予定 and the
// plan opened, its field under 支度 and the people put in before offered; 「いっしょ：…」 under a plan in a day's list and
// in 予定を探す; a plan found by it there, in 見つかった予定をまとめて and in 記録's search; ToDo's 次に会う日 by it (on the rows: taken out, 2026-12-17; 人ごとのToDo's too, 2026-12-18); the 人
// of カレンダーでできること's 探す (tools/REMOVED.md). None of it in the forms: 費用 right under 支度 (電話 since 費用 was
// taken out, 2026-12-04; 締め切り since 電話 was, the same day), as far from it as the rows are from each other there; a new plan saved without one. A plan with people with it from before (飲み会 with
// 田中さん): their names nowhere, not found by them, a change saved from the form keeping them (the data as it was); no 複製
// in the long press (taken out, 2026-12-18); 人ごとのToDo with no 次に会う (taken out at the user's call, 2026-12-18; 鈴木さん's and
// 田中さん's headings kept). 待ち合わせの連絡 kept, for today's plan at a place (飲み会, at 居酒屋),
// none for one with no place (電話で相談, 佐藤さん with it). The places put in before offered as before; the other plans
// as they were; 320 wide, no sideways scroll; no errors; the real notification server never asked.
// (帰る時刻, 支度, 締め切り, 持ち物・準備 and the plan's own 複製 taken out too, at the user's call, 2026-12-07, calnofields,
// calnoedcards: メモ right under 場所 now; 複製 from the long press)
// (カレンダーでできること: taken out at the user's call, 2026-12-09, tools/REMOVED.md, calnohelp: where this looked into it,
// it now finds none of it in the gear)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03";
const EVENTS = [
  { id: "e1", title: "飲み会", date: today, time: "19:00", endTime: "21:00", place: "居酒屋", travel: 30, with: "田中さん", createdAt: 1 },
  { id: "e2", title: "電話で相談", date: today, time: "18:00", endTime: "18:30", with: "佐藤さん", createdAt: 2 },
  { id: "e3", title: "ゼミ", date: "2026-12-04", time: "10:00", endTime: "11:30", place: "研究棟", with: "山田先生", createdAt: 3 },
  { id: "e4", title: "鈴木さんと昼ごはん", date: "2026-12-04", time: "12:00", endTime: "13:00", createdAt: 4 },
];
const TODOS = [
  { id: "t1", text: "本を返す", due: today, with: "田中さん", createdAt: T0 },
  { id: "t2", text: "資料を渡す", due: today, with: "鈴木さん", createdAt: T0 + 1 },
];
const GONE = /いっしょの人|いっしょ：|田中さん|佐藤さん|山田先生/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const nos = (s) => String(s || "").replace(/\s+/g, "");
const setVal = (p, id, v) => p.evaluate(({ id, v }) => { const t = document.getElementById(id); t.value = v; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); }, { id, v });
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
// a form (plan / ed): the rows shown from 場所 down (from 支度 till that was taken out, 2026-12-07) and the room above each
// (and above 場所); anything of いっしょの人 in it (its field, its list of people, a label or a placeholder naming it, its words)
const form = (p, f) => p.evaluate((f) => {
  // (場所 itself: its row, with 地図 and 経路 beside it, taken out at the user's call, 2026-12-09)
  const place = document.getElementById(f + "Place"), box = place?.parentElement, sheet = document.getElementById("daySheet");
  const shown = (x) => x.getClientRects().length > 0, kids = box ? [...box.children].filter(shown) : [];
  const what = (x) => (x.matches("label") ? "label:" + x.getAttribute("for") : x.id || [...x.querySelectorAll("input, select, textarea, button")].map((y) => y.id).filter(Boolean).join(","));
  const i = kids.indexOf(place);
  const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  const fields = box ? [...box.querySelectorAll("input, select, textarea")] : [];
  return { rows: i < 0 ? [] : kids.slice(i, i + 2).map((x, k, a) => ({ what: what(x), gap: k ? gapOf(a[k - 1], x) : null })),
    room: i > 0 ? gapOf(kids[i - 1], place) : null,
    with: !!document.getElementById(f + "With") || !!document.getElementById("cal4WithList") || fields.some((x) => /いっしょ/.test((x.placeholder || "") + (x.getAttribute("aria-label") || "")))
      || (box ? /いっしょ/.test(box.innerText) : false),
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
}, f);
async function device(b, o = {}) {
  const p = await phone(b, at("16:30", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, todos: TODOS }, "calendar"); await wait(p, 900);
  return p;
}
const openDay = async (p, md) => { await p.click(`#calGrid .cal-day[aria-label^="${md}"]`); await wait(p, 800); };
const openPlan = async (p, md, title) => { await openDay(p, md); await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await wait(p, 800); };
// the long press's menu on a plan in the day's list (the plan's own 複製 taken out, 2026-12-07)
const hold = async (p, md, title, k) => {
  await openDay(p, md);
  await p.locator("#calDayList li[data-ev]", { hasText: title }).first().dispatchEvent("contextmenu"); await wait(p, 400);
  await p.click(`#cal16Menu [data-k="m-${k}"]`); await wait(p, 800);
};
const catchShare = (p) => p.evaluate(() => { window.__shared = []; navigator.share = (d) => { window.__shared.push(d); return Promise.resolve(); }; });
const shared = (p) => p.evaluate(() => (window.__shared || []).map((x) => x.text || ""));
const { URL0 } = require("./lib");
const go = async (p, hash) => { await p.goto(URL0 + "#" + hash); await p.reload(); await wait(p, 1200); }; // (a page opened afresh, the data kept)
const find = async (p, q) => { await p.fill("#findText", q); await wait(p, 500); return txt(p, "#findList"); };
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1–3. 新しい予定: no いっしょの人 (nor the people put in before); メモ right under 場所 (締め切り under 支度 till they were
  // taken out, 2026-12-07; 費用 and 電話 there till 2026-12-04); saved without one
  await p.click("#calAdd"); await wait(p, 800);
  let f = await form(p, "plan");
  ok(!f.with, "1. 新しい予定: no いっしょの人 (no field, no list of the people put in before, no words of it)", f);
  ok(JSON.stringify(f.rows.map((r) => r.what)) === JSON.stringify(["planPlace", "planMemoBtn"]), "2. 新しい予定: メモ right under 場所 (帰る時刻, 支度, 締め切り… taken out)", f.rows);
  const room = f.room; // the room between the rows there: 場所 under the row over it
  ok(f.rows[1].gap > 0 && f.rows[1].gap === room, "2a. as far from 場所 as 場所 from the row over it", { gap: f.rows[1].gap, room });
  await p.fill("#planTitle", "打ち上げ"); await setVal(p, "planDate", "2026-12-05"); await setVal(p, "planTime", "18:00"); await wait(p, 200);
  await p.focus("#planPlace"); await wait(p, 200);
  const places = await p.evaluate(() => [...document.querySelectorAll("#cal4PlaceList option")].map((o) => o.value));
  ok(places.includes("居酒屋") && places.includes("研究棟") && (await p.getAttribute("#planPlace", "list")) === "cal4PlaceList", "2b. the places put in before still offered", places);
  await p.fill("#planPlace", "カラオケ店"); await wait(p, 200); // (and its 費用 till that was taken out, 2026-12-04)
  await p.evaluate(() => document.getElementById("planPlace").scrollIntoView({ block: "center" })); await wait(p, 300);
  await p.screenshot({ path: out + "/calnowith.png" });
  await p.click("#planSave"); await wait(p, 900);
  const made = (await ls(p, "events")).find((e) => e.title === "打ち上げ");
  ok(made && made.date === "2026-12-05" && made.time === "18:00" && made.place === "カラオケ店" && !("cost" in made) && !("with" in made), "3. saved: its place, no いっしょの人 (nor a 費用: taken out)", made);
  await closeSheet(p);

  // 4. the day's list: no 「いっしょ：…」 under 飲み会 nor 電話で相談
  await openDay(p, "12月3日");
  const list = await txt(p, "#calDayList");
  ok(list.includes("飲み会") && list.includes("電話で相談") && !GONE.test(list), "4. the day's list: no 「いっしょ：…」 (their people) under 飲み会 nor 電話で相談", list);

  // 5–7. 飲み会 opened: no いっしょの人, メモ right under 場所 (支度, 締め切り… taken out); 待ち合わせの連絡 for it (at 居酒屋); saved, its people kept
  await p.locator("#calDayList .row-btn", { hasText: "飲み会" }).first().click(); await wait(p, 800);
  f = await form(p, "ed");
  const sheet = await txt(p, "#daySheet");
  ok(!f.with && JSON.stringify(f.rows.map((r) => r.what)) === JSON.stringify(["edPlace", "edMemoBtn"]) && f.rows[1].gap === f.room && f.rows[1].gap === room && !GONE.test(sheet),
    "5. 飲み会 opened: no いっしょの人 (no field, no 田中さん); メモ right under 場所, as far as the rows are", { f, room, sheet: sheet.match(GONE)?.[0] });
  ok((await txt(p, ".cal12-meet .cal12-head")) === "待ち合わせの連絡（19:00から）", "6. 待ち合わせの連絡 kept: for 飲み会, at a place (from 3 hours before its start)", await txt(p, ".cal12-meet"));
  await catchShare(p);
  for (const w of ["いまから向かいます", "10分おくれます", "着きました"]) { await p.click(`.cal12-meet [data-msg="${w}"]`); await wait(p, 200); }
  const words = await shared(p);
  // (「いまから向かいます。」 with no 「○○ごろ着きます。」 since 移動時間 was taken out at the user's call, 2026-12-03, tools/REMOVED.md)
  ok(JSON.stringify(words) === JSON.stringify(["いまから向かいます。", "すみません、10分ほどおくれます（19:10ごろ着きます）。", "着きました（居酒屋）。"]), "6a. its words: from 19:00, at 居酒屋 (its 30 分 on the way not used: 移動時間 taken out)", words);
  await p.fill("#edPlace", "居酒屋 2階"); await p.click("#sheetSave"); await wait(p, 900);
  const e1 = (await ls(p, "events")).find((e) => e.id === "e1");
  ok(e1 && e1.place === "居酒屋 2階" && e1.with === "田中さん" && e1.travel === 30 && e1.time === "19:00", "7. saved from the form: its いっしょの人 kept as it was", e1);
  await closeSheet(p);

  // 8. 電話で相談 (佐藤さん with it, no place): no 待ち合わせの連絡, no 佐藤さん
  await openPlan(p, "12月3日", "電話で相談");
  ok(!(await p.$(".cal12-meet")) && !GONE.test(await txt(p, "#daySheet")), "8. 電話で相談 (no place): no 待ち合わせの連絡, no 佐藤さん", await txt(p, ".cal12-meet"));
  await closeSheet(p);

  // 9. 複製 in the long press: taken out at the user's call (2026-12-18, tools/REMOVED.md; test calnoplancopy): the menu has none;
  // no copy made, 飲み会 as it was
  await openDay(p, "12月3日");
  await p.locator("#calDayList li[data-ev]", { hasText: "飲み会" }).first().dispatchEvent("contextmenu"); await wait(p, 400);
  const menu9 = await p.evaluate(() => ({ ks: [...document.querySelectorAll("#cal16MenuGroup [data-k]")].map((b) => b.dataset.k), words: document.getElementById("cal16Menu").innerText }));
  ok(menu9.ks.includes("m-share") && !menu9.ks.includes("m-copy") && !menu9.words.includes("複製"), "9. the long press: no 複製 (taken out, 2026-12-18)", menu9);
  await p.click("#cal16MenuNo"); await wait(p, 400);
  const nomi = (await ls(p, "events")).filter((e) => e.title === "飲み会");
  ok(nomi.length === 1 && nomi[0].id === "e1", "9a. no copy made; 飲み会 as it was", nomi.map((e) => e.id));
  await closeSheet(p);

  // 10. 予定を探す: not by the people (田中, 山田先生: nothing, so nothing to change at once); by a place as before
  await p.click("#calFind"); await wait(p, 600);
  let found = await find(p, "田中");
  ok(found === "見つかりませんでした。" && !(await p.$("#findList .cal8-bulk")), "10. 予定を探す 「田中」: nothing (飲み会's いっしょの人 not looked in)", found);
  found = await find(p, "山田先生");
  ok(found === "見つかりませんでした。", "10a. 「山田先生」: nothing (ゼミ's いっしょの人 not looked in)", found);
  found = await find(p, "研究棟");
  ok(found.includes("ゼミ") && !GONE.test(found), "10b. 「研究棟」: ゼミ found by its place, no 「いっしょ：…」 on its row", found);
  await closeSheet(p);

  // 11. カレンダーでできること: 探す without 人; nothing found by 「いっしょ」
  await p.click("#calSettings"); await wait(p, 900);
  ok(await p.evaluate(() => !document.getElementById("cal18Help") && !/できること/.test(document.getElementById("daySheet").innerText)), "11. カレンダーでできること: taken out (2026-12-09), none of it in the gear");
  await closeSheet(p);

  // 12. 記録's search: not by the people (田中さん), by a place (居酒屋)
  await go(p, "records");
  await p.fill("#recAll", "田中さん"); await wait(p, 400);
  const r1 = await txt(p, "#recFound");
  await p.fill("#recAll", "居酒屋"); await wait(p, 400);
  const r2 = await txt(p, "#recFound");
  ok(!r1.includes("飲み会") && r2.includes("飲み会"), "12. 記録's search: 飲み会 not found by 田中さん, found by 居酒屋", { r1, r2 });
  await p.click("#recAllClear"); await wait(p, 300);

  // 13. ToDo's 次に会う日: on the rows, taken out at the user's call (2026-12-17, tools/REMOVED.md); 人ごとのToDo's 「次に会う」
  // by each name: taken out too (2026-12-18, 「30、31、32をお願い」); the headings 「鈴木さん（n件）」 kept
  await go(p, "todo");
  const row = (id) => p.evaluate((id) => document.querySelector(`#todoList [data-check="${id}"]`)?.closest("li")?.innerText.replace(/\s+/g, " ") ?? null, id);
  const t1 = await row("t1"), t2 = await row("t2");
  ok(t2 && !t2.includes("会う") && t1 && !t1.includes("会う"), "13. ToDo: (taken out, 2026-12-17) no 「…に会う」 on the rows", { t1, t2 });
  await p.click("#todoMore"); await wait(p, 300);
  await p.locator("#todoMenuGroup button", { hasText: "人ごとのToDo" }).first().click(); await wait(p, 700);
  const pb = (await txt(p, "#tdPanelBody")).replace(/\s+/g, "");
  ok(/鈴木さん（\d+件）/.test(pb) && !pb.includes("次に会う"), "13. 人ごとのToDo: 鈴木さん's heading kept; no 「次に会う」 (taken out, 2026-12-18)", pb);
  await p.evaluate(() => document.getElementById("sheetDone")?.click()); await wait(p, 600);
  await go(p, "calendar");

  // 14. the other plans as they were (their いっしょの人 too)
  const evs = await ls(p, "events");
  ok(["e2", "e3", "e4"].every((id, k) => JSON.stringify(evs.find((e) => e.id === id)) === JSON.stringify(EVENTS[k + 1])), "14. 電話で相談, ゼミ and 鈴木さんと昼ごはん as they were (their いっしょの人 too)", evs.filter((e) => ["e2", "e3", "e4"].includes(e.id)));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 15. 320 wide: 新しい予定 and the plan opened, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await q.click("#calAdd"); await wait(q, 800);
  await q.evaluate(() => document.getElementById("planPlace").scrollIntoView({ block: "center" })); await wait(q, 200);
  const nf = await form(q, "plan");
  await closeSheet(q);
  await openPlan(q, "12月3日", "飲み会");
  const ef = await form(q, "ed");
  ok(!nf.wide && !ef.wide && !nf.with && !ef.with, "15. 320 wide: no sideways scroll, no いっしょの人", { nf, ef });
  ok(!q.errs.length && !q.real.length, "320 wide: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
