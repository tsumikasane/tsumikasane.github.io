// 家計簿's まとめ, its ○年○月のふりかえりメモ (the user's call, 2026-11-30: 「家計簿のまとめページの「2026年11月のふりかえりメモ」
// 機能を削除して」, asked twice): its card at the head of まとめ (the heading and the field to write in) taken out. None in
// November nor October; 月ごとの推移 at the head now; the words written before kept (settings moNotes); ムダづかいチェック,
// 大きな支出 and the 明細's メモ kept; no errors
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { stepMoneyMonth } = require("../r17/moneymonth");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-30";
const T0 = Date.parse("2026-10-01T09:00:00+09:00");
const X = (id, date, category, amount, memo) => ({ id, date, kind: "out", category, amount, memo, createdAt: T0 });
const NOTES = { id: "moNotes", notes: { "2026-10": "旅行で使いすぎた", "2026-11": "外食を減らす" }, updatedAt: T0 };
const DATA = {
  expenses: [X("o1", "2026-10-12", "交際費", 12000, "旅行"), X("o2", "2026-10-20", "食費", 3000, "スーパー"),
    X("n1", "2026-11-20", "食費", 1500, "ランチ"), X("n2", "2026-11-25", "日用品", 800, "洗剤"), X("n3", "2026-11-28", "交通費", 400, "バス")],
  settings: [NOTES],
};
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const stats = (p) => p.evaluate(() => {
  const box = document.getElementById("moneyStats"), cards = [...box.children].filter((c) => c.id && !c.hidden && c.getClientRects().length);
  return { shown: !box.hidden, note: document.querySelectorAll("#mo3NoteCard, #mo3NoteText, #mo3NoteHead, #moneyStats textarea").length,
    words: (box.innerText.match(/ふりかえりメモ|この月のお金のこと/) || [null])[0], first: cards[0]?.id || null, ids: cards.map((c) => c.id) };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1 });
  await seed(p, DATA, "money"); await p.waitForTimeout(600);
  await p.click('#moneyParts button[data-part="stats"]'); await p.waitForTimeout(500);
  // 1. November: no ふりかえりメモ (its heading, its field); 月ごとの推移 at the head
  let s = await stats(p);
  ok(s.shown && !s.note && !s.words && s.first === "trendCard", "1. 11月のまとめ: no ふりかえりメモ, 月ごとの推移 at the head", s);
  // 2. kept: ムダづかいチェック and 大きな支出
  ok(s.ids.includes("mo2FeelCard") && (await p.evaluate(() => document.getElementById("mo2FeelCard").innerText)).includes("ムダづかいチェック") && (await p.evaluate(() => document.getElementById("mo3Big")?.innerText || "")).includes("ランチ"),
    "2. ムダづかいチェック and 大きな支出 kept", s.ids);
  await p.locator("#moneyStats").screenshot({ path: out + "/moneynote-stats.png" }).catch(() => {});
  // 3. October: none either
  await stepMoneyMonth(p, -1);
  s = await stats(p);
  ok(!s.note && !s.words && (await p.evaluate(() => document.getElementById("moneyMonthBtn")?.textContent)) === "2026年10月", "3. 10月のまとめ: none either", s);
  // 4. the words written before kept, as they were
  const n = (await ls(p, "settings")).find((x) => x.id === "moNotes");
  ok(JSON.stringify(n) === JSON.stringify(NOTES), "4. the words written before (10月・11月) kept", n);
  // 5. 明細's メモ kept (家計簿)
  await p.click('#moneyParts button[data-part="book"]'); await p.waitForTimeout(400);
  const memo = await p.evaluate(() => [...document.querySelectorAll("#exList .row-link")].map((x) => x.textContent));
  ok(memo.includes("旅行") && memo.includes("スーパー"), "5. 明細's メモ kept", memo);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
