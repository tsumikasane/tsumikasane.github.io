// ToDo ④⑤⑥⑦: a free time for it, (several at once: taken out, 2026-12-06), (いつものセット: taken out, 2026-12-03, its sets
// kept), the done ones looked back on
process.env.URL0 = process.env.URL0 || "http://localhost:8768/";
const { chromium } = require("playwright");
const { URL0, P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-10"; // a Tuesday
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim(), sel);
const toast = (p) => p.evaluate(() => [...document.querySelectorAll(".toast.show")].map((x) => x.innerText.replace(/\s+/g, " ")).join(" / "));
const menu = (p) => p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup .ask-btn")].map((x) => x.textContent));
const pressMenu = async (p, words) => { const b = p.locator("#todoMenuGroup .ask-btn", { hasText: words }).first(); await b.dispatchEvent("pointerdown"); await b.click(); await p.waitForTimeout(400); };
const todo = (id, text, extra = {}) => ({ id, text, done: false, createdAt: T(today) + id.charCodeAt(0), ...extra });
const DATA = {
  todos: [
    todo("a", "レポート", { due: addDays(today, 2), mins: 90, labelId: "tl1" }),
    todo("b", "牛乳を買う", { due: today, listId: "L1" }),
    todo("c", "卵を買う", { due: today, listId: "L1", moved: 1 }),
    todo("d", "申込書", { due: addDays(today, -1) }),
    todo("e", "本を読む"),
  ],
  todoLists: [{ id: "L1", name: "買い物", createdAt: 1 }, { id: "L2", name: "大学", createdAt: 2 }],
  todoLabels: [{ id: "tl1", name: "大学", color: "blue", createdAt: 1 }],
  labels: [{ id: "tl1", name: "大学", color: "blue", createdAt: 1 }],
  events: [{ id: "e1", date: today, title: "授業", time: "10:00", endTime: "12:30", createdAt: 1 }, { id: "e2", date: today, title: "ゼミ", time: "13:00", endTime: "15:00", createdAt: 1 }],
  shifts: [{ id: "s1", date: today, start: "17:00", end: "21:00", rest: 0, jobId: "j1", createdAt: 1 }],
  settings: [{ id: "jobs", items: [{ id: "j1", name: "コンビニ", wage: 1100, fare: 0, cutoff: 0, payday: 25 }], updatedAt: 1 }, { id: "todoListSplit", at: 1, updatedAt: 1 }, { id: "todoLabelSplit", at: 1, updatedAt: 1 }],
};
async function open(b, when = "08:30", data = DATA) {
  const p = await phone(b, at(when, today), { deviceScaleFactor: 1 });
  await seed(p, data, "todo");
  return p;
}
const editRow = async (p, text) => { await p.locator("#todoList li", { hasText: text }).locator(".row-link").first().click(); await p.waitForTimeout(600); };
// the message's 元に戻す, taken out at the user's call (2026-12-02, tools/REMOVED.md): the message shows, alone
const noUndo = (p) => p.evaluate(() => !!document.querySelector("#status.show, #sheetStatus.show") && ![...document.querySelectorAll("#status button, #sheetStatus button")].some((b) => b.textContent.includes("元に戻す")));
// what's kept, all of it (keep), put back as it was the way another tab of the app saving would (putBack: its storage
// listener takes the records up, the page left as it is): what these steps took back with 元に戻す, for the ones after
const keep = (p) => p.evaluate(() => JSON.stringify(Object.entries(localStorage)));
async function putBack(p, kept) {
  const q = await p.context().newPage();
  await q.goto(new URL("__blank__", p.url()).href); // (the same site, not the app)
  await q.evaluate((kept) => { const was = new Map(JSON.parse(kept)); for (const k of Object.keys(localStorage)) if (!was.has(k)) localStorage.removeItem(k); for (const [k, v] of was) if (localStorage.getItem(k) !== v) localStorage.setItem(k, v); }, kept);
  await q.close(); await p.waitForTimeout(600);
}

