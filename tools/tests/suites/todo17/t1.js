// ToDo その17 ①〜⑦⑨⑩ (⑧ なぜやる taken off 2026-11-18, ⑨ 期限なしを整理する 2026-12-13, the user's calls), through the hook build at 8825 (the insides) and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8825/";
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
const W = (p, f, ...a) => p.evaluate(({ f, a }) => window.__td17[f](...a), { f, a });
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
  const data = D.all();
  data.settings = [...data.settings, { id: "focusLog", days: { "2026-11-10": 50, "2026-11-11": 25 }, updatedAt: 1 }];
  await seed(p, data, "todo"); await p.waitForTimeout(1200);
  return p;
}
const sheetTitle = (p) => p.evaluate(() => document.getElementById("sheetTitle").textContent);
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); await p.evaluate(() => { if (document.getElementById("discardAsk").open) document.getElementById("discardYes").click(); }); await p.waitForTimeout(300); };
// the message's 元に戻す, taken out at the user's call (2026-12-02, tools/REMOVED.md): the message shows, alone
const noUndo = (p) => p.evaluate(() => !!document.querySelector("#status.show, #sheetStatus.show") && ![...document.querySelectorAll("#status button, #sheetStatus button")].some((b) => b.textContent.includes("元に戻す")));
(async () => {
  const b = await chromium.launch();
  const p = await open(b, "2026-11-11T08:30:00+09:00");

  // ---- ① 授業ごとのToDo
  await W(p, "add", { id: "en1", text: "英語の単語テストの勉強", due: "2026-11-12", createdAt: 5 }); await p.waitForTimeout(300);
  const cs = await W(p, "classes");
  ok(cs.map((c) => c.n).join(",") === "英語,統計学,ゼミ" && cs[0].d === "2026-11-12" && cs[0].time === "10:40", "① the classes at their next turns", cs);
  ok(cs[0].xs.includes((await byText(p, "英語の単語テストの勉強"))[0].id), "① a ToDo with its name under it", cs[0]);
  await menu(p, "授業ごとのToDo");
  ok((await sheetTitle(p)) === "授業ごとのToDo" && (await txt(p, "#tdPanelBody")).includes("英語次は あした 11/12（木）10:40".replace(/ /g, "")), "① its panel", await txt(p, "#tdPanelBody"));
  await p.locator(".td17-cls-add button", { hasText: "「英語」の宿題を足す" }).click(); await p.waitForTimeout(900);
  ok((await p.inputValue("#todoText")) === "英語の宿題：" && (await p.inputValue("#todoDue")) === "2026-11-12", "① 宿題を足す: a new one for that day");
  await p.click("#sheetCancel"); await p.waitForTimeout(500);
  await p.evaluate(() => { if (document.getElementById("discardAsk")?.open) document.getElementById("discardYes").click(); }); await p.waitForTimeout(300);

  // ---- ② 予定の準備
  await menu(p, "予定の準備を足す");
  ok((await sheetTitle(p)) === "予定の準備" && (await txt(p, "#tdPanelBody")).includes("面接"), "② the plans", await txt(p, "#tdPanelBody"));
  await p.locator(".td17-plans li", { hasText: "面接" }).locator("button", { hasText: "準備を足す" }).click(); await p.waitForTimeout(500);
  const prep = (await byText(p, "「面接」の準備"))[0];
  ok(prep && prep.due === "2026-11-17" && prep.by?.k === "ev" && prep.by.n === "面接" && prep.by.pre === true && prep.place === "本社ビル 5階", "② due the day before, joined to it", prep);
  ok((await p.locator(".td17-plans li", { hasText: "面接" }).textContent()).includes("準備あり"), "② said so");
  await closeSheet(p);
  ok((await rowSub(p, prep.id)).includes("予定「面接」の前日まで"), "② on its row as その5's", await rowSub(p, prep.id));

  // ---- ③ リストの決まり
  await p.locator("#todoTabs button", { hasText: "大学" }).click(); await p.waitForTimeout(400);
  await menu(p, "「大学」の新しいToDoの決まり");
  await p.selectOption("#td17DefDue", "1"); await p.waitForTimeout(200);
  ok(!(await p.$("#td17DefFlag")), "③ no 重要 to give (taken off with it, 2026-11-23)");
  ok(JSON.stringify((await W(p, "lists")).find((l) => l.id === "l-uni").def) === '{"due":"1","flag":false,"label":""}', "③ kept on the list", (await W(p, "lists")).find((l) => l.id === "l-uni").def);
  await closeSheet(p);
  await p.click("#todoAdd"); await p.waitForTimeout(700);
  ok((await txt(p, "#td17DefNote")).includes("「大学」の決まり：期限はあした（"), "③ said in the new form", await txt(p, "#td17DefNote"));
  await p.fill("#todoText", "課題を出す"); await p.dispatchEvent("#todoText", "input");
  await p.click("#todoSave"); await p.waitForTimeout(700);
  await p.click("#sheetCancel"); await p.waitForTimeout(600);
  const kd = (await byText(p, "課題を出す"))[0];
  ok(kd && kd.listId === "l-uni" && kd.due === "2026-11-12" && !kd.flag, "③ given what the list says", kd);
  await p.locator("#todoTabs button", { hasText: "ぜんぶ" }).click(); await p.waitForTimeout(400);

  // ---- ④ この1週間にやったこと
  const wt = await W(p, "weekText");
  ok(wt.startsWith("11/5（木）〜11/11（水）にやったこと") && !wt.includes("集中"), "④ day by day (not the time focused: taken out with ToDo's 集中, 2026-11-21)", wt);
  ok(wt.includes("✓ 洗濯"), "④ the done ones", wt);
  await p.evaluate(() => { window.__sent = []; navigator.share = async (x) => { window.__sent.push(x); }; });
  await menu(p, "この1週間にやったことを送る");
  ok((await p.evaluate(() => window.__sent[0]?.text || "")).includes("✓ 洗濯"), "④ sent");

  // ---- ⑤ かかる時間をまとめて入れる
  await menu(p, "かかる時間をまとめて入れる");
  const n0 = await p.evaluate(() => document.querySelectorAll(".td17-mins > li").length);
  const firstName = await p.evaluate(() => document.querySelector(".td17-mins-name").textContent);
  await p.locator(".td17-mins > li").first().locator("button").filter({ hasText: /^30\s*分$/ }).click(); await p.waitForTimeout(400);
  const got = (await ls(p, "todos")).find((t) => t.text === firstName && !t.done);
  ok(got?.mins === 30 && (await p.evaluate(() => document.querySelectorAll(".td17-mins > li").length)) === n0 - 1, "⑤ 30 minutes, gone from the list", [got, n0]);
  ok(await noUndo(p), "⑤ said, with no 元に戻す"); // (the message's 元に戻す: taken out at the user's call, 2026-12-02)
  await closeSheet(p);

  // ---- ⑥ リストの成績
  const st = await W(p, "stats");
  const uni = st.find((r) => r.name === "大学");
  ok(uni && uni.open >= 4 && st.some((r) => r.name === "リストなし"), "⑥ each list's", st);
  await menu(p, "リストの成績");
  ok((await txt(p, "#tdPanelBody")).includes(`大学まだ${uni.open}件`), "⑥ shown", await txt(p, "#tdPanelBody"));
  await p.locator(".td17-stat-name", { hasText: "大学" }).click(); await p.waitForTimeout(600);
  ok((await p.evaluate(() => document.querySelector('#todoTabs [aria-pressed="true"]')?.textContent || "")).includes("大学"), "⑥ pressed: its tab");
  await p.locator("#todoTabs button", { hasText: "ぜんぶ" }).click(); await p.waitForTimeout(400);

  // ---- ⑦ いつかやるから1つ
  await W(p, "add", { id: "sd3", text: "陶芸をやってみる", someday: true, someAt: 5, createdAt: 5 }); await p.waitForTimeout(300);
  await menu(p, "いつかやるから1つ選んでもらう");
  const asked = await p.evaluate(() => document.getElementById("todoMenuMsg")?.textContent || "");
  const pickedName = (asked.match(/「(.+)」はどうですか/) || [])[1];
  ok(!!pickedName && (await items(p)).includes("きょうやってみる"), "⑦ one offered", asked);
  await press(p, "きょうやってみる");
  const pk = (await ls(p, "todos")).find((t) => t.text === pickedName);
  ok(pk && !pk.someday && pk.due === "2026-11-11" && pk.today === "2026-11-11", "⑦ back for today, in きょうやる", pk);

  // ---- ⑨ 期限なしを整理する (taken out at the user's call, 2026-12-13, tools/REMOVED.md; suites/todonodueask): not in
  // その他 with a ToDo of no 期限, the ToDo kept as it is
  await W(p, "add", { id: "nd1", text: "本棚を買う", createdAt: Date.parse("2026-10-01T09:00:00+09:00") }); await p.waitForTimeout(300);
  await p.click("#todoMore"); await p.waitForTimeout(300);
  const more9 = await items(p);
  ok(!more9.some((w) => w.includes("期限なしを整理")) && more9.some((w) => w.includes("リストの成績")), "⑨ not in その他 (taken out, 2026-12-13)", more9);
  await p.keyboard.press("Escape"); await p.waitForTimeout(400);
  const nd = (await ls(p, "todos")).find((t) => t.text === "本棚を買う");
  ok(nd && !nd.due && !nd.done, "⑨ the ToDo of no 期限 kept as it is", nd);

  // ---- ⑩ 最近探した言葉
  await p.focus("#todoSearch"); await p.fill("#todoSearch", "英語"); await p.press("#todoSearch", "Enter"); await p.waitForTimeout(200);
  await p.fill("#todoSearch", ""); await p.dispatchEvent("#todoSearch", "input"); await p.waitForTimeout(200);
  await p.evaluate(() => document.getElementById("todoSearch").blur()); await p.waitForTimeout(300);
  await p.focus("#todoSearch"); await p.waitForTimeout(200);
  ok(await p.isVisible("#td17FindHist") && (await txt(p, "#td17FindHist")).includes("英語"), "⑩ under the field while it is empty", await txt(p, "#td17FindHist"));
  await p.locator("#td17FindHist .chip-btn", { hasText: "英語" }).click(); await p.waitForTimeout(300);
  ok((await p.inputValue("#todoSearch")) === "英語" && !(await p.isVisible("#td17FindHist")), "⑩ pressed: looked for again");

  ok((await W(p, "guide")).includes("授業ごとのToDo") && (await W(p, "guide")).includes("最近探した言葉"), "the guide says them");
  ok(!p.errs.length, "no errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
