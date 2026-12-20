// ToDo その12 ①〜④⑧, through the hook build at 8820 (the insides) and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8820/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const todo = async (p, id) => (await ls(p, "todos")).find((t) => t.id === id);
const byText = async (p, text) => (await ls(p, "todos")).filter((t) => t.text === text);
const flat = (s) => (s ?? "").replace(/[\s   ]+/g, "");
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText ?? null, sel).then(flat);
const status = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus").textContent].join("｜")).then(flat);
const W = (p, f, ...a) => p.evaluate(({ f, a }) => window.__td12[f](...a), { f, a });
const menu = async (p, words) => { await p.click("#todoMore"); await p.waitForTimeout(300); await p.locator("#todoMenuGroup button", { hasText: words }).first().click(); await p.waitForTimeout(600); };
const hold = async (p, id) => { await p.evaluate((id) => document.querySelector(`#todoList [data-check="${id}"]`).closest("li").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), id); await p.waitForTimeout(300); };
const items = (p) => p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent));
const press = async (p, words) => { await p.locator("#todoMenuGroup button", { hasText: words }).first().click(); await p.waitForTimeout(500); };
const heads = (p) => p.evaluate(() => [...document.querySelectorAll("#todoList .dayhead [role=heading]")].map((x) => x.textContent));
const rowSub = (p, id) => p.evaluate((id) => document.querySelector(`#todoList [data-check="${id}"]`)?.closest("li")?.querySelector(".sub.due")?.innerText ?? null, id).then(flat);
const firstRows = (p, n) => p.evaluate((n) => [...document.querySelectorAll("#todoList [data-check]")].slice(0, n).map((x) => x.dataset.check), n);
async function open(b, when, o = {}) {
  const p = await phone(b, new Date(when), { deviceScaleFactor: 1, ...o });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await seed(p, D.all(), "todo"); await p.waitForTimeout(1200);
  return p;
}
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
  const p = await open(b, "2026-11-11T08:30:00+09:00");

  // ---- ① いちばん上に固定
  await hold(p, "f");
  ok((await items(p)).includes("いちばん上に固定"), "① its menu has いちばん上に固定", await items(p));
  await press(p, "いちばん上に固定");
  ok((await todo(p, "f")).pin === true && (await W(p, "section", "f")) === "固定", "① pinned: under 固定");
  ok((await heads(p))[0]?.startsWith("固定") && (await firstRows(p, 1))[0] === "f", "① 固定 first, the row at the top", [await heads(p), await firstRows(p, 2)]);
  ok((await status(p)).includes("いちばん上に固定しました"), "① said", await status(p));
  // (the message's 元に戻す: taken out at the user's call, 2026-12-02; pinned still, for what follows)
  ok(await noUndo(p), "① said, with no 元に戻す");
  await hold(p, "f");
  ok((await items(p)).includes("固定をはずす"), "① then 固定をはずす");
  await p.click("#todoMenuNo"); await p.waitForTimeout(300);
  // a repeat pinned: its next turn is pinned too
  await W(p, "update", "r1", { pin: true }); await p.waitForTimeout(300);
  await p.click('#todoList [data-check="r1"]'); await p.waitForTimeout(2200);
  const r1n = (await byText(p, "ゴミ出し")).find((t) => !t.done);
  ok(r1n && r1n.pin === true && r1n.id !== "r1", "① a repeat's next turn pinned too", r1n);

  // ---- ② 自動で振り分け: taken out at the user's call (2026-11-27, tools/REMOVED.md). A rule kept from before puts a new
  // ToDo nowhere (nothing said of 振り分け); 編集 has no rules, ルールを追加 nor their words; the rules stay in the setting
  await W(p, "setting", "td12", { rules: [{ w: "買う", list: "l-job", label: "", flag: true }], carry: false, updatedAt: Date.now() }); await p.waitForTimeout(300);
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(700);
  await p.fill("#todoText", "電池を買う"); await p.dispatchEvent("#todoText", "input");
  await p.click("#todoSave"); await p.waitForTimeout(700);
  ok(!(await status(p)).includes("振り分け"), "② nothing said of 振り分け", await status(p));
  await p.click("#sheetCancel"); await p.waitForTimeout(600);
  const nb = (await byText(p, "電池を買う"))[0];
  ok(nb && !nb.listId && !nb.flag, "② put by no rule (no list)", nb);
  // a list picked in the form: as ever
  await W(p, "tab", "l-uni"); await p.waitForTimeout(300);
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(700);
  await p.fill("#todoText", "本を買う"); await p.dispatchEvent("#todoText", "input");
  await p.click("#todoSave"); await p.waitForTimeout(700);
  await p.click("#sheetCancel"); await p.waitForTimeout(600);
  const nb2 = (await byText(p, "本を買う"))[0];
  ok(nb2 && nb2.listId === "l-uni" && !nb2.flag, "② the list picked stays", nb2);
  await W(p, "tab", ""); await p.waitForTimeout(300);
  // 編集: no rules, nor their words
  await p.click("#todoSettings"); await p.waitForTimeout(800);
  const ed = await p.evaluate(() => document.querySelector("dialog[open]")?.innerText || "");
  ok(!(await p.$("#td12Rules")) && !(await p.$("#td12RuleAdd")) && !(await p.$(".td12-rule-w")) && !/自動で振り分け|ルールを追加|新しいToDoの名前にことばが入っていると/.test(ed), "② 編集: no rules, ルールを追加 nor their words");
  ok((await W(p, "set")).rules.map((r) => r.w).join(",") === "買う", "② the rules kept in the setting", (await W(p, "set")).rules);
  // ⑩ 期限切れをきょうに持ち越す: taken out at the user's call (2026-12-01, tools/REMOVED.md): no 期限切れ in 編集, its switch gone
  ok(!(await p.$("#td12CarryOn")) && !/期限切れをきょうに持ち越す/.test(ed), "⑩ (taken out) no 期限切れをきょうに持ち越す in 編集");
  await p.click("#sheetDone"); await p.waitForTimeout(700);

  // ---- ③ the day's ToDos read out: taken out at the user's call (2026-11-24, tools/REMOVED.md): not in その他
  const more = await p.evaluate(() => { document.getElementById("todoMore").click(); return [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent); });
  await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  ok(more.length > 3 && !more.some((w) => w.includes("読み上げ")) && !more.some((w) => w.includes("印刷")) && !more.includes("ToDoの記録") && more.includes("週のふりかえり"), "③ not in その他 (taken out), nor ⑦ 印刷 (taken out 2026-12-06), nor ToDoの記録 (taken out 2026-12-17); 週のふりかえり still there", more);

  // ---- ④ 数える: from its sheet (out of the new form since the user's call of 2026-11-19), on the row, ＋1 to the end
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(700);
  await p.fill("#todoText", "腕立て10回"); await p.dispatchEvent("#todoText", "input");
  ok(!(await p.$("#td12Goal")), "④ (taken out) not in the new form");
  await p.click("#todoSave"); await p.waitForTimeout(700);
  await p.click("#sheetCancel"); await p.waitForTimeout(600);
  let ct = (await byText(p, "腕立て10回"))[0];
  await p.click(`#todoList [data-edit="${ct.id}"]`); await p.waitForTimeout(800);
  await p.fill("#reGoal12", "3"); await p.click("#recSave"); await p.waitForTimeout(700);
  ct = await todo(p, ct.id);
  ok(ct && ct.goalN === 3 && !ct.cnt, "④ 3 回 from its sheet", ct);
  ok((await rowSub(p, ct.id)).includes("0/3回＋1"), "④ on its row", await rowSub(p, ct.id));
  const plus = async () => { await p.locator(`#todoList [data-check="${ct.id}"]`).locator("xpath=..").locator(".td12-plus").click({ timeout: 3000 }); await p.waitForTimeout(400); };
  await plus(); await plus();
  ok((await todo(p, ct.id)).cnt === 2 && (await rowSub(p, ct.id)).includes("2/3回"), "④ ＋1 twice: 2/3", await todo(p, ct.id));
  // (the message's 元に戻す: taken out at the user's call, 2026-12-02; the rest put back, for what follows)
  const kept4 = await keep(p);
  await plus();
  ok((await todo(p, ct.id)).done === true && (await status(p)).includes("3回で完了にしました"), "④ the third: done", [await todo(p, ct.id), await status(p)]);
  ok(await noUndo(p), "④ said, with no 元に戻す");
  await putBack(p, kept4);
  ok(!(await todo(p, ct.id)).done && (await todo(p, ct.id)).cnt === 2, "④ (put back as it was kept): to do, 2 回", await todo(p, ct.id));
  // in its sheet: changed to 5, the count to 4
  await p.waitForTimeout(1600);
  await p.click(`#todoList [data-edit="${ct.id}"]`); await p.waitForTimeout(800);
  ok((await p.inputValue("#reGoal12")) === "3" && (await p.inputValue("#reCnt12")) === "2", "④ its sheet: 3 and 2");
  await p.click("#sheetCancel"); await p.waitForTimeout(500);
  ok(!(await p.evaluate(() => document.getElementById("discardAsk").open)), "④ nothing changed: no question as it closes");
  await p.evaluate(() => { if (document.getElementById("discardAsk").open) document.getElementById("discardYes").click(); });
  await p.waitForTimeout(500);
  await p.click(`#todoList [data-edit="${ct.id}"]`); await p.waitForTimeout(800);
  await p.fill("#reGoal12", "5"); await p.fill("#reCnt12", "4");
  await p.click("#recSave"); await p.waitForTimeout(700);
  ok((await todo(p, ct.id)).goalN === 5 && (await todo(p, ct.id)).cnt === 4, "④ saved from its sheet", await todo(p, ct.id));

  // ---- ⑧ 関連するToDo
  await p.click('#todoList [data-edit="a"]'); await p.waitForTimeout(800);
  ok(!!(await p.$("#reRel12Pick")), "⑧ 関連するToDo in its sheet");
  await p.selectOption("#reRel12Pick", "g"); await p.waitForTimeout(500);
  ok((await todo(p, "a")).rel?.includes("g") && (await todo(p, "g")).rel?.includes("a"), "⑧ joined both ways", [(await todo(p, "a")).rel, (await todo(p, "g")).rel]);
  ok((await txt(p, "#reRel12")).includes("プレゼン準備はずす"), "⑧ shown in the sheet", await txt(p, "#reRel12"));
  await p.click("#sheetCancel"); await p.waitForTimeout(600);
  ok(!(await p.evaluate(() => document.getElementById("discardAsk").open)), "⑧ joining asks nothing as it closes");
  await p.evaluate(() => { if (document.getElementById("discardAsk").open) document.getElementById("discardYes").click(); });
  await p.waitForTimeout(500);
  ok((await rowSub(p, "a")).includes("関連1"), "⑧ on the row", await rowSub(p, "a"));
  // opened from there: the other's sheet
  await p.click('#todoList [data-edit="a"]'); await p.waitForTimeout(800);
  await p.locator(".td12-rel-open").first().click(); await p.waitForTimeout(900);
  ok((await p.inputValue("#reText")) === "プレゼン準備", "⑧ the joined one opened", await p.inputValue("#reText"));
  await p.locator(".td12-rel-off").first().click(); await p.waitForTimeout(400);
  ok(!(await todo(p, "a")).rel && !(await todo(p, "g")).rel, "⑧ はずす: both let go", [(await todo(p, "a")).rel, (await todo(p, "g")).rel]);
  await p.click("#sheetCancel"); await p.waitForTimeout(600);

  ok(!p.errs.length, "no errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
