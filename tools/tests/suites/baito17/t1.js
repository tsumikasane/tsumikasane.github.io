// バイト その17 ①〜⑧: what is shown (⑨ は使う人が消した: 2026-11-18; ①②③⑧ and their rows in バイトの設定: 2026-12-21)
process.env.URL0 = process.env.URL0 || "http://localhost:8879/";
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
  // ① シフトのアプリ, ② 担当ごとの時間（この3か月）, ③ 時給アップまで (with 上がる額) and ⑧ 消費の目安: taken out with their rows in
  // バイトの設定 at the user's call (2026-12-21, tools/REMOVED.md): none on the page, though app, roles, raiseH, raisePlus and move stay saved
  ok(await p.evaluate(() => !document.querySelector("#bt3Next a.bt17-app, .bt17-notes, a[href*='shift.example.com']") && !document.getElementById("bt17Roles") && !document.getElementById("bt17Raise")), "①②③⑧ no シフトのアプリ, no 担当 card, no 時給アップ card, no 消費の目安");
  const page = await txt(p, "#moneyJob");
  ok(!/シフトのアプリ|担当ごとの時間|担当なし|時給アップまで|で時給アップ|消費の目安|kcal/.test(page), "①②③⑧ none of their words on the page", page.slice(0, 300));
  ok(await p.evaluate(() => !![...document.querySelectorAll("#jobSum .job-block")].find((x) => x.innerText.includes("カフェ"))), "the month's block of カフェ still there");
  // ④ 月の上限・週の日数 taken out at the user's call (2026-12-12, tools/REMOVED.md): no card, though 上限 20 時間・2 日 stay saved
  ok(!(await p.$("#bt17Caps")) && !(await p.evaluate(() => [...document.querySelectorAll("#moneyJob .card")].some((c) => /上限 20 時間|上限 2 日/.test(c.innerText)))), "④ 月の上限・週の日数: gone");
  // ⑤ 給料の使いみち taken out at the user's call (2026-11-25, tools/REMOVED.md): no card, though 貯金 30%・自由 20% stay saved
  ok(!(await p.$("#bt17Split")) && !(await p.evaluate(() => [...document.querySelectorAll("#moneyJob .card")].some((c) => c.innerText.includes("使いみち")))), "⑤ 給料の使いみち: gone");
  // ⑥ カフェ 1 年 on 11/25: the card, kept; its お知らせ taken out at the user's call (2026-11-25, tools/REMOVED.md), its switch kept on
  ok((await txt(p, "#bt17Anniv")) === "カフェで働きはじめて 1 年 11月25日（水）・あと 5 日 2025/11/25から これまで 14 回・70 時間・約 70,000 円", "⑥ " + (await txt(p, "#bt17Anniv")));
  const al = await p.evaluate(() => window.__bt17.alarms(Date.now()).filter((a) => /^bt17-/.test(a.tag)).map((a) => [a.tag, new Date(a.at).toISOString(), a.title, a.body]));
  ok(JSON.stringify(al) === "[]", "⑥ お知らせ: gone " + JSON.stringify(al));
  // ⑦ 11/20 まで: 去年 15,000 円 (塾) → 今年 37,500 円
  ok((await txt(p, "#jobYear .bt17-year")) === "11/20までに入った給料：去年 15,000 円 → 今年 37,500 円（+22,500 円）", "⑦ " + (await txt(p, "#jobYear .bt17-year")));
  // ①②③⑧ the settings: their rows gone (④, ⑤ and ⑥'s お知らせ gone before); another field changed and saved, what they had
  // stays with the job
  await p.click("#moneySettings"); await p.waitForTimeout(500);
  const f = await p.evaluate(() => { const g = (k) => document.querySelector(`#jobForms [data-job="j1"] [data-f="${k}"]`); const v = (id) => document.getElementById(id); return [["app", "roles", "raiseH", "raisePlus", "move"].filter((k) => g(k)).length, /シフトのアプリ|担当|時給アップまで|上がる額|働き方|消費の目安/.test(document.querySelector('#jobForms [data-job="j1"]').innerText), !!v("bt17CapForm") || !!v("bt17MonthMax") || !!v("bt17WeekDays"), !!v("bt17S0n") || !!v("bt17SplitForm"), !!v("bt17AnnivChk"), [...document.querySelectorAll("h3.group-head")].filter((h) => /使いみち|勤続|月の時間・週の日数/.test(h.textContent)).length]; });
  ok(JSON.stringify(f) === JSON.stringify([0, false, false, false, false, 0]), "the settings: none of their rows: " + JSON.stringify(f));
  await p.fill('#jobForms [data-job="j1"] [data-f="wage"]', "1100"); await p.dispatchEvent('#jobForms [data-job="j1"] [data-f="wage"]', "change"); await p.waitForTimeout(900);
  const j1 = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "settings")).find((s) => s.id === "jobs").items.find((j) => j.id === "j1"), P);
  ok(j1.wage === 1100 && j1.app === "https://shift.example.com/cafe" && j1.roles === "レジ、キッチン" && j1.raiseH === 100 && j1.raisePlus === 30 && j1.move === "stand", "the job saved with 1,100 円, what was set kept", j1);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})();
