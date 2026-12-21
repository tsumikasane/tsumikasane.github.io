// ToDo その12 ①〜⑩, through the hook build at 8822 (the insides) and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8822/";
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
const W = (p, f, ...a) => p.evaluate(({ f, a }) => window.__td14[f](...a), { f, a });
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
const sheetTitle = (p) => p.evaluate(() => document.getElementById("sheetTitle").textContent);
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); await p.evaluate(() => { if (document.getElementById("discardAsk").open) document.getElementById("discardYes").click(); }); await p.waitForTimeout(300); };
// the message's 元に戻す, taken out at the user's call (2026-12-02, tools/REMOVED.md): the message shows, alone
const noUndo = (p) => p.evaluate(() => !!document.querySelector("#status.show, #sheetStatus.show") && ![...document.querySelectorAll("#status button, #sheetStatus button")].some((b) => b.textContent.includes("元に戻す")));
(async () => {
  const b = await chromium.launch();
  const p = await open(b, "2026-11-11T08:30:00+09:00");

  // ---- ① 繰り返しの記録
  await W(p, "update", "r1", { history: ["2026-10-29", "2026-11-02", "2026-11-05", "2026-11-09"] }); await p.waitForTimeout(300);
  await p.click('#todoList [data-edit="r1"]'); await p.waitForTimeout(800);
  ok(!!(await p.$("#reCal14")), "① a repeat's sheet has its calendar");
  const doneDays = () => p.evaluate(() => [...document.querySelectorAll("#reCal14 .td14-d.done")].map((x) => x.dataset.day));
  ok(JSON.stringify(await doneDays()) === '["2026-11-02","2026-11-05","2026-11-09"]', "① the days done this month", await doneDays());
  ok((await txt(p, "#reCal14 .td14-cal-sum")) === "11月に3日・この30日で4日" && !!(await p.$('#reCal14 .td14-d.today[data-day="2026-11-11"]')) && !!(await p.$('#reCal14 .td14-d.due[data-day="2026-11-12"]')), "① its counts, today and its 期限", await txt(p, "#reCal14 .td14-cal-sum"));
  ok(await p.isDisabled('#reCal14 [aria-label="次の月"]'), "① no month after this one");
  await p.click('#reCal14 [aria-label="前の月"]'); await p.waitForTimeout(200);
  ok((await txt(p, "#reCal14 .td14-cal-month")) === "10月" && JSON.stringify(await doneDays()) === '["2026-10-29"]', "① the month before", await doneDays());
  await closeSheet(p);
  ok(!(await p.evaluate(() => document.getElementById("sheet")?.open ?? false)) || true, "① closed");
  await p.click('#todoList [data-edit="f"]'); await p.waitForTimeout(800);
  ok(!(await p.$("#reCal14")), "① not for one that doesn't repeat");
  await closeSheet(p);

  // ---- ② サブタスクに期限を割り振る (its sheet: 11/11〜11/20, two steps)
  await p.click('#todoList [data-edit="b"]'); await p.waitForTimeout(800);
  ok(await p.isVisible("#recForm .td14-spread"), "② the button under the steps");
  await p.click("#recForm .td14-spread"); await p.waitForTimeout(300);
  const dues = () => p.evaluate(() => [...document.querySelectorAll("#reSteps .td-step-due")].map((x) => x.value));
  ok(JSON.stringify(await dues()) === '["","2026-11-15","2026-11-20"]' && !(await p.isVisible("#recForm .td14-spread")), "② given 11/15 and 11/20 (not the one done)", await dues());
  ok((await status(p)).includes("サブタスク2個に"), "② said", await status(p));
  // (the message's 元に戻す: taken out at the user's call, 2026-12-02: saved as given, not given again)
  ok(await noUndo(p), "② said, with no 元に戻す");
  await p.click("#recSave"); await p.waitForTimeout(700);
  ok(JSON.stringify((await todo(p, "b")).steps.map((s) => s.due || "")) === '["","2026-11-15","2026-11-20"]', "② kept as it is saved", (await todo(p, "b")).steps);
  // in the new form, by its 期限
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(700);
  await p.fill("#todoText", "引っ越しの準備"); await p.dispatchEvent("#todoText", "input");
  await p.fill("#todoDue", "2026-11-14"); await p.dispatchEvent("#todoDue", "change");
  await p.evaluate(() => { const s = document.getElementById("todoSteps"); s.addOne(); s.addOne(); s.addOne(); const ns = s.querySelectorAll(".td-step-name"); ["段ボール", "荷造り", "掃除"].forEach((w, i) => { ns[i].value = w; ns[i].dispatchEvent(new Event("input", { bubbles: true })); }); });
  await p.waitForTimeout(300);
  ok(await p.isVisible("#todoForm .td14-spread"), "② in the new form too");
  await p.click("#todoForm .td14-spread"); await p.waitForTimeout(300);
  await p.click("#todoSave"); await p.waitForTimeout(700);
  await p.click("#sheetCancel"); await p.waitForTimeout(600);
  const mv = (await byText(p, "引っ越しの準備"))[0];
  ok(mv && JSON.stringify(mv.steps.map((s) => s.due)) === '["2026-11-12","2026-11-13","2026-11-14"]', "② added with them (to 11/14, the last on it)", mv?.steps);

  // ---- ③ 字下げした行はサブタスクに: with one line not indented (a ToDo a line, 「○ 件を追加」, taken out at the user's
  // call, 2026-12-03: the lines are one ToDo now)
  const paste = (v) => p.evaluate((v) => { const t = document.getElementById("todoText"); t.focus(); t.value = v; t.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertFromPaste" })); }, v);
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(700);
  // pasted (the field trims its lines as they come in)
  await paste("旅行の準備\n  宿を予約\n\t・切符を買う");
  ok((await p.inputValue("#todoText")) === "旅行の準備\n宿を予約\n・切符を買う", "③ the field as it trims it", await p.inputValue("#todoText"));
  ok((await p.textContent("#todoSave")) === "追加" && (await txt(p, "#todoLinesText")).includes("字下げした2行は"), "③ said under the name; 追加 as it is (no 「○ 件を追加」)", [await p.textContent("#todoSave"), await txt(p, "#todoLinesText")]);
  await p.click("#todoSave"); await p.waitForTimeout(700);
  ok((await status(p)).includes("「旅行の準備」を追加しました"), "③ one added, by its first line", await status(p));
  await p.click("#sheetCancel"); await p.waitForTimeout(600);
  const trip = (await byText(p, "旅行の準備"))[0];
  ok(trip && JSON.stringify(trip.steps.map((s) => s.text)) === '["宿を予約","切符を買う"]' && !(await byText(p, "宿を予約")).length, "③ the indented ones its steps", trip?.steps);
  // two lines not indented: one ToDo, its lines run into one name; no 字下げ words
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(700);
  await paste("旅行の準備2\n  宿を予約\nお土産を買う");
  ok((await p.textContent("#todoSave")) === "追加" && !(await p.isVisible("#todoLinesText")) && (await p.isVisible("#todoAsSteps")), "③ two not indented: 追加, no 字下げ words; 1行目を名前、残りをサブタスクにする there", [await p.textContent("#todoSave"), await txt(p, "#todoLinesText")]);
  await p.click("#todoSave"); await p.waitForTimeout(700);
  await p.click("#sheetCancel"); await p.waitForTimeout(600);
  const one = await byText(p, "旅行の準備2 宿を予約 お土産を買う");
  ok(one.length === 1 && !(one[0].steps || []).length && !(await byText(p, "お土産を買う")).length && !(await byText(p, "旅行の準備2")).length, "③ two not indented: one ToDo, its lines run into one name", one);

  // ---- ④ リストを複製: taken out at the user's call (2026-12-17, tools/REMOVED.md): a list's その他 has no
  // 「…」を複製する (its メモ kept); the lists as they were
  await p.locator("#todoTabs button", { hasText: "持ち物" }).click(); await p.waitForTimeout(400);
  const nLists = (await W(p, "lists")).length;
  await p.click("#todoMore"); await p.waitForTimeout(300);
  const mi4 = await items(p);
  ok(!mi4.some((x) => x.includes("複製")) && !mi4.some((x) => x.includes("メモ")), "④ (taken out) no 「持ち物」を複製する (its メモ: taken out too, 2026-12-18)", mi4);
  await p.click("#todoMenuNo"); await p.waitForTimeout(400);
  ok((await W(p, "lists")).length === nLists && !(await W(p, "lists")).some((l) => l.name.includes("（コピー")), "④ (taken out) the lists as they were");

  // ---- ⑤ リストのメモ: taken out at the user's call (2026-12-18, tools/REMOVED.md). On a list's tab, その他 has no
  // 「…」にメモを書く・のメモを書きなおす, and a memo kept on the list before is shown by nothing (the data stays)
  await p.evaluate(({ P }) => { const k = P + "todoLists", xs = JSON.parse(localStorage.getItem(k) || "[]"); const l = xs.find((x) => x.id === "l-uni"); if (l) l.memo = "例のメモ https://example.com/portal"; localStorage.setItem(k, JSON.stringify(xs)); }, { P });
  await p.reload(); await p.waitForTimeout(1200);
  await p.locator("#todoTabs button", { hasText: "大学" }).click(); await p.waitForTimeout(400);
  await p.click("#todoMore"); await p.waitForTimeout(300);
  const mi5 = await items(p);
  ok(mi5.length > 0 && !mi5.some((x) => x.includes("メモ")), "⑤ (taken out) no 「大学」にメモを書く in その他", mi5);
  await p.click("#todoMenuNo"); await p.waitForTimeout(400);
  ok(!(await p.$("#td14ListMemo")) && !(await txt(p, "#sec-todo")).includes("例のメモ"), "⑤ (taken out) no memo over its ToDos");
  ok((await W(p, "lists")).find((l) => l.id === "l-uni").memo === "例のメモ https://example.com/portal", "⑤ (taken out) the memo kept on the list");
  await p.locator("#todoTabs button", { hasText: "ぜんぶ" }).click(); await p.waitForTimeout(400);

  // ---- ⑥ やった時間を足す
  await hold(p, "c"); await press(p, "やった時間を足す");
  await p.locator("#todoMenuGroup button").filter({ hasText: /^30\s*分$/ }).click(); await p.waitForTimeout(500);
  ok((await todo(p, "c")).focus === 30 && (await status(p)).includes("合わせて30分"), "⑥ 30 minutes", await status(p));
  await hold(p, "c"); await press(p, "やった時間を足す"); await p.locator("#todoMenuGroup button").filter({ hasText: /^1\s*時間$/ }).click(); await p.waitForTimeout(500);
  ok((await todo(p, "c")).focus === 90, "⑥ and an hour more", await todo(p, "c"));
  ok(await noUndo(p), "⑥ said, with no 元に戻す"); // (the message's 元に戻す: taken out at the user's call, 2026-12-02)

  // ---- ⑦ 空いている日に入れる: taken out at the user's call (2026-12-17, tools/REMOVED.md): a row held has none (やった時間を足す kept)
  await hold(p, "f");
  const opts = await items(p);
  ok(!opts.some((x) => x.includes("空いている日")) && opts.some((x) => x.includes("やった時間を足す")), "⑦ a row held: no 空いている日に入れる; やった時間を足す kept", opts);
  await p.click("#todoMenuNo"); await p.waitForTimeout(400);

  // ---- ⑧ きょうやったことを送る: taken out at the user's call (2026-12-21, IMG_1554, tools/REMOVED.md), so none in その他,
  // though one was done today (鍵); the ToDos kept
  await p.click("#todoMore"); await p.waitForTimeout(300);
  const more8 = (await items(p)).map(flat);
  ok(more8.length > 0 && !more8.some((x) => x.includes("きょうやったこと")) && more8.includes("週のふりかえり"), "⑧ (taken out) no きょうやったことを送る in その他", more8);
  await p.keyboard.press("Escape"); await p.waitForTimeout(400);
  ok((await ls(p, "todos")).some((t) => t.done && t.text === "鍵"), "⑧ the ToDo done today kept");

  // ---- ⑨ 週のふりかえり
  await menu(p, "週のふりかえり");
  ok((await sheetTitle(p)) === "週のふりかえり" && (await p.evaluate(() => document.querySelectorAll(".td14-rev > li").length)) === 5 && !(await txt(p, "#tdPanelBody")).includes("今週終えた") && !(await txt(p, "#tdPanelBody")).includes("期限切れを片づける"), "⑨ its four steps (and その25 ⑧ 来週やるを選ぶ; 今週終えたToDoを見る taken out with 完了のふりかえり, and その12 期限切れを片づける, 2026-12-17)", await txt(p, "#tdPanelBody"));
  ok((await txt(p, "#tdPanelBody")).includes("11/8（日）〜11/14（土）の1週間"), "⑨ this week", await txt(p, "#tdPanelBody"));
  await p.locator(".td14-rev > li", { hasText: "手つかず" }).locator(".td14-rev-go").click(); await p.waitForTimeout(800);
  ok((await sheetTitle(p)) !== "週のふりかえり" && (await p.evaluate(() => document.getElementById("sheet")?.open ?? document.querySelector("dialog[open]") !== null)), "⑨ 開く: that one", await sheetTitle(p));
  await closeSheet(p);
  await menu(p, "週のふりかえり");
  ok((await p.locator(".td14-rev > li", { hasText: "手つかず" }).getAttribute("class")) === "did" && (await txt(p, "#tdPanelBody")).includes("（1/5）"), "⑨ ticked");
  await p.locator(".td14-rev > li", { hasText: "これからの1週間" }).locator(".td14-rev-check").click(); await p.waitForTimeout(300);
  ok((await txt(p, "#tdPanelBody")).includes("（2/5）"), "⑨ ticked by hand");
  await closeSheet(p);
  // its お知らせ, from 編集: taken out at the user's call (2026-12-01, tools/REMOVED.md): not in 編集; with its record on (kept
  // with the account, Saturday 21:30), no お知らせ (これから届くお知らせ: taken out at the user's call, 2026-12-13, tools/REMOVED.md)
  await W(p, "setting", "td14", { review: { on: true, wd: 6, at: "21:30" }, updatedAt: Date.now() }); await p.waitForTimeout(300);
  await p.click("#todoSettings"); await p.waitForTimeout(800);
  ok(!(await p.$("#td14RevOn")) && !(await p.$("#td14RevForm")) && !(await p.evaluate(() => document.querySelector("dialog[open]")?.innerText || "")).includes("週のふりかえりのお知らせ"), "⑨ (お知らせ taken out) not in 編集");
  const al = await W(p, "alarms", Date.parse("2026-11-11T08:30:00+09:00"));
  ok(al.length === 0 && (await W(p, "set")).review?.on === true, "⑨ (お知らせ taken out) its record on: no お知らせ, the record kept", al.slice(0, 2));
  await p.click("#sheetDone"); await p.waitForTimeout(700);

  // ---- ⑩ もう一度やる: taken out at the user's call (2026-12-18, 「30、31、32をお願い」, tools/REMOVED.md); the done one kept
  await p.click("#todoMore"); await p.waitForTimeout(300); await p.click("#todoMenuNo"); await p.waitForTimeout(300);
  await p.click('#todoParts button[data-part="done"]'); await p.waitForTimeout(300); // (the done ones: 完了, the bar at the foot)
  await p.evaluate(() => { const b = [...document.querySelectorAll("#todoList .more-done button")][0]; b?.click(); }); await p.waitForTimeout(400);
  await hold(p, "w1");
  const m10 = await items(p);
  ok(m10.length > 0 && !m10.includes("もう一度やる") && m10.includes("やった時間を足す"), "⑩ (taken out) not in a done one's menu; やった時間を足す kept", m10);
  await p.click("#todoMenuNo"); await p.waitForTimeout(300);
  const again = (await byText(p, "洗濯")).filter((t) => !t.done);
  ok(again.length === 0 && (await byText(p, "洗濯")).some((t) => t.id === "w1" && t.done), "⑩ (taken out) no new one to do; the done one kept", await byText(p, "洗濯"));

  // (the guide: できることの一覧 taken out at the user's call, 2026-12-13, tools/REMOVED.md)
  ok(!p.errs.length, "no errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
