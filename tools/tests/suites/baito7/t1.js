// バイト その7 ①②③⑥⑦⑧⑩: what is shown, and the お知らせ
process.env.URL0 = process.env.URL0 || "http://localhost:8867/";
const { chromium } = require("playwright");
const { P, at, phone, seed, shiftRow } = require("./lib");
const { DATA, today } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
const T = (s) => Date.parse(s + "+09:00");
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today));
  await seed(p, DATA, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(800);
  // ③ 日給 8,000; ⑥ 皆勤手当 3,000 and 寸志 5,000: 5,000 + 5,000 + 8,000 + 8,000 = 26,000
  const r3 = await shiftRow(p, "n3"); // (its 「日給 8,000円」 was the month's list's, taken out 2026-11-26)
  ok(r3.includes("8,000 円"), "③ " + r3);
  const sum = await txt(p, "#jobSum");
  ok(/見込み 26,000\s?円/.test(sum) && /皆勤手当：\+3,000\s円/.test(sum) && /寸志：\+5,000\s円/.test(sum), "⑥ " + sum);
  // (⑥ 1時間あたり 1,200 円 without 手当・ボーナス, and the line under the amount with 給料日 12月28日（月）: taken out at the
  // user's call, 2026-11-30, tools/REMOVED.md. ⑦'s 給料日 looked at below, as 収入に入れる puts it in)
  ok(!/(?<!ふくめると )1時間あたり/.test(sum) && /移動もふくめると 1時間あたり/.test(sum) && !sum.includes("給料日 12月"), "⑥ (taken out) 1時間あたり and the 給料日 line: gone (移動もふくめると kept)", sum);
  // ② これまでのバイト: taken out at the user's call (2026-11-19, tools/REMOVED.md)
  ok(!(await p.$("#bt7Total")), "② これまでのバイト: gone");
  // ①⑧ the お知らせ
  const al = await p.evaluate(() => window.__bt7.alarms(Date.now()).filter((a) => /^bt7-/.test(a.tag)).map((a) => ({ at: a.at, title: a.title, body: a.body, tag: a.tag })));
  const go = al.find((a) => a.tag === "bt7-go:n2:2026-11-27:17:00"), eve = al.find((a) => a.tag === "bt7-eve:2026-11-27");
  ok(go && go.at === T("2026-11-27T16:30:00") && go.title === "そろそろ家を出る時刻です" && go.body === "17:00 からカフェ（通勤 30 分）・持ち物：エプロン", "① " + JSON.stringify(go));
  ok(eve && eve.at === T("2026-11-26T21:00:00") && eve.title === "あしたは 17:00 からバイト" && eve.body === "17:00〜22:00　持ち物：エプロン", "⑧ " + JSON.stringify(eve));
  ok(al.some((a) => a.tag === "bt7-eve:2026-11-30" && a.at === T("2026-11-29T21:00:00")) && !al.some((a) => a.tag.includes("2026-12-10")), "⑧ the 7 days");
  // ⑦ October's pay: 11/28 (土) → 11/27 (金), the day 収入に入れる puts it on (the 給料日 under the amount: taken out,
  // 2026-11-30); then November's, 12/28 (月) as it is
  await p.click("#monthNav .navbtn"); await p.waitForTimeout(400);
  ok(!(await txt(p, "#jobSum")).includes("給料日 11月"), "⑦ October: no 給料日 line", await txt(p, "#jobSum"));
  await p.click("#jobSum .job-block .job-act"); await p.waitForTimeout(500);
  ok((await p.inputValue("#exDate")) === "2026-11-27", "⑦ the weekday before: 収入に入れる on 11/27", await p.inputValue("#exDate"));
  await p.click('#moneyParts button[data-part="job"]'); await p.waitForTimeout(400);
  await p.click("#jobSum .job-block .job-act"); await p.waitForTimeout(500);
  ok((await p.inputValue("#exDate")) === "2026-12-28", "⑦ a weekday stays: November's on 12/28", await p.inputValue("#exDate"));
  // ⑩ 12/10: 試験「数学」の2日前 was said on its row of the month's list (taken out with it at the user's call, 2026-11-26);
  // said still as a shift goes in (t2)
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})();
