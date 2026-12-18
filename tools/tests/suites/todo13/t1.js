// ToDo その12 ①〜⑩, through the hook build at 8821 (the insides) and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8821/";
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
const W = (p, f, ...a) => p.evaluate(({ f, a }) => window.__td13[f](...a), { f, a });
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
(async () => {
  const b = await chromium.launch();
  const p = await open(b, "2026-11-11T08:30:00+09:00");

  // ---- ① あとで知らせる
  const ch = await W(p, "choices");
  ok(ch.map((c) => c.name).join(",") === "30分後,1時間後,3時間後,今夜（20:00）,あしたの朝（8:00）" && ch[0].time === "09:00" && ch[4].day === "2026-11-12", "① the choices", ch);
  await hold(p, "f");
  await press(p, "時間をおいて知らせる");
  ok((await items(p)).some((x) => x.startsWith("1時間後")), "① asked when", await items(p));
  await press(p, "1時間後");
  let f = await todo(p, "f");
  ok(f.due === "2026-11-11" && f.time === "09:30" && f.remind === true && (await status(p)).includes("9:30にお知らせします"), "① today 9:30, お知らせ on", [f, await status(p)]);
  ok(await noUndo(p), "① said, with no 元に戻す"); // (the message's 元に戻す: taken out at the user's call, 2026-12-02)

  // ---- ② このToDoを送る
  const one = await W(p, "one", "b");
  ok(one.startsWith("□ 英単語を覚える\n期限：") && one.includes("・単語帳 2章") && !one.includes("単語帳 1章"), "② its words", one);
  await p.evaluate(() => { window.__sent = []; navigator.share = async (x) => { window.__sent.push(x); }; });
  await hold(p, "b"); await press(p, "このToDoを送る");
  ok((await p.evaluate(() => window.__sent[0]?.text || "")).includes("小テスト"), "② sent");

  // ---- ③ ひみつ
  await hold(p, "c"); await press(p, "ひみつにする");
  ok((await todo(p, "c")).secret === true, "③ kept");
  ok((await txt(p, '#todoList [data-edit="c"]')) === "ひみつのToDo" && !(await p.evaluate(() => [...document.querySelectorAll("#todoList")].some((l) => l.innerText.includes("メールに返信")))), "③ its name hidden in the list", await txt(p, '#todoList [data-edit="c"]'));
  // (③ printed as such: その12's 印刷 taken out at the user's call, 2026-12-06; its reading out, 2026-11-24)
  ok((await todo(p, "c")).text === "メールに返信", "③ the name itself kept");
  await p.click('#todoList [data-edit="c"]'); await p.waitForTimeout(800);
  ok((await p.inputValue("#reText")) === "メールに返信", "③ opened: all there");
  await p.click("#sheetCancel"); await p.waitForTimeout(600);
  await hold(p, "c"); await press(p, "ひみつをやめる");
  ok(!(await todo(p, "c")).secret && (await txt(p, '#todoList [data-edit="c"]')) === "メールに返信", "③ ひみつをやめる");

  // ---- ④ 文字の大きさ: taken out at the user's call (2026-12-01, tools/REMOVED.md): not in 編集; the list as ふつう
  await p.click("#todoSettings"); await p.waitForTimeout(800);
  ok(!(await p.$("#td13SizeSeg")) && !(await p.evaluate(() => document.querySelector("dialog[open]")?.innerText || "")).includes("一覧の文字の大きさ")
    && (await p.evaluate(() => document.getElementById("todoList").style.zoom)) === "", "④ (taken out) no 一覧の文字の大きさ; the list as ふつう");
  // ⑨'s menu, while here: taken out at the user's call (2026-12-01, tools/REMOVED.md)
  ok(!(await p.$("#td13SomeDays")) && !(await p.evaluate(() => document.querySelector("dialog[open]")?.innerText || "")).includes("長く手つかずのToDo"), "⑨ (taken out) no 長く手つかずのToDo in 編集");
  await p.click("#sheetDone"); await p.waitForTimeout(700);

  // ---- ⑤ 節目: the 50th
  const n0 = await W(p, "doneN");
  for (let i = n0; i < 49; i++) await W(p, "add", { text: `前の${i}`, done: true, doneAt: Date.parse("2026-10-01T09:00:00+09:00"), createdAt: 1 });
  await p.waitForTimeout(300);
  ok((await W(p, "doneN")) === 49, "⑤ 49 done", await W(p, "doneN"));
  await p.click('#todoList [data-check="k8"]'); await p.waitForTimeout(1200);
  ok((await status(p)).includes("50件になりました") && (await W(p, "set")).miles.includes(50), "⑤ the 50th: said, kept", await status(p));
  // (its row in ToDoの記録: taken out with ToDoの記録 at the user's call, 2026-12-17; the 紙ふぶき and the words above kept)
  await p.click("#todoMore"); await p.waitForTimeout(300);
  const more5 = await items(p);
  ok(more5.length > 0 && !more5.includes("ToDoの記録"), "⑤ (taken out) no ToDoの記録 in その他", more5);
  await p.keyboard.press("Escape"); await p.waitForTimeout(400);

  // ---- ⑥ リストなしを整理する: taken out at the user's call (2026-12-18, tools/REMOVED.md). With ToDos with no list
  // still to do, その他 has no such item, and they stay with no list
  const nl = await W(p, "noList");
  ok(nl.length > 3, "⑥ those with no list", nl);
  await p.click("#todoMore"); await p.waitForTimeout(300);
  const more6 = await items(p);
  ok(more6.length > 0 && !more6.some((x) => x.includes("リストのないToDo")) && !(await p.$(".td13-lists, .td12-late")), "⑥ (taken out) no リストのないToDoを整理する in その他", more6);
  await p.keyboard.press("Escape"); await p.waitForTimeout(400);
  ok(JSON.stringify(await W(p, "noList")) === JSON.stringify(nl), "⑥ (taken out) those with no list as they were");

  // ---- ⑦ 同じ名前のToDoをまとめる: taken out at the user's call (2026-12-13, tools/REMOVED.md). With a pair of the same
  // name still to do, その他 has no such item, and both stay
  await W(p, "add", { text: "英単語を覚える", due: "2026-11-25", createdAt: Date.now() }); await p.waitForTimeout(300);
  await p.click("#todoMore"); await p.waitForTimeout(300);
  const more7 = await p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent).join("|"));
  await p.keyboard.press("Escape"); await p.waitForTimeout(400);
  ok(!more7.includes("同じ名前") && (await byText(p, "英単語を覚える")).filter((t) => !t.done).length === 2 && !!(await todo(p, "b")), "⑦ no 同じ名前のToDoをまとめる, both kept", more7);

  // ---- ⑧ きょうのテーマ: taken out at the user's call (2026-11-26, tools/REMOVED.md). A theme kept from before (td13's
  // theme) is not shown, and stays as the other settings of td13 change (⑨ below)
  await W(p, "setting", "td13", { ...(await W(p, "set")), theme: { day: "2026-11-11", text: "レポートを終わらせる" }, updatedAt: Date.now() }); await p.waitForTimeout(400);
  ok(!(await p.$("#td13Theme")) && !(await p.$("#td13ThemeText")) && !(await p.evaluate(() => document.getElementById("sec-todo").innerText)).includes("きょうのテーマ")
    && !(await p.evaluate(() => document.getElementById("sec-todo").innerText)).includes("レポートを終わらせる"), "⑧ none over the list, the theme kept not shown");

  // ---- ⑨ 長く手つかず → いつかやる: taken out at the user's call (2026-12-01, tools/REMOVED.md): its record at 60 days (kept
  // with the account), an old one stays where it is, nothing said
  await W(p, "add", { text: "古いアイデア", createdAt: Date.parse("2026-08-01T09:00:00+09:00") }); await p.waitForTimeout(200);
  await W(p, "setting", "td13", { ...(await W(p, "set")), someDays: 60, updatedAt: Date.now() }); await p.waitForTimeout(1800);
  const old = (await byText(p, "古いアイデア"))[0];
  ok(!old.someday && !(await status(p)).includes("手つかずのToDo") && (await W(p, "set")).someDays === 60, "⑨ (taken out) its record at 60 days: not moved, nothing said, the record kept", [old, await status(p)]);
  await W(p, "setting", "td13", { ...(await W(p, "set")), someDays: 0, updatedAt: Date.now() });
  ok((await W(p, "set")).theme?.text === "レポートを終わらせる", "⑧ the theme kept from before stays", await W(p, "set"));

  // ---- ⑩ 名前を分ける: taken out at the user's call (2026-12-17, tools/REMOVED.md). A ToDo whose name lists several
  // has no 名前を分ける in its menu, and stays one ToDo
  await W(p, "add", { text: "牛乳、卵、パン", due: "2026-11-12", listId: "l-job", flag: true, createdAt: Date.now() }); await p.waitForTimeout(300);
  const mk = (await byText(p, "牛乳、卵、パン"))[0];
  await hold(p, mk.id);
  const m10 = await items(p);
  ok(m10.length > 0 && !m10.some((x) => x.includes("名前を分ける")) && m10.includes("このToDoを送る"), "⑩ (taken out) no 名前を分ける in its menu; the others kept", m10);
  await p.keyboard.press("Escape"); await p.waitForTimeout(400);
  ok((await todo(p, mk.id)).text === "牛乳、卵、パン" && (await byText(p, "卵")).length === 0, "⑩ (taken out) it stays one ToDo");

  // (the guide: できることの一覧 taken out at the user's call, 2026-12-13, tools/REMOVED.md)
  ok(!p.errs.length, "no errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