(async () => {
  const b = await chromium.launch();
  let p = await open(b, "11:00");
  // ④ a free time: レポート (90 min, due in 2 days) — today 12:30〜13:00 too short, 15:00〜17:00 fits
  await editRow(p, "レポート");
  ok(await p.isVisible("#recSlot") && !(await p.$("#recFocus")), "④ in its sheet (the timer on it taken out, 2026-11-21)");
  await p.click("#recSlot"); await p.waitForTimeout(300);
  const slots = await p.evaluate(() => [...document.querySelectorAll("#recSlots .chip-btn")].map((x) => x.textContent));
  ok(slots[0] === "きょう 15:00〜16:30" && slots[1] === "あした 08:00〜09:30" && !slots.some((x) => x.includes("12:30")), "④ the free times that hold 1 時間 30 分 (授業 till 12:30, 30 分 to ゼミ too short)", slots);
  await p.locator("#recSlots .chip-btn").nth(0).click(); await p.waitForTimeout(600);
  let ev = (await ls(p, "events")).find((e) => e.title === "レポート");
  ok(ev && ev.date === today && ev.time === "15:00" && ev.endTime === "16:30" && ev.labelId === "tl1", "④ made a plan there, with its label", ev);
  ok((await toast(p)).includes("きょう 15:00〜16:30に予定を入れました"), "④ said", await toast(p));
  ok(await noUndo(p), "④ said, with no 元に戻す"); // (the message's 元に戻す: taken out at the user's call, 2026-12-02)
  // ④ the calendar's free hours turned off: still offered here
  await p.evaluate(({ P }) => { const s = JSON.parse(localStorage.getItem(P + "settings")); s.push({ id: "calendar", free: false, updatedAt: 1 }); localStorage.setItem(P + "settings", JSON.stringify(s)); }, { P });
  await p.reload(); await p.waitForTimeout(700);
  await editRow(p, "牛乳を買う");
  await p.click("#recSlot"); await p.waitForTimeout(300);
  ok((await txt(p, "#recSlots")).includes("かかる時間が決まっていないので、30 分で探しました") && await p.locator("#recSlots .chip-btn").count() > 0, "④ none set: 30 分, while the calendar hides them", await txt(p, "#recSlots"));
  await p.keyboard.press("Escape"); await p.waitForTimeout(600);

  // ⑤ several at once (選択して、まとめて変える: taken out at the user's call, 2026-12-06, tools/REMOVED.md): not in その他
  // nor in a row's menu, no bar or head for it; a row's ring checks it off and its name opens it, as before; the ToDos kept.
  // (その他's 並べ替える, there till then: taken off at the user's call, 2026-12-09, a row held down and moved instead,
  // suites/todoholdsort)
  await p.click("#todoMore"); await p.waitForTimeout(300);
  const more = await menu(p);
  ok(!more.some((w) => w.includes("選択して") || w.includes("まとめて変える")) && !more.includes("並べ替える") && more.includes("完了のふりかえり") && !more.some((w) => w.includes("集中タイマー")), "⑤ その他: no 選択して、まとめて変える (taken out, 2026-12-06) nor 並べ替える (taken off, 2026-12-09); ⑦ there (the timer taken out, 2026-11-21)", more);
  await p.keyboard.press("Escape"); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('#todoList [data-check="b"]').closest("li").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }))); await p.waitForTimeout(300);
  const rowMenu = await menu(p);
  ok(rowMenu.length > 3 && !rowMenu.some((w) => w.includes("選択して") || w.includes("まとめて変える")) && rowMenu.includes("複製") && rowMenu.includes("削除"), "⑤ a row's menu: no 選択して、まとめて変える; 複製 and 削除 there", rowMenu);
  await p.keyboard.press("Escape"); await p.waitForTimeout(400);
  ok(!(await p.$("#tdSelBar")) && !(await p.$("#tdSelHead")) && !(await p.$("#todoList li.picked, #todoList .check.pick")) && await p.isVisible("#sec-todo .td-tools") && !(await p.evaluate(() => document.documentElement.classList.contains("td-selecting"))), "⑤ no bar or head for picking; the tools as they were");
  const kept5 = await keep(p);
  await p.locator("#todoList li", { hasText: "牛乳を買う" }).locator(".check").click(); await p.waitForTimeout(500);
  ok((await ls(p, "todos")).find((t) => t.id === "b").done === true, "⑤ a row's ring checks it off, as before");
  await putBack(p, kept5);
  ok(!(await ls(p, "todos")).find((t) => t.id === "b").done, "⑤ (put back as it was kept): to do again");
  await editRow(p, "卵を買う");
  ok(await p.evaluate(() => document.getElementById("daySheet").open), "⑤ a row's name opens it, as before");
  await p.keyboard.press("Escape"); await p.waitForTimeout(600);
  ok(JSON.stringify((await ls(p, "todos")).map((t) => t.id).sort()) === JSON.stringify(["a", "b", "c", "d", "e"]), "⑤ the ToDos all kept");

  // ⑥ a set made before (todoSets): no chip for it in the new ToDo's sheet, nor いつものセット in 編集; kept as it was
  const SETS = { id: "todoSets", list: [{ id: "s1", name: "買い出し", items: [{ text: "牛乳を買う", listId: "L1" }, { text: "卵を買う", listId: "L1" }] }], updatedAt: 1 };
  await p.evaluate(({ P, SETS }) => { const s = JSON.parse(localStorage.getItem(P + "settings") || "[]").filter((x) => x.id !== "todoSets"); s.push(SETS); localStorage.setItem(P + "settings", JSON.stringify(s)); }, { P, SETS });
  await p.reload(); await p.waitForTimeout(700);
  await p.click("#todoAdd"); await p.waitForTimeout(500);
  ok(!(await p.$("#todoSetPick")) && !(await p.evaluate(() => document.getElementById("todoForm").innerText.includes("いつものセット"))), "⑥ the new ToDo's sheet: no いつものセット's chips (taken out, 2026-12-03)");
  await p.keyboard.press("Escape"); await p.waitForTimeout(600);
  await p.click("#todoSettings"); await p.waitForTimeout(500);
  ok(!(await p.$("#tdSetRows")) && !(await p.$("#tdSetAdd")) && !(await p.evaluate(() => [...document.querySelectorAll("h3.group-head")].some((h) => h.textContent === "いつものセット"))), "⑥ in 編集: no いつものセット");
  const setsNow = (await ls(p, "settings")).find((x) => x.id === "todoSets");
  ok(JSON.stringify(setsNow) === JSON.stringify(SETS), "⑥ the set made before kept as it was", setsNow);
  ok(await p.isVisible("#tdRemindAt") && !(await p.$("#focusWork")) && !(await p.$("#focusRest")), "① in 編集 (the timer's lengths taken out, 2026-11-21)");
  await p.keyboard.press("Escape"); await p.waitForTimeout(600);

  // ⑦ looked back on: this week (Sun 11/8 – Sat 11/14), the week before, this month
  const done = (id, d, due, labelId, listId) => ({ id, text: id, done: true, doneAt: T(d, 12), due, labelId, listId, createdAt: 1 });
  await p.evaluate(({ P, list }) => { const td = JSON.parse(localStorage.getItem(P + "todos")); td.push(...list); localStorage.setItem(P + "todos", JSON.stringify(td)); }, { P, list: [
    done("x1", "2026-11-09", "2026-11-09", "tl1", "L2"), done("x2", "2026-11-09", "2026-11-08", "tl1"), done("x3", today, undefined, undefined, "L1"),
    done("x4", "2026-11-03", "2026-11-05"), done("x5", "2026-11-02"),
  ] });
  await p.evaluate(({ P }) => { const s = JSON.parse(localStorage.getItem(P + "settings")); s.push({ id: "focusLog", days: { "2026-11-09": 50, "2026-11-10": 25, "2026-11-01": 30 }, updatedAt: 1 }); localStorage.setItem(P + "settings", JSON.stringify(s)); }, { P });
  await p.reload(); await p.waitForTimeout(700);
  await p.click("#todoMore"); await p.waitForTimeout(300); await pressMenu(p, "完了のふりかえり"); await p.waitForTimeout(400);
  let rev = await txt(p, "#tdRevBody");
  ok(rev.includes("11/8〜11/14") && /3 件 完了 （先週は 2 件・\+1）/.test(rev) && rev.includes("期限までに完了 1/2 件（50%）") && !rev.includes("集中した時間"), "⑦ this week: 3, the week before 2, by the 期限 1 of 2 (not the time focused, 2026-11-21)", rev);
  ok(rev.includes("リストごと") && /大学 1 件/.test(rev) && /リストなし 1 件/.test(rev) && /ラベルごと/.test(rev) && /大学 2 件/.test(rev), "⑦ by list and by label", rev);
  ok(await p.locator("#tdRevBody path.td-bar").count() === 2, "⑦ a bar a day with any");
  await p.locator("#tdRevBody .seg button", { hasText: "今月" }).click(); await p.waitForTimeout(300);
  rev = await txt(p, "#tdRevBody");
  ok(rev.includes("11/1〜11/30") && /5 件 完了/.test(rev) && !rev.includes("集中した時間"), "⑦ this month", rev);
  ok(await p.evaluate(() => document.getElementById("sheetTitle").textContent) === "完了のふりかえり", "⑦ in the sheet, titled");
  await p.screenshot({ path: __dirname + "/shots/t-review.png" });
  ok(!p.errs.length, "no errors: " + p.errs.join(" | "));
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
})();
