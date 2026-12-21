// ToDo その4 ①②③⑥〜⑩ (④ 時間帯 and ⑤ 天気 taken off 2026-11-18, the user's call; ⑨ やったこととして記録 taken off
// 2026-12-09, the user's call, suites/todonewnodone: checked absent now), through the hook build at 8776 (the insides) and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8776/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const todo = async (p, id) => (await ls(p, "todos")).find((t) => t.id === id);
const byText = async (p, text) => (await ls(p, "todos")).filter((t) => t.text === text);
const status = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus").textContent].join("｜"));
const rows = (p) => p.evaluate(() => [...document.querySelectorAll("#todoList > li [data-check]")].map((b) => b.dataset.check));
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const W = (p, f, ...a) => p.evaluate(({ f, a }) => window.__td4[f](...a), { f, a });
const menu = async (p, words) => { await p.click("#todoMore"); await p.waitForTimeout(300); await p.locator("#todoMenuGroup button", { hasText: words }).first().click(); await p.waitForTimeout(500); };
const hold = (p, id) => p.evaluate((id) => document.querySelector(`#todoList [data-check="${id}"]`).closest("li").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), id);
const done = async (p) => { await p.click("#sheetDone"); await p.waitForTimeout(500); };
const heads = (p) => p.evaluate(() => [...document.querySelectorAll("#todoList > li.dayhead [role=heading], #todoList > li.td4-slot-head")].map((x) => x.textContent.trim()));
const WHEN = new Date("2026-11-11T08:30:00+09:00");
const base = () => ({ todos: D.todos(), todoLists: D.lists(), events: D.events(), ...D.weather(WHEN.getTime() - 60000) });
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
  const p = await phone(b, WHEN, { deviceScaleFactor: 1 });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await seed(p, base(), "todo"); await p.waitForTimeout(1000);

  // ① 絞り込み: きょうまで, then かかる時間が短い順; the line over the list; each taken off there (重要だけ and 重要を先に:
  // taken off with 重要, 2026-11-23)
  await p.click("#td4View"); await p.waitForTimeout(600);
  ok((await txt(p, "#sheetTitle")) === "絞り込みと並べ方", "① its sheet");
  ok(!(await p.locator("#tdPanelBody .td4-opt", { hasText: "重要" }).count()), "① no 重要だけ nor 重要を先に");
  await p.locator("#tdPanelBody .td4-opt", { hasText: "きょうまで" }).click(); await p.waitForTimeout(400);
  ok((await rows(p)).slice().sort().join(",") === "b,e,f,h", "① きょうまで: 洗濯, 英単語, 銀行で振込, 図書館の本", await rows(p));
  ok(await p.evaluate(() => document.getElementById("td4RepCard").hidden), "① narrowed: the repeat's card put away");
  await p.locator("#tdPanelBody .td4-opt", { hasText: "かかる時間が短い順" }).click(); await p.waitForTimeout(400);
  ok((await rows(p)).slice(0, 2).join(",") === "h,e" && (await rows(p)).length === 4 && (await heads(p))[0] === "かかる時間が短い順", "① in the order picked, under its name (none set last)", [await rows(p), await heads(p)]);
  await done(p);
  ok((await txt(p, "#td4ViewBar")) === "絞り込み：きょうまで 並べ方：かかる時間が短い順" && (await p.getAttribute("#td4View", "aria-pressed")) === "true", "① said over the list; its button lit", await txt(p, "#td4ViewBar"));
  await p.locator("#td4ViewBar button", { hasText: "きょうまで" }).click(); await p.waitForTimeout(300);
  await p.locator("#td4ViewBar button", { hasText: "かかる時間" }).click(); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.getElementById("td4ViewBar").hidden) && (await p.getAttribute("#td4View", "aria-pressed")) === "false" && (await heads(p))[0] === "期限切れ", "① taken off: as it was");
  await p.click("#td4View"); await p.waitForTimeout(500);
  await p.locator("#tdPanelBody .td4-opt", { hasText: "返事待ちだけ" }).click(); await p.waitForTimeout(300);
  ok((await rows(p)).join(",") === "i", "① 返事待ちだけ", await rows(p));
  await done(p);
  await p.locator("#todoTabs button", { hasText: "学校" }).click(); await p.waitForTimeout(300);
  ok(await p.evaluate(() => { const l = document.getElementById("todoList"); return l.hidden && !l.textContent.includes("に合うToDo"); }), "① none in 学校: nothing said, the list hidden (「…に合うToDoはありません。」 taken out at the user's call, 2026-12-18)", await txt(p, "#todoList"));
  await p.locator("#todoTabs button", { hasText: "ぜんぶ" }).click(); await p.waitForTimeout(300);
  await p.locator("#td4ViewBar button").click(); await p.waitForTimeout(300);

  // ② すき間時間でできるToDo: taken out at the user's call (2026-12-17, tools/REMOVED.md): not in その他
  await p.click("#todoMore"); await p.waitForTimeout(300);
  const more2 = await p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent));
  ok(more2.length > 0 && !more2.some((x) => x.includes("すき間時間")) && !more2.includes("きょうの時間割を作る"), "② (taken out) no すき間時間でできるToDo nor きょうの時間割を作る in その他", more2);
  await p.keyboard.press("Escape"); await p.waitForTimeout(600);

  // ③ 日に分ける: レポート 4時間 by 11/16, 1時間 a day → 4 days; 2時間 → 2; made, each in its day's きょうやる
  await hold(p, "a"); await p.waitForTimeout(300);
  await p.locator("#todoMenuGroup button", { hasText: "日に分ける" }).click(); await p.waitForTimeout(600);
  let plan = await p.evaluate(() => [...document.querySelectorAll(".td4-split .td4-split-day")].map((x) => x.textContent));
  ok(plan.join(",") === "11/11（水）,11/12（木）,11/14（土）,11/15（日）", "③ 4 days of 1時間, spread to the day before its 期限", plan);
  await p.locator(".td4-gap-chips button", { hasText: /^2\s?時間$/ }).click(); await p.waitForTimeout(300);
  plan = await p.evaluate(() => [...document.querySelectorAll(".td4-split .td4-split-day")].map((x) => x.textContent));
  ok(plan.join(",") === "11/11（水）,11/15（日）", "③ 2時間 a day: 2 days", plan);
  await p.locator("#tdPanelBody .btn", { hasText: "この案で 2 回に分ける" }).click(); await p.waitForTimeout(700);
  const parts = (await ls(p, "todos")).filter((t) => t.part?.of === "a").sort((x, y) => x.part.k - y.part.k);
  ok(parts.length === 2 && parts[0].text === "レポートを書く（1/2）" && parts[0].due === "2026-11-11" && parts[0].today === "2026-11-11" && parts[1].due === "2026-11-15" && parts[1].mins === 120 && parts[0].listId === "L2", "③ two made, each on its day, in its きょうやる", parts.map((x) => [x.text, x.due, x.today, x.mins]));
  ok(JSON.stringify((await todo(p, "a")).parts) === JSON.stringify(parts.map((x) => x.id)) && (await txt(p, '#todoList li:has([data-check="a"]) .due')).includes("2 回に分けた・0 回完了"), "③ the whole one knows them, and says so", await txt(p, '#todoList li:has([data-check="a"]) .due'));
  // both done: the whole one too; one taken back: it comes back
  await p.click(`#todoList [data-check="${parts[1].id}"]`); await p.waitForTimeout(300);
  await p.evaluate((id) => { document.querySelector("#tdFocusCard .btn").click(); }, null); await p.waitForTimeout(400);
  await p.click(`#todoList [data-check="${parts[0].id}"]`); await p.waitForTimeout(2400);
  ok((await todo(p, "a")).done === true && (await todo(p, "a")).partsDone === true && (await status(p)).includes("分けた 2 回をすべて終えたので、「レポートを書く」も完了にしました"), "③ the last part done: the whole one done too", await status(p));
  await p.click(`#todoList [data-check="${parts[0].id}"]`); await p.waitForTimeout(800);
  ok((await todo(p, "a")).done === false, "③ a part taken back: the whole one back too");
  await p.evaluate(() => document.querySelector("#tdFocusCard .td-fc-back").click()); await p.waitForTimeout(400);

  // ⑨ やったこととして記録 (put in as done at once, under the name: taken off at the user's call, 2026-12-09,
  // tools/REMOVED.md, suites/todonewnodone): not there, a name typed or not; 追加 puts it in to do, as ever
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(700);
  ok(!(await p.$("#todoDoneRow")) && !(await p.$("#todoDoneNow")), "⑨ nothing typed: no やったこととして記録 (taken off)");
  await p.fill("#todoText", "切符を買う"); await p.waitForTimeout(200);
  ok(!(await p.$("#todoDoneNow")) && !(await p.evaluate(() => document.getElementById("todoForm").innerText.includes("やったこととして記録"))), "⑨ a name typed: none either");
  await p.click("#todoSave"); await p.waitForTimeout(700);
  let x = (await byText(p, "切符を買う"))[0];
  ok(x?.done === false && !x.doneAt && (await status(p)).includes("「切符を買う」を追加しました"), "⑨ 追加: put in to do, said so", [x, await status(p)]);
  await p.click("#sheetCancel"); await p.waitForTimeout(500);

  // ⑦ 入力の候補: ゼミ → ゼミの発表スライド; 英単語 50語 (the same) carries 15分, 学校
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(700);
  await p.fill("#todoText", "ゼミ"); await p.waitForTimeout(300);
  ok((await txt(p, "#todoSuggest")).includes("ゼミの発表スライド"), "⑦ offered as it is typed", await txt(p, "#todoSuggest"));
  await p.fill("#todoText", "英単語 50語"); await p.waitForTimeout(300);
  await p.locator("#todoSuggest button").first().click(); await p.waitForTimeout(400);
  ok((await p.inputValue("#todoMins")) === "15" && (await p.evaluate(() => document.querySelector('#todoListPick input:checked')?.closest("label")?.textContent || "")).includes("学校") && await p.evaluate(() => document.getElementById("todoSuggest").hidden),
    "⑦ picked: 15分, 学校 as before; offered no more", await p.inputValue("#todoMins"));
  await p.click("#sheetCancel"); await p.waitForTimeout(500);
  ok((await W(p, "sugs", "バナ")).join(",") === "バナナ", "⑦ from a 買い物リスト too", await W(p, "sugs", "バナ"));

  // ⑥ 買い物リスト: its tab's cart; often bought; the basket and 買い物を終える into 家計簿
  ok(await p.evaluate(() => [...document.querySelectorAll("#todoTabs .td-tab")].find((x) => x.textContent.includes("買い物"))?.querySelector("use")?.getAttribute("href") === "#i-cart"), "⑥ its tab's cart");
  await p.locator("#todoTabs button", { hasText: "買い物" }).click(); await p.waitForTimeout(400);
  let sc = await txt(p, "#td4ShopCard");
  ok(sc.includes("カゴ 1 件・280 円") && sc.includes("バナナ") && sc.includes("ヨーグルト") && !/よく買うもの.*牛乳/.test(sc), "⑥ the card: the basket, often bought (not 牛乳, on the list)", sc);
  await p.locator("#td4ShopCard .td4-often button", { hasText: "バナナ" }).click(); await p.waitForTimeout(500);
  const ban = (await byText(p, "バナナ")).find((t) => !t.done);
  ok(ban?.listId === "L1" && ban.price === 198, "⑥ often bought: added at a press, with its price", ban);
  await p.click('#todoList [data-check="s1"]'); await p.waitForTimeout(1800);
  ok((await txt(p, "#td4ShopCard")).includes("カゴ 2 件・500 円"), "⑥ checked off: in the basket", await txt(p, "#td4ShopCard"));
  await p.locator("#td4ShopCard button", { hasText: "買い物を終える" }).click(); await p.waitForTimeout(600);
  ok((await txt(p, ".td4-shop-sum")) === "合計 500 円" && (await p.inputValue("#td4ShopCat")) === "食費", "⑥ its sheet: the sum, 食費", await txt(p, ".td4-shop-sum"));
  await p.locator("#tdPanelBody .btn", { hasText: "家計簿に 500 円 を記録して終える" }).click(); await p.waitForTimeout(700);
  const ex = (await ls(p, "expenses")).find((e) => e.amount === 500);
  ok(ex?.category === "食費" && ex.memo === "買い物：牛乳、卵" && ex.date === "2026-11-11" && (await todo(p, "s1")).paid === ex.id, "⑥ in 家計簿 as one; they paid", ex);
  ok(!(await rows(p)).includes("s1") && !(await rows(p)).includes("s2") && !(await txt(p, "#td4ShopCard")).includes("カゴ"), "⑥ gone from the list, the basket empty", await rows(p));
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(700);
  ok(!(await p.evaluate(() => document.getElementById("todoShopRows").hidden)), "⑥ a new one in it: 数量 and 値段");
  await p.fill("#todoText", "トマト"); await p.fill("#todoQty", "3"); await p.fill("#todoPrice", "300"); await p.click("#todoSave"); await p.waitForTimeout(600);
  x = (await byText(p, "トマト"))[0];
  ok(x?.qty === 3 && x.price === 300 && x.listId === "L1", "⑥ saved with them", x);
  await p.click("#sheetCancel"); await p.waitForTimeout(500);
  const tom = await p.evaluate(() => [...document.querySelectorAll("#todoList > li")].find((li) => li.querySelector(".row-link")?.textContent === "トマト")?.querySelector(".due")?.innerText.replace(/\s+/g, " ").trim());
  ok((tom || "").includes("×3 300 円"), "⑥ on its row (the ・ is drawn between them)", tom);
  await p.locator("#todoTabs button", { hasText: "学校" }).click(); await p.waitForTimeout(300);
  await menu(p, "「学校」を買い物リストにする");
  ok((await ls(p, "todoLists")).find((l) => l.id === "L2").shop === true && !(await p.evaluate(() => document.getElementById("td4ShopCard").hidden)), "⑥ a list made one from その他");
  ok(!(await txt(p, "#td4ShopCard")).includes("カゴ") && (await ls(p, "todos")).filter((t) => t.listId === "L2" && t.done).every((t) => t.paid === true), "⑥ those done there before: not in the basket", await txt(p, "#td4ShopCard"));
  await menu(p, "買い物リストをやめる");
  ok(!(await ls(p, "todoLists")).find((l) => l.id === "L2").shop, "⑥ and back");
  await p.locator("#todoTabs button", { hasText: "ぜんぶ" }).click(); await p.waitForTimeout(300);

  // ⑧ 繰り返しの提案: ゴミ出し on four Mondays
  const rep = await W(p, "rep");
  ok(rep?.repeat === "weekly" && JSON.stringify(rep.wds) === "[1]" && rep.n === 4 && rep.next === "2026-11-16", "⑧ found: every Monday, next 11/16", rep);
  // (毎週月曜日 with no （） since the user's call, 2026-12-19; 毎週（月曜日） till then)
  ok((await txt(p, "#td4RepCard")).startsWith("「ゴミ出し」を、4 回（毎週月曜日）手で追加しています。"), "⑧ offered over the list", await txt(p, "#td4RepCard"));
  const kept8 = await keep(p);
  await p.locator("#td4RepCard .btn").click(); await p.waitForTimeout(600);
  const gd = (await byText(p, "ゴミ出し")).find((t) => !t.done);
  ok(gd?.repeat === "weekly" && gd.due === "2026-11-16" && await p.evaluate(() => document.getElementById("td4RepCard").hidden), "⑧ made a repeat (next Monday); offered no more", gd);
  // (the message's 元に戻す: taken out at the user's call, 2026-12-02; put back as kept, for しない)
  ok(await noUndo(p), "⑧ said, with no 元に戻す");
  await putBack(p, kept8);
  ok(!(await byText(p, "ゴミ出し")).some((t) => !t.done) && !(await p.evaluate(() => document.getElementById("td4RepCard").hidden)), "⑧ (put back as it was kept): offered again");
  await p.locator("#td4RepCard button", { hasText: "しない" }).click(); await p.waitForTimeout(500);
  ok((await W(p, "rep")) === null && await p.evaluate(() => document.getElementById("td4RepCard").hidden), "⑧ しない: not offered again");

  // ⑩ 日記: today's done ones written onto today's 日記 from ToDo's その他: taken out at the user's call (2026-12-21, IMG_1557,
  // tools/REMOVED.md), so none in その他 though some were done today; the 日記 not written; the ToDos kept. (Its part under
  // 日記's writing: taken out at the user's call, 2026-11-24)
  await p.goto(process.env.URL0 + "#journal"); await p.reload(); await p.waitForTimeout(1500);
  ok(!(await p.$("#td4JnTodos")) && !(await p.evaluate(() => /終えたToDo/.test(document.getElementById("sec-journal").innerText))), "⑩ not under 日記's writing (taken out)");
  const q = await phone(b, new Date("2026-11-11T21:30:00+09:00"), { deviceScaleFactor: 1 });
  await seed(q, base(), "todo"); await q.waitForTimeout(900);
  await q.click("#todoMore"); await q.waitForTimeout(300);
  const more10 = await q.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.replace(/\s+/g, "")));
  await q.keyboard.press("Escape"); await q.waitForTimeout(400);
  const done10 = (await ls(q, "todos")).filter((t) => t.done && !t.cancelled).map((t) => t.text);
  ok(more10.length > 0 && !more10.some((x) => x.includes("日記に書き足す")) && done10.includes("レポートの資料集め") && done10.includes("ジムに行く"),
    "⑩ (taken out) no きょう終えたToDoを日記に書き足す in その他, though two were done today", { more10, done10 });
  ok(!(await ls(q, "journal")).some((j) => j.date === "2026-11-11" && /きょうできたこと/.test(j.text || "")), "⑩ today's 日記 not written");
  ok(p.errs.length === 0 && q.errs.length === 0, "no errors on the page", [...p.errs, ...q.errs]);
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
