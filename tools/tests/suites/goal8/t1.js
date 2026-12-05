// 目標 その8 ①〜⑩, through the hook build at 8838 (the insides) and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8838/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const { all, settings } = require("./data");
let fails = 0;
const J = JSON.stringify;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const goal = async (p, id) => (await ls(p, "goals")).find((g) => g.id === id);
const status = (p) => p.evaluate(() => [document.getElementById("status").textContent, document.getElementById("sheetStatus").textContent].join("｜"));
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const W = (p, f, ...a) => p.evaluate(({ f, a }) => window.__g8[f](...a), { f, a });
const open = async (p, name) => { await p.locator(".goal-open", { hasText: name }).first().click(); await p.waitForTimeout(900); };
const done = async (p) => { await p.click("#sheetDone"); await p.waitForTimeout(500); };
const menuOf = (p, k) => p.evaluate((k) => document.querySelector(`.m-cell[data-k="${k}"]`).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), k);
const item = (p, words) => p.locator("#mMenu button", { hasText: words }).first().click().then(() => p.waitForTimeout(400));
const expenses = async (p) => p.evaluate(async ({ P }) => { const v = localStorage.getItem(P + "expenses"); if (v) return JSON.parse(v); return null; }, { P });
// the message's 元に戻す, taken out at the user's call (2026-12-02, tools/REMOVED.md): the message shows, alone
const noUndo = (p) => p.evaluate(() => !!document.querySelector("#status.show, #sheetStatus.show") && ![...document.querySelectorAll("#status button, #sheetStatus button")].some((b) => b.textContent.includes("元に戻す")));
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date("2026-11-11T20:30:00+09:00"), { deviceScaleFactor: 1, acceptDownloads: true });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await seed(p, { goals: all(), settings }, "goal"); await p.waitForTimeout(1000);

  // ① きょう（水曜日）のマス
  let t = await txt(p, "#goalToday");
  ok(t.startsWith("きょう（水曜日）のマス 2 マス") && t.includes("シャドーイング 水・TOEIC 800点") && t.includes("単語帳2周 月水金・TOEIC 800点・120/300ページ"), "① today's cells", t);
  await p.locator("#goalToday li", { hasText: "単語帳2周" }).locator(".check").click(); await p.waitForTimeout(500);
  let c = (await goal(p, "g1")).mandala[0].c[1];
  ok(c.v === 121 && c.log["2026-11-11"] === 1 && (await txt(p, "#goalToday")).includes("121/300ページ・きょうはやりました"), "① a counted one, one more, and said done today", c.v);
  // ⑤ 今週の時間の配分 (from Sunday 11/8): TOEIC 95分, 部屋 30分; last week 20分
  t = (await txt(p, "#goalTimeShare")).replace(/\s/g, "");
  ok(t.includes("合計2時間5分（先週20分）") && t.indexOf("TOEIC800点") < t.indexOf("部屋を片づける") && t.includes("76%1時間35分"), "⑤ the time across the goals", t);
  // ⑧ the page's keys: taken out (the user's call, 2026-11-20): J and ? do nothing now
  await p.keyboard.press("j"); await p.waitForTimeout(200);
  ok(!(await p.evaluate(() => document.activeElement?.classList.contains("goal-open"))), "⑧ (taken out) J: nothing");
  await p.keyboard.press("?"); await p.waitForTimeout(400);
  ok(!(await p.evaluate(() => !!document.querySelector("dialog[open]"))), "⑧ (taken out) ?: no list of keys");

  // the chart: TOEIC
  await open(p, "TOEIC");
  // ⑦ 絵文字 (each drawn with a Lucide icon and named, the user's call, 2026-12-05: 📚 is 本)
  await p.locator('#mEmo .emo-btn[aria-label="絵文字 本"]').click(); await p.waitForTimeout(400);
  ok((await goal(p, "g1")).emo === "📚", "⑦ picked");
  // ③ お金: a budget, one spent (家計簿にも), deleted (the message's 元に戻す: taken out at the user's call, 2026-12-02)
  await p.fill("#mMoney input[aria-label='予算（円）']", "10000"); await p.dispatchEvent("#mMoney input[aria-label='予算（円）']", "change"); await p.waitForTimeout(400);
  ok((await goal(p, "g1")).budget === 10000, "③ the budget");
  await p.fill("#mMoney input[aria-label='使った金額（円）']", "2980"); await p.fill("#mMoney input[aria-label='何に使ったか']", "問題集");
  await p.click("#mMoney input[aria-label='家計簿にも記録する']");
  await p.locator("#mMoney button[type=submit]").click(); await p.waitForTimeout(600);
  let g = await goal(p, "g1"), ex = await expenses(p);
  ok(g.spend?.length === 1 && g.spend[0].amt === 2980 && g.spend[0].memo === "問題集" && g.spend[0].ex, "③ kept on the goal", g.spend);
  ok(Array.isArray(ex) && ex.some((e) => e.id === g.spend[0].ex && e.amount === 2980 && e.category === "教育費" && e.kind === "out" && e.date === "2026-11-11"), "③ and in 家計簿 (教育費)", ex);
  t = (await txt(p, "#mMoney")).replace(/\s/g, "");
  ok(t.includes("使ったお金2,980円（1件）") && t.includes("予算10,000円まで、あと7,020円"), "③ against its budget", t);
  await p.locator("#mMoney .money-list button", { hasText: "削除" }).click(); await p.waitForTimeout(500);
  ok(!(await goal(p, "g1")).spend && !(await expenses(p)).some((e) => e.amount === 2980), "③ deleted, from 家計簿 too");
  ok(await noUndo(p), "③ said, with no 元に戻す");
  // ④ 要素のロードマップ: 単語 (毎日30語 11/12) and 模試 (模試2回目 11/9, past)
  ok((await p.$$eval("#mRoad .gl-row", (x) => x.map((r) => r.querySelector(".gl-name").textContent))).join() === "模試,単語" && (await p.evaluate(() => !!document.querySelector("#mRoad .gl-bar.late"))) && (await txt(p, "#mRoad")).includes("期限のない要素："), "④ the elements with 期限, the one past in red", await txt(p, "#mRoad"));
  // ⑥ 宣言カードを画像で保存: taken out at the user's call (2026-12-05, tools/REMOVED.md): no button, nor the words under it
  ok(await p.evaluate(() => !document.getElementById("mCard") && !document.getElementById("daySheet").innerText.includes("宣言カード") && !document.getElementById("daySheet").innerText.includes("待ち受けや、人に見せるときに")), "⑥ 宣言カードを画像で保存: taken out (2026-12-05)");
  // ① 曜日 from the menu; ② 手ごたえ (taken out); ⑧ the chart's keys (taken out)
  await p.click('.m-cell[data-k="0"] [data-role="open"]'); await p.waitForTimeout(500);
  await menuOf(p, 2); await p.waitForTimeout(300);
  await item(p, "曜日を決める");
  await p.locator('#mMenu .m-wd-pick .chip-btn[aria-label="月曜日"]').click(); await p.locator('#mMenu .m-wd-pick .chip-btn[aria-label="金曜日"]').click();
  await p.locator("#mMenu button", { hasText: "決める" }).last().click(); await p.waitForTimeout(400);
  ok(JSON.stringify((await goal(p, "g1")).mandala[0].c[2].wd) === "[1,5]" && (await txt(p, '.m-cell[data-k="2"] .m-wd')) === "月金", "① 月金 from the menu", (await goal(p, "g1")).mandala[0].c[2].wd);
  // ② 手ごたえ: taken out at the user's call, 2026-12-05 (tools/REMOVED.md; goalnofeel has it): nothing for it in 単語帳1周 (done)'s menu, no mark
  await menuOf(p, 0); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !document.getElementById("mMenu").hidden && !document.querySelector("#mMenu .m-menu-feel") && !document.getElementById("mMenu").innerText.includes("むずかしい")) && !(await p.$('.m-cell[data-k="0"] .m-feel')) && !(await goal(p, "g1")).mandala[0].c[0].feel, "② (taken out, 2026-12-05) not in 単語帳1周's menu, no mark");
  await p.evaluate(() => document.getElementById("mWhy").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))); await p.waitForTimeout(300);
  // (⑧'s keys in a cell were taken out, the user's call, 2026-11-20: Ctrl+Enter goes on as Enter does, checking nothing)
  await p.focus('textarea[data-k="2"]');
  await p.keyboard.press("Control+Enter"); await p.waitForTimeout(500);
  ok(!(await goal(p, "g1")).mandala[0].c[2].d, "⑧ (taken out) Ctrl+Enter: not 達成");
  await p.click("#sheetCancel"); await p.waitForTimeout(500);
  ok(!(await p.$("#mFeel")) && !(await p.evaluate(() => [...document.querySelectorAll("#mRoot h3")].some((h) => h.textContent.trim() === "手ごたえ"))), "② (taken out) no 手ごたえ under the goal");
  await done(p);
  ok(J(await p.evaluate(() => { const t = [...document.querySelectorAll("#goalList .goal .title")].find((x) => x.textContent.includes("TOEIC")); return [t?.textContent, t?.querySelector(".goal-emo svg use")?.getAttribute("href")]; })) === J(["TOEIC 800点", "#lc-book-open"]), "⑦ before its name (its Lucide icon)");

  // ⑨ しまう: 簿記3級 under 達成
  await p.click('#goalFilters [data-filter="done"]'); await p.waitForTimeout(400);
  await open(p, "簿記3級");
  await p.click("#mShelf"); await p.waitForTimeout(400);
  ok(num((await goal(p, "g4")).shelf) > 0, "⑨ put away");
  await done(p);
  ok(!(await p.evaluate(() => [...document.querySelectorAll("#goalList .goal .title")].some((x) => x.textContent.includes("簿記3級")))) && (await txt(p, "#goalShelf")) === "しまった目標（1件）を表示", "⑨ out of 達成's list", await txt(p, "#goalShelf"));
  await p.click("#goalShelf button"); await p.waitForTimeout(400);
  ok(await p.evaluate(() => [...document.querySelectorAll(".goal")].some((x) => x.textContent.includes("簿記3級") && x.querySelector(".goal-tag")?.textContent === "しまった目標")), "⑨ shown again when asked");
  await p.click('#goalFilters [data-filter="active"]'); await p.waitForTimeout(300);

  // ⑩ 月末のふりかえりのお知らせ and ⑧'s list in 設定: taken out (the user's call, 2026-11-20)
  await p.click("#goalSettings"); await p.waitForTimeout(600);
  ok(!(await p.$("#goalKeys")) && !(await p.$("#goalMonthOn")), "⑧ ⑩ (taken out) not in 設定");
  ok(!(await W(p, "alarms", await p.evaluate(() => Date.now()))).some((a) => a.tag.startsWith("goal-month:")), "⑩ (taken out) no notification at the month's end");
  await done(p);

  ok(!p.errs.length, "no errors", p.errs);
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  await b.close();
})();
function num(v) { return typeof v === "number" ? v : Number(v) || 0; }
