// バイト その3 ①②③④⑤⑥⑦⑩ on バイト
process.env.URL0 = process.env.URL0 || "http://localhost:8861/";
const { chromium } = require("playwright");
const { P, at, phone, seed, addShift } = require("./lib");
const { DATA, today } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today));
  await seed(p, { ...DATA, moneyPart: undefined }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(800);
  // ① the next shift (the time to it, あと 1 日, and the ones after it, そのあと：…, taken out at the user's call, 2026-11-27,
  // tools/REMOVED.md)
  const nx = await txt(p, "#bt3Next");
  ok(nx.includes("次のバイト") && nx.includes("あした 11/13（金） 17:00〜22:00") && !/あと\s*\d/.test(nx) && !nx.includes("そのあと"), "① next: " + nx);
  // ④ this week's 「今週（11/8〜11/14）は 11.5 時間・上限 20 時間まで あと 8.5 時間」: taken out with 1週間の上限 at the user's
  // call, 2026-12-19 (「79をお願い」, tools/REMOVED.md); ⑤ the aim
  const aim = await txt(p, "#bt3Aim2");
  ok(!aim.includes("今週") && !aim.includes("上限"), "④ (taken out, 2026-12-19) no 今週…・上限 …: " + aim);
  // November: 6×4h + 7h + 4.5h + 5h = 40.5h → 48,600 + night 0 + fare 9×300 = 51,300
  ok(aim.includes("11月分の目標 60,000 円") && aim.includes("あと 8,700 円（約 8 時間）"), "⑤ aim: " + aim);
  const sum = await txt(p, "#jobSum");
  // ⑦ 1時間あたり (1,267 円（交通費をのぞくと 1,200 円）) and the line under the amount (回・時間・給料日): taken out at the
  // user's call (2026-11-30, tools/REMOVED.md)
  ok(!/1時間あたり|交通費をのぞくと/.test(sum) && !sum.includes("給料日 12月25日"), "⑦ (taken out) 1時間あたり, and the 回・時間・給料日 line: gone", sum);
  // ⑩ against October (先月より ±○ 回・±○ 時間・±○ 円): taken out at the user's call (2026-12-13, tools/REMOVED.md)
  ok(!sum.includes("先月より"), "⑩ (taken out) 先月より: gone", sum);
  ok(sum.includes("6 連勤があります（11/2〜11/7）"), "③ 6 in a row: " + sum);
  // (③ 休憩が足りないかも on a shift's row: went with the month's list at the user's call, 2026-11-26, tools/REMOVED.md)
  // ② ひとことでシフト: taken out at the user's call (2026-11-18, tools/REMOVED.md)
  ok(!(await p.$("#bt3QuickText")) && !(await p.$("#bt3QuickSay")), "② (taken out) ひとことでシフト: gone");
  // ④ a shift past the week's limit (11/14 is this week's 土; its warning taken out with 1週間の上限, 2026-12-19), put in from シフトを追加 (the form under the month taken out at the user's call, 2026-11-30, tools/REMOVED.md): said as
  // it goes in, as the form said it
  await addShift(p, "2026-11-14", { start: "09:00", end: "19:00", rest: 60 });
  ok(!(await p.$("#shiftForm")) && (await ls(p, "shifts")).some((x) => x.date === "2026-11-14" && x.start === "09:00" && x.end === "19:00" && x.rest === 60 && x.jobId === "j1"), "④ 11/14 9-19 put in (シフトを追加; the form gone)");
  ok(!/記録しました/.test(await txt(p, "#status")) && !/上限の 20\s時間を超えています|時間で、上限の/.test(await txt(p, "#status")), "④ (taken out, 2026-12-19) over the limit, and 勤務を記録しました (2026-12-19): not said", await txt(p, "#status"));
  // ⑥ the pay as it came
  await p.evaluate((P) => { const e = JSON.parse(localStorage.getItem(P + "expenses") || "[]"); e.push({ id: "pay1", date: "2026-11-25", kind: "in", category: "給与", amount: 70000, pay: "j1|2026-11", createdAt: 1 }); localStorage.setItem(P + "expenses", JSON.stringify(e)); }, P);
  await p.reload(); await p.waitForTimeout(800);
  const s2 = await txt(p, "#jobSum");
  // ⑥ 実際の給料 70,000 円（見込みより …）: taken out at the user's call (2026-11-30, tools/REMOVED.md); 収入に入れました said
  ok(!/実際の給料|見込みより|見込みどおり/.test(s2) && s2.includes("収入に入れました"), "⑥ (taken out) 実際の給料: gone, 収入に入れました said", s2);
  await p.screenshot({ path: (process.argv[2] || __dirname) + "/baito3-job.png", fullPage: true });
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})();
