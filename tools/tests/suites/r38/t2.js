// ToDo その8: the edges, through the hook build at 8783 (③ and ⑤ taken out 2026-11-21, the user's call)
process.env.URL0 = process.env.URL0 || "http://localhost:8783/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const todo = async (p, id) => (await ls(p, "todos")).find((t) => t.id === id);
const flat = (s) => (s ?? "").replace(/[\s   ]+/g, "");
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText ?? null, sel).then(flat);
const status = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus").textContent].join("｜")).then(flat);
const W = (p, f, ...a) => p.evaluate(({ f, a }) => window.__td8[f](...a), { f, a });
const E = (p, fn, arg) => p.evaluate(fn, arg);
const hold = async (p, id) => { await p.evaluate((id) => document.querySelector(`#todoList [data-check="${id}"]`).closest("li").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), id); await p.waitForTimeout(300); };
const items = (p) => p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent));
const press = async (p, words) => { await p.locator("#todoMenuGroup button", { hasText: words }).first().click(); await p.waitForTimeout(500); };
const rowSub = (p, id) => p.evaluate((id) => document.querySelector(`#todoList [data-check="${id}"]`)?.closest("li")?.querySelector(".sub.due")?.innerText ?? null, id).then(flat);
const shown = (p, id) => p.evaluate((id) => !!document.querySelector(`#todoList [data-check="${id}"]`), id);
const at = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
async function open(b, when, data = D.all(), o = {}) {
  const p = await phone(b, new Date(when), { deviceScaleFactor: 1, ...o });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await seed(p, data, "todo"); await p.waitForTimeout(1200);
  return p;
}
(async () => {
  const b = await chromium.launch();
  let p = await open(b, "2026-11-11T08:30:00+09:00");

  // ---- ① the turns
  const nx = (t) => W(p, "nextOf", t);
  ok(await nx({ text: "x", due: "2026-11-30", repeat: "every3m", repeatFrom: "2026-08-31" }) === "2027-02-28", "① 3か月ごと from the 31st: 2/28", await nx({ text: "x", due: "2026-11-30", repeat: "every3m", repeatFrom: "2026-08-31" }));
  ok(await nx({ text: "x", due: "2027-02-28", repeat: "every3m", repeatFrom: "2026-08-31" }) === "2027-05-31", "① and back to the 31st (5/31)");
  ok(await nx({ text: "x", due: "2026-11-11", repeat: "every2y" }) === "2028-11-11", "① 2年ごと");
  ok(await nx({ text: "x", due: "2026-11-11", repeat: "every10d", repeatUntil: "2026-11-20" }) === null && await nx({ text: "x", due: "2026-11-11", repeat: "every9d", repeatUntil: "2026-11-20" }) === "2026-11-20", "① いつまで kept");
  ok(await nx({ text: "x", due: "2026-11-01", repeat: "every3d" }) === "2026-11-13", "① one late: the next turn after today, on its days (11/13)", await nx({ text: "x", due: "2026-11-01", repeat: "every3d" }));
  ok(await nx({ text: "x", due: "2026-11-11", repeat: "after2m" }) === "2027-01-11", "① 完了から2か月後");
  ok([await W(p, "keyOf", "every", 1, "d"), await W(p, "keyOf", "every", 7, "d"), await W(p, "keyOf", "every", 2, "w"), await W(p, "keyOf", "every", 12, "m"), await W(p, "keyOf", "after", 7, "d"), await W(p, "keyOf", "after", 3, "d"), await W(p, "keyOf", "every", 0, "d"), await W(p, "keyOf", "every", 25, "m")].join()
    === "daily,weekly,biweekly,yearly,after1w,after3d,,", "① the same as one there is that one; out of range none");
  ok((await W(p, "parse", "ゴミ出し 毎週月・木")).repeat === "weekly" && (await W(p, "parse", "掃除 毎日")).repeat === "daily", "① the words there were still read");
  ok(!(await W(p, "parse", "3日にレポート")).repeat, "① 3日 alone is a day, not 3日ごと", await W(p, "parse", "3日にレポート"));
  // rested (その6 ④): the first of its turns after
  await hold(p, "rp3"); await press(p, "繰り返しを休む"); await press(p, "1週間");
  const rp = await todo(p, "rp3");
  ok(["2026-11-20", "2026-11-17"].includes(rp.due) && rp.repeat === "every3d", "① 繰り返しを休む: on one of its turns", rp);
  ok(await p.evaluate(() => !document.querySelector('#todoList [data-check="rp3"]')), "① rested: out of the way (under あとで)");
  await hold(p, "r1");
  ok(!(await items(p)).some((x) => x.startsWith("いつかやるに移す")), "② not a repeat into いつかやる", await items(p));
  await p.click("#todoMenuNo"); await p.waitForTimeout(300);

  // ---- ② found when looked for; not on the board (いまやるなら: taken out, 2026-11-24)
  await p.fill("#todoSearch", "ギター"); await p.dispatchEvent("#todoSearch", "input"); await p.waitForTimeout(400);
  ok(await shown(p, "sd1"), "② found when looked for (open)");
  await p.fill("#todoSearch", ""); await p.dispatchEvent("#todoSearch", "input"); await p.waitForTimeout(300);
  ok(!(await W(p, "board")).some((id) => id === "sd1" || id === "sd2"), "② not on the board");

  // ---- ④ on a list's tab, none; 決めない
  await W(p, "setting", "td8Goal", { n: 5, updatedAt: Date.now() }); await W(p, "render"); await p.waitForTimeout(400);
  ok(!(await p.isHidden("#td8GoalCard")), "④ on すべて");
  await p.locator("#todoTabs button", { hasText: "大学" }).click(); await p.waitForTimeout(400);
  ok(await p.isHidden("#td8GoalCard"), "④ not on a list's tab");
  await p.locator("#todoTabs button", { hasText: "ぜんぶ" }).click(); await p.waitForTimeout(400);

  await p.context().clock.setFixedTime(new Date("2026-11-11T08:40:00+09:00")); // (⑤ 5分だけ taken out, 2026-11-21: the clock as it had it)

  // ---- ⑦⑧ a list added goes last (from the tabs' ＋, its name asked: the lists in ToDo's 編集 taken out at the user's
  // call, 2026-12-09, tools/REMOVED.md); the tab showing put away goes to すべて
  await W(p, "list", "l-pack", { order: 0 }); await W(p, "list", "l-uni", { order: 1 }); await W(p, "list", "l-job", { order: 2 }); await p.waitForTimeout(400);
  ok((await W(p, "lists")).map((l) => l.name).join() === "持ち物,大学,バイト,前期の授業", "⑦ in the order given", (await W(p, "lists")).map((l) => l.name));
  await p.click("#todoTabs .td-tab.add"); await p.waitForTimeout(400);
  await p.fill("#tsTextInput", "新しいリスト"); await p.click("#tsTextSave"); await p.waitForTimeout(600);
  const nl = (await W(p, "lists")).filter((l) => !l.archived).pop();
  ok(nl?.name === "新しいリスト" && (await W(p, "tab")) === nl.id && await p.evaluate(() => document.querySelector('#todoTabs [aria-pressed="true"]')?.textContent.startsWith("新しいリスト")), "⑦ a new one last, its tab showing", (await W(p, "lists")).map((l) => l.name));
  await p.locator("#todoTabs button", { hasText: "バイト" }).click(); await p.waitForTimeout(400);
  // (put away as from another device: しまう itself taken out at the user's call, 2026-12-17, tools/REMOVED.md)
  await W(p, "list", "l-job", { archived: true, archivedAt: Date.now() }); await p.waitForTimeout(500);
  ok((await W(p, "tab")) === "" && await p.evaluate(() => document.querySelector('#todoTabs [aria-pressed="true"]')?.textContent.startsWith("ぜんぶ")), "⑧ the tab showing put away: ぜんぶ");
  const al = await W(p, "alarms", at("2026-11-11", "08:40"));
  ok(!al.some((a) => /old2/.test(a.tag)) && (await W(p, "dueCount")) >= 0, "⑧ no お知らせ for one put away (前期の授業)");

  // ---- ⑨ a list gone: none fit, nothing said and the list hidden (its 「…に合うToDoはありません。」 taken out at the user's call, 2026-12-18)
  await W(p, "setting", "td8Views", { list: [{ id: "v1", name: "消えたリスト", listId: "l-gone" }, { id: "v2", name: "すぐ終わる", mins: 15 }], updatedAt: Date.now() });
  await W(p, "view", { filter: "c:v1" }); await p.waitForTimeout(400);
  ok(!(await p.$("#todoList .empty")) && await p.evaluate(() => document.getElementById("todoList").hidden && !document.body.innerText.includes("に合うToDoはありません")), "⑨ none fit: nothing said, the list hidden (2026-12-18)", await txt(p, "#todoList"));
  await W(p, "view", { filter: "c:v2" }); await p.waitForTimeout(400);
  const ids = await p.evaluate(() => [...document.querySelectorAll("#todoList [data-check]")].map((x) => x.dataset.check));
  ok(ids.join() === "c", "⑨ 15分以内: メールに返信 alone", ids);
  await W(p, "setting", "td8Views", { list: [], updatedAt: Date.now() }); await W(p, "render"); await p.waitForTimeout(400);
  ok((await W(p, "viewNow")) === "" && !(await p.$("#todoList .empty")), "⑨ gone: the list back to all");
  ok(!p.errs.length, "no errors (phone)", p.errs);
  await p.context().close();

  // ---- ⑩ the keys not while a menu is open (nor while putting in order, till its way in, その他's 並べ替える, was taken off
  // at the user's call, 2026-12-09, tools/REMOVED.md: a row held down and moved instead, suites/todoholdsort; nor while
  // picking, till ToDo's ⑤ was taken out, 2026-12-06)
  p = await open(b, "2026-11-11T08:30:00+09:00", D.all(), { viewport: { width: 1280, height: 860 }, isMobile: false, hasTouch: false });
  await p.click("#todoMore"); await p.waitForTimeout(300);
  await p.keyboard.press("n"); await p.waitForTimeout(300);
  ok(!(await p.evaluate(() => document.getElementById("daySheet").open)), "⑩ not with a menu open");
  await p.click("#todoMenuNo"); await p.waitForTimeout(300);
  await p.click("#todoMore"); await p.waitForTimeout(300);
  const items10 = await p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim()));
  await p.click("#todoMenuNo"); await p.waitForTimeout(300);
  ok(items10.length > 3 && !items10.includes("並べ替える") && !(await p.isVisible("#tdSortHead")), "⑩ その他: no 並べ替える (taken off, 2026-12-09)", items10);
  ok(!p.errs.length, "no errors (computer)", p.errs);
  console.log(fails ? `${fails} FAILED` : "ALL OK");
  await b.close();
})();
