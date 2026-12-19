// バイト's 次の給料日までのやりくり (the user's call, 2026-11-30: 「家計簿のバイトページの「次の給料日までのやりくり 1日あたり
// 3,320 円 使えます … 前の給料日からの、家計簿の収入と支出で数えています。」を削除して」, asked twice): its card taken out
// (1日あたり ○円 使えます, あと ○ 日 till the 給料日 and its 見込み, what came in and went out since the last one, のこり,
// its words). None on the page; まだ仮のシフト and the two after it right after 次のバイト, in the order they had; the
// month's 見込み (its 給料日) kept; 家計簿's records and its own 収入・支出 as they were; カードを選ぶ without it, the
// other 20 there (カードを選ぶ itself taken out 2026-12-12); no errors
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-30";
const T0 = Date.parse("2026-09-01T09:00:00+09:00");
const S = (id, date) => ({ id, date, start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T0 });
// カフェ (時給 1,000円・末日締め 25日払い): 10月分 5,000 円 paid 11/25 (in 家計簿), 11月分 15,000 円 to come on 12/25;
// 11/27 に 1,200 円 使った. So till now: 1日あたり (5,000 − 1,200) ÷ 25 日 = 152 円 使えます
const EXPENSES = [
  { id: "x1", kind: "in", amount: 5000, date: "2026-11-25", category: "給与", pay: "j1|2026-10", createdAt: 1 },
  { id: "x2", kind: "out", amount: 1200, date: "2026-11-27", category: "食費", memo: "ランチ", createdAt: 1 },
];
const DATA = {
  shifts: [S("s0", "2026-10-10"), S("s1", "2026-11-07"), S("s2", "2026-11-14"), S("s3", "2026-11-21")],
  settings: [{ id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, fare: 0, cutoff: 0, payday: 25, color: "blue" }], updatedAt: T0 }],
  expenses: EXPENSES,
};
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1 });
  await seed(p, DATA, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(900);
  // 1. no やりくり: its card, 1日あたり ○円 使えます, the days till the 給料日, what came in and went out, のこり, its words
  const gone = await p.evaluate(() => ({ card: document.querySelectorAll("#bt15Purse, .bt15-purse-card, .bt15-purse").length, shown: !document.getElementById("moneyJob").hidden,
    text: (document.getElementById("moneyJob").innerText.match(/やりくり|使えます|足りません|からの収入|からの支出|家計簿の収入と支出で数えています/) || [null])[0] }));
  ok(gone.shown && !gone.card && !gone.text, "1. バイト: no 次の給料日までのやりくり (its card, 1日あたり, 収入・支出・のこり, its words)", gone);
  // 2. シフト希望を出したか right after 次のバイト, as it was after やりくり (まだ仮のシフト and 定期券の期限 before it: taken out at
  // the user's call, 2026-12-19, baitopassgone)
  const order = await p.evaluate(() => { const ids = [...document.getElementById("bt3Next").parentElement.children].map((e) => e.id), i = ids.indexOf("bt3Next"); return ids.slice(i - 1, i + 2); });
  ok(JSON.stringify(order) === JSON.stringify(["bt17Anniv", "bt3Next", "bt16Asked"]), "2. 次のバイト, then シフト希望を出したか (まだ仮のシフト・定期券の期限: taken out 2026-12-19)", order);
  // 3. the month's 見込み kept (its 回・時間・給料日 line under the amount: taken out at the user's call, 2026-11-30)
  const sum = await p.evaluate(() => document.getElementById("jobSum").innerText.replace(/\s+/g, " "));
  ok(sum.includes("11月分") && sum.includes("の見込み") && sum.includes("15,000") && !sum.includes("給料日 12月25日"), "3. 11月分の見込み 15,000 円 kept", sum.slice(0, 120));
  await p.locator("#jobSum").screenshot({ path: out + "/baitopurse-job.png" }).catch(() => {});
  // 4. 家計簿's records, and its own 収入・支出, as they were
  const ex = await ls(p, "expenses");
  ok(JSON.stringify(ex.map((e) => [e.id, e.kind, e.amount, e.date])) === JSON.stringify(EXPENSES.map((e) => [e.id, e.kind, e.amount, e.date])), "4. 家計簿's records as they were", ex);
  await p.click('#moneyParts button[data-part="book"]'); await p.waitForTimeout(500);
  const book = await p.evaluate(() => document.getElementById("moneySum").innerText.replace(/\s+/g, " "));
  ok(book.includes("収入 5,000 円") && book.includes("支出 1,200 円"), "4. 家計簿: 収入 5,000 円・支出 1,200 円 as before", book);
  await p.click('#moneyParts button[data-part="job"]'); await p.waitForTimeout(500);
  // 5. 設定's カードを選ぶ (where it was not, the other 20 were, till ページに出すカード was taken out at the user's call, 2026-12-12): none
  await p.click("#moneySettings"); await p.waitForTimeout(500);
  const none = await p.evaluate(() => !document.getElementById("bt16CardsBox") && !document.getElementById("bt16Cards") && ![...document.querySelectorAll("h3.group-head")].some((h) => h.textContent.includes("ページに出すカード")) && !/カードを選ぶ/.test(document.querySelector("dialog[open]")?.innerText || "x"));
  ok(none, "5. no カードを選ぶ (ページに出すカード taken out 2026-12-12)");
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
