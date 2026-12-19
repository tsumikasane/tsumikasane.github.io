// バイト's month (the user's call, 2026-11-30: 「家計簿のバイトページの「○ 回 ○ 時間 ○ 分 うち深夜 ○ 分 給料日 ○月○日（月）
// 実際の給料 ○ 円（見込みどおり） 1時間あたり ○ 円（交通費をのぞくと ○ 円）」と「○ 回 ○ 時間 ○ 分 … 1時間あたり
// ○ 円（交通費をのぞくと ○ 円）」を削除して」, asked twice): in each block of 「○月分の見込み」, the line under the
// amount (○ 回・○ 時間・うち深夜・給料日), 実際の給料 and 1時間あたり taken out. Not in November's block nor October's (its
// pay in 家計簿); its heading, amount, 給料の内訳 and 収入に入れる (収入に入れました)
// kept (先月より, kept then, taken out at the user's call, 2026-12-13: not there); the 給料日 still where 収入に入れる puts the
// pay; the records as they were; no errors
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { stepMoneyMonth } = require("../r17/moneymonth");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-30";
const T0 = Date.parse("2026-09-01T09:00:00+09:00");
const S = (id, date, start, end) => ({ id, date, start, end, rest: 0, jobId: "j1", createdAt: T0 });
// カフェ (時給 1,000円・交通費 300円・深夜・末日締め 翌月25日払い・通勤 30 分): October 2 回 (its pay in 家計簿 on 11/25),
// November 3 回 with 11/14 till 23:00 (うち深夜 1 時間)
const DATA = {
  shifts: [S("o1", "2026-10-10", "17:00", "22:00"), S("o2", "2026-10-17", "17:00", "22:00"),
    S("n1", "2026-11-07", "17:00", "22:00"), S("n2", "2026-11-14", "17:00", "23:00"), S("n3", "2026-11-21", "17:00", "22:00")],
  settings: [{ id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, fare: 300, night: true, cutoff: 0, payday: 25, commute: 30, color: "blue" }], updatedAt: T0 }],
  expenses: [{ id: "p10", kind: "in", amount: 10600, date: "2026-11-25", category: "給与", pay: "j1|2026-10", createdAt: 1 }],
};
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const block = (p) => p.evaluate(() => {
  const b = document.querySelector("#jobSum .job-block");
  return b && { text: b.innerText.replace(/\s+/g, " ").trim(), line: [...b.children].filter((c) => c.matches("div.sub") && /\d\s*回/.test(c.textContent)).length,
    head: b.querySelector(".job-period")?.textContent, pay: b.querySelector(".job-pay")?.textContent.replace(/\s+/g, ""), parts: !!b.querySelector("details.bt9-parts"), act: b.querySelector(".job-act")?.textContent };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1 });
  await seed(p, DATA, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(900);
  // 1. November: no 回・時間・うち深夜・給料日 line, no 1時間あたり（交通費をのぞくと）
  let k = await block(p);
  ok(!!k && !k.line && !/うち深夜|給料日 \d|(?<!ふくめると )1時間あたり|交通費をのぞくと|実際の給料/.test(k.text), "1. November: the line under the amount, 1時間あたり: gone", k);
  // 2. kept: the heading, the amount, 給料の内訳, 収入に入れる (移動もふくめると 1時間あたり, kept then: taken out with the
  // job's 通勤 at the user's call, 2026-12-19, baitocommutegone) (先月より: taken out at the user's
  // call, 2026-12-13, tools/REMOVED.md)
  ok(k.head === "11月分（11/1〜11/30）の見込み" && /^\d[\d,]*円$/.test(k.pay) && !/先月より/.test(k.text) && k.parts && !/移動もふくめると/.test(k.text) && k.act === "収入に入れる",
    "2. kept: 見込み, its amount, 給料の内訳, 収入に入れる; 先月より and 移動もふくめると (2026-12-19) gone", k);
  await p.locator("#jobSum .job-block").first().screenshot({ path: out + "/baitosub-nov.png" }).catch(() => {});
  // 3. October (its pay in 家計簿): no 実際の給料（見込みどおり）, 収入に入れました said
  await stepMoneyMonth(p, -1);
  k = await block(p);
  ok(!!k && k.head === "10月分（10/1〜10/31）の見込み" && !k.line && !/実際の給料|見込みどおり|見込みより|(?<!ふくめると )1時間あたり|給料日 \d/.test(k.text) && k.act === "収入に入れました", "3. October: no 実際の給料, 収入に入れました", k);
  // 4. the 給料日 still where 収入に入れる puts the pay (November's on 12/25)
  await stepMoneyMonth(p, 1);
  await p.click("#jobSum .job-block .job-act"); await p.waitForTimeout(500);
  ok((await p.inputValue("#exDate")) === "2026-12-25", "4. 収入に入れる: on the 給料日, 12/25", await p.inputValue("#exDate"));
  // 5. the records as they were
  const sh = await ls(p, "shifts"), ex = await ls(p, "expenses");
  ok(sh.length === 5 && ex.length === 1 && ex[0].id === "p10", "5. the records as they were", [sh.length, ex.map((e) => e.id)]);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
