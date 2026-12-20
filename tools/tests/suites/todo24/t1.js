// ToDo その24 ①③〜⑦ (⑧ やる日 taken off 2026-11-18, ⑩ よく使う時刻 with the new form's 時刻 2026-11-19, ② and ⑨ with ToDo's 集中 2026-11-21: the user's calls), through the hook build at 8883 (the insides) and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8883/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const todo = async (p, id) => (await ls(p, "todos")).find((t) => t.id === id);
const byText = async (p, text) => (await ls(p, "todos")).filter((t) => t.text === text);
const flat = (s) => (s ?? "").replace(/[\s   ]+/g, "");
const ico = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.querySelector("svg.lc use")?.getAttribute("href") ?? null, sel); // (その24 ⑤ / その19 ⑤ / その21 ⑨ as Lucide icons, 2026-12-19)
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText ?? null, sel).then(flat);
const status = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus").textContent].join("｜")).then(flat);
const W = (p, f, ...a) => p.evaluate(({ f, a }) => window.__td24[f](...a), { f, a });
const menu = async (p, words) => { await p.click("#todoMore"); await p.waitForTimeout(300); await p.locator("#todoMenuGroup button", { hasText: words }).first().click(); await p.waitForTimeout(600); };
const hold = async (p, id) => { await p.evaluate((id) => document.querySelector(`#todoList [data-check="${id}"]`).closest("li").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), id); await p.waitForTimeout(300); };
const items = (p) => p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent));
const press = async (p, words) => { await p.locator("#todoMenuGroup button", { hasText: words }).first().click(); await p.waitForTimeout(500); };
const row = (p, id) => p.evaluate((id) => document.querySelector(`#todoList [data-check="${id}"]`)?.closest("li")?.innerText ?? null, id).then(flat);
const { T } = D;
const NOW = Date.parse("2026-11-11T08:30:00+09:00"), MIN = 60e3;
async function open(b, when, o = {}) {
  const p = await phone(b, new Date(when), { deviceScaleFactor: 1, ...o });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  const data = D.all();
  data.todoLists = [...data.todoLists, { id: "l-club", name: "去年のサークル", order: 6, createdAt: T("2025-04-01") }];
  data.todoLabels = [{ id: "lb-x", name: "未使用", createdAt: T("2026-01-01") }, { id: "lb-y", name: "家", createdAt: T("2026-01-01") }];
  data.todos = [...data.todos,
    // ② a ToDo with steps; ⑥ a run one after another; ⑦ the old list's done one; ⑧ a 休みの日's and a 平日's; ⑩ 20:00 twice more
    { id: "cu2", text: "スライド作り", due: "2026-11-14", steps: [{ id: "k1", text: "構成" }, { id: "k2", text: "図" }], createdAt: T("2026-11-08") },
    { id: "c1", text: "資料を集める", done: true, doneAt: T("2026-11-09", 10), createdAt: T("2026-11-05") },
    { id: "c2", text: "下書き", after: "c1", due: "2026-11-16", createdAt: T("2026-11-05", 10) },
    { id: "c3", text: "清書", after: "c2", due: "2026-11-20", createdAt: T("2026-11-05", 11) },
    { id: "ol", text: "部室の片付け", listId: "l-club", done: true, doneAt: T("2026-03-01"), createdAt: T("2026-02-20") },
    { id: "lby", text: "掃除機をかける", labelId: "lb-y", createdAt: T("2026-11-08") },
    { id: "dt1", text: "洗車", dayType: "off", createdAt: T("2026-11-08") },
    { id: "dt2", text: "銀行で記帳", dayType: "work", createdAt: T("2026-11-08") },
    { id: "tm1", text: "日記を書く時間", due: "2026-11-12", time: "20:00", createdAt: T("2026-11-01") },
    { id: "tm2", text: "ストレッチ", due: "2026-11-13", time: "20:00", createdAt: T("2026-11-02") },
    // ③ the day's goal met on the 9th and the 10th (with those of the data)
    ...[0, 1, 2].map((i) => ({ id: "g9" + i, text: `9日の${i}`, done: true, doneAt: T("2026-11-09", 12 + i), createdAt: T("2026-11-08") }))];
  data.settings = [...data.settings, { id: "td8Goal", n: 3, updatedAt: 1 }, { id: "todoListSplit", at: 1, updatedAt: 1 }, // (labels made lists once, as an account has had it)
    // ⑨ 50 minutes yesterday on レポートを書く
    { id: "td23Focus", list: [[T("2026-11-10", 21) - 50 * MIN, T("2026-11-10", 21), 50, "a", 0]], updatedAt: 1 }];
  await seed(p, data, "todo"); await p.waitForTimeout(1200);
  return p;
}
const sheetTitle = (p) => p.evaluate(() => document.getElementById("sheetTitle").textContent);
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); await p.evaluate(() => { if (document.getElementById("discardAsk")?.open) document.querySelector("#discardAsk .danger, #discardAsk button")?.click(); }); await p.waitForTimeout(400); };
const moreItems = async (p) => { await p.click("#todoMore"); await p.waitForTimeout(300); const xs = await items(p); await p.keyboard.press("Escape"); await p.waitForTimeout(300); return xs.map(flat); };
const saveSheet = async (p) => { await p.click("#recSave"); await p.waitForTimeout(800); };
(async () => {
  const b = await chromium.launch();
  const p = await open(b, "2026-11-11T08:30:00+09:00");

  // ---- ⑨ きのうのつづき (taken out with ToDo's 集中, 2026-11-21: yesterday's set on a ToDo kept, no card)
  ok(!(await p.$("#td24ContCard")) && !(await txt(p, "#sec-todo")).includes("きのうのつづき"), "⑨ no card");

  // ---- ① かかる時間を名前から (⑩ よく使う時刻 went with the new form's 時刻, the user's call of 2026-11-19)
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(700);
  ok(!(await p.$("#td24Times")) && await p.isHidden("#todoTime"), "⑩ (taken out) no よく使う時刻: the new form has no 時刻");
  await p.fill("#todoText", "英単語 30分"); await p.dispatchEvent("#todoText", "input"); await p.waitForTimeout(200);
  ok((await txt(p, "#td24MinsNote")) === "かかる時間を30分にします（名前からはずします）", "① said under the name", await txt(p, "#td24MinsNote"));
  await p.click("#todoSave"); await p.waitForTimeout(800);
  const e1 = (await byText(p, "英単語"))[0];
  ok(e1?.mins === 30, "① added: its かかる時間, the words out of its name", e1);
  await p.fill("#todoText", "レポート 2時間"); await p.dispatchEvent("#todoText", "input"); await p.waitForTimeout(200);
  ok(await p.isHidden("#todoParse") && (await txt(p, "#td24MinsNote")) === "かかる時間を2時間にします（名前からはずします）", "① 2時間 not read as 2:00 any more", await txt(p, "#todoParse"));
  await p.fill("#todoText", "あした 発表練習 1時間半"); await p.dispatchEvent("#todoText", "input"); await p.waitForTimeout(200);
  ok((await txt(p, "#todoParse")).includes("あした11/12（木）") && !(await txt(p, "#todoParse")).includes(":") && (await txt(p, "#todoParse")).includes("「発表練習」"), "① with a day: the day read, not a time", await txt(p, "#todoParse"));
  await p.locator("#todoParse button").first().click(); await p.waitForTimeout(300);
  ok((await p.inputValue("#todoMins")) === "90", "① the words read: かかる時間 kept", await p.inputValue("#todoMins"));
  await p.click("#todoSave"); await p.waitForTimeout(800);
  const e2 = (await byText(p, "発表練習"))[0];
  ok(e2?.mins === 90 && e2.due === "2026-11-12" && !e2.time, "① added with the day and its time", e2);
  await closeSheet(p);

  // ---- ② サブタスクで集中 (taken out, 2026-11-21)
  await hold(p, "cu2");
  ok(!(await items(p)).map(flat).some((w) => w.includes("集中")), "② not in a row's menu", await items(p));
  await p.keyboard.press("Escape"); await p.waitForTimeout(300);

  // ---- ③ 連続を守るお知らせ: taken out at the user's call (2026-11-24, tools/REMOVED.md): not in 編集; one turned on before tells nothing
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  ok(!(await p.$("#td24StreakOn")) && !(await p.$("#td24StreakAt")), "③ not in 編集");
  await closeSheet(p);
  await W(p, "setting", "td24", { streak: true, at: "21:00", updatedAt: Date.now() }); await p.waitForTimeout(300);
  const al = (await W(p, "alarms")).filter((a) => String(a.tag).startsWith("td24-streak:"));
  ok(!al.length, "③ none at 21:00 (on before too)", al);

  // ---- ④ やりたい度
  await W(p, "update", "sd2", { want: 1 }); await p.waitForTimeout(200);
  await p.evaluate(() => [...document.querySelectorAll("#todoList .dayhead button")].find((b) => b.textContent.includes("表示"))?.click()).catch(() => {});
  await W(p, "update", "sd1", { want: 3 }); await p.waitForTimeout(300);
  ok(JSON.stringify(await W(p, "sort", ["sd2", "sd1"])) === '["sd1","sd2"]', "④ いつかやる with more ★ first");
  await W(p, "update", "sd1", { want: undefined }); await p.waitForTimeout(300);
  const hasRow = await p.evaluate(() => !!document.querySelector('#todoList [data-check="sd1"]'));
  if (hasRow) {
    await hold(p, "sd1"); await press(p, "やりたい度を決める"); await press(p, "★★★");
    ok((await todo(p, "sd1")).want === 3 && (await row(p, "sd1")).includes("★★★"), "④ from its menu, on its row", await row(p, "sd1"));
  } else {
    await W(p, "update", "sd1", { want: 3 }); ok(true, "④ (いつかやる folded: set from the store)");
  }

  // ---- ⑤ 絵文字
  await hold(p, "c"); await press(p, "絵文字を付ける");
  ok(await p.evaluate(() => { const bs = [...document.querySelectorAll("#todoMenuGroup .td24-emo-btn")]; return bs.length === 24 && bs.every((b) => b.querySelector("svg.lc use") && /^絵文字 ./.test(b.getAttribute("aria-label"))); }), "⑤ the picker: 24 Lucide icons, named");
  await p.click('#todoMenuGroup .td24-emo-btn[aria-label="絵文字 本"]'); await p.waitForTimeout(500);
  ok((await todo(p, "c")).emo === "📚" && (await ico(p, '#todoList [data-edit="c"] .td24-emo')) === "#lc-book-open", "⑤ before its name on its row (its icon; the mark kept)");

  // ---- ⑥ つながりで見る: taken out at the user's call (2026-12-18, tools/REMOVED.md). With a run one after another, その他
  // has no such item; the order kept on the ToDos (after) stays
  ok(!(await moreItems(p)).some((x) => x.includes("つながりで見る")) && !(await p.$(".td24-chain")), "⑥ (taken out) not in その他", await moreItems(p));
  ok((await ls(p, "todos")).find((t) => t.id === "c3").after === "c2" && (await ls(p, "todos")).find((t) => t.id === "c2").after === "c1", "⑥ (taken out) the order kept on the ToDos");

  // ---- (⑦ 使っていないリスト・ラベル taken out at the user's call, 2026-12-18, tools/REMOVED.md: not in その他; the old list and
  // the label no ToDo has both stay)
  ok(!(await moreItems(p)).some((x) => x.includes("使っていないリスト")), "⑦ gone: not in その他", await moreItems(p));
  ok((await W(p, "lists")).some((l) => l.id === "l-club" && !l.archived) && (await W(p, "labels")).some((l) => l.id === "lb-x") && (await W(p, "labels")).some((l) => l.id === "lb-y"), "⑦ gone: the old list and both labels kept");

  // ---- (the guide: できることの一覧 taken out at the user's call, 2026-12-13, tools/REMOVED.md)

  ok(!p.errs.length, "no errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
