// バイト その12 ①⑤⑥⑦⑧: what is pressed and typed (⑥ 変更の記録 under 勤務を編集 taken out 2026-12-18: not shown, still kept) (⑩ と ⑦ のシフト希望、③ ふりかえり は使う人が消した: 2026-11-18; ② 退勤のまとめ と
// ⑨ 予定の終わりで退勤 は出勤・退勤といっしょに; ⑧ の .ics と ⑥⑦⑧ の勤務の行は、勤務の一覧といっしょに: 2026-11-26)
process.env.URL0 = process.env.URL0 || "http://localhost:8863/";
const { chromium } = require("playwright");
const { P, at, phone, seed, openShift, shiftRow, addShift } = require("./lib");
const { DATA, today } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((s) => s.id === id);
const job = async (p, id) => (await setting(p, "jobs")).items.find((j) => j.id === id);
const shift = async (p, id) => (await ls(p, "shifts")).find((x) => x.id === id);
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today), { acceptDownloads: true });
  await p.addInitScript(() => { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); Object.defineProperty(navigator, "canShare", { value: undefined, configurable: true }); window.__copied = ""; Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t) => { window.__copied = t; } }, configurable: true }); });
  await seed(p, DATA, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(900);
  // ⑤ 遅れる・休む連絡 (on 次のバイト): taken out at the user's call (2026-11-27, tools/REMOVED.md)
  ok(!(await p.$('#bt3Next [data-msg]')) && !(await p.$("#bt3Next .bt12-msg")), "⑤ gone");
  // ⑧ the .ics with the shift's own place: taken out with the month's list (カレンダーに入れる（.ics）, 2026-11-26)
  ok(!(await p.$("#bt11Ics")), "⑧ .ics: gone");
  // ⑨② 予定の終わりで退勤 and 退勤のまとめ: gone with 出勤・退勤 (2026-11-19)
  ok(!(await p.$("#bt2Clock")) && !(await p.$("#bt12PlanOut")) && !(await p.$(".bt12-done")), "⑨② gone");
  // ③ ふりかえり, no more in the sheet; one kept on a shift stays as the shift is changed there
  await openShift(p, "f6");
  ok(!(await p.$("#reShiftFeel")), "③ none in the sheet");
  await p.fill("#reShiftMemo", "片づけ"); await p.locator("#recSave").click(); await p.waitForTimeout(600);
  const f6 = await shift(p, "f6");
  ok(f6.feel === "good" && f6.memo === "片づけ", "③ its ふりかえり kept: " + JSON.stringify(f6));
  // ⑥ c1 changed again in the sheet: both kept
  await openShift(p, "c1");
  // (⑥ 変更の記録 under 勤務を編集: taken out at the user's call, 2026-12-18, tools/REMOVED.md; the changes still kept on the shift)
  ok(!(await p.$(".bt12-changes")) && !(await txt(p, "#recForm")).includes("変更の記録"), "⑥ not in the sheet (taken out 2026-12-18)");
  await p.fill("#reStart", "18:30"); await p.locator("#recSave").click(); await p.waitForTimeout(600);
  const c1 = await shift(p, "c1");
  ok(c1.start === "18:30" && c1.changes.length === 2 && c1.changes[1].start === "17:00" && c1.changes[1].date === "2026-11-21", "⑥ kept: " + JSON.stringify(c1.changes));
  // (⑥ 変更あり on its row: went with the month's list, 2026-11-26)
  // ⑧ p1: the 交通費 back to the job's, the place kept, no change kept
  await openShift(p, "p1");
  ok((await p.inputValue("#reShiftFare")) === "500" && (await p.inputValue("#reShiftPlace")) === "新宿店（ヘルプ）", "⑧ in the sheet");
  await p.fill("#reShiftFare", ""); await p.locator("#recSave").click(); await p.waitForTimeout(600);
  const p1 = await shift(p, "p1");
  ok(!("fare" in p1) && p1.place === "新宿店（ヘルプ）" && !("changes" in p1) && (await shiftRow(p, "p1")).includes("5,300 円"), "⑧ " + JSON.stringify(p1));
  // ⑦ a shift on a Wednesday: said as it goes in, from シフトを追加 (the form under the month taken out at the user's call, 2026-11-30, tools/REMOVED.md)
  await p.clock.setFixedTime(at("22:31", today));
  await addShift(p, "2026-12-02", { job: "j1", start: "17:00", end: "22:00", rest: 0 });
  ok((await txt(p, "#status")).includes("カフェの定休日（水曜）の勤務です。日付をたしかめてください"), "⑦ said: " + (await txt(p, "#status")));
  // ⑦ the 定休日 changed in the job's form (① off: its switch taken out 2026-12-12)
  await p.click("#moneySettings"); await p.waitForTimeout(500);
  await p.uncheck('#jobForms [data-job="j1"] [data-f="closed"][value="3"]'); await p.check('#jobForms [data-job="j1"] [data-f="closed"][value="1"]'); await p.waitForTimeout(700);
  ok(JSON.stringify((await job(p, "j1")).closed) === "[1]", "⑦ 月曜 now: " + JSON.stringify((await job(p, "j1")).closed));
  // (① 締め日のお知らせ's switch: taken out at the user's call, 2026-12-12, tools/REMOVED.md; what was set stays saved)
  ok((await setting(p, "bt12")).cutOn === true && !(await p.$("#bt12CutOn")) && !(await p.evaluate(() => window.__bt12.alarms(Date.now()).some((a) => a.tag.startsWith("bt12-cut")))), "① gone: no switch, no お知らせ; what was set stays saved");
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})();
