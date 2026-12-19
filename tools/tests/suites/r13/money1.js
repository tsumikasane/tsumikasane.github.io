// 家計簿 ④⑩①: 費目, 支払い方法, 固定費 (and まとめ)
const { chromium } = require("playwright");
const { URL0, P, at, phone, seed, T0 } = require("./lib");
const { stepMoneyMonth } = require("../r17/moneymonth");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-10";
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const opts = (p, sel) => p.evaluate((sel) => [...document.querySelector(sel).options].map((o) => o.value), sel);
(async () => {
  const b = await chromium.launch();
  let p = await phone(b, at("12:00", today));
  await seed(p, { expenses: [
    { id: "x1", date: "2026-11-02", kind: "out", category: "食費", amount: 800, createdAt: T0 },
    { id: "x2", date: "2026-11-03", kind: "out", category: "交通費", amount: 400, method: "qr", createdAt: T0 },
  ] }, "money");
  // ⑩ the form's 支払い: taken out at the user's call (2026-11-27, tools/REMOVED.md): a 支出 put in there has none. (The
  // edit sheet's 支払い, kept then, which gave it one: taken out too, at the user's call, 2026-12-19, 「63をお願い」)
  ok(!(await p.locator("#exMethod, #exMethodRow").count()) && !(await p.evaluate(() => document.getElementById("exForm").innerText.includes("支払い"))), "⑩ no 支払い in the form");
  await p.fill("#exAmount", "3000"); await p.selectOption("#exCat", "衣服"); await p.fill("#exMemo", "シャツ");
  await p.locator('#exForm button[type="submit"]').click(); await p.waitForTimeout(500);
  let ex = (await ls(p, "expenses")).find((e) => e.memo === "シャツ");
  ok(ex && !ex.method && ex.amount === 3000, "⑩ recorded with no way of paying: " + JSON.stringify(ex));
  // its edit sheet: no 支払い (taken out, 2026-12-19), for 支出 nor 収入; saved as it was
  await p.evaluate(() => [...document.querySelectorAll("#exList li")].find((li) => li.textContent.includes("シャツ")).querySelector("[data-edit], .row-link, button")?.click()); await p.waitForTimeout(500);
  ok(!(await p.$("#reMethod")) && !(await p.evaluate(() => document.getElementById("recForm").innerText)).includes("支払い"), "⑩ the edit sheet: no 支払い (2026-12-19)");
  await p.locator('#recForm input[name="reKind"][value="in"]').check({ force: true }); await p.waitForTimeout(200);
  ok(!(await p.$("#reMethod")) && !(await p.evaluate(() => document.getElementById("recForm").innerText)).includes("支払い"), "⑩ none for 収入 either");
  await p.locator('#recForm input[name="reKind"][value="out"]').check({ force: true }); await p.waitForTimeout(200);
  await p.click("#recSave"); await p.waitForTimeout(500);
  ex = (await ls(p, "expenses")).find((e) => e.memo === "シャツ");
  ok(ex && !ex.method && ex.category === "衣服" && ex.amount === 3000, "⑩ saved as it was: " + JSON.stringify(ex));
  // ④ 費目の設定
  await p.locator("#moneySettings").click(); await p.waitForTimeout(500);
  // the notes under 予算, 費目ごとの予算, 費目, 毎月の固定費 and 貯金の目標: taken out at the user's call (2026-11-25, tools/REMOVED.md)
  const mg = await p.evaluate(() => document.getElementById("moneyGroup").innerText);
  ok(!/スイッチを切った費目は|その日になると明細に自動で入れます|始める月からの毎月の収支|「費目ごとの支出」に残りが出ます|毎月の支出の予算です|1か月として数えます/.test(mg) && !mg.includes("名前を書きかえると") && !mg.includes("新しい支払い方法"), "the five notes gone (and 支払い方法 with its words: taken out 2026-11-30)");
  let cats = await p.evaluate(() => [...document.querySelectorAll("#catEditList li")].map((li) => li.dataset.cat));
  ok(cats.length === 11 && cats[0] === "食費", "④ 支出's 11: " + cats.join(","));
  await p.fill("#catAddName", "サブスク"); await p.locator('#catAddForm button[type="submit"]').click(); await p.waitForTimeout(300);
  cats = await p.evaluate(() => [...document.querySelectorAll("#catEditList li")].map((li) => li.dataset.cat));
  ok(cats[cats.length - 1] === "サブスク", "④ added at the end");
  await p.locator('#catEditList li[data-cat="美容"] input.switch').click(); await p.waitForTimeout(300);
  await p.locator('#catEditList li[data-cat="交通費"] .up').click(); await p.waitForTimeout(300);
  cats = await p.evaluate(() => [...document.querySelectorAll("#catEditList li")].map((li) => li.dataset.cat + (li.classList.contains("off") ? "(off)" : "")));
  ok(cats.join(",") === "食費,日用品,衣服,美容(off),交際費,医療費,教育費,交通費,水道光熱費,通信費,雑費,サブスク", "④ 美容 off, 交通費 up: " + cats.join(","));
  await p.locator("#catKinds button[data-kind=in]").click(); await p.waitForTimeout(200);
  ok((await p.evaluate(() => [...document.querySelectorAll("#catEditList li")].map((li) => li.dataset.cat))).join(",") === "給与,副収入,おこづかい,その他", "④ 収入's");
  await p.locator("#catKinds button[data-kind=out]").click(); await p.waitForTimeout(200);
  // ① a 固定費: 家賃 50,000 on the 5th from 10/1; サブスク 980 on the 25th from today
  await p.locator("#fixedAdd").click(); await p.waitForTimeout(300);
  let box = p.locator(".fixed-edit").last();
  await box.locator('[data-f="name"]').fill("家賃"); await box.locator('[data-f="amount"]').fill("50000");
  await box.locator('[data-f="category"]').selectOption("雑費"); await box.locator('[data-f="day"]').selectOption("5"); await box.locator('[data-f="since"]').fill("2026-10-01");
  await p.waitForTimeout(900);
  // (its line 「毎月5日に支出 50,000 円（次は …）」: taken out 2026-12-12, the line then hidden; the line itself, with 「金額を
  // 入れると、決めた日に明細に入ります。」 for no amount: taken out at the user's call, 2026-12-19)
  ok((await box.locator(".fixed-when").count()) === 0 && !/に支出|次は|金額を入れると/.test(await box.innerText()), "① no line under the form, no 「毎月5日に支出 50,000 円（次は …）」");
  await p.locator("#fixedAdd").click(); await p.waitForTimeout(300);
  box = p.locator(".fixed-edit").last();
  await box.locator('[data-f="name"]').fill("動画サブスク"); await box.locator('[data-f="amount"]').fill("980");
  // (its 支払い, カード picked here till then: taken out at the user's call, 2026-12-19, 「63をお願い」)
  ok(!(await box.locator('[data-f="method"]').count()) && !(await box.innerText()).includes("支払い"), "① no 支払い in the 固定費's form (2026-12-19)");
  await box.locator('[data-f="category"]').selectOption("サブスク"); await box.locator('[data-f="day"]').selectOption("25");
  await p.waitForTimeout(900);
  await p.locator("#sheetDone").click(); await p.waitForTimeout(800);
  ex = (await ls(p, "expenses")).filter((e) => e.fixed);
  ok(ex.length === 2 && ex.every((e) => e.memo === "家賃" && e.amount === 50000 && e.category === "雑費") && ex.map((e) => e.date).sort().join() === "2026-10-05,2026-11-05", "① 家賃 put in for 10/5 and 11/5 (サブスク not yet): " + ex.map((e) => e.id + ":" + e.date).join(" "));
  // the form's menu: 美容 off, サブスク on
  const menu = await opts(p, "#exCat");
  ok(!menu.includes("美容") && menu.includes("サブスク") && menu.indexOf("交通費") < menu.indexOf("水道光熱費"), "④ the form's menu: " + menu.join(","));
  // ① the 11/5 one deleted: not put in again as the app opens
  const id115 = ex.find((e) => e.date === "2026-11-05").id;
  // (明細's × at a row's end taken out, 2026-11-28: deleted from its own sheet, この記録を削除 pressed twice)
  await p.locator("#exList li", { hasText: "家賃" }).first().locator(".row-link").click(); await p.waitForTimeout(500);
  await p.click("#recDelete"); await p.click("#recDelete"); await p.waitForTimeout(600);
  ok(!(await ls(p, "expenses")).some((e) => e.id === id115), "① 11/5's deleted");
  await p.reload(); await p.waitForTimeout(800);
  ok(!(await ls(p, "expenses")).some((e) => e.id === id115), "① and not put in again on opening");
  // the 明細 row says 固定費 (10月's: 11月's was deleted above). (‹ 前月・翌月 › over 家計簿's own part: taken out at the user's
  // call, 2026-11-30; 10月 is gone to from まとめ's, and back)
  ok(await p.isHidden("#monthNav"), "the month's ‹ 前月・翌月 › not over 家計簿's own part");
  await p.locator('#moneyParts button[data-part="stats"]').click(); await p.waitForTimeout(400);
  await stepMoneyMonth(p, -1);
  await p.locator('#moneyParts button[data-part="book"]').click(); await p.waitForTimeout(400);
  ok((await p.evaluate(() => document.getElementById("exList").innerText)).includes("固定費"), "① 明細 says 固定費");
  await p.locator('#moneyParts button[data-part="stats"]').click(); await p.waitForTimeout(400);
  await stepMoneyMonth(p, 1); // (back to 11月 on the wheels: its 今月へ taken out at the user's call, 2026-12-19)
  await p.locator('#moneyParts button[data-part="book"]').click(); await p.waitForTimeout(400);
  // まとめ
  await p.locator('#moneyParts button[data-part="stats"]').click(); await p.waitForTimeout(500);
  // (⑩ まとめ by method, 支払い方法ごと with 「カードの ○円 は、○月ごろに引き落とされる見込みです。」: taken out at the user's call,
  // 2026-11-30, tools/REMOVED.md)
  const stats = await p.evaluate(() => document.getElementById("moneyStats").innerText);
  ok(!(await p.$("#payList")) && !stats.includes("支払い方法ごと") && !stats.includes("引き落とされる"), "⑩ まとめ by method: gone");
  const fx = await p.evaluate(() => document.getElementById("fixedList").innerText.replace(/\s+/g, " "));
  ok(fx.includes("家賃") && fx.includes("毎月5日") && fx.includes("動画サブスク") && fx.includes("毎月25日") && !fx.includes("カード") && /合計 50,980 ?円/.test(fx) && !/支出|1か月あたり/.test(fx), "① まとめ's 固定費 (合計, 1か月あたり till 2026-12-20, with no 「支出」, 2026-12-14): " + fx);
  await p.screenshot({ path: out + "/stats-393.png", fullPage: true });
  ok(!p.errs.length, "no page errors", p.errs);
  await p.close();
  await b.close();
  console.log(fails ? `${fails} FAILED` : "all OK");
})();
