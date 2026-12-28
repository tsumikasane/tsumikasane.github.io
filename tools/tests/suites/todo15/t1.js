// ToDo その12 ①〜⑩, through the hook build at 8823 (the insides) and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8823/";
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
const W = (p, f, ...a) => p.evaluate(({ f, a }) => window.__td15[f](...a), { f, a });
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
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); await p.evaluate(() => { if (document.getElementById("discardAsk").open) document.getElementById("discardYes").click(); }); await p.waitForTimeout(300); };
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
// the message's 元に戻す, taken out at the user's call (2026-12-02, tools/REMOVED.md): the message shows, alone
const noUndo = (p) => p.evaluate(() => !!document.querySelector("#status.show, #sheetStatus.show") && ![...document.querySelectorAll("#status button, #sheetStatus button")].some((b) => b.textContent.includes("元に戻す")));
(async () => {
  const b = await chromium.launch();
  const p = await open(b, "2026-11-11T08:30:00+09:00");
  const NOW = T("2026-11-11", "08:30");

  // ---- ① お知らせを止める: taken out at the user's call (2026-12-13, tools/REMOVED.md): not in その他, no line over the list;
  // a mute kept with the account from before is left as it is and no longer holds ToDo's お知らせ back
  const before = await W(p, "alarms", NOW);
  ok(before.some(([tag]) => tag.startsWith("todo:h:")), "① 薬を飲む's お知らせ there at first", before.slice(0, 5));
  await p.click("#todoMore"); await p.waitForTimeout(300);
  const more1 = await items(p);
  ok(more1.length > 0 && !more1.some((x) => x.startsWith("ToDoのお知らせを")), "① その他: no ToDoのお知らせを止める", more1);
  await p.click("#todoMenuNo"); await p.waitForTimeout(300);
  await W(p, "setting", "td15", { mute: { until: "2026-11-17" }, updatedAt: NOW }); await p.waitForTimeout(400);
  ok((await W(p, "set")).mute.until === "2026-11-17", "① a mute from before kept as it was", await W(p, "set"));
  ok((await W(p, "alarms", NOW)).some(([tag, at]) => tag.startsWith("todo:h:") && at < T("2026-11-18", "00:00")), "① ToDo's お知らせ before 11/18 still there");
  ok(!(await p.locator("#td15MuteBar").count()), "① no line over the list");

  // ---- ② 祝日はとばす (11/23 is 勤労感謝の日)
  await W(p, "add", { id: "mon", text: "月曜のゴミ", due: "2026-11-16", repeat: "weekly", createdAt: T("2026-11-01", "09:00") }); await p.waitForTimeout(300);
  const monId = (await byText(p, "月曜のゴミ"))[0].id;
  ok((await W(p, "next", monId)) === "2026-11-23", "② without it: 11/23", await W(p, "next", monId));
  await p.click(`#todoList [data-edit="${monId}"]`); await p.waitForTimeout(800);
  ok(await p.isVisible("#reHol15"), "② under 繰り返し in its sheet");
  await p.locator("#reHol15").click({ force: true }); await p.waitForTimeout(200);
  await p.click("#recSave"); await p.waitForTimeout(700);
  ok((await todo(p, monId)).noHol === true && (await W(p, "next", monId)) === "2026-11-30", "② kept: its next turn 11/30", [await todo(p, monId), await W(p, "next", monId)]);
  await W(p, "update", monId, { due: "2026-11-16" }); await p.waitForTimeout(200);
  await p.click(`#todoList [data-check="${monId}"]`); await p.waitForTimeout(2200);
  const nextTurn = (await byText(p, "月曜のゴミ")).find((t) => !t.done);
  ok(nextTurn && nextTurn.due === "2026-11-30" && nextTurn.noHol === true, "② done: the next turn on 11/30, still skipping", nextTurn);
  // the new form: shown while it repeats
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(700);
  ok(!(await p.isVisible("#td15Hol")), "② hidden with no repeat");
  await p.fill("#todoText", "週の振り返り"); await p.dispatchEvent("#todoText", "input");
  await p.fill("#todoDue", "2026-11-16"); await p.dispatchEvent("#todoDue", "change");
  await p.selectOption("#todoRepeat", "weekly"); await p.waitForTimeout(200);
  ok(await p.isVisible("#td15Hol"), "② shown once it repeats");
  await p.locator("#td15Hol").click({ force: true });
  await p.click("#todoSave"); await p.waitForTimeout(700);
  await p.click("#sheetCancel"); await p.waitForTimeout(600);
  const wk = (await byText(p, "週の振り返り"))[0];
  ok(wk && wk.noHol === true && (await W(p, "next", wk.id)) === "2026-11-30", "② from the new form", wk);

  // ---- ③ 予定と重なる: taken out at the user's call (2026-12-17, tools/REMOVED.md): 薬を飲む 20:00 in バイト 13:00〜21:50
  // says nothing on its row or under its time; the ToDo as it was
  ok(!(await rowSub(p, "h")).includes("予定と重なる"), "③ (taken out) nothing on its row", await rowSub(p, "h"));
  await p.click('#todoList [data-edit="h"]'); await p.waitForTimeout(800);
  ok(!(await p.$("#reClash15")) && !(await p.evaluate(() => document.body.innerText.includes("と重なっています"))) && (await p.inputValue("#reTime")) === "20:00", "③ (taken out) nothing under its time, the time kept");
  await closeSheet(p);
  // (the new form has no 時刻 since the user's call of 2026-11-19: no note there; a class's, in a sheet)
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(700);
  ok(!(await p.$("#td15Clash")) && await p.isHidden("#todoTime"), "③ (taken out) the new form: no time, so no note");
  await p.click("#sheetCancel"); await p.waitForTimeout(500);
  await p.click('#todoList [data-edit="h"]'); await p.waitForTimeout(800);
  await p.fill("#reDue", "2026-11-12"); await p.dispatchEvent("#reDue", "change");
  // (its 時刻 row: taken out, 2026-12-28, IMG_2159: its time carried hidden; 予定から選ぶ sets it so)
  ok(await p.isHidden("#reTime"), "③ (taken out 2026-12-28) no 時刻 to put in");
  await p.evaluate(() => { const x = document.getElementById("reTime"); x.value = "11:00"; x.dispatchEvent(new Event("change", { bubbles: true })); }); await p.waitForTimeout(200);
  ok(!(await p.$("#reClash15")) && !(await p.evaluate(() => document.body.innerText.includes("と重なっています"))), "③ (taken out) a class's time (英語 on Thursday): nothing said");
  await p.click("#sheetCancel"); await p.waitForTimeout(500);
  await p.evaluate(() => { if (document.getElementById("discardAsk")?.open) document.getElementById("discardYes").click(); }); await p.waitForTimeout(300);

  // ---- ④ 混んでいる日をならす: taken out at the user's call (2026-12-09, tools/REMOVED.md): not in その他, even with three
  // of 2 hours on 11/16, and they stay there (⑨ 残りの推移: taken out too, 2026-12-09; ① お知らせを止める on 2026-12-13)
  for (const [i, n] of [["l1", "発表の練習"], ["l2", "論文を読む"], ["l3", "資料を作る"]]) await W(p, "add", { id: i, text: n, due: "2026-11-16", mins: 120, createdAt: T("2026-11-05", "09:00") });
  await p.waitForTimeout(300);
  await p.click("#todoMore"); await p.waitForTimeout(300);
  const more4 = await items(p);
  ok(more4.length > 0 && !more4.some((x) => /混んでいる日|ならす/.test(x)),
    "④ その他: no 混んでいる日をならす", more4);
  await p.click("#todoMenuNo"); await p.waitForTimeout(300);
  ok((await ls(p, "todos")).filter((t) => ["発表の練習", "論文を読む", "資料を作る"].includes(t.text)).every((t) => t.due === "2026-11-16"), "④ the three left on 11/16");

  // ---- ⑤ リストをまとめる (バイト into 大学)
  await p.locator("#todoTabs button", { hasText: "バイト" }).click(); await p.waitForTimeout(400);
  await menu(p, "「バイト」をほかのリストにまとめる");
  ok((await items(p)).includes("大学") && !(await items(p)).includes("バイト"), "⑤ the other lists offered", await items(p));
  await press(p, "大学");
  ok((await todo(p, "j1")).listId === "l-uni" && !(await W(p, "lists")).some((l) => l.id === "l-job"), "⑤ its ToDos in 大学, the list gone");
  ok((await p.evaluate(() => document.querySelector('#todoTabs [aria-pressed="true"]')?.textContent || "")).includes("大学"), "⑤ 大学 shown");
  ok(await noUndo(p), "⑤ said, with no 元に戻す"); // (the message's 元に戻す: taken out at the user's call, 2026-12-02)
  await p.locator("#todoTabs button", { hasText: "ぜんぶ" }).click(); await p.waitForTimeout(400);

  // ---- ⑥ おすすめ順
  await W(p, "view", { sort: "rec" }); await p.waitForTimeout(400);
  const first = await p.evaluate(() => [...document.querySelectorAll("#todoList li:not(.done) [data-check]")].slice(0, 3).map((x) => x.dataset.check));
  ok(JSON.stringify(first) === '["e","c","g"]', "⑥ 期限切れ, then today's, then the one begun and due tomorrow (重要 counts no more, 2026-11-23)", first);
  ok((await heads(p)).some((h) => h.startsWith("おすすめ順")), "⑥ its heading", await heads(p));
  await W(p, "view", { sort: "" }); await p.waitForTimeout(300);

  // ---- ⑦ 時間を決めて集中する (taken out with ToDo's 集中, 2026-11-21)
  await hold(p, "c");
  ok(!(await items(p)).some((w) => w.includes("集中")), "⑦ not in a row's menu", await items(p));
  await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  // (the guide: できることの一覧 taken out at the user's call, 2026-12-13, tools/REMOVED.md)

  // ---- ⑧ 見積もりのくせ (three done taking 1.5 times as long)
  for (const [i, m, f] of [["x1", 30, 45], ["x2", 60, 90], ["x3", 20, 30]]) await W(p, "add", { id: i, text: `前の${i}`, done: true, doneAt: T("2026-11-09", "20:00"), mins: m, focus: f, createdAt: T("2026-11-08", "09:00") });
  await p.waitForTimeout(300);
  // (in a ToDo's sheet: the new form has no かかる時間 since the user's call of 2026-11-19)
  await p.click('#todoList [data-edit="c"]'); await p.waitForTimeout(800);
  await p.selectOption("#reMins", "60"); await p.waitForTimeout(200);
  ok((await txt(p, "#reHabit15")).includes("これまでの4件では、見積もりの1.3倍") && (await txt(p, "#reHabit15")).includes("1時間15分ほど"), "⑧ the hint under かかる時間 (with the one done before)", await txt(p, "#reHabit15"));
  await p.locator("#reHabit15 .link-btn").click(); await p.waitForTimeout(200);
  ok((await p.inputValue("#reMins")) === "90", "⑧ a press: 1時間30分", await p.inputValue("#reMins"));
  await p.click("#sheetCancel"); await p.waitForTimeout(500);
  await p.evaluate(() => { if (document.getElementById("discardAsk")?.open) document.getElementById("discardYes").click(); }); await p.waitForTimeout(300);

  // ---- ⑨ 残りの推移: taken out at the user's call (2026-12-09, tools/REMOVED.md): not in その他, with 大学's tab showing
  // nor with ぜんぶ; 「大学」をほかのリストにまとめる kept; the ToDos as they were
  const before9 = JSON.stringify(await ls(p, "todos"));
  await p.locator("#todoTabs button", { hasText: "大学" }).click(); await p.waitForTimeout(400);
  await p.click("#todoMore"); await p.waitForTimeout(300);
  const more9 = await items(p);
  ok(!more9.some((x) => x.includes("推移")) && more9.some((x) => x.includes("「大学」をほかのリストにまとめる")), "⑨ 大学's その他: no 残りの推移; ほかのリストにまとめる kept", more9);
  await p.click("#todoMenuNo"); await p.waitForTimeout(300);
  await p.locator("#todoTabs button", { hasText: "ぜんぶ" }).click(); await p.waitForTimeout(400);
  await p.click("#todoMore"); await p.waitForTimeout(300);
  const all9 = await items(p);
  ok(all9.length > 0 && !all9.some((x) => x.includes("推移")), "⑨ ぜんぶ's その他: no 残りの推移（グラフ）", all9);
  await p.click("#todoMenuNo"); await p.waitForTimeout(300);
  ok(JSON.stringify(await ls(p, "todos")) === before9 && !(await p.$(".td15-chart, .td15-trend")), "⑨ the ToDos as they were; no line drawn");

  // ---- ⑩ つづきを追加
  ok((await W(p, "nextName", "単語帳 1章")) === "単語帳 2章" && (await W(p, "nextName", "課題(2/5)")) === "課題(3/5)" && (await W(p, "nextName", "第９話を見る")) === "第１０話を見る"
    && (await W(p, "nextName", "p.05まで読む")) === "p.06まで読む" && (await W(p, "nextName", "2026年度のまとめ")) === "" && (await W(p, "nextName", "レポートを書く")) === "", "⑩ the next number");
  await W(p, "add", { id: "ch", text: "テキスト 第3回", due: "2026-11-11", listId: "l-uni", createdAt: T("2026-11-10", "09:00") }); await p.waitForTimeout(300);
  const chId = (await byText(p, "テキスト 第3回"))[0].id;
  await hold(p, chId);
  ok((await items(p)).includes("つづきを追加（「テキスト 第4回」）"), "⑩ in its menu", await items(p));
  await press(p, "つづきを追加"); await press(p, "あした");
  const nx = (await byText(p, "テキスト 第4回"))[0];
  ok(nx && nx.due === "2026-11-12" && nx.listId === "l-uni" && !nx.done, "⑩ added for tomorrow, in its list", nx);
  ok(await noUndo(p), "⑩ said, with no 元に戻す"); // (the message's 元に戻す: taken out at the user's call, 2026-12-02)
  await hold(p, "c");
  ok(!(await items(p)).some((x) => x.startsWith("つづき")), "⑩ not for a name with no number");
  await p.click("#todoMenuNo"); await p.waitForTimeout(300);

  // (the guide: できることの一覧 taken out at the user's call, 2026-12-13, tools/REMOVED.md)
  ok(!p.errs.length, "no errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
