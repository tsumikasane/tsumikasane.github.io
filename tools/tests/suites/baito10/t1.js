// バイト その10 ①②③⑥⑦⑧: what is shown (④⑤⑨ は使う人が消した: 2026-11-18)
process.env.URL0 = process.env.URL0 || "http://localhost:8869/";
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { DATA, today } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
const block = (p, name) => p.evaluate((name) => [...document.querySelectorAll("#jobSum .job-block")].find((b) => b.innerText.includes(name))?.innerText.replace(/\s+/g, " ") || "", name);
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today));
  await p.addInitScript(() => { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); window.__copied = ""; Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t) => { window.__copied = t; } }, configurable: true }); });
  await seed(p, DATA, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(900);
  // ① 出勤前・退勤前にやること: gone with 出勤・退勤
  ok(!(await p.$("#bt2Clock")) && !(await p.$(".bt10-checks")), "① gone");
  ok(!(await p.$("#bt10Break")), "⑩ no 休憩 before 出勤");
  // ⑥ 次の給料日 (カフェ's 10月分 on 11/25, 配達's 11月分 on 12/10, each 「11月25日（水）（あと 9 日） カフェ：約 10,600 円（10月分）」):
  // taken out at the user's call (2026-11-27, tools/REMOVED.md): no card, no words of it; the cards that came after it (次の
  // 給料日までのやりくり, …) right after 次のバイト, in the order they had (やりくり itself taken out, 2026-11-30: まだ仮のシフト
  // and the rest right after 次のバイト; まだ仮のシフト and 定期券の期限 themselves taken out at the user's call, 2026-12-19,
  // baitopassgone: シフト希望 right after 次のバイト)
  const job6 = await txt(p, "#moneyJob");
  const order6 = await p.evaluate(() => { const ids = [...document.getElementById("bt3Next").parentElement.children].map((e) => e.id), i = ids.indexOf("bt3Next"); return ids.slice(i, i + 4); });
  ok(!(await p.$("#bt10Next")) && !(await p.$(".bt10-next")) && !/次の給料日(?!まで)|（10月分）|（あと 9 日） カフェ/.test(job6) && (await p.isVisible("#bt3Next")) && (await txt(p, "#bt3Next")).startsWith("いまはバイトの時間です")
    && JSON.stringify(order6) === JSON.stringify(["bt3Next", "bt16Asked", "bt14Left", "jobSum"]),
    "⑥ 次の給料日 gone; after 次のバイト as before", [job6.match(/次の給料日(?!まで)|（10月分）|（あと 9 日） カフェ/)?.[0], order6]);
  // ② いっしょに入った人 (the card 「いっしょに入った人（この3か月） 田中 3 回・佐藤 1 回」): taken out at the user's call,
  // 2026-12-19 (「76をお願い」, tools/REMOVED.md, baitomapswapgone): gone, the names on the shifts kept
  const withs = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "shifts") || "[]").filter((x) => Array.isArray(x.with) && x.with.length).length, P);
  ok(!(await p.$("#bt10With")) && !(await txt(p, "#moneyJob")).includes("いっしょに入った人") && withs > 0, "② (taken out) the card gone, the names kept", withs);
  // (「いっしょ：田中」 on its row: the month's list was taken out at the user's call, 2026-11-26)
  // ⑦ 出来高: the month (20 件 × 300), its parts (「12 件 × 300円」 on its row went with the month's list, 2026-11-26)
  const dl = await block(p, "配達");
  ok(/出来高 20\s件・\+6,000\s円/.test(dl), "⑦ the month: " + dl);
  const parts = await p.evaluate(() => { const b = [...document.querySelectorAll("#jobSum .job-block")].find((x) => x.innerText.includes("配達")); const d = b.querySelector("details.bt9-parts"); d.open = true; return [...d.querySelectorAll("li")].map((li) => li.innerText.replace(/\s+/g, " ").trim()); });
  ok(parts.includes("出来高 6,000 円") && parts.includes("合計 12,000 円"), "⑦ parts: " + JSON.stringify(parts));
  // ⑧ 契約: in カフェ's month, and its お知らせ 7 days before (30 days before is past)
  ok((await block(p, "カフェ")).includes("契約は 11月27日（金） まで（あと 11 日）"), "⑧ the month: " + (await block(p, "カフェ")));
  const al = await p.evaluate(() => window.__bt10.alarms(Date.now()).filter((a) => a.tag.startsWith("bt10-contract")).map((a) => [a.tag, new Date(a.at).toISOString(), a.title]));
  ok(JSON.stringify(al) === JSON.stringify([["bt10-contract:j1:2026-11-27:7", "2026-11-20T00:00:00.000Z", "契約の終わる日が近づいています"]]), "⑧ alarms: " + JSON.stringify(al));
  // ③ これから届くお知らせ (the card listing the 7 days' of バイト): taken out at the user's call, 2026-12-19 (「82をお願い」,
  // tools/REMOVED.md, baitoalarmsgone): no card, no words of it; the お知らせ themselves still made (⑧ alarms, above)
  ok(!(await p.$("#bt10AlarmsCard")) && !(await p.$("#bt10AlarmsBody")) && !(await txt(p, "#moneyJob")).includes("これから届くお知らせ") && al.length === 1, "③ (taken out) no card; ⑧'s お知らせ still made");
  // ⑦⑧ the job's form (① 出勤前・退勤前にやること went with 出勤・退勤)
  await p.click("#moneySettings"); await p.waitForTimeout(500);
  const f = await p.evaluate(() => { const v = (j, k) => document.querySelector(`#jobForms [data-job="${j}"] [data-f="${k}"]`); return [!v("j1", "checksIn") && !v("j1", "checksOut"), v("j1", "contractEnd").value, v("j1", "contractAlarm").checked, v("j2", "unitPrice").value, v("j2", "contractEnd").value]; });
  ok(JSON.stringify(f) === JSON.stringify([true, "2026-11-27", true, "300", ""]), "⑦⑧ the form: " + JSON.stringify(f));
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})();
