// ToDo, the new ToDo's form after the user's five calls of 2026-11-23: ① 予定から選ぶ; ② 重要, ③ お知らせ・再通知・前もって
// and ④ まとめて書く not there; ⑤ 候補から選ぶ's sets the user's own (候補を編集 in the panel and in ToDo's 編集, いまのサブタスク
// を候補に入れる, kept with the account as td8Ideas).
// (2026-12-28: 候補から選ぶ, 候補を編集 and ToDo's 編集's サブタスクの候補 taken out at the user's call, IMG_2169, tools/REMOVED.md:
// ⑤ sees none of them anywhere, the sets kept with the account as they were, and サブタスクを追加 still there)
process.env.URL0 = process.env.URL0 || "http://localhost:8765/";
const { chromium } = require("playwright");
const { URL0, P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const kept = async (p) => (await ls(p, "settings")).find((x) => x.id === "td8Ideas") || null;
const IDEAS = { id: "td8Ideas", sets: [{ id: "s1", title: "例の準備", words: ["例の"], steps: ["例の手順1", "例の手順2"] }], updatedAt: 5 };
// anything of the 候補 shown: its buttons, its panel, its sets, its words
const ideas = (p) => p.evaluate(() => [...document.querySelectorAll('[class*="td8-idea"], [class*="td8-ed"], #td8IdeasSet, #td8IdeasHead')].map((x) => x.id || x.className)
  .concat(["候補から選ぶ", "よくある手順から", "候補を編集", "サブタスクの候補", "候補に入れる", "例の準備", "はじめの候補に戻す"].filter((w) => document.body.innerText.includes(w))));
const T = Date.parse("2026-11-20T09:00:00+09:00");
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date("2026-11-23T10:00:00+09:00"), { deviceScaleFactor: 1 });
  const todos = [{ id: "t1", text: "レポートを書く", done: false, due: "2026-11-25", flag: true, remind: true, time: "18:00", nag: 30, pre: 1440, createdAt: T }];
  await seed(p, { todos, settings: [IDEAS] }, "todo"); await p.waitForTimeout(500);

  // the new ToDo's form: ① 予定から選ぶ; ②③④ none
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(700);
  const labels = await p.evaluate(() => [...document.querySelectorAll("#todoForm .flabel")].filter((x) => x.offsetParent).map((x) => x.textContent.trim()));
  ok(labels.includes("予定 任意") && !labels.some((x) => /授業|重要|お知らせ|再通知|前もって/.test(x)), "the form's rows: 予定, no 重要・お知らせ・再通知・前もって", labels);
  ok((await p.textContent("#todoByBox button")) === "予定から選ぶ" && (await p.getAttribute("#todoByList", "aria-label")) === "予定から選ぶ", "① 予定から選ぶ");
  ok(!(await p.$("#todoFlag, #todoRemind, #todoNag, #todoPre")) && !(await p.locator("#todoForm button", { hasText: "まとめて書く" }).count()), "②③④ no switch, no select, no まとめて書く");

  // ⑤ (taken out) a name with a set's words: no 候補 at all; サブタスクを追加 as before
  await p.fill("#todoText", "例の引越しの準備"); await p.dispatchEvent("#todoText", "input"); await p.waitForTimeout(200);
  let g = await ideas(p);
  ok(!g.length, "⑤ (taken out) the new form: no 候補から選ぶ, no 候補を編集", g);
  await p.locator("#todoSteps button", { hasText: "サブタスクを追加" }).click(); await p.waitForTimeout(300);
  await p.locator("#todoSteps .td-step-name").first().fill("例の手順3");
  g = await ideas(p);
  ok(!g.length && (await p.locator("#todoSteps .td-step-name").count()) === 1, "⑤ with a step in: サブタスクを追加 as before, no いまのサブタスクを候補に入れる", g);
  await p.click("#todoSave"); await p.waitForTimeout(600);
  await p.click("#sheetCancel"); await p.waitForTimeout(600);
  if (await p.evaluate(() => document.getElementById("daySheet").open)) { await p.keyboard.press("Escape"); await p.waitForTimeout(600); }
  const nt = (await ls(p, "todos")).find((t) => t.text === "例の引越しの準備");
  ok(nt?.steps?.map((s) => s.text).join() === "例の手順3", "⑤ added with its own step", nt);

  // ToDo's 編集: no サブタスクの候補 (taken out)
  await p.click("#todoSettings"); await p.waitForTimeout(800);
  const fields = await p.evaluate(() => [...document.querySelectorAll("#td11FieldList li")].map((x) => x.innerText.trim()));
  ok(fields.includes("予定") && !fields.some((x) => /重要|お知らせ|授業/.test(x)), "ToDoの画面に出す欄: 予定, no 重要 nor お知らせ", fields);
  g = await ideas(p);
  ok(!g.length, "編集: no サブタスクの候補", g);
  await p.click("#sheetDone"); await p.waitForTimeout(600);

  // a ToDo's own sheet: 予定から選ぶ, no 重要・お知らせ; kept as it was on 保存
  await p.locator("#todoList [data-edit]", { hasText: "レポートを書く" }).first().click(); await p.waitForTimeout(800);
  const sl = await p.evaluate(() => [...document.querySelectorAll("#recForm .flabel")].filter((x) => x.offsetParent).map((x) => x.textContent.trim()));
  ok(sl.includes("予定 任意") && !sl.some((x) => /授業|重要|お知らせ|再通知|前もって/.test(x)) && (await p.textContent("#reByBox button")) === "予定から選ぶ", "its sheet: 予定から選ぶ, no 重要・お知らせ・再通知・前もって", sl);
  g = await ideas(p);
  ok(!g.length && (await p.locator("#reSteps button", { hasText: "サブタスクを追加" }).count()) === 1 && !(await p.locator("#recForm button", { hasText: "まとめて書く" }).count()), "its sheet: no 候補から選ぶ (taken out), サブタスクを追加 there, no まとめて書く", g);
  await p.fill("#reText", "レポートを書く（第2章）"); await p.click("#recSave"); await p.waitForTimeout(700);
  const t1 = (await ls(p, "todos")).find((t) => t.id === "t1");
  ok(t1.text === "レポートを書く（第2章）" && t1.flag === true && t1.remind === true && t1.nag === 30 && t1.pre === 1440 && t1.time === "18:00", "saved: 重要, お知らせ, 再通知, 前もって kept as they were", t1);
  const k = await kept(p);
  ok(JSON.stringify(k?.sets) === JSON.stringify(IDEAS.sets), "⑤ the sets the account keeps: as they were", k);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
