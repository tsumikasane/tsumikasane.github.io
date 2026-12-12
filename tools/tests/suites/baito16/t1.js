// バイト その16 ①〜⑥⑧⑨: what is shown (⑦ は使う人が消した: 2026-11-18)
process.env.URL0 = process.env.URL0 || "http://localhost:8877/";
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { DATA, today } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today));
  await seed(p, DATA, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(900);
  // ① ページに出すカード taken out at the user's call (2026-12-12, tools/REMOVED.md): これから届くお知らせ, put away before (saved as
  // bt16's hide), shows again, as 勤務カレンダー; no 「ページに出すカードを選ぶ」 at the page's foot, no rule to hide cards
  ok(await p.evaluate(() => getComputedStyle(document.getElementById("bt10AlarmsCard")).display !== "none" && getComputedStyle(document.getElementById("bt6Cal")).display !== "none" &&
    !document.getElementById("bt16CardsLink") && !document.getElementById("bt16HideCss") && !document.getElementById("moneyJob").innerText.includes("ページに出すカード")), "① no カードを選ぶ: これから届くお知らせ shows again");
  // ② まだ仮のシフト
  ok((await txt(p, "#bt16Tent")) === "まだ仮のシフト（2） 11/23（月） 17:00〜22:00 カフェ 確定にする 11/27（金） 17:00〜22:00 カフェ 確定にする 2 件をまとめて確定", "② " + (await txt(p, "#bt16Tent")));
  // ③ 定期券, 3 日あと
  ok((await txt(p, "#bt16Pass")) === "定期券の期限 カフェの定期券は 11月23日（月）まで（あと 3 日） 買いかえたら、バイト先の設定で次の期限を入れます。", "③ " + (await txt(p, "#bt16Pass")));
  // ④ 12月のシフト希望, 11/25 まで
  ok((await txt(p, "#bt16Asked")) === "12月のシフト希望：まだ出していません（締め切り 11月25日（水）） 出した", "④ " + (await txt(p, "#bt16Asked")));
  // ⑤ 次のバイト: 17:00 − 通勤 30 分 − 10 分前
  ok((await txt(p, "#bt3Next")).includes("16:20 に出ると間に合います（通勤 30 分・10 分前に着く）"), "⑤ " + (await txt(p, "#bt3Next")));
  // ⑥ カフェ's 11月 against 去年の11月 (2 回・9 時間・9,000 円)
  const note = await p.evaluate(() => [...document.querySelectorAll("#jobSum .job-block")].find((x) => x.innerText.includes("カフェ")).querySelector(".bt16-notes")?.innerText.replace(/\s+/g, " ").trim());
  ok(note === "去年の11月分より +3 回・+16 時間・+16,000 円", "⑥ " + note);
  ok(!(await p.evaluate(() => [...document.querySelectorAll("#jobSum .job-block")].find((x) => x.innerText.includes("塾"))?.querySelector(".bt16-notes"))), "⑥ none for 塾 (no 去年)");
  // ⑧ バイトの日の支出: taken out at the user's call (2026-11-19, tools/REMOVED.md)
  ok(!(await p.$("#bt16Spend")), "⑧ バイトの日の支出: gone");
  // ⑨ 最低賃金 taken out at the user's call (2026-11-25, tools/REMOVED.md): no card, though 1,100 円 stays saved
  ok(!(await p.$("#bt16Min")) && !(await p.evaluate(() => [...document.querySelectorAll("#moneyJob .card")].some((c) => c.innerText.includes("最低賃金")))), "⑨ 最低賃金: gone");
  // ④⑤ お知らせ (② 仮のシフトのたしかめ and ③ 定期券の期限のお知らせ taken out at the user's call, 2026-12-12, tools/REMOVED.md: none, though passChk stays saved on)
  const al = await p.evaluate(() => window.__bt16.alarms(Date.now()).filter((a) => /^(bt16-|bt2-ask:|bt7-go:)/.test(a.tag)).map((a) => [a.tag, new Date(a.at).toISOString(), a.title, a.body]).sort((a, b) => a[1].localeCompare(b[1])));
  const by = (t) => al.find((a) => a[0] === t);
  ok(!al.some((a) => a[0].startsWith("bt16-tent")), "② 仮のシフトのたしかめ: none (taken out 2026-12-12; tentChk stays saved on)", al);
  ok(!al.some((a) => a[0].startsWith("bt16-pass")), "③ 定期券の期限のお知らせ: none", al);
  // (④'s 締め切りのお知らせ, その2 ⑨: taken out with シフト希望の締め切り at the user's call, 2026-12-12, tools/REMOVED.md: none,
  // though bt2Ask stays saved on; ④'s card, above, stays)
  ok(!al.some((a) => a[0].startsWith("bt2-ask")), "④ (その2 ⑨'s お知らせ: taken out, 2026-12-12) none", al);
  // (⑤ in その7's そろそろ家を出る時刻です, 16:20 with 10 分前に着く: went with 家を出る時刻と、前の晩のお知らせ at the user's call,
  // 2026-12-12, tools/REMOVED.md; ⑤ on 次のバイト, above, stays)
  ok(!al.some((a) => a[0].startsWith("bt7-go")), "⑤ (その7's お知らせ: taken out, 2026-12-12) none", al);
  // ①③⑤ the settings (⑨ gone)
  await p.click("#moneySettings"); await p.waitForTimeout(500);
  const f = await p.evaluate(() => { const g = (k) => document.querySelector(`#jobForms [data-job="j1"] [data-f="${k}"]`); const set = document.querySelector("dialog[open]"); return [g("early").value, g("pass").value, !!document.getElementById("bt16MinWage") || [...document.querySelectorAll("h3.group-head")].some((h) => h.textContent.includes("最低賃金")), !document.getElementById("bt16TentChk") && ![...document.querySelectorAll("h3.group-head")].some((h) => h.textContent.includes("仮のシフトのたしかめ")), !document.getElementById("bt16PassChk") && ![...document.querySelectorAll("h3.group-head")].some((h) => h.textContent.includes("定期券の期限のお知らせ")) && !document.getElementById("bt16Settings")?.innerText.includes("3日前と当日"), !!document.getElementById("bt16CardsBox") || !!document.getElementById("bt16Cards") || !!document.getElementById("bt16CardsHead"), [...document.querySelectorAll("h3.group-head")].some((h) => h.textContent.includes("ページに出すカード")), !!set && /カードを選ぶ|使わないカードをしまう/.test(set.innerText)]; });
  ok(JSON.stringify(f) === JSON.stringify(["10", "2026-11-23", false, true, true, false, false, false]), "①③⑤ the settings (⑨ gone; ②③'s お知らせ gone, ③'s 期限 kept; ① ページに出すカード gone, 2026-12-12): " + JSON.stringify(f));
  ok((await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "settings")).find((x) => x.id === "bt16").hide, P)).join() === "bt10AlarmsCard", "① what was put away stays saved");
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})();
