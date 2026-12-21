// バイト その17 ②④⑤: what is pressed and typed (② 担当 taken out at the user's call, 2026-12-21: no pick, what a shift had kept) (④ 月の上限・週の日数 taken out at the user's call, 2026-12-12: nothing said, what was set kept) (⑨ と ⑩ 写真を見ながら入れる は使う人が消した: 2026-11-18)
process.env.URL0 = process.env.URL0 || "http://localhost:8879/";
const { chromium } = require("playwright");
const { P, at, phone, seed, openShift, addShift } = require("./lib");
const { DATA, today } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((s) => s.id === id);
const job = async (p, id) => (await setting(p, "jobs")).items.find((j) => j.id === id);
// a 2 × 2 PNG
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==", "base64");
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today));
  await seed(p, DATA, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(900);
  // ② 担当 as a shift goes in, from シフトを追加 (カフェ's: レジ・キッチン); ④ the 上限 no longer said (taken out 2026-12-12). (The form's 担当, none for 塾 and
  // カフェ's as its job was picked: the form under the month taken out at the user's call, 2026-11-30, tools/REMOVED.md)
  ok(!(await p.$("#bt17RoleRow")) && !(await p.$("#shiftForm")), "② the form's 担当: gone with it");
  await p.clock.setFixedTime(at("12:01", today));
  // (② 担当 in the shift's sheet: taken out with the job's 担当 at the user's call, 2026-12-21, tools/REMOVED.md: no pick, the
  // role a shift had kept on it)
  await addShift(p, "2026-11-19", { job: "j1", start: "17:00", end: "22:00", rest: 0 });
  const nw = (await ls(p, "shifts")).find((x) => x.date === "2026-11-19");
  ok(nw && !nw.role && nw.jobId === "j1", "② in: no 担当: " + JSON.stringify(nw));
  ok(!/上限の 20 時間|上限の 2 日/.test(await txt(p, "#status")), "④ not said: " + (await txt(p, "#status")));
  // ② under the edit: 11/9 キッチン → レジ
  await openShift(p, "n2"); // (from 勤務カレンダー: the month's list was taken out, 2026-11-26)
  ok(!(await p.$("#reShiftRole")) && !(await p.evaluate(() => /担当/.test(document.getElementById("reShiftMemo").closest("dialog")?.innerText || ""))), "② no 担当 in the sheet");
  await p.fill("#reShiftMemo", "例のメモ"); await p.locator("#recSave").click(); await p.waitForTimeout(600);
  const n2 = (await ls(p, "shifts")).find((x) => x.id === "n2");
  ok(n2.memo === "例のメモ" && n2.role === "キッチン", "② saved with a メモ, its キッチン kept: " + JSON.stringify(n2));
  // ④ the settings: none (taken out at the user's call, 2026-12-12; ⑤ 給料の使いみち and ⑥'s お知らせ, 2026-11-25); another setting
  // changed (月の目標 typed (1週間の上限's 上限 till it was taken out, 2026-12-19); 出勤前のお知らせ's お知らせ, 給料日のお知らせ's, 前の晩 and 週のはじめのお知らせ till they were taken out too,
  // 2026-12-12): what was set stays saved
  await p.click("#moneySettings"); await p.waitForTimeout(500);
  ok(!(await p.$("#bt17CapForm")) && !(await p.$("#bt17MonthMax")) && !(await p.$("#bt17WeekDays")), "④ the settings: gone");
  await p.$eval("#bt3Aim", (e) => { e.value = "45000"; e.dispatchEvent(new Event("change", { bubbles: true })); }); await p.waitForTimeout(400);
  ok((await setting(p, "bt3")).aim === 45000, "④ another setting changed (月の目標: 45000; 1週間の上限: taken out, 2026-12-19)");
  const s = await setting(p, "bt17");
  ok(s.monthMax === 20 && s.weekDays === 2 && JSON.stringify(s.split) === JSON.stringify([{ name: "貯金", pct: 30 }, { name: "自由", pct: 20 }]) && s.annivChk === true, "④ kept (⑤⑥'s saved too): " + JSON.stringify(s));
  await p.keyboard.press("Escape"); await p.waitForTimeout(500);
  ok(!(await p.$("#bt17Caps")) && !(await p.$("#bt17Split")), "④ on the page: none (⑤ gone)");
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})();
