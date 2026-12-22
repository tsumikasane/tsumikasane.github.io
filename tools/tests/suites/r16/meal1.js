// 食事 ①〜⑩
const { chromium } = require("playwright");
const { URL0, P, at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-10";
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim(), sel);
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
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
let i = 0;
const M = (date, slot, text, kcal, extra = {}) => ({ id: "m" + ++i, date, slot, text, kcal, createdAt: T(date, 23) + i, ...extra });
const DATA = {
  weights: [{ id: "2026-11-01", date: "2026-11-01", kg: 60, createdAt: T("2026-11-01") }],
  meals: [
    M("2026-11-03", "昼食", "牛丼（並）", 650, { p: 20, f: 23, c: 90, at: "12:30" }), M("2026-11-05", "昼食", "牛丼（並）", 650, { p: 20, f: 23, c: 90, at: "12:40" }),
    M("2026-11-07", "間食", "プロテイン", 115, { p: 22, f: 1.5, c: 3 }), M("2026-11-08", "間食", "プロテイン", 115, { p: 22, f: 1.5, c: 3 }),
    M("2026-11-09", "朝食", "トースト", 200, { at: "07:30" }), M("2026-11-09", "朝食", "ヨーグルト（無糖 100g）", 56, { at: "07:30" }), M("2026-11-09", "夕食", "ラーメン（とんこつ）", 650, { at: "22:15" }),
    M(today, "朝食", "コーヒー（ブラック）", 8, { at: "07:00" }),
  ],
};
(async () => {
  const b = await chromium.launch();
  let p = await phone(b, at("12:00", today));
  await p.goto(URL0); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "meal"), P);
  await seed(p, DATA, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "meal"), P); await p.reload(); await p.waitForTimeout(800);
  ok(await p.isVisible("#part-meal") && (await p.getAttribute("#wtSettings", "aria-label")) === "食事の設定", "食事 shows, the gear is 食事's");
  // ④ the day against 2,500 (the kcal left under the bar, あと … kcal: taken out at the user's call, 2026-12-10; suites/mealnoleft)
  let g = await txt(p, "#mealGoalCard");
  ok(g.startsWith("きょうの食事 8 / 2,500 kcal") && !/あと\s*[\d,]+\s*kcal/.test(g), "④ " + g);
  // ⑧ the form's time is now
  ok((await p.inputValue("#mealAt")) === "12:00", "⑧ the time: " + await p.inputValue("#mealAt"));
  // (食事の記録画面, 2026-11-18) 昼食's screen, よく食べる open
  await p.click('#mealSlots button[data-slot="昼食"]'); await p.waitForTimeout(300); await p.click('#mealRecTiles button[data-tile="often"]'); await p.waitForTimeout(200);
  // ② よく食べる
  let often = await txt(p, "#mealOften");
  ok(often === "よく食べる プロテイン 115 kcal 牛丼（並） 650 kcal", "② " + often);
  await p.locator('#mealOften button:has-text("プロテイン")').click(); await p.waitForTimeout(300);
  let ms = (await ls(p, "meals")).filter((m) => m.date === today && m.text === "プロテイン");
  ok(ms.length === 1 && ms[0].slot === "昼食" && ms[0].kcal === 115 && ms[0].p === 22 && ms[0].at === "12:00", "② added to 昼食 now: " + JSON.stringify(ms[0]));
  ok((await p.evaluate(() => document.querySelector("#status").textContent)).startsWith("「プロテイン」を昼食に追加しました"), "② said");
  // ③ きのうと同じ: 夕食 (朝食 is in today already)
  let yd = await txt(p, "#mealYesterday");
  ok(yd === "きのうと同じ 夕食 1品", "③ " + yd);
  await p.locator("#mealYesterday button").click(); await p.waitForTimeout(300);
  ms = (await ls(p, "meals")).filter((m) => m.date === today && m.slot === "夕食");
  ok(ms.length === 1 && ms[0].text === "ラーメン（とんこつ）" && ms[0].kcal === 650 && ms[0].at === "22:15", "③ copied with its time: " + JSON.stringify(ms[0]));
  ok(await p.isHidden("#mealYesterday"), "③ offered no more once there");
  // ① the last time's kcal
  await p.locator("#mealText").fill("牛丼（並）"); await p.waitForTimeout(150);
  ok((await p.inputValue("#mealKcal")) === "650" && (await p.inputValue("#mealP")) === "20" && (await p.inputValue("#mealC")) === "90" && (await txt(p, "#mealFillNote")) === "前回の 650 kcal を入れました", "① from the last: " + await txt(p, "#mealFillNote"));
  await p.locator("#mealText").fill("カツカレー"); await p.waitForTimeout(150);
  ok((await p.inputValue("#mealKcal")) === "1000" && (await txt(p, "#mealFillNote")) === "料理の目安 約 1,000 kcal を入れました", "①⑥ from the dishes, the last's taken away: " + await p.inputValue("#mealKcal"));
  // ⑥ words typed: what was eaten first, then dishes
  await p.locator("#mealText").fill("ラーメン"); await p.waitForTimeout(150);
  const sug = await p.evaluate(() => [...document.querySelectorAll("#mealSuggest button")].map((b) => b.innerText.replace(/\s+/g, " ").trim()));
  ok(sug[0] === "ラーメン（とんこつ） 650 kcal" && sug.includes("ラーメン（みそ） 約 600 kcal") && sug.includes("カップラーメン 約 350 kcal") && (await p.inputValue("#mealKcal")) === "", "⑥ " + sug.join(" | "));
  await p.locator('#mealSuggest button:has-text("ラーメン（みそ）")').click(); await p.waitForTimeout(150);
  ok((await p.inputValue("#mealText")) === "ラーメン（みそ）" && (await p.inputValue("#mealKcal")) === "600" && (await p.inputValue("#mealP")) === "22", "⑥ picked: its name, kcal, PFC");
  // ⑨ with a price: into 家計簿 too
  await p.locator("#mealText").fill("ランチ"); await p.fill("#mealKcal", "800"); await p.fill("#mealPrice", "900"); await p.waitForTimeout(100);
  ok(await p.isVisible("#mealPriceNote"), "⑨ says it goes into 家計簿");
  await p.locator("#mealRecAdd").click(); await p.waitForTimeout(400);
  let lunch = (await ls(p, "meals")).find((m) => m.text === "ランチ"), ex = (await ls(p, "expenses")).find((e) => e.meal === lunch?.id);
  ok(lunch && lunch.exId === ex?.id && ex.amount === 900 && ex.category === "食費" && ex.memo === "ランチ" && ex.date === today && lunch.at === "12:00", "⑨ kept both: " + JSON.stringify([lunch, ex]));
  const lrow = await p.evaluate(() => [...document.querySelectorAll("#mealList li")].find((li) => li.textContent.includes("ランチ"))?.querySelector(".sub")?.textContent.replace(/[\s\u2060]+/g, " ").trim());
  ok(lrow === "12:00・家計簿 900 円", "⑨⑧ the row", lrow);
  // ⑥ hiragana as typed before it is turned into katakana
  await p.locator("#mealText").fill("かれー"); await p.waitForTimeout(150);
  const kana = await p.evaluate(() => [...document.querySelectorAll("#mealSuggest button")].map((b) => b.querySelector(".meal-pick-name").textContent));
  ok(kana.includes("カレーライス") && kana.every((n) => n.includes("カレー")), "⑥ かれー finds カレー", kana);
  await p.locator("#mealText").fill(""); await p.waitForTimeout(100);
  await p.click("#mealRecClose"); await p.waitForTimeout(200);
  // ⑨ changed in its sheet: 1,000 円; emptied: gone from 家計簿
  await p.locator('#mealList [data-edit]:has-text("ランチ")').click(); await p.waitForTimeout(500);
  ok((await p.inputValue("#rePrice")) === "900" && (await p.inputValue("#reAt")) === "12:00", "⑨ its sheet has the price and time");
  await p.fill("#rePrice", "1000"); await p.locator("#recSave").click(); await p.waitForTimeout(500);
  ex = (await ls(p, "expenses")).find((e) => e.id === lunch.exId);
  ok(ex && ex.amount === 1000, "⑨ 家計簿 follows: " + JSON.stringify(ex));
  await p.locator('#mealList [data-edit]:has-text("ランチ")').click(); await p.waitForTimeout(500);
  await p.fill("#rePrice", ""); await p.locator("#recSave").click(); await p.waitForTimeout(500);
  lunch = (await ls(p, "meals")).find((m) => m.text === "ランチ");
  ok(!(await ls(p, "expenses")).some((e) => e.meal === lunch.id) && !lunch.exId, "⑨ emptied: taken from 家計簿");
  // ⑨ deleted with its 食費 (the message's 元に戻す: taken out at the user's call, 2026-12-02; put back as it was kept, for
  // what follows)
  await p.locator('#mealList [data-edit]:has-text("ランチ")').click(); await p.waitForTimeout(500);
  await p.fill("#rePrice", "700"); await p.locator("#recSave").click(); await p.waitForTimeout(500);
  lunch = (await ls(p, "meals")).find((m) => m.text === "ランチ");
  ok((await ls(p, "expenses")).some((e) => e.id === lunch.exId && e.amount === 700), "⑨ put in again from its sheet");
  const del = p.locator("#mealList li", { hasText: "ランチ" }).locator(".del");
  const kept9 = await keep(p);
  await del.click(); await del.click(); await p.waitForTimeout(400);
  ok(!(await ls(p, "meals")).some((m) => m.text === "ランチ") && !(await ls(p, "expenses")).some((e) => e.memo === "ランチ") && (await p.evaluate(() => document.querySelector("#status").textContent)).startsWith("食事を削除しました。家計簿の食費も消しました"), "⑨ deleted with its 食費");
  ok(await noUndo(p), "⑨ said, with no 元に戻す");
  await putBack(p, kept9);
  ok((await ls(p, "meals")).some((m) => m.text === "ランチ") && (await ls(p, "expenses")).some((e) => e.memo === "ランチ") && (await p.locator("#mealList li", { hasText: "ランチ" }).count()) === 1, "⑨ (put back as it was kept: both)");
  // ⑤ the day's PFC, then a protein goal
  g = await txt(p, "#mealGoalCard");
  ok(g.includes("たんぱく質 22 g") && !/脂質 [\d.]+ g|炭水化物 [\d.]+ g/.test(g), "⑤ " + g);
  await p.locator("#wtSettings").click(); await p.waitForTimeout(600);
  // (the line under it saying what the 目安 is, 「筋トレをしている人の目安は、体重 1 kg あたり 1.6 g ほど（… g）です。」: taken out at
  // the user's call, 2026-12-06, tools/REMOVED.md; suites/mealprotnote: hidden with a weight. The line itself taken out with
  // 「体重を記録すると、目安が出ます。」, 2026-12-06; suites/mealnowords)
  ok(await p.isVisible("#mealSetGroup") && (await p.getAttribute("#proteinGoal", "placeholder")) === "96" && await p.evaluate(() => { const f = document.getElementById("proteinFoot"); return !f || (f.hidden && f.textContent === ""); }),
    "⑤ settings: the goal's 目安 from the weight, in its field (the line saying it taken out)");
  await p.fill("#proteinGoal", "100"); await p.fill("#mealKcalGoal", "2200");
  // ⑩ 記録し忘れのお知らせ: in つみかさね's 毎日の記録のお知らせ since 2026-11-23 (the user's call; suites/recremind): none here
  ok(!(await p.$("#mealRemindOn, #mealRemindB")) && !(await txt(p, "#mealSetGroup")).includes("記録し忘れのお知らせ"), "⑩ (in 毎日の記録のお知らせ) no 記録し忘れのお知らせ here");
  await p.locator("#sheetDone").click(); await p.waitForTimeout(600);
  const st = await ls(p, "settings");
  ok(st.find((x) => x.id === "pfcGoal")?.p === 100 && st.find((x) => x.id === "kcalGoal")?.target === 2200 && !st.some((x) => x.id === "mealRemind"), "⑤ kept (⑩ none made): " + JSON.stringify(st.filter((x) => /pfc|kcal|meal/.test(x.id))));
  g = await txt(p, "#mealGoalCard");
  ok(g.includes("/ 2,200 kcal") && g.includes("たんぱく質 22 g / 100 g"), "④⑤ with the goals: " + g);
  // ⑦ the week (この1週間: its bars against the 目安, 平均・目安超え・21時以降の食事・たんぱく質 under them and 数字で見る):
  // taken out at the user's call (2026-12-06, tools/REMOVED.md; suites/mealnoweek): its card kept empty and hidden, none of it
  ok(await p.evaluate(() => { const c = document.getElementById("mealWeekCard"); return !!c && c.hidden && !c.children.length && !document.querySelector("#mealWeekChart, #mealWeekNote, #mealWeekTable, #mealWeekTip") && !document.getElementById("part-meal").innerText.includes("この1週間"); }), "⑦ (taken out) no この1週間");
  // ⑧ yesterday's late one
  await goDay(p, "2026-11-09", "#sec-diet"); // (ダイエット's 前日 and 翌日: taken out at the user's call, 2026-12-04; the day on wheels)
  const row = await p.evaluate(() => [...document.querySelectorAll("#mealList li")].find((li) => li.textContent.includes("ラーメン"))?.innerText.replace(/\s+/g, " "));
  ok(row.includes("22:15（21時以降）"), "⑧ " + row);
  ok((await p.inputValue("#mealAt")) === "", "⑧ another day: no time put in");
  ok(!p.errs.length, "no page errors: " + p.errs.join(" | "));
  await goDay(p, today, "#sec-diet"); // (きょうへ beside the day: taken out at the user's call, 2026-12-17)
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.screenshot({ path: out + "/meal-top.png", fullPage: true });
  const d = await phone(b, at("12:00", today), { colorScheme: "dark" });
  await d.goto(URL0); await d.evaluate((P) => localStorage.setItem(P + "dietPart", "meal"), P);
  await seed(d, DATA, "diet"); await d.evaluate((P) => localStorage.setItem(P + "dietPart", "meal"), P); await d.reload(); await d.waitForTimeout(800);
  await d.screenshot({ path: out + "/meal-dark.png", fullPage: true });
  ok(!d.errs.length, "dark: no page errors: " + d.errs.join(" | "));
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
})();
