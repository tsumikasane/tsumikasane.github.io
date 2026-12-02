// The message at the foot (#status on the page, #sheetStatus in the day sheet): its 元に戻す taken out at the user's
// call (2026-12-02: 「下に「元に戻す」ボタンが表示されないようにしてほしい。どのような場合でも出ないように修正して」), in
// every case. A ToDo's sheet saved (保存しました, as on the user's screen), a ToDo deleted, one checked off and unchecked in
// 完了, a plan deleted in the day sheet (there, then on the page once the sheet closes): the message shows, alone, and what
// was done stays done.
// A message's other buttons stay (リストをしまう, a list all done: shown, and it works); ToDo's その他 → さっきの操作 still
// takes back; no errors
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const todo = async (p, id) => (await ls(p, "todos")).find((t) => t.id === id);
// the message showing: where, its words, its buttons
const msg = (p) => p.evaluate(() => { const t = document.querySelector("#status.show, #sheetStatus.show"); return t && { at: t.id, text: t.textContent, buttons: [...t.querySelectorAll("button")].map((b) => b.textContent) }; });
const alone = (m, words) => !!m && m.text.includes(words) && !m.text.includes("元に戻す") && !m.buttons.length;
const D = "2026-12-02";
const data = () => ({
  todos: [
    { id: "a", text: "レポートを出す", done: false, due: D, createdAt: T0 },
    { id: "b", text: "部屋の掃除", done: false, due: D, createdAt: T0 + 1 },
    { id: "c", text: "本を返す", done: false, due: "", createdAt: T0 + 2 },
    { id: "l1a", text: "パスポート", done: true, doneAt: T0 + 86400e3, due: "", listId: "l1", createdAt: T0 + 3 },
    { id: "l1b", text: "充電器", done: true, doneAt: T0 + 86400e3, due: "", listId: "l1", createdAt: T0 + 4 },
    { id: "l1c", text: "着替え", done: false, due: "", listId: "l1", createdAt: T0 + 5 },
  ],
  todoLists: [{ id: "l1", name: "旅行の準備", createdAt: T0 }],
  events: [{ id: "e1", title: "ゼミ", date: D, time: "10:00", endTime: "11:00", createdAt: T0 }],
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", D), { deviceScaleFactor: 1 });
  await seed(p, data(), "todo");

  // 1. a ToDo's sheet saved (the user's screen): 保存しました on the ToDo page, alone; the change kept
  await p.click('#todoList [data-edit="a"]'); await p.waitForTimeout(800);
  await p.fill("#reText", "レポートを出す（第3章）");
  await p.click("#recSave"); await p.waitForTimeout(700);
  let m = await msg(p);
  ok(alone(m, "保存しました") && m.at === "status", "1a. 保存しました on the page, no 元に戻す", m);
  await p.screenshot({ path: out + "/toastundo-saved.png" });
  await p.waitForTimeout(6500);
  ok((await todo(p, "a")).text === "レポートを出す（第3章）" && !(await msg(p)), "1b. the change kept, the message gone after its seconds", await todo(p, "a"));

  // 2. a ToDo deleted (its sheet's このToDoを削除, twice): said, alone; gone
  await p.click('#todoList [data-edit="c"]'); await p.waitForTimeout(800);
  await p.click("#recDelete"); await p.waitForTimeout(250); await p.click("#recDelete"); await p.waitForTimeout(800);
  m = await msg(p);
  ok(alone(m, "削除しました"), "2a. deleted: said, no 元に戻す", m);
  ok(!(await todo(p, "c")), "2b. gone");

  // 3. ToDo's その他 → さっきの操作: still there, its 元に戻す bringing the one deleted back
  await p.click("#todoMore"); await p.waitForTimeout(400);
  const item = p.locator("#todoMenuGroup button", { hasText: "さっきの操作" });
  ok((await item.count()) === 1, "3a. その他: さっきの操作 still there", await p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent)));
  await item.click(); await p.waitForTimeout(800);
  const back = p.locator('#tdPanelBody button[aria-label^="元に戻す："]', { hasText: "元に戻す" }).filter({ has: p.locator("xpath=self::*[contains(@aria-label, '削除')]") });
  ok((await back.count()) >= 1, "3b. さっきの操作: the deletion with its 元に戻す", await p.evaluate(() => document.getElementById("tdPanelBody")?.innerText));
  await back.first().click(); await p.waitForTimeout(700);
  ok(!!(await todo(p, "c")), "3c. its 元に戻す: the ToDo back");
  for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await p.waitForTimeout(700); }

  // 4. one checked off: done (no 元に戻す); unchecked in 完了: 未完了に戻しました, alone; to do again
  await p.click('#todoList [data-check="b"]'); await p.waitForTimeout(500);
  m = await msg(p);
  ok(!m || alone(m, ""), "4a. checked off: no 元に戻す", m);
  ok((await todo(p, "b")).done === true, "4b. done");
  await p.waitForTimeout(2500);
  await p.evaluate(() => document.querySelector('#todoParts button[data-part="done"]').click()); await p.waitForTimeout(500);
  await p.click('#todoList [data-check="b"]'); await p.waitForTimeout(600);
  m = await msg(p);
  ok(alone(m, "「部屋の掃除」を未完了に戻しました"), "4c. unchecked in 完了: said, no 元に戻す", m);
  ok((await todo(p, "b")).done === false, "4d. to do again");
  await p.evaluate(() => document.querySelector('#todoParts button[data-part="open"]').click()); await p.waitForTimeout(500);
  await p.waitForTimeout(6500);

  // 5. the last of a list done: 「ぜんぶ終えました」 with its リストをしまう still there, and it works
  await p.click('#todoList [data-check="l1c"]'); await p.waitForTimeout(1500);
  m = await msg(p);
  ok(!!m && m.text.includes("「旅行の準備」のToDoを、ぜんぶ終えました") && m.buttons.length === 1 && m.buttons[0] === "リストをしまう" && !m.text.includes("元に戻す"), "5a. a list all done: リストをしまう still there (no 元に戻す)", m);
  await p.locator("#status button", { hasText: "リストをしまう" }).click(); await p.waitForTimeout(700);
  const l1 = (await ls(p, "todoLists")).find((l) => l.id === "l1");
  ok(!!l1?.archived, "5b. リストをしまう: the list put away", l1);
  await p.waitForTimeout(6500);

  // 6. a plan deleted in the day sheet: said there, alone; on the page as the sheet closes, still alone; gone
  await p.goto(p.url().replace(/#.*$/, "") + "#calendar"); await p.waitForTimeout(900);
  await p.evaluate(() => [...document.querySelectorAll(".cal-day")].find((x) => x.getAttribute("aria-label").startsWith("12月2日")).click()); await p.waitForTimeout(800);
  await p.locator("#calDayList .row-btn", { hasText: "ゼミ" }).first().click(); await p.waitForTimeout(800);
  if (!(await p.isVisible("#edDelete"))) { await p.locator("#daySheet button", { hasText: "編集" }).first().click(); await p.waitForTimeout(700); }
  await p.click("#edDelete"); await p.waitForTimeout(250); await p.click("#edDelete"); await p.waitForTimeout(700);
  m = await msg(p);
  ok(alone(m, "予定を削除しました") && m.at === "sheetStatus", "6a. in the day sheet: said, no 元に戻す", m);
  ok(!(await ls(p, "events")).some((e) => e.id === "e1"), "6b. gone");
  await p.keyboard.press("Escape"); await p.waitForTimeout(900);
  if (await p.evaluate(() => document.getElementById("daySheet").open)) { await p.keyboard.press("Escape"); await p.waitForTimeout(900); }
  m = await msg(p);
  ok(alone(m, "予定を削除しました") && m.at === "status", "6c. on the page once the sheet closes: still alone", m);

  // 7. no 元に戻す button anywhere in either message, and no errors
  ok(await p.evaluate(() => !document.querySelector("#status .toast-undo, #sheetStatus .toast-undo, .toast.has-undo")), "7a. no .toast-undo anywhere");
  ok(!p.errs.length, "7b. no page errors", p.errs);
  await b.close();
  console.log(fails ? `${fails} FAILED` : "all OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
