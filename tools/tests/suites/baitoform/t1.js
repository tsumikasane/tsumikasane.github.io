// バイト's form for a shift (the user's call, 2026-11-30: 「家計簿のバイトページの「日付 始まり 終わり 休憩 分 時給 任意 円
// 時給は、この回だけちがうとき（単発のバイトなど）に入れます。 日給で入れる この勤務は 約 9,600 円（8 時間） 仮のシフト（まだ
// 確定していない） 追加」の機能を削除して」, asked twice): taken out. None on the page (its fields, 日給で入れる, この勤務は
// 約 ○円, 仮のシフト, メモ, 追加); 勤務カレンダー's day's この日に勤務を入れる opens シフトを追加 on that day, where a shift
// goes in with its 時給, 日給, 仮 and メモ; what the form said as a shift went in (its week over the limit…) said there,
// after 勤務を記録しました; the shifts of before as they were; 設定's 休憩の目安 kept (till it was taken out too, 2026-12-12,
// baitonorest: now none); no errors. (2026-12-19: the week over the limit, said there till then, taken out with 1週間の上限 at
// the user's call, 「79をお願い」: now 勤務を記録しました without it; the 10 時間 set stays saved.)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-30";
const T0 = Date.parse("2026-09-01T09:00:00+09:00");
const S = (id, date, start, end) => ({ id, date, start, end, rest: 0, jobId: "j1", createdAt: T0 });
// カフェ (時給 1,000円), 週の上限 10 時間: 11/24 と 11/25 に 5 時間ずつ (that week 10 時間)
const SHIFTS = [S("s1", "2026-11-24", "17:00", "22:00"), S("s2", "2026-11-25", "17:00", "22:00")];
const DATA = {
  shifts: SHIFTS,
  settings: [{ id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, fare: 0, cutoff: 0, payday: 25, color: "blue" }], updatedAt: T0 }, { id: "bt3", weekMax: 10, updatedAt: T0 }],
};
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1 });
  await seed(p, DATA, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(900);
  // 1. no form on the page: its fields, 日給で入れる, この勤務は 約 ○円, 仮のシフト, メモ, 追加
  const gone = await p.evaluate(() => ({
    els: ["shiftForm", "shiftDate", "shiftStart", "shiftEnd", "shiftRest", "shiftWage", "bt7PayKind", "bt7FormPay", "shiftTent", "shiftMemo", "shiftJob", "bt17Role"].filter((id) => document.getElementById(id)),
    forms: document.querySelectorAll("#moneyJob form").length, shown: !document.getElementById("moneyJob").hidden,
    words: (document.getElementById("moneyJob").innerText.match(/この勤務は 約|日給で入れる|時給は、この回だけちがうとき|仮のシフト（まだ確定していない）/) || [null])[0] }));
  ok(gone.shown && !gone.els.length && !gone.forms && !gone.words, "1. バイト: no form for a shift (its fields, 日給で入れる, この勤務は 約 ○円, 仮, メモ, 追加)", gone);
  await p.locator("#moneyJob").screenshot({ path: out + "/baitoform-job.png" }).catch(() => {});
  // 2. 勤務カレンダー's day: この日に勤務を入れる opens シフトを追加 on that day
  await p.click('#bt6Cal button[data-day="2026-11-26"]'); await p.waitForTimeout(300);
  await p.locator("#bt6Cal .bt6-cal-day button", { hasText: "この日に勤務を入れる" }).click(); await p.waitForTimeout(500);
  const sheet = await p.evaluate(() => { const d = document.querySelector("dialog[open]"); return d && { head: d.innerText.includes("シフトを追加"), date: document.getElementById("reDate")?.value,
    fields: ["reStart", "reEnd", "reRest", "reShiftWage", "reShiftDayPay", "reShiftTent", "reShiftMemo"].filter((id) => document.getElementById(id)).length }; });
  ok(!!sheet && sheet.head && sheet.date === "2026-11-26" && sheet.fields === 7, "2. この日に勤務を入れる: シフトを追加 on 11/26 (始まり・終わり・休憩・時給・日給・仮・メモ)", sheet);
  // 3. a shift put in there with its 時給, 仮 and メモ; 勤務を記録しました (the week over 10 時間, said after it till 2026-12-19: taken out)
  await p.fill("#reStart", "17:00"); await p.fill("#reEnd", "20:00"); await p.fill("#reRest", "0"); await p.fill("#reShiftWage", "1200"); await p.fill("#reShiftMemo", "ヘルプ");
  await p.evaluate(() => { document.getElementById("reShiftTent").checked = true; });
  await p.click("#recSave"); await p.waitForTimeout(700);
  const nw = (await ls(p, "shifts")).find((x) => x.date === "2026-11-26");
  ok(nw && nw.start === "17:00" && nw.end === "20:00" && nw.wage === 1200 && nw.tentative === true && nw.memo === "ヘルプ" && nw.jobId === "j1", "3. put in: 17:00〜20:00, 時給 1,200, 仮, メモ", nw);
  const said = await txt(p, "#status");
  ok(!/記録しました/.test(said) && !/上限の 10\s時間|時間で、上限の/.test(said), "3. 勤務を記録しました and the week over 10 時間: not said (both taken out 2026-12-19)", said);
  ok((await ls(p, "settings")).find((x) => x.id === "bt3").weekMax === 10, "3. the 10 時間 set stays saved", (await ls(p, "settings")).find((x) => x.id === "bt3"));
  // 4. 日給 in the sheet too
  await p.click('#bt6Cal button[data-day="2026-11-27"]'); await p.waitForTimeout(300);
  await p.locator("#bt6Cal .bt6-cal-day button", { hasText: "この日に勤務を入れる" }).click(); await p.waitForTimeout(500);
  await p.fill("#reStart", "10:00"); await p.fill("#reEnd", "14:00"); await p.fill("#reShiftDayPay", "8000");
  await p.click("#recSave"); await p.waitForTimeout(700);
  const dp = (await ls(p, "shifts")).find((x) => x.date === "2026-11-27");
  ok(dp && dp.dayPay === 8000 && !("wage" in dp), "4. 日給 8,000 put in", dp);
  // 5. the shifts of before as they were
  const all = await ls(p, "shifts");
  ok(SHIFTS.every((s) => JSON.stringify(all.find((x) => x.id === s.id)) === JSON.stringify(s)) && all.length === 4, "5. the shifts of before as they were", all.map((x) => x.id));
  // 6. 設定's 休憩の目安: kept, till it was taken out too (the user's call, 2026-12-12, baitonorest)
  await p.click("#moneySettings"); await p.waitForTimeout(500);
  ok(!(await p.$("#bt4AutoRest")) && !(await txt(p, "#moneyGroup, #jobGroup, dialog[open]")).includes("休憩の目安"), "6. 休憩の目安: taken out too (2026-12-12)");
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
