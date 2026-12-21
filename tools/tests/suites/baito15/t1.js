// バイト その15 ①②④⑤⑥⑧⑨⑩: what is shown (⑦ 年末調整と源泉徴収票 は使う人が消した: 2026-11-18; its ticks stay in the data. ⑥ やりくり:
// taken out at the user's call, 2026-11-30)
process.env.URL0 = process.env.URL0 || "http://localhost:8876/";
const { chromium } = require("playwright");
const { P, at, phone, seed, shiftRow } = require("./lib");
const { DATA, today } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today));
  await seed(p, DATA, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(900);
  // ② カフェ's November: 11/9 の 17:03〜22:07 を 15分ごとに 17:15〜22:00 (−19 分・−346 円); まかない 200 円 × 5 no more taken off nor in 内訳 (③ 1回ごとに引かれる額 taken out 2026-12-14)
  const cafe = await p.evaluate(() => { const b = [...document.querySelectorAll("#jobSum .job-block")].find((x) => x.innerText.includes("カフェ")); const d = b.querySelector("details.bt9-parts"); d.open = true;
    return { pay: b.querySelector(".job-pay").innerText.replace(/\s+/g, ""), notes: b.querySelector(".bt15-notes")?.innerText.replace(/\s+/g, " ").trim(), parts: [...d.querySelectorAll("li")].map((li) => li.innerText.replace(/\s+/g, " ").trim()) }; });
  ok(cafe.pay === "25,625円", "② the month: " + cafe.pay);
  // (the month's 「15分ごとに数えて：−19 分・−346 円（本当は1分ごとに払う決まりです）」: taken out at the user's call, 2026-12-19,
  // tools/REMOVED.md; the rounding and its row in 給料の内訳 kept)
  ok(cafe.notes === undefined && !(await p.evaluate(() => document.getElementById("jobSum").innerText.includes("分ごとに数えて"))), "② notes: none (taken out 2026-12-19)", cafe.notes);
  ok(cafe.parts.includes("端数の切り捨て（15分ごと） −346 円") && !cafe.parts.some((x) => x.startsWith("引かれる額")) && cafe.parts.includes("合計 25,625 円"), "② parts: " + JSON.stringify(cafe.parts));
  ok((await shiftRow(p, "c2")).includes("4,750 円"), "② the shift: " + (await shiftRow(p, "c2")));
  // ① 終電 and ⑨ the plans before and after, on the rows to come: went with the month's list at the user's call (2026-11-26,
  // tools/REMOVED.md); still said as a shift goes in (t2)
  // ④ 掛け持ち: 11/14 は合わせて 10 時間
  const mu = await txt(p, "#bt15Multi");
  ok(mu.startsWith("11月の掛け持ちの日 11/14（土） カフェ 5 時間＋塾 5 時間 ＝ 10 時間 合わせて8時間をこえています") && mu.endsWith("あとから雇ったお店が払います。") && (await p.$$("#bt15Multi li")).length === 1, "④ " + mu);
  // ⑤ バイトと勉強: 8 週, この4週間の平均 (バイト 1,504 分・勉強 240 分 ÷ 4)
  const st = await p.evaluate(() => ({ rows: [...document.querySelectorAll("#bt15Study .bt15-weeks li")].map((li) => li.getAttribute("aria-label")), text: [...document.querySelectorAll("#bt15Study > p")].map((x) => x.innerText.replace(/\s+/g, " ").trim()),
    bars: [...document.querySelectorAll("#bt15Study .bt15-weeks li")].map((li) => [...li.querySelectorAll("i")].map((i) => i.style.width)), keys: [...document.querySelectorAll("#bt15Study .bt15-key")].map((k) => k.textContent), table: document.querySelectorAll("#bt15Study tbody tr").length }));
  ok(st.rows.length === 8 && st.rows[6] === "11/8からの週：バイト 15.1 時間、勉強 1.5 時間" && st.rows[7] === "今週（ここまで）：バイト 0 時間、勉強 1 時間", "⑤ rows: " + JSON.stringify(st.rows));
  ok(JSON.stringify(st.text) === JSON.stringify(["この4週間の平均：バイト 週 6.3 時間・勉強 週 1 時間", "今週（ここまで）：バイト 0 時間・勉強 1 時間"]), "⑤ " + JSON.stringify(st.text));
  ok(JSON.stringify(st.bars[6]) === JSON.stringify(["100%", "10%"]) && JSON.stringify(st.keys) === JSON.stringify(["バイト", "勉強"]) && st.table === 8, "⑤ bars: " + JSON.stringify(st.bars));
  // ⑥ 次の給料日までのやりくり (11/10 から 収入 7,500・支出 4,200・11/23 のスマホ 2,500 → のこり 800 ÷ 5 日 で 1日あたり 160 円):
  // taken out at the user's call (2026-11-30, tools/REMOVED.md); 家計簿's records as they were
  const purse = await p.evaluate((P) => ({ card: !!document.getElementById("bt15Purse"), text: (document.getElementById("moneyJob").innerText.match(/やりくり|使えます|足りません|家計簿の収入と支出で数えています/) || [null])[0],
    ex: JSON.parse(localStorage.getItem(P + "expenses") || "[]").map((e) => e.id).sort().join() }), P);
  ok(!purse.card && !purse.text && purse.ex.includes("x1"), "⑥ (taken out) 次の給料日までのやりくり: gone, 家計簿's records kept", purse);
  ok(!(await p.$("#bt15Tax")), "⑦ gone");
  // ⑧ お知らせ: none (面接の1時間前 went with バイト探し, 2026-11-19; ⑦ 12/1 の年末調整 no more, its taxChk though still in the data)
  const al = await p.evaluate(() => window.__bt15.alarms(Date.now()).filter((a) => /^bt15-/.test(a.tag)).map((a) => [a.tag, new Date(a.at).toISOString(), a.title, a.body]).sort((a, b) => a[1].localeCompare(b[1])));
  ok(JSON.stringify(al) === "[]", "⑧ no 面接 お知らせ: " + JSON.stringify(al));
  // ⑩ 目標まで 9,375 円: いつもの 17:00〜22:00 (5,000 円: まかない no more taken off, 2026-12-14) を、よく入る月曜から 2 日
  ok((await txt(p, "#bt15Reach")) === "目標に届く入れ方 いつもの 17:00〜22:00（カフェ）で あと 2 回入れると届きます 11/23（月）・11/30（月） この日を仮のシフトで入れる", "⑩ " + (await txt(p, "#bt15Reach")));
  // ③ the card (⑧ バイト探し taken out at the user's call, 2026-11-19)
  ok(!(await p.$("#bt15Tpl")) && !(await p.$("#bt15Hunt")), "③⑧ gone");
  // ①②⑧ the settings (⑦'s rows no more; ① お店から駅まで taken out at the user's call, 2026-12-21: its row gone)
  await p.click("#moneySettings"); await p.waitForTimeout(500);
  const f = await p.evaluate(() => { const g = (k, id = "j1") => document.querySelector(`#jobForms [data-job="${id}"] [data-f="${k}"]`); return [g("lastTrain").value, !g("toStation") && !document.querySelector("#jobForms").innerText.includes("駅まで"), g("round").value, g("round", "j2").value, !document.getElementById("bt15HuntChk"), !g("fuyo") && !document.getElementById("bt15TaxChk")]; });
  ok(JSON.stringify(f) === JSON.stringify(["23:40", true, "15", "0", true, true]), "①② the settings (⑧'s switch gone, お店から駅まで gone): " + JSON.stringify(f));
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})();
