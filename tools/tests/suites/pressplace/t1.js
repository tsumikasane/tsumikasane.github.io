// ボタンを押したり入力欄をタップすると、画面がいちばん上に戻ったり上や下に動く (the user's call, 2026-12-15), as a user would,
// on an iPhone (its name, a finger; a tap gives the focus to a field alone, as Safari does) and on another phone:
// ① on an iPhone this app keeps the page's place itself (own-place: Safari's own keeping, scroll anchoring, off), elsewhere
// the browser's is left on; ② a press that changes what is above the thing pressed, on the page (食事's 1週間の表, a day:
// that day's list above longer or shorter) leaves it under the finger; ③ in a sheet too (きょうやるを選ぶ: a row picked,
// the buttons that come in above it), ④ 削除 pressed once (smaller where it is) moves nothing, ⑤ what this app moves
// itself still moves (予定を追加's ほかの日にも入れる brought into sight), ⑥ a sheet at its foot whose chart is drawn anew
// (目標's 分割を1回増やす) stays at its foot; ⑦ ToDo's foot keeps the room of its ＋ while the ＋ is out of the way (a sheet
// open, a field tapped): the page, at its foot, is not moved by it, nor once the sheet is closed (the ＋'s press was
// handed on to the ＋ at the top as a key's: the focus went back to that one, and the page up to it); ⑧ a group of ToDo folded by its heading keeps the
// page where it is (the focus stays on the heading: it went to the list's first heading, and the page with it); ⑨ a
// letter typed in a long メモ at a sheet's foot leaves the sheet where it is; ⑩ every field's letters are 16px or more
// on an iPhone (smaller, Safari zooms the page in as the field is tapped), and one that is smaller is made 16px as it
// is touched; ⑪ ToDo's search: a 条件 pressed stays where it is (what came in above it is under it now); ⑫ つみかさね's
// 「連続 … 日がとぎれそうです」, far down the page: its press is handed on to the ＋ at the top as a finger's: a sheet
// opened from it and closed leaves the page where it was; ⑬ a letter typed leaves the field where it is: 目標's search
// (the cards above it go while it is searched) and 家計簿's (the list under it shorter by a letter than where the page
// is scrolled to: room kept at the page's foot, as far down as the screen's foot, no further; it goes as the list is
// long again or as the page is scrolled back up, not with the cursor: nothing moves by itself); ⑭ a kind's list of
// 記録 (食事): a word that finds nothing leaves the field where it is at the page's top (the line over it stays),
// 古い順にする and kcal の多い順にする leave the page and themselves where they are (they sent the page to its top, and
// the second went up a row), 名前ごとに見る (three names for forty days: the page shorter than where it is scrolled to)
// stays under the finger, with room at the page's foot
process.env.URL0 = process.env.URL0 || "http://localhost:8765/";
const { chromium } = require("playwright");
const { URL0, P, phone } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1";
const DAY = "2026-12-14", WHEN = new Date(`${DAY}T12:00:00+09:00`);
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const add = (n) => { const x = new Date(DAY + "T12:00:00+09:00"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const pad = (n) => String(n).padStart(2, "0");
function data({ today = true, book = false, recs = false } = {}) {
  const todos = [], meals = [], expenses = [];
  // 家計簿 (⑬): forty 明細 this month, one in nine of them 交通費
  if (book) for (let i = 0; i < 40; i++) { const d = add(-(i % 13)), bus = i % 9 === 0; expenses.push({ id: "x" + i, date: d, kind: "out", category: bus ? "交通費" : "食費", amount: 500 + i * 10, memo: bus ? "例のメモB" : "例のメモ", createdAt: T(d, "12:" + pad(i)) }); }
  todos.push({ id: "t0", text: "例のレポート", due: add(-2), createdAt: T(add(-3), "09:00") });
  for (let i = 1; i <= 2; i++) todos.push({ id: "t" + i, text: "例のToDo" + i, due: add(1), createdAt: T(add(-3), "09:" + pad(i)) });
  for (let i = 3; i <= 6; i++) todos.push({ id: "t" + i, text: "例のToDo" + i, due: add(i), createdAt: T(add(-3), "09:" + pad(i)) });
  for (let i = 7; i <= 20; i++) todos.push({ id: "t" + i, text: "例のToDo" + i, createdAt: T(add(-3), "09:" + pad(i)) });
  // 食事: one today, five on the 10th (that day's list is longer), one on the other days of the week
  if (today) meals.push({ id: "m0", date: DAY, slot: "朝食", text: "カレー", kcal: 500, createdAt: T(DAY, "08:00") });
  [["朝食", "カレー"], ["朝食", "うどん"], ["昼食", "ラーメン"], ["夕食", "カレー"], ["夕食", "うどん"]].forEach(([slot, text], i) => meals.push({ id: "m10" + i, date: add(-4), slot, text, kcal: 400, createdAt: T(add(-4), pad(8 + i) + ":00") }));
  for (const n of [-6, -5, -3, -2, -1]) meals.push({ id: "m" + n, date: add(n), slot: "朝食", text: "カレー", kcal: 500, createdAt: T(add(n), "08:00") });
  // 記録's list of 食事 (⑭): forty days more, of three names
  if (recs) for (let i = 7; i < 47; i++) meals.push({ id: "mr" + i, date: add(-i), slot: "昼食", text: ["カレー", "うどん", "ラーメン"][i % 3], kcal: 400 + i, createdAt: T(add(-i), "12:00") });
  const cell = (t, d) => ({ t, ...(d ? { d: true, at: T(add(-1), "20:00") } : {}) });
  const goals = [{ id: "g1", title: "例の目標A", criterion: "例の目標A", deadline: "2027-03-31", depth: 2, done: false, createdAt: T("2026-10-01", "09:00"),
    mandala: [{ t: "単語", c: [cell("単語", true), cell("読書"), cell("ストレッチ"), null, null, null, null, null] }, { t: "読書", c: [cell("読書", true), null, null, null, null, null, null, null] }, { t: "ストレッチ", c: [null, null, null, null, null, null, null, null] }, null, null, null, null, null] }];
  return {
    todos, meals, goals, ...(book ? { expenses } : {}),
    events: [{ id: "eA", title: "例の予定A", date: DAY, time: "15:00", endTime: "16:00", labelId: "l1", createdAt: T(add(-5), "11:00") }],
    labels: [{ id: "l1", name: "ゼミ", color: "red", createdAt: 1 }, { id: "l2", name: "遊び", color: "blue", createdAt: 2 }],
    settings: [{ id: "kcalGoal", target: 2000, updatedAt: T("2026-11-01", "09:00") }],
    td17Find: ["レポート", "ゼミ"], browserNoteOk: "1",
  };
}
// the app opened at a page anew, once that page shows (からだ・食事・運動 are one page's parts)
const SEC = (h) => "sec-" + ({ weight: "diet", meal: "diet", workout: "diet" }[h] || h);
async function show(p, hash) {
  await p.goto(URL0 + "#" + hash); await p.reload();
  await p.waitForFunction((id) => { const e = document.getElementById(id); return !!e && !e.hidden; }, SEC(hash), { timeout: 20000 });
  await p.waitForTimeout(800);
}
// the records put in as they would be kept, the app opened at a page
async function seed(p, hash, opts) {
  await p.goto(URL0 + "manifest.webmanifest");
  await p.evaluate(({ data, P }) => { localStorage.clear(); sessionStorage.clear(); for (const [k, v] of Object.entries(data)) localStorage.setItem(P + k, typeof v === "string" ? v : JSON.stringify(v)); }, { data: data(opts), P });
  await show(p, hash);
}
// an iPhone. A tap gives the focus to a field alone (a button never takes it, and the field that had it lets go), as
// Safari does; and Chromium's own keeping of the page's place (scroll anchoring) is off from the start, as Safari had
// none before 27 and as this app turns it off there (①, without this): the checks tell this app's own keeping
async function iphone(b, { anchor = false, when = WHEN } = {}) {
  const p = await phone(b, when, { deviceScaleFactor: 1, userAgent: IPHONE });
  await p.context().addInitScript((anchor) => {
    const typeIn = (e) => e.matches("textarea, select, [contenteditable=''], [contenteditable='true']") || (e.matches("input") && !/^(checkbox|radio|button|submit|reset|file|image|range|color|hidden)$/.test(e.type));
    const takes = (e) => e instanceof HTMLElement && !e.disabled && (typeIn(e) || e.hasAttribute("tabindex") || e.matches("summary"));
    document.addEventListener("mousedown", (ev) => {
      let e = ev.target instanceof Element ? ev.target : ev.target && ev.target.parentElement;
      while (e && !takes(e)) e = e.parentElement;
      if (e) return;
      ev.preventDefault();
      const a = document.activeElement;
      if (a && a !== document.body && a !== document.documentElement) a.blur();
    }, true);
    if (anchor) return;
    const put = () => { const s = document.createElement("style"); s.textContent = "html, body, * { overflow-anchor: none !important; }"; document.head.append(s); };
    if (document.head) put(); else new MutationObserver((_, ob) => { if (document.head) { ob.disconnect(); put(); } }).observe(document, { childList: true, subtree: true });
  }, anchor);
  await guard(p);
  return p;
}
async function guard(p) {
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); r.abort(); });
}
// a thing that takes room, the n-th of those a selector picks (with these words in it, if given)
const FIND = ({ sel, n, text }) => [...document.querySelectorAll(sel)].filter((x) => x.getClientRects().length && (!text || x.textContent.replace(/\s+/g, " ").includes(text)))[n || 0];
// where it is on the screen (its top and its middle), and how far the page and its sheet are scrolled
const at = (p, sel, n = 0, text = "", box = "#daySheet") => p.evaluate(({ find, sel, n, text, box }) => {
  const e = (0, eval)(find)({ sel, n, text }); if (!e) return null;
  const r = e.getBoundingClientRect(), b = document.querySelector(box);
  return { top: Math.round(r.top), mid: Math.round(r.top + r.height / 2), y: Math.round(scrollY), box: b ? Math.round(b.scrollTop) : null, max: b ? b.scrollHeight - b.clientHeight : null, docH: document.documentElement.scrollHeight };
}, { find: String(FIND), sel, n, text, box });
// a tap where it is on the screen, as a finger: no scrolling it into sight first (as Playwright's click does)
const tap = async (p, sel, n = 0, text = "") => {
  const r = await p.evaluate(({ find, sel, n, text }) => { const e = (0, eval)(find)({ sel, n, text }); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, { find: String(FIND), sel, n, text });
  if (!r) throw new Error("no " + sel + " " + text);
  await p.touchscreen.tap(r.x, r.y);
};
// it put at a height on the screen, by the page or by its sheet (as a finger scrolls)
const putAt = (p, sel, n, y, box = "", text = "") => p.evaluate(({ find, sel, n, y, box, text }) => {
  const e = (0, eval)(find)({ sel, n, text }), d = e.getBoundingClientRect().top - y, b = box && document.querySelector(box);
  if (b) b.scrollTop += d; else window.scrollBy(0, d);
}, { find: String(FIND), sel, n, y, box, text });
const sheetOpen = (p) => p.evaluate(() => document.getElementById("daySheet").open);
// 記録's list of 食事, opened from its card on つみかさね
const openList = async (p) => {
  await putAt(p, '#sumCards .sum-open[data-kind="meal"]', 0, 400); await p.waitForTimeout(300);
  await tap(p, '#sumCards .sum-open[data-kind="meal"]');
  await p.waitForFunction(() => !document.getElementById("sec-reclist").hidden, null, { timeout: 20000 });
  await p.waitForTimeout(700);
};
// the room kept at the page's foot (a mark put as far down as the page is to reach), how long the page is, the screen
const mark = (p) => p.evaluate(() => { const m = document.querySelector(".foot-room"); return { room: m ? Math.round(parseFloat(m.style.top) + 1) : 0, docH: document.documentElement.scrollHeight, view: innerHeight, y: Math.round(scrollY) }; });
const high = (p, sel) => p.evaluate((sel) => Math.round(document.querySelector(sel).getBoundingClientRect().height), sel);

(async () => {
  const b = await chromium.launch();

  // ① own-place: on an iPhone the class is on, and Safari's own keeping off everywhere (the page, a sheet, a thing deep in
  // the page); on another phone neither
  {
    const p = await iphone(b, { anchor: true });
    await seed(p, "todo");
    const o = await p.evaluate(() => ({ cls: document.documentElement.classList.contains("own-place"), body: getComputedStyle(document.body).overflowAnchor, sheet: getComputedStyle(document.getElementById("daySheet")).overflowAnchor, deep: getComputedStyle(document.querySelector("#todoList li")).overflowAnchor }));
    ok(o.cls && o.body === "none" && o.sheet === "none" && o.deep === "none", "① an iPhone: this app keeps the place itself (Safari's own keeping off, the page, a sheet and a row)", o);
    await p.context().close();
    const q = await phone(b, WHEN); await guard(q);
    await seed(q, "todo");
    const o2 = await q.evaluate(() => ({ cls: document.documentElement.classList.contains("own-place"), body: getComputedStyle(document.body).overflowAnchor, deep: getComputedStyle(document.querySelector("#todoList li")).overflowAnchor }));
    ok(!o2.cls && o2.body === "auto" && o2.deep === "auto", "① another phone: left to the browser", o2);
    await q.context().close();
  }

  const p = await iphone(b);

  // ② 食事's 1週間の表, far down the page: the 10th pressed, the card of the day at the top of the page (far above, out of
  // sight) longer for another day than today: the row of days stays under the finger, the page gone down by as much;
  // then today pressed in 食事カレンダー below, the card shorter again: its day stays too, the page up by as much
  await seed(p, "meal");
  ok(await p.evaluate(() => /iPhone/.test(navigator.userAgent) && document.documentElement.classList.contains("own-place")), "an iPhone");
  ok((await p.locator(".dt13-t-day").count()) === 7, "② 1週間の表, its seven days", await p.locator(".dt13-t-day").count());
  await putAt(p, ".dt13-t-day", 0, 300, "", "12/10"); await p.waitForTimeout(300);
  let a = await at(p, ".dt13-t-day", 0, "12/10");
  const h0 = await high(p, "#mealGoalCard");
  ok(a.y > 800 && Math.abs(a.top - 300) <= 2 && (await p.evaluate(() => document.getElementById("mealGoalCard").getBoundingClientRect().bottom < 0)), "② the 10th's button 300px down the screen, the day's card out of sight above", a);
  await tap(p, ".dt13-t-day", 0, "12/10"); await p.waitForTimeout(900);
  let z = await at(p, ".dt13-t-day", 0, "12/10");
  const h1 = await high(p, "#mealGoalCard");
  ok(h1 - h0 > 60, "② the 10th showing: the card above longer", [h0, h1]);
  ok(Math.abs(z.top - a.top) <= 2 && z.y - a.y >= h1 - h0, "② the row of days where it was on the screen (the page down by what came in above)", [a, z, h1 - h0]);
  await putAt(p, ".dt7-cal-day.today", 0, 300); await p.waitForTimeout(300);
  a = await at(p, ".dt7-cal-day.today");
  await tap(p, ".dt7-cal-day.today"); await p.waitForTimeout(900);
  z = await at(p, ".dt7-cal-day.today");
  ok((await high(p, "#mealGoalCard")) === h0 && Math.abs(z.top - a.top) <= 2 && a.y - z.y >= h1 - h0, "② today again, the card shorter: its day in the calendar where it was on the screen (the page up by what went above)", [a, z, await high(p, "#mealGoalCard")]);

  // ③ ToDo's きょうやるを選ぶ: its sheet, the third row pressed: the buttons that come in above (選んだものを…) push the rows
  // down, the sheet goes down by as much, and the row stays under the finger
  await seed(p, "todo");
  await putAt(p, "button.btn.tint", 0, 400, "", "きょうやるを選ぶ"); await p.waitForTimeout(300);
  await tap(p, "button.btn.tint", 0, "きょうやるを選ぶ"); await p.waitForTimeout(700);
  ok((await sheetOpen(p)) && (await p.locator(".td-pick-btn").count()) > 10, "③ きょうやるを選ぶ, its sheet", await p.locator(".td-pick-btn").count());
  a = await at(p, ".td-pick-btn", 2);
  const quickH = () => p.evaluate(() => { const q = document.querySelector(".td-pick-quick"); return q ? Math.round(q.getBoundingClientRect().height) : 0; });
  const quick0 = await quickH();
  await tap(p, ".td-pick-btn", 2); await p.waitForTimeout(900);
  z = await at(p, ".td-pick-btn", 2);
  const quick = await quickH();
  ok(quick - quick0 > 20 && (await p.evaluate(() => document.querySelectorAll('.td-pick-btn[aria-checked="true"]').length)) === 1, "③ the row picked, a line of buttons more above it", [quick0, quick]);
  // (2026-12-20: with the words above them taken out, 2026-12-13, the buttons that come in are the sheet's first thing.
  // At the sheet's top they are kept in sight (what a press opens above is not sent off the top), the row down by no
  // more than they took; with the sheet scrolled down past them, the row stays under the finger, the sheet down by
  // what came in above)
  const qTop = await p.evaluate(() => Math.round(document.querySelector(".td-pick-quick").getBoundingClientRect().top - document.getElementById("daySheet").getBoundingClientRect().top));
  ok(z.top - a.top >= -2 && z.top - a.top <= quick - quick0 + 2 && qTop >= 0, "③ at the sheet's top: the buttons that came in kept in sight, the row down by no more than they took", [a, z, quick - quick0, qTop]);
  await tap(p, ".td-pick-btn", 2); await p.waitForTimeout(900); // (unpicked again)
  await putAt(p, ".td-pick-btn", 8, 400, "#daySheet"); await p.waitForTimeout(300);
  a = await at(p, ".td-pick-btn", 8);
  const quick1 = await quickH();
  await tap(p, ".td-pick-btn", 8); await p.waitForTimeout(900);
  z = await at(p, ".td-pick-btn", 8);
  const quick2 = await quickH();
  ok(a.box > 60 && quick2 - quick1 > 20 && Math.abs(z.top - a.top) <= 2 && Math.abs((z.box - a.box) - (quick2 - quick1)) <= 2, "③ the sheet scrolled down: the row where it was on the screen (the sheet down by what came in above)", [a, z, quick2 - quick1]);
  await p.keyboard.press("Escape"); await p.waitForTimeout(500);

  // ④ カレンダーの設定: a 削除 pressed once gets smaller where it is (it asks once more): the sheet where it was
  await seed(p, "calendar");
  await tap(p, "#calSettings"); await p.waitForTimeout(700);
  ok((await sheetOpen(p)) && (await p.locator("dialog[open] button.del").count()) > 0, "④ カレンダーの設定, its 削除", await p.locator("dialog[open] button.del").count());
  await putAt(p, "dialog[open] button.del", 0, 400, "#daySheet"); await p.waitForTimeout(300);
  a = await at(p, "dialog[open] button.del");
  await tap(p, "dialog[open] button.del"); await p.waitForTimeout(900);
  z = await at(p, "dialog[open] button.del");
  ok(a.box > 100 && z.box === a.box && Math.abs(z.mid - a.mid) <= 2, "④ 削除 pressed once: the sheet where it was, the button too", [a, z]);
  await p.keyboard.press("Escape"); await p.waitForTimeout(500);

  // ⑤ 予定を追加's ほかの日にも入れる: what it opens is brought into sight by this app, as before (its own move, left to it)
  await seed(p, "calendar");
  await tap(p, "#calAdd"); await p.waitForTimeout(700);
  ok(await sheetOpen(p), "⑤ 予定を追加");
  await putAt(p, "#planManyBtn", 0, 600, "#daySheet"); await p.waitForTimeout(300);
  a = await at(p, "#planManyBtn");
  await tap(p, "#planManyBtn"); await p.waitForTimeout(1200);
  z = await at(p, "#planManyBtn");
  const many = await p.evaluate(() => { const r = document.getElementById("planMany").getBoundingClientRect(), s = document.getElementById("daySheet").getBoundingClientRect(); return { hidden: document.getElementById("planMany").hidden, top: Math.round(r.top), bottom: Math.round(r.bottom), sheet: Math.round(s.bottom) }; });
  ok(!many.hidden && z.box > a.box && many.bottom <= many.sheet + 1, "⑤ ほかの日にも入れる: what it opens brought into sight (the sheet moved by this app)", [a, z, many]);
  await p.keyboard.press("Escape"); await p.waitForTimeout(500);

  // ⑥ a goal's sheet at its foot, 分割を1回増やす: the chart is taken out and drawn anew, the sheet shorter for that moment
  // (the browser brought it up, and left it there): at its foot still
  await seed(p, "goal");
  await putAt(p, ".row-btn.nav", 0, 400, "", "ストレッチ"); await p.waitForTimeout(300);
  await tap(p, ".row-btn.nav", 0, "ストレッチ"); await p.waitForTimeout(900);
  ok((await sheetOpen(p)) && (await p.locator("#mSplitPlus").count()) === 1, "⑥ the goal's sheet");
  await p.evaluate(() => { const s = document.getElementById("daySheet"); s.scrollTop = s.scrollHeight; }); await p.waitForTimeout(400);
  a = await at(p, "#mSplitPlus");
  ok(a.max > 1000 && a.box >= a.max - 1 && a.top > 100 && a.top < 800, "⑥ the sheet at its foot, 分割を1回増やす in sight", a);
  const depth0 = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "goals"))[0].depth, P);
  await tap(p, "#mSplitPlus"); await p.waitForTimeout(1000);
  z = await at(p, "#mSplitPlus");
  const depth1 = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "goals"))[0].depth, P);
  ok(depth1 === depth0 + 1, "⑥ one more 分割", [depth0, depth1]);
  ok(Math.abs(z.box - a.box) <= 2 && Math.abs(z.top - a.top) <= 2, "⑥ the sheet where it was (at its foot), the button under the finger", [a, z]);
  await p.keyboard.press("Escape"); await p.waitForTimeout(500);

  // ⑨ 新しいToDo, its メモ long, the sheet at its foot: a letter typed there leaves the sheet where it is (the field was
  // made short for a moment to be measured, the sheet with it, and the browser brought the sheet up)
  await seed(p, "todo");
  await tap(p, "#td23Fab"); await p.waitForTimeout(700);
  ok((await sheetOpen(p)) && (await p.locator("#todoMemo").isVisible()), "⑨ 新しいToDo, its メモ");
  await tap(p, "#todoMemo"); await p.waitForTimeout(300);
  await p.keyboard.insertText(Array.from({ length: 60 }, (_, i) => "例のメモ " + (i + 1)).join("\n")); await p.waitForTimeout(400);
  await p.evaluate(() => { const s = document.getElementById("daySheet"); s.scrollTop = s.scrollHeight; }); await p.waitForTimeout(400);
  a = await at(p, "#todoMemo");
  const memo0 = await p.evaluate(() => { const m = document.getElementById("todoMemo"), r = m.getBoundingClientRect(); return { focus: document.activeElement === m, h: Math.round(r.height), bottom: Math.round(r.bottom), len: m.value.length, end: m.selectionStart }; });
  ok(memo0.focus && memo0.h > 1000 && a.max > 800 && a.box >= a.max - 1 && memo0.end === memo0.len && memo0.bottom > 100 && memo0.bottom < 852, "⑨ the メモ long, the sheet at its foot, the cursor at the メモ's end, in sight", [a, memo0]);
  await p.keyboard.type("a"); await p.waitForTimeout(500);
  z = await at(p, "#todoMemo");
  ok((await p.evaluate(() => document.getElementById("todoMemo").value.endsWith("60a"))) && Math.abs(z.box - a.box) <= 2 && Math.abs(z.top - a.top) <= 2, "⑨ a letter typed: the sheet where it was", [a, z]);

  // ⑩ the fields' letters, page by page and sheet by sheet: 16px or more (smaller, Safari zooms the page in as the
  // field is tapped, and leaves it so)
  const small = () => p.evaluate(() => [...document.querySelectorAll("input, textarea, select")].filter((e) => e.getClientRects().length && !/^(checkbox|radio|button|submit|reset|file|image|range|color|hidden)$/.test(e.type)).map((e) => [(e.id || e.name || String(e.className) || e.localName), parseFloat(getComputedStyle(e).fontSize)]));
  await seed(p, "home"); // (the ToDo begun in ⑨ is kept as a draft, and its sheet comes back with the app: put away)
  let seen = 0; const under = [];
  const sweep = async (where) => { const all = await small(); seen += all.length; for (const [n, f] of all) if (f < 16) under.push(`${where} ${n} ${f}px`); };
  for (const h of ["home", "calendar", "todo", "goal", "tsumi", "journal", "weight", "meal", "workout", "study", "routine", "money"]) {
    await show(p, h);
    await sweep(h);
    if (h === "money") for (const part of ["job", "stats", "book"]) { await tap(p, `#moneyParts button[data-part="${part}"]`); await p.waitForTimeout(500); await sweep("money " + part); }
  }
  for (const [h, sel, text] of [["calendar", "#calAdd"], ["calendar", "#calSettings"], ["todo", "#td23Fab"], ["todo", "#todoSettings"], ["goal", "#goalSettings"], ["goal", ".row-btn.nav", "ストレッチ"], ["money", "#moneySettings"], ["tsumi", "#tsumiSettings"], ["routine", "#rtSettings"], ["study", "#studySettings"], ["weight", "#wtSettings"], ["journal", "#jnSettings"]]) {
    await show(p, h);
    if (text) { await putAt(p, sel, 0, 400, "", text); await p.waitForTimeout(200); }
    await tap(p, sel, 0, text || ""); await p.waitForTimeout(800);
    if (!(await p.locator("dialog[open]").count())) under.push(`${h} ${sel}: no sheet`);
    await sweep(`${h} ${sel}`);
  }
  // a kind's list of 記録, its 数でしぼる and 期間・曜日でしぼる open
  await seed(p, "tsumi", { recs: true });
  await openList(p);
  await sweep("reclist");
  for (const sel of ["#rec3NumBtn", "#rec4SpanBtn"]) { await putAt(p, sel, 0, 300); await p.waitForTimeout(200); await tap(p, sel); await p.waitForTimeout(600); await sweep("reclist " + sel); }
  const boxes = await p.evaluate(() => ["rec3Lo", "rec3Hi", "rec4From", "rec4To"].map((id) => document.getElementById(id).getClientRects().length));
  ok(String(boxes) === "1,1,1,1", "⑩ 記録's list: the fields of 数でしぼる and 期間・曜日でしぼる showing", boxes);
  ok(seen > 60 && !under.length, "⑩ the fields' letters, on every page, in the sheets and in 記録's list: 16px or more", [seen, under]);
  // one that is smaller all the same (made so here): 16px as it is touched
  await seed(p, "todo");
  await p.evaluate(() => { document.getElementById("todoSearch").style.fontSize = "13px"; });
  const was = await p.evaluate(() => getComputedStyle(document.getElementById("todoSearch")).fontSize);
  await tap(p, "#todoSearch"); await p.waitForTimeout(400);
  const now = await p.evaluate(() => ({ f: getComputedStyle(document.getElementById("todoSearch")).fontSize, focus: document.activeElement?.id }));
  ok(was === "13px" && now.f === "16px" && now.focus === "todoSearch", "⑩ a field of 13px touched: 16px", [was, now]);

  // ⑪ ToDo's search: its 条件 are right under the field; one pressed is on, and stays where it is (the line that says
  // what is on came in above them, and they went down from under the finger)
  await seed(p, "todo");
  await tap(p, "#todoSearch"); await p.waitForTimeout(600);
  const chips = await p.evaluate(() => [...document.querySelectorAll("#td19Chips .td19-chip")].filter((e) => e.getClientRects().length).map((e) => e.textContent.trim()));
  ok(chips.includes("期限なし") && chips.includes("メモあり"), "⑪ the search's 条件", chips);
  for (const name of ["期限なし", "メモあり"]) {
    a = await at(p, "#td19Chips .td19-chip", 0, name);
    await tap(p, "#td19Chips .td19-chip", 0, name); await p.waitForTimeout(700);
    z = await at(p, "#td19Chips .td19-chip", 0, name);
    const on = await p.evaluate((name) => [...document.querySelectorAll("#td19Chips .td19-chip")].find((e) => e.textContent.trim() === name)?.getAttribute("aria-pressed"), name);
    ok(on === "true" && z && z.top === a.top && z.y === a.y, `⑪ ${name} pressed: on, where it was`, [a, z, on]);
  }

  // another phone (Chromium: a button takes the focus as it is tapped, the browser keeps the page's place itself)
  const q = await phone(b, WHEN); await guard(q);

  // ⑦ ToDo at its foot, its ＋ at the bottom right: the ＋ pressed, the sheet opens and the ＋ is out of the way: its room
  // under the list stays (the page was shorter by it, and moved up, at its foot), and the page where it was once the
  // sheet is gone
  await seed(q, "todo");
  const foot = () => q.evaluate(() => ({ y: Math.round(scrollY), docH: document.documentElement.scrollHeight, pad: getComputedStyle(document.getElementById("sec-todo")).paddingBottom, fab: !document.getElementById("td23Fab").hidden }));
  await q.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await q.waitForTimeout(400);
  const f0 = await foot();
  ok(f0.fab && f0.pad === "72px" && f0.y > 300, "⑦ ToDo at its foot, the ＋ showing, its room under the list", f0);
  await tap(q, "#td23Fab"); await q.waitForTimeout(700);
  const f1 = await foot();
  ok((await sheetOpen(q)) && !f1.fab, "⑦ the ＋ pressed: the sheet, the ＋ out of the way", f1);
  ok(f1.pad === "72px" && f1.docH === f0.docH && f1.y === f0.y, "⑦ its room stays: the page as long as it was, where it was", [f0, f1]);
  await q.keyboard.press("Escape"); await q.waitForTimeout(700);
  const f2 = await foot();
  ok(!(await sheetOpen(q)) && f2.fab && f2.y === f0.y && f2.docH === f0.docH, "⑦ the sheet gone: the page where it was", [f0, f2]);

  // ⑧ ToDo's groups, これから 200px down the screen, the first heading (期限切れ) out of sight above: これから folded by its
  // heading: the page where it was, the focus on the heading still (it went to the list's first heading, the page up
  // with it)
  await seed(q, "todo");
  const folds = await q.evaluate(() => [...document.querySelectorAll(".td10-fold")].map((e) => e.dataset.sec));
  ok(folds.join() === "期限切れ,あした,これから,期限なし", "⑧ ToDo's groups, a heading each", folds);
  const KORE = '.td10-fold[data-sec="これから"]';
  await putAt(q, KORE, 0, 200); await q.waitForTimeout(300);
  a = await at(q, KORE);
  const first = await at(q, ".td10-fold");
  const rows0 = await q.locator("#todoList li .check").count();
  ok(Math.abs(a.top - 200) <= 2 && first.top < 0, "⑧ これから's heading 200px down the screen, the first heading out of sight above", [a, first]);
  await tap(q, KORE); await q.waitForTimeout(700);
  z = await at(q, KORE);
  const st = await q.evaluate((KORE) => ({ folded: document.querySelector(KORE).getAttribute("aria-expanded") === "false", rows: document.querySelectorAll("#todoList li .check").length, focus: document.activeElement?.closest?.(".td10-fold")?.dataset.sec || document.activeElement?.localName }), KORE);
  ok(st.folded && st.rows === rows0 - 4, "⑧ これから folded: its four out of the list", [rows0, st]);
  ok(Math.abs(z.y - a.y) <= 2 && Math.abs(z.top - a.top) <= 2, "⑧ the page where it was, the heading under the finger", [a, z]);
  ok(st.focus === "これから", "⑧ the focus on the heading still", st);

  // ⑫ つみかさね in the evening, nothing stacked today: 「連続 … 日がとぎれそうです」 200px down the screen, the ＋ at the
  // top out of sight: pressed, the ＋'s kinds; 食事を記録, its sheet; closed: the page where it was
  const r = await iphone(b, { when: new Date(`${DAY}T19:00:00+09:00`) });
  await seed(r, "tsumi", { today: false });
  ok(await r.evaluate(() => !document.getElementById("ts7PinchLine").hidden && /とぎれそうです/.test(document.getElementById("ts7PinchBtn").textContent)), "⑫ つみかさね, 連続…とぎれそうです");
  await putAt(r, "#ts7PinchBtn", 0, 200); await r.waitForTimeout(300);
  a = await at(r, "#ts7PinchBtn");
  ok(a.y > 200 && (await r.evaluate(() => document.getElementById("tsumiAdd").getBoundingClientRect().bottom < 0)), "⑫ it 200px down the screen, the ＋ at the top out of sight", a);
  await tap(r, "#ts7PinchBtn"); await r.waitForTimeout(600);
  ok(await r.evaluate(() => document.getElementById("tsumiAddMenu").open), "⑫ pressed: the ＋'s kinds");
  await tap(r, "#tsumiAddGroup .ts-add-btn", 0, "食事を記録"); await r.waitForTimeout(800);
  ok(await sheetOpen(r), "⑫ 食事を記録: its sheet");
  await tap(r, "#sheetCancel"); await r.waitForTimeout(800);
  z = await at(r, "#ts7PinchBtn");
  ok(!(await sheetOpen(r)) && z.y === a.y && z.top === a.top, "⑫ the sheet closed: the page where it was", [a, z]);

  // ⑬ a letter typed. 目標の「目標やマスを探す」 236px down the screen: a letter in it, and a card above it goes (the
  // field went up with it, from under the eyes): the field where it was, and so as the letter is taken out again
  await seed(p, "goal");
  const shown = (id) => p.evaluate((id) => !!document.getElementById(id).getClientRects().length, id);
  await putAt(p, "#goalFind", 0, 236); await p.waitForTimeout(300);
  a = await at(p, "#goalFind");
  ok(Math.abs(a.top - 236) <= 2 && (await shown("goalNext")), "⑬ 目標's search 236px down the screen, a card (次の一歩) above it", a);
  await tap(p, "#goalFind"); await p.waitForTimeout(600);
  z = await at(p, "#goalFind");
  ok(z.top === a.top && z.y === a.y && (await p.evaluate(() => document.activeElement?.id)) === "goalFind", "⑬ tapped: the cursor in it, the page where it was", [a, z]);
  await p.keyboard.type("読"); await p.waitForTimeout(700);
  z = await at(p, "#goalFind");
  ok((await shown("goalFound")) && !(await shown("goalNext")) && z.docH < a.docH, "⑬ a letter typed: what is found shows, the card above the field gone", [a, z]);
  ok(Math.abs(z.top - a.top) <= 2, "⑬ the field where it was", [a, z]);
  await p.keyboard.press("Backspace"); await p.waitForTimeout(700);
  z = await at(p, "#goalFind");
  ok((await shown("goalNext")) && z.docH === a.docH && Math.abs(z.top - a.top) <= 2 && Math.abs(z.y - a.y) <= 2, "⑬ the letter taken out: the card back, the field where it was", [a, z]);
  // 家計簿の「明細を探す」 120px down the screen, forty 明細 under it: a letter that leaves five of them (the page shorter
  // than where it is scrolled to: the browser brought it up, the field down): room at the page's foot, as far as the
  // screen's foot, the field where it was; the room goes as the letter is taken out (the list long again)
  await seed(p, "money", { book: true });
  const book = async () => ({ rows: await p.evaluate(() => document.querySelectorAll("#exList > li:not(.dayhead):not(.empty)").length), ...(await mark(p)) });
  await putAt(p, "#exFind", 0, 120); await p.waitForTimeout(300);
  a = await at(p, "#exFind");
  const b0 = await book();
  ok(Math.abs(a.top - 120) <= 2 && a.y > 100 && b0.rows === 40 && !b0.room, "⑬ 家計簿's search 120px down the screen, forty 明細 under it", [a, b0]);
  await tap(p, "#exFind"); await p.waitForTimeout(600);
  await p.keyboard.type("交"); await p.waitForTimeout(700);
  z = await at(p, "#exFind");
  const b1 = await book();
  ok(b1.rows === 5 && b1.room > 0 && b1.docH === b1.room && b1.docH < b0.docH, "⑬ a letter typed: five 明細 left, the page as long as its room alone (shorter by itself)", [a, b0, b1]);
  ok(Math.abs(z.top - a.top) <= 2 && Math.abs(z.y - a.y) <= 2 && b1.room === b1.y + b1.view, "⑬ the field where it was: room at the page's foot, as far as the screen's foot", [a, z, b1]);
  await p.keyboard.press("Backspace"); await p.waitForTimeout(700);
  z = await at(p, "#exFind");
  const b2 = await book();
  ok(b2.rows === b0.rows && !b2.room && z.docH === a.docH && Math.abs(z.top - a.top) <= 2, "⑬ the letter taken out: the list back, the room gone, the field where it was", [a, z, b2]);
  // the cursor taken out of the field: nothing moves (the room is not taken back from under the page); the page
  // scrolled up by 100px: the room 100px less; scrolled to its top: the room gone
  await p.keyboard.type("交"); await p.waitForTimeout(700);
  const b3 = await book();
  await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(500);
  z = await at(p, "#exFind");
  const b4 = await book();
  ok(b3.room > 0 && b4.room === b3.room && b4.y === b3.y && Math.abs(z.top - a.top) <= 2, "⑬ the cursor out of the field: the page and its room as they were", [b3, b4, z]);
  await p.evaluate(() => window.scrollBy(0, -100)); await p.waitForTimeout(400);
  const b5 = await book();
  ok(b5.y === b4.y - 100 && b5.room === b4.room - 100 && b5.docH === b5.room, "⑬ scrolled up by 100px: the room 100px less", [b4, b5]);
  await p.evaluate(() => window.scrollBy(0, -5000)); await p.waitForTimeout(400);
  const b6 = await book();
  ok(b6.y === 0 && !b6.room && b6.docH < b5.docH, "⑬ scrolled to the top: the room gone", [b5, b6]);

  // ⑭ 記録's list of 食事, forty-some days. A word that finds nothing, typed with the page at its top (nowhere to move
  // the page to): the line over the field (○ 日分・新しい順) stays, though with nothing in it: the field where it was
  await seed(p, "tsumi", { recs: true });
  await openList(p);
  const words = (sel) => p.evaluate((sel) => document.querySelector(sel).textContent.replace(/\s+/g, " ").trim(), sel);
  const days = () => p.evaluate(() => document.querySelectorAll("#recList [data-day]").length);
  a = await at(p, "#recSearch");
  const n0 = await days();
  ok(a.y === 0 && n0 > 40 && /^\d+ 日分・新しい順$/.test(await words("#recListNote")), "⑭ 食事's list at its top, forty-some days", [a, n0, await words("#recListNote")]);
  await tap(p, "#recSearch"); await p.waitForTimeout(600);
  await p.keyboard.type("ぬ"); await p.waitForTimeout(700);
  z = await at(p, "#recSearch");
  ok((await days()) === 0 && (await words("#recListNote")) === "" && (await high(p, "#recListNote")) > 10, "⑭ a word that finds nothing: no days, the line over the field empty but kept", [await days(), await high(p, "#recListNote")]);
  ok(z.y === 0 && z.top === a.top, "⑭ the field where it was", [a, z]);
  await p.keyboard.press("Backspace"); await p.waitForTimeout(700);
  z = await at(p, "#recSearch");
  ok((await days()) === n0 && z.y === 0 && z.top === a.top, "⑭ the word taken out: the days back, the field where it was", [a, z]);
  await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(300);

  // 古い順にする 150px down the screen, the page scrolled: pressed, the oldest day first, the page and the button where
  // they were (the page went to its top)
  await putAt(p, "#rec2Order", 0, 150); await p.waitForTimeout(300);
  a = await at(p, "#rec2Order");
  const dayTop = () => p.evaluate(() => document.querySelector("#recList [data-day]").dataset.day);
  const d0 = await dayTop();
  ok(a.y > 60 && Math.abs(a.top - 150) <= 2 && (await words("#rec2Order")) === "古い順にする" && d0 === DAY, "⑭ 古い順にする 150px down the screen, the page scrolled", [a, d0]);
  await tap(p, "#rec2Order"); await p.waitForTimeout(800);
  z = await at(p, "#rec2Order");
  ok((await words("#rec2Order")) === "新しい順にする" && (await dayTop()) === add(-46), "⑭ pressed: the oldest day first", [await words("#rec2Order"), await dayTop()]);
  ok(z.y === a.y && z.top === a.top, "⑭ the page and the button where they were", [a, z]);
  await tap(p, "#rec2Order"); await p.waitForTimeout(800);
  z = await at(p, "#rec2Order");
  ok((await words("#rec2Order")) === "古い順にする" && (await dayTop()) === d0 && z.y === a.y && z.top === a.top, "⑭ pressed again: the newest first, where they were", [a, z]);

  // kcal の多い順にする, beside it: pressed, the days by their kcal, 古い順にする out of sight with its place kept (taken
  // out, the button pressed went up a row from under the finger), the page where it was; and so pressed again
  const order = () => p.evaluate(() => { const e = document.getElementById("rec2Order"), r = e.getBoundingClientRect(); return [getComputedStyle(e).visibility, Math.round(r.top), Math.round(r.width)]; });
  a = await at(p, "#rec6RankBtn");
  const o0 = await order();
  ok((await words("#rec6RankBtn")) === "kcal の多い順にする" && o0[0] === "visible" && o0[1] === z.top, "⑭ kcal の多い順にする beside 古い順にする", [a, o0]);
  await tap(p, "#rec6RankBtn"); await p.waitForTimeout(800);
  z = await at(p, "#rec6RankBtn");
  const o1 = await order();
  ok((await words("#rec6RankBtn")) === "日付の順にもどす" && (await dayTop()) === add(-4), "⑭ pressed: the day of the most kcal (the 10th, five 食事) first", [await words("#rec6RankBtn"), await dayTop()]);
  ok(z.y === a.y && z.top === a.top && o1[0] === "hidden" && o1[1] === o0[1] && o1[2] === o0[2], "⑭ the page and the button where they were: 古い順にする out of sight, its place kept", [a, z, o0, o1]);
  await tap(p, "#rec6RankBtn"); await p.waitForTimeout(800);
  z = await at(p, "#rec6RankBtn");
  ok((await words("#rec6RankBtn")) === "kcal の多い順にする" && (await dayTop()) === d0 && z.y === a.y && z.top === a.top && String(await order()) === String(o0), "⑭ pressed again: by the date, all where it was", [a, z, await order()]);

  // 名前ごとに見る 200px down the screen: pressed, three names for forty-some days (the page shorter than where it is
  // scrolled to: the browser brought it up, the button down from under the finger): the button and the page where they
  // were, room kept at the page's foot as far as the screen's foot; scrolled back to the top, the room is gone
  await putAt(p, "#rec10NamesBtn", 0, 200); await p.waitForTimeout(300);
  a = await at(p, "#rec10NamesBtn");
  const m0 = await mark(p);
  ok(a.y > 150 && Math.abs(a.top - 200) <= 2 && !m0.room && (await words("#rec10NamesBtn")) === "名前ごとに見る", "⑭ 名前ごとに見る 200px down the screen, the page scrolled, no room kept", [a, m0]);
  await tap(p, "#rec10NamesBtn"); await p.waitForTimeout(800);
  z = await at(p, "#rec10NamesBtn");
  const m1 = await mark(p);
  ok((await words("#rec10NamesBtn")) === "日ごとに見る" && (await days()) === 0 && m1.docH < m0.docH, "⑭ pressed: by the names, the page shorter", [m0, m1]);
  ok(z.y === a.y && z.top === a.top, "⑭ the page and the button where they were", [a, z]);
  ok(m1.room === m1.y + m1.view && m1.docH === m1.room, "⑭ room kept at the page's foot: as far as the screen's foot, the page no longer than that", m1);
  await p.evaluate(() => window.scrollBy(0, -5000)); await p.waitForTimeout(400);
  const m2 = await mark(p);
  ok(m2.y === 0 && !m2.room && m2.docH < m1.docH, "⑭ scrolled to the top: the room gone, the page as long as it is", [m1, m2]);

  ok(!r.errs.length, "no errors (つみかさね)", r.errs);
  ok(!r.real.length, "the real push server not asked (つみかさね)", r.real);

  ok(!q.errs.length, "no errors (another phone)", q.errs);
  ok(!q.real.length, "the real push server not asked (another phone)", q.real);
  ok(!p.errs.length, "no errors", p.errs);
  ok(!p.real.length, "the real push server not asked", p.real);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
