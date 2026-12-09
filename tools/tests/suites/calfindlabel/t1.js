// カレンダー (the user's call, 2026-12-09: 「カレンダーページの予定の検索に「ラベルを選択してそのラベルごとに検索」機能を
// 追加して」): 予定 (the magnifier), a label picked under the field lists every plan of that label while nothing is typed
// (これから, the nearest first, then 過ぎた予定, the latest first; a repeating one once, at its next turn); the other labels'
// plans, those without one, the ToDo's 期限, 期限切れの ToDo and まとめて left out; words typed find among that label's
// plans alone, cleared the whole of them again; a label without plans: 見つかりませんでした。; すべて as before (nothing typed,
// no plans, 期限切れの ToDo; words find all); a plan opened and 戻る, back at the label picked; 予定 opened afresh at すべて;
// no labels, no row and no room left for it; dark and 320 wide without a sideways scroll; the plans, labels and ToDos as they
// were; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-09"; // a Wednesday
const DATA = {
  labels: [{ id: "l1", name: "ゼミ", color: "blue", createdAt: 1 }, { id: "l2", name: "サークル", color: "orange", createdAt: 2 }, { id: "l3", name: "習いごと", color: "green", createdAt: 3 }],
  events: [
    { id: "e1", title: "ゼミ発表", date: "2026-12-10", time: "10:00", endTime: "11:30", labelId: "l1", createdAt: 1 },
    { id: "e2", title: "ゼミの準備", date: "2026-11-02", time: "16:00", endTime: "17:00", repeat: "weekly", labelId: "l1", createdAt: 2 }, // Mondays: next on 12/14
    { id: "e3", title: "ゼミ合宿", date: "2026-11-20", endDate: "2026-11-21", labelId: "l1", createdAt: 3 },
    { id: "e4", title: "サークルの練習", date: "2026-12-12", time: "13:00", endTime: "16:00", memo: "体育館", labelId: "l2", createdAt: 4 },
    { id: "e5", title: "サークル会議", date: "2026-11-30", time: "18:00", endTime: "19:00", labelId: "l2", createdAt: 5 },
    { id: "e6", title: "歯医者", date: "2026-12-11", time: "09:00", endTime: "09:30", createdAt: 6 },
    { id: "e7", title: "ゼミの打ち上げ", date: "2026-12-18", time: "19:00", endTime: "21:00", createdAt: 7 },
  ],
  todos: [{ id: "t1", text: "レポートを出す", done: false, due: "2026-12-05", createdAt: 1 }, { id: "t2", text: "ゼミの資料をそろえる", done: false, due: "2026-12-15", createdAt: 2 }],
};
const KEYS = ["events", "labels", "todos"];
const kept = (p) => p.evaluate(({ P, KEYS }) => KEYS.map((k) => localStorage.getItem(P + k)), { P, KEYS });
const wait = (p, ms) => p.waitForTimeout(ms);
const sheetOpen = (p) => p.evaluate(() => document.getElementById("daySheet").open);
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await sheetOpen(p)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
// 予定: the label chips (pressed one starred), the headings, the rows' names in order, what is said when none, まとめて
const find = (p) => p.evaluate(() => {
  const f = document.getElementById("findView"), list = document.getElementById("findList"), chips = document.getElementById("cal6FindLabels");
  const r = (x) => x.getBoundingClientRect();
  return {
    shown: !f.hidden,
    chips: chips && !chips.hidden ? [...chips.querySelectorAll(".cal6-find-chip")].map((c) => c.textContent.trim() + (c.getAttribute("aria-pressed") === "true" ? "*" : "")) : null,
    heads: [...list.querySelectorAll("h3.group-head")].map((h) => h.textContent.trim()),
    rows: [...list.querySelectorAll(".row-btn .text")].map((x) => x.textContent.trim()),
    text: list.innerText.replace(/\s+/g, " ").trim(),
    bulk: !!list.querySelector(".cal8-bulk"), empty: list.querySelector(".card.empty")?.textContent.trim() || "",
    under: chips && !chips.hidden ? r(chips).top >= r(f.querySelector(".rec-search")).bottom - 1 && r(list).top >= r(chips).bottom - 1 : null,
    chipRoom: chips ? { display: getComputedStyle(chips).display, h: r(chips).height } : null,
    gap: Math.round(r(list).top - r(f.querySelector(".rec-search")).bottom),
    inside: chips && !chips.hidden ? [...chips.children].every((c) => r(c).right <= r(f).right + 1 && r(c).left >= r(f).left - 1) : null,
    wide: document.documentElement.scrollWidth > innerWidth || f.scrollWidth > f.clientWidth || document.getElementById("daySheet").scrollWidth > document.getElementById("daySheet").clientWidth,
  };
});
const pick = async (p, id) => { await p.click(`#cal6FindLabels [data-l="${id}"]`); await wait(p, 500); };
const type = async (p, s) => { await p.fill("#findText", s); await wait(p, 500); };
const route = async (p) => {
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const L1 = ["ゼミ発表", "ゼミの準備", "ゼミ合宿"];
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1 });
  await route(p);
  await seed(p, DATA, "calendar"); await wait(p, 900);
  const kept0 = await kept(p);

  // 1. 予定: すべて and the three labels under the field; nothing typed, no plans, 期限切れの ToDo (as before)
  await p.click("#calFind"); await wait(p, 800);
  let v = await find(p);
  ok(v.shown && same(v.chips, ["すべて*", "ゼミ", "サークル", "習いごと"]) && v.under, "1. すべて and the labels, right under the field", { chips: v.chips, under: v.under });
  ok(same(v.heads, ["期限切れの ToDo"]) && same(v.rows, ["レポートを出す"]), "1. nothing typed at すべて: no plans, 期限切れの ToDo (as before)", { heads: v.heads, rows: v.rows });

  // 2. ゼミ picked, nothing typed: its plans, これから (nearest first; the weekly one once, at its next turn) then 過ぎた予定
  await pick(p, "l1");
  v = await find(p);
  ok(same(v.chips, ["すべて", "ゼミ*", "サークル", "習いごと"]), "2. ゼミ pressed", v.chips);
  ok(same(v.rows, L1) && v.heads[0] === "これから" && v.heads.indexOf("過ぎた予定") > 0 && v.text.indexOf("12月14日（月）") > v.text.indexOf("ゼミ発表") && v.text.indexOf("12月14日（月）") < v.text.indexOf("過ぎた予定"),
    "2. ゼミ's plans: これから ゼミ発表, ゼミの準備 (12/14, once), 過ぎた予定 ゼミ合宿", { heads: v.heads, rows: v.rows });
  ok(!/歯医者|ゼミの打ち上げ|サークル|レポートを出す|ゼミの資料|期限切れ/.test(v.text) && !v.bulk && !v.empty, "2. no other label's, no plan without one, no ToDo, no まとめて", v.text.slice(0, 300));

  // 3. words typed with ゼミ picked: among its plans alone; cleared (×), the whole of them again
  await type(p, "準備");
  v = await find(p);
  ok(same(v.rows, ["ゼミの準備"]), "3. 準備: ゼミの準備 alone", v.rows);
  await type(p, "体育館");
  v = await find(p);
  ok(!v.rows.length && v.empty === "見つかりませんでした。", "3. 体育館 (a サークル plan's memo): nothing in ゼミ", { rows: v.rows, empty: v.empty });
  await type(p, "ゼミ");
  v = await find(p);
  ok(same(v.rows, L1) && v.bulk, "3. ゼミ typed: ゼミ's three (not ゼミの打ち上げ, nor the ToDo), まとめて with words as before", { rows: v.rows, bulk: v.bulk });
  await p.click("#findClear"); await wait(p, 500);
  v = await find(p);
  ok(same(v.rows, L1) && !v.bulk && (await p.inputValue("#findText")) === "" && same(v.chips, ["すべて", "ゼミ*", "サークル", "習いごと"]), "3. cleared: ゼミ's plans again, ゼミ still picked", { rows: v.rows, chips: v.chips });

  // 4. サークル: its two; 習いごと (no plans): 見つかりませんでした。
  await pick(p, "l2");
  v = await find(p);
  ok(same(v.rows, ["サークルの練習", "サークル会議"]) && v.heads[0] === "これから" && v.heads.includes("過ぎた予定"), "4. サークル's plans: サークルの練習, then 過ぎた予定 サークル会議", { heads: v.heads, rows: v.rows });
  await pick(p, "l3");
  v = await find(p);
  ok(!v.rows.length && !v.heads.length && v.empty === "見つかりませんでした。", "4. 習いごと (no plans): 見つかりませんでした。", { rows: v.rows, empty: v.empty });

  // 5. すべて again: as before, nothing typed (no plans, 期限切れの ToDo) and with words (all, the ToDo's 期限 too)
  await pick(p, "");
  v = await find(p);
  ok(same(v.chips, ["すべて*", "ゼミ", "サークル", "習いごと"]) && same(v.heads, ["期限切れの ToDo"]) && same(v.rows, ["レポートを出す"]), "5. すべて: no plans, 期限切れの ToDo", { chips: v.chips, rows: v.rows });
  await type(p, "ゼミ");
  v = await find(p);
  ok(same(v.rows, ["ゼミ発表", "ゼミの準備", "ゼミの資料をそろえる", "ゼミの打ち上げ", "ゼミ合宿"]) && v.bulk, "5. ゼミ typed at すべて: all of them, the ToDo's 期限 too (as before)", v.rows);
  await type(p, "");

  // 6. a plan opened from ゼミ's list, then 戻る: ゼミ still picked, its plans
  await pick(p, "l1");
  await p.locator("#findList .row-btn", { hasText: "ゼミ発表" }).first().click(); await wait(p, 800);
  const day = await p.evaluate(() => ({ day: !document.getElementById("dayView").hidden, find: !document.getElementById("findView").hidden, title: document.getElementById("sheetTitle").textContent }));
  ok(day.day && !day.find, "6. ゼミ発表 opens its day", day);
  const back = await p.isVisible("#sheetCancel");
  if (back) await p.click("#sheetCancel"); else await p.keyboard.press("Escape");
  await wait(p, 800);
  v = await find(p);
  ok(back && v.shown && same(v.chips, ["すべて", "ゼミ*", "サークル", "習いごと"]) && same(v.rows, L1), "6. 戻る: back at ゼミ, its plans", { back, chips: v.chips, rows: v.rows });

  // 7. 予定 opened afresh: すべて
  await closeSheet(p);
  await p.click("#calFind"); await wait(p, 800);
  v = await find(p);
  ok(same(v.chips, ["すべて*", "ゼミ", "サークル", "習いごと"]) && same(v.rows, ["レポートを出す"]), "7. opened afresh: すべて, no plans", { chips: v.chips, rows: v.rows });
  await closeSheet(p);
  ok(same(await kept(p), kept0), "7. the plans, labels and ToDos as they were");

  // 8. no labels: no row, and no room left for it
  const q = await phone(b, at("10:00", today), { deviceScaleFactor: 1 });
  await route(q);
  await seed(q, { ...DATA, labels: [], events: DATA.events.map(({ labelId, ...e }) => e) }, "calendar"); await wait(q, 900);
  await q.click("#calFind"); await wait(q, 800);
  const w = await find(q);
  const ref = v; // (with labels, the gap from the field to the list holds the row)
  ok(w.chips === null && w.chipRoom.display === "none" && w.chipRoom.h === 0, "8. no labels: no label row", w.chipRoom);
  await q.fill("#findText", "ゼミ"); await wait(q, 500);
  const w2 = await find(q);
  ok(w2.rows.includes("ゼミ発表") && w2.gap < ref.gap, "8. words still find; the list right under the field (no room for the row)", { rows: w2.rows, gap: w2.gap, withRow: ref.gap });

  // 9. dark, 320 wide: ゼミ picked, its plans, the chips inside, no sideways scroll
  const d = await phone(b, at("10:00", today), { deviceScaleFactor: 1, viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  await route(d);
  await seed(d, DATA, "calendar"); await wait(d, 900);
  await d.click("#calFind"); await wait(d, 800);
  await pick(d, "l1");
  const dv = await find(d);
  const ink = await d.evaluate(() => { const c = document.querySelector('#cal6FindLabels [aria-pressed="true"]'), s = getComputedStyle(c); return { fg: s.color, bg: s.backgroundColor }; });
  ok(same(dv.rows, L1) && dv.inside && !dv.wide && ink.fg !== ink.bg, "9. dark, 320 wide: ゼミ's plans, the chips inside, no sideways scroll", { rows: dv.rows, inside: dv.inside, wide: dv.wide, ink });

  ok(!p.errs.length && !q.errs.length && !d.errs.length, "10. no page errors", [...p.errs, ...q.errs, ...d.errs]);
  ok(!p.real.length && !q.real.length && !d.real.length, "10. the real notification server never asked", [...p.real, ...q.real, ...d.real]);
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
