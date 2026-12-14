// 家計簿 その3 ①⑤⑦⑧⑨ in まとめ (⑥ 曜日ごとの支出: taken out, 2026-11-26; ⑨ ふりかえりメモ: 2026-11-30)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { stepMoneyMonth } = require("../r17/moneymonth");
const { DATA, today } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today));
  await seed(p, DATA, "money");
  await p.click('#moneyParts button[data-part="stats"]'); await p.waitForTimeout(400);
  // ① 食費: 21,200 against 10,000 × 12/30 = 4,000
  const u = await txt(p, "#mo3Usual");
  // (its lead 「前の ○ か月の平均を『ふだん』として…」: taken off at the user's call, 2026-11-27)
  ok(!u.includes("前の 6 か月の平均") && !u.includes("固定費はのぞいています") && /食費 11月 21,200 円・ふだん 4,000 円 \+17,200 円/.test(u), "① 食費 above its usual: " + u);
  // ⑦ the biggest five, 固定費 aside
  const big = await txt(p, "#mo3Big");
  // (under them 「この ○ 件で ○ 円、○月の支出の ○% です。」: taken off at the user's call, 2026-11-27, tools/REMOVED.md)
  ok(big.startsWith("1 スーパー") && (await p.locator("#mo3Big li").count()) === 5 && !big.includes("件で") && !big.includes("の支出の"), "⑦ big ones, the five alone: " + big);
  // ⑥ 曜日ごとの支出 (いちばん使うのは ○曜日, each day of the week's average): taken out at the user's call (2026-11-26,
  // tools/REMOVED.md); 大きな支出 and タグごとの支出 beside it stay
  const stats = await txt(p, "#moneyStats");
  ok(!(await p.$("#mo3Wd")) && !(await p.$("#mo3WdCard")) && !stats.includes("曜日ごとの支出") && !stats.includes("いちばん使うのは") && stats.includes("大きな支出") && stats.includes("タグごとの支出"), "⑥ 曜日ごとの支出: gone (大きな支出, タグごとの支出 kept)");
  // ⑧ the months
  const bud = await txt(p, "#mo3Bud");
  // (「月の予算 ○ 円 でくらべています。」: taken off at the user's call, 2026-11-27, tools/REMOVED.md)
  ok(bud.includes("終わった 5 か月のうち、4 か月が予算内でした") && !bud.includes("でくらべています") && bud.includes("× 28,000 円 超えた") && bud.includes("途中・200 円 超え"), "⑧ budget months: " + bud);
  // ⑤ tags: this month's #旅行 and #推し活, every month's #旅行 48,000
  const tg = await txt(p, "#mo3Tags");
  ok(tg.includes("#旅行") && tg.includes("すべての月で 48,000 円") && tg.includes("#推し活"), "⑤ tags: " + tg);
  await p.click("#mo3Tags button.mo3-tag"); await p.waitForTimeout(400);
  ok(await p.isVisible("#moneyBook") && (await p.inputValue("#exFind")) === "#旅行" && (await txt(p, "#exFilter")).includes("2 件"), "⑤ a tag pressed: its 明細");
  // ⑨ ○年○月のふりかえりメモ: taken out at the user's call (2026-11-30, tools/REMOVED.md); the words written before kept
  await p.click('#moneyParts button[data-part="stats"]'); await p.waitForTimeout(300);
  const noteGone = async () => !(await p.$("#mo3NoteCard, #mo3NoteText, #mo3NoteHead")) && !(await txt(p, "#moneyStats")).includes("ふりかえりメモ");
  ok(await noteGone(), "⑨ (taken out) November: no ふりかえりメモ");
  const notes = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "settings")).find((s) => s.id === "moNotes").notes, P);
  ok(JSON.stringify(notes) === JSON.stringify({ "2026-10": "旅行で使いすぎた" }), "⑨ the words written before kept", notes);
  await p.screenshot({ path: (process.argv[2] || __dirname) + "/money3-stats.png", fullPage: true });
  await stepMoneyMonth(p, -1);
  ok(await noteGone(), "⑨ (taken out) October: none either");
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})();
