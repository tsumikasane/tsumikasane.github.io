// ToDo (the user's call, 2026-11-30): 「Todoの新しいのを追加するページの「開始日 任意 開始日なしにする」機能を削除して」.
// The new ToDo's form without 開始日 and 開始日なしにする; one added there has none and is in the list at once; a ToDo's sheet
// keeps its 開始日 (put in: under あとで till then; 開始日なしにする takes it off); one with a 開始日 as it was; ToDoの画面に出す欄's
// 開始日 kept, for a ToDo's sheet: off, the new form's ほかの欄も出す doesn't count it, a sheet's does; no errors.
// (2026-12-28: 開始日 and 開始日なしにする taken out of a ToDo's sheet too, with its switch in ToDoの画面に出す欄, at the user's
// call, IMG_2160, tools/REMOVED.md: 3 and 5 see they are gone, and one with a 開始日 from before as it was)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const todo = async (p, f) => (await ls(p, "todos")).find(f);
const toast = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus")?.textContent || ""].join("｜"));
const labels = (p, form) => p.evaluate((form) => [...document.querySelectorAll(`${form} .flabel`)].filter((x) => x.offsetParent).map((x) => x.textContent.trim()), form);
const shown = (p, sel) => p.evaluate((sel) => { const x = document.querySelector(sel); return !!x && !!x.offsetParent; }, sel);
const T = Date.parse("2026-11-20T09:00:00+09:00");
const TODOS = [
  { id: "a", text: "レポートを書く", done: false, due: "2026-12-10", start: "2026-12-05", createdAt: T },
  { id: "b", text: "本を返す", done: false, due: "2026-12-03", createdAt: T + 1 },
];
const closeSheet = async (p) => {
  await p.evaluate(() => { const b = ["recSave", "sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && x.offsetParent && x.id !== "recSave"); b?.click(); });
  await p.waitForTimeout(700);
};
(async () => {
  const b = await chromium.launch();
  let p = await phone(b, new Date("2026-11-30T10:00:00+09:00"), { deviceScaleFactor: 1 });
  await seed(p, { todos: TODOS }, "todo"); await p.waitForTimeout(800);

  // 1. the new ToDo's form: no 開始日, no 開始日なしにする
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(700);
  let ls1 = await labels(p, "#todoForm");
  const formText = await p.evaluate(() => document.getElementById("todoForm").innerText);
  ok(ls1.includes("期限 任意") && !ls1.some((x) => x.startsWith("開始日")) && !(await p.$("#todoStart, #todoStartClear")) && !formText.includes("開始日なしにする"), "1. 新しいToDo: no 開始日, no 開始日なしにする", ls1);
  await p.screenshot({ path: out + "/todonostart-new.png" });

  // 2. one added there: no 開始日, in the list at once, said without one
  await p.fill("#todoText", "洗濯"); await p.dispatchEvent("#todoText", "input");
  await p.fill("#todoDue", "2026-12-02"); await p.dispatchEvent("#todoDue", "change");
  await p.click("#todoSave"); await p.waitForTimeout(700);
  const said = await toast(p);
  await p.click("#sheetCancel"); await p.waitForTimeout(700);
  const w = await todo(p, (t) => t.text === "洗濯");
  ok(!!w && w.due === "2026-12-02" && !("start" in w) && said.includes("「洗濯」を追加しました") && !said.includes("開始日"), "2. added: no 開始日, said as before", { w, said });
  const rows = await p.evaluate(() => [...document.querySelectorAll("#todoList [data-check]")].filter((x) => x.offsetParent).map((x) => x.closest("li").innerText.replace(/\s+/g, " ")));
  ok(rows.some((r) => r.includes("洗濯")) && !rows.some((r) => r.includes("レポートを書く")), "2. 洗濯 in the list; レポートを書く (開始日 12/5) still under あとで", rows);

  // 3. a ToDo's sheet: no 開始日 either (2026-12-28); one from before kept as its ToDo is saved, still under あとで
  await p.click("#todoList .dayhead-btn.later"); await p.waitForTimeout(400);
  await p.click('#todoList [data-edit="a"]'); await p.waitForTimeout(800);
  const ls3 = await labels(p, "#recForm"), text3 = await p.evaluate(() => document.getElementById("recForm").innerText);
  ok(ls3.some((x) => x.startsWith("期限")) && !ls3.some((x) => x.startsWith("開始日")) && !(await p.$("#reStart")) && !text3.includes("開始日"), "3. ToDoの画面: no 開始日, no 開始日なしにする", ls3);
  await p.fill("#reText", "レポートを書く（第1章）"); await p.click("#recSave"); await p.waitForTimeout(700);
  const a3 = await todo(p, (t) => t.id === "a");
  ok(a3.text === "レポートを書く（第1章）" && a3.start === "2026-12-05", "3. saved: the 開始日 from before kept", a3);
  ok(!!(await p.$("#todoList .dayhead-btn.later")) && (await p.evaluate(() => document.querySelector('#todoList [data-edit="a"]')?.closest("li")?.innerText || "")).includes("12/5"), "3. still under あとで till then", await p.evaluate(() => document.getElementById("todoList").innerText));

  // 4. the one with a 開始日 as it was
  ok((await todo(p, (t) => t.id === "a")).start === "2026-12-05", "4. レポートを書く's 開始日 as it was");
  ok(!p.errs.length, "no page errors", p.errs);
  await p.context().close();

  // 5. ToDoの画面に出す欄: no 開始日 (2026-12-28); one kept off from before counts on no form's ほかの欄も出す, and stays kept
  p = await phone(b, new Date("2026-11-30T10:00:00+09:00"), { deviceScaleFactor: 1 });
  await seed(p, { todos: TODOS, settings: [{ id: "td11", off: ["start"], quick: [], updatedAt: T }] }, "todo"); await p.waitForTimeout(800);
  await p.click("#todoSettings"); await p.waitForTimeout(800);
  const fields = await p.evaluate(() => [...document.querySelectorAll("#td11FieldList li")].map((x) => x.innerText.trim()));
  ok(fields.join() === "予定,繰り返し,リスト,ラベル,サブタスク" && !(await p.$("#td11Field_start")), "5. ToDoの画面に出す欄: no 開始日", fields);
  await closeSheet(p);
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(700);
  const more = await p.evaluate(() => { const m = document.getElementById("td11NewMore"); return m ? { hidden: m.hidden, text: m.innerText } : null; });
  ok(!more || more.hidden, "5. 新しいToDo: ほかの欄も出す not for 開始日", more);
  await p.click("#sheetCancel"); await p.waitForTimeout(700);
  await p.click('#todoList [data-edit="b"]'); await p.waitForTimeout(800);
  const sh = await p.evaluate(() => { const m = document.getElementById("reMore11"); return !m || m.hidden || !m.offsetParent; });
  ok(sh && (await p.isVisible("#reMemo")), "5. its sheet: nor there", sh);
  await p.click("#sheetCancel"); await p.waitForTimeout(700);
  ok(JSON.stringify((await ls(p, "settings")).find((x) => x.id === "td11")?.off) === '["start"]', "5. what was kept in the settings as it was");
  ok(!p.errs.length, "no page errors (2)", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
