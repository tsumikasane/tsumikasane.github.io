// バイト その5 ①②③⑤⑥⑦⑩ and ④⑤ in 次のバイト: what is shown (⑧ 勤務を探す と ⑨ は使う人が消した: 2026-11-18)
const { chromium } = require("playwright");
const { P, at, phone, seed, shiftRow } = require("./lib");
const { stepMoneyMonth } = require("../r17/moneymonth");
const { DATA, today } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today));
  await seed(p, DATA, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(800);
  // ① 11/9 at its own 1,500円: 7,500
  const r2 = await shiftRow(p, "n2"); // (its 「時給 1,500円」 was the month's list's, taken out 2026-11-26)
  ok(r2.includes("7,500 円"), "① この回だけの時給: " + r2);
  // ② November: 22,500 of shifts + 有給 5 時間 5,000 = 27,500; その3 ⑦ without the 有給
  const sum = await txt(p, "#jobSum");
  ok(/見込み 27,500\s?円/.test(sum) && /有給 1\s日（5\s時間・\+5,000\s円）/.test(sum), "② 有給 in the month: " + sum);
  // (その3 ⑦ 1時間あたり 1,125 円, the 有給 aside: taken out at the user's call, 2026-11-30, tools/REMOVED.md; ⑤ 移動もふくめると
  // too, with the job's 通勤, 2026-12-19, baitocommutegone)
  ok(!/1時間あたり|移動もふくめると/.test(sum), "② (その3 ⑦ taken out) 1時間あたり gone; ⑤'s too (2026-12-19)", sum);
  // ② its card (the days, 有給を使った日を記録): taken out at the user's call (2026-11-28, tools/REMOVED.md); the day put in
  // before (11/5) paid as before, above
  ok(!(await p.$("#bt4Leave")) && !(await txt(p, "#moneyJob")).includes("有給を使った日"), "② the card gone (the day put in before still paid)");
  // ⑤ with the way there (「移動もふくめると 1時間あたり ○円（通勤 往復 ○ × ○ 回）」): taken out with the job's 通勤 at the
  // user's call, 2026-12-19 (「80をお願い」, tools/REMOVED.md, baitocommutegone)
  ok(!/移動もふくめると|通勤 往復/.test(sum), "⑤ (taken out, 2026-12-19) no 移動もふくめると", sum);
  // ⑥ 行かなかった勤務 (「行かなかった勤務 1 回：11/12 代わってもらった」 with もどす): taken out at the user's call, 2026-12-19
  // (「75をお願い」, tools/REMOVED.md, baitomapswapgone); n9 still out of the pay (27,500 above) and the shifts
  ok(!/行かなかった勤務|代わってもらった|もどす/.test(sum) && !(await p.$("#jobSum .bt5-off-back")), "⑥ (taken out) not in the month", sum);
  ok(!(await p.$('#moneyJob [data-edit="n9"]')), "⑥ not among the shifts");
  // ④⑤ 次のバイト: あした 17:00, 持ち物, 電話 (its 「16:30 に出ると間に合います（通勤 30 分）」 and 地図: taken out at the user's
  // call, 2026-12-19, tools/REMOVED.md; 地図: baitomapswapgone)
  const nx = await txt(p, "#bt3Next");
  ok(!nx.includes("に出ると間に合います") && nx.includes("持ち物：エプロン、名札"), "④⑤ next: " + nx);
  ok(await p.getAttribute("#bt3Next a[href^='tel:']", "href") === "tel:0312345678" && !(await p.$("#bt3Next a[href*='maps']")) && !nx.includes("地図"), "④ 電話 (地図: taken out)");
  // ⑦ 週ごとの働いた時間: taken out at the user's call (2026-11-19, tools/REMOVED.md)
  ok(!(await p.$("#bt5Weeks")), "⑦ 週ごとの働いた時間: gone");
  ok(!(await p.$("#bt5Find")), "⑧ 勤務を探す: gone");
  // ⑩ 1年のまとめ: taken out at the user's call (2026-11-19, tools/REMOVED.md)
  ok(!(await p.$("#bt5Year")), "⑩ 1年のまとめ: gone");
  // ③ October's slip
  await stepMoneyMonth(p, -1);
  const oct = await txt(p, "#jobSum");
  ok(/給料明細：総支給 10,000\s円・引かれた額 60\s円（保険 60）・手取り 9,940\s円/.test(oct) && oct.includes("総支給は見込みどおりです"), "③ " + oct);
  await p.screenshot({ path: (process.argv[2] || __dirname) + "/baito5-oct.png", fullPage: true });
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})();
