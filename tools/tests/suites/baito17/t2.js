// バイト その17 ②④⑤: what is pressed and typed (⑨ と ⑩ 写真を見ながら入れる は使う人が消した: 2026-11-18)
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
  // ② 担当 as a shift goes in, from シフトを追加 (カフェ's: レジ・キッチン); ④ the 上限 said. (The form's 担当, none for 塾 and
  // カフェ's as its job was picked: the form under the month taken out at the user's call, 2026-11-30, tools/REMOVED.md)
  ok(!(await p.$("#bt17RoleRow")) && !(await p.$("#shiftForm")), "② the form's 担当: gone with it");
  await p.clock.setFixedTime(at("12:01", today));
  await addShift(p, "2026-11-19", { job: "j1", start: "17:00", end: "22:00", rest: 0, role: "キッチン" });
  const nw = (await ls(p, "shifts")).find((x) => x.date === "2026-11-19");
  ok(nw && nw.role === "キッチン" && nw.jobId === "j1", "② kept: " + JSON.stringify(nw));
  ok((await txt(p, "#status")).includes("11月は 35 時間になり、上限の 20 時間をこえます。この週は 3 日になり、上限の 2 日をこえます"), "④ said: " + (await txt(p, "#status")));
  // ② under the edit: 11/9 キッチン → レジ
  await openShift(p, "n2"); // (from 勤務カレンダー: the month's list was taken out, 2026-11-26)
  ok((await p.inputValue("#reShiftRole")) === "キッチン", "② in the sheet");
  await p.selectOption("#reShiftRole", "レジ"); await p.locator("#recSave").click(); await p.waitForTimeout(600);
  ok((await ls(p, "shifts")).find((x) => x.id === "n2").role === "レジ", "② changed");
  // ④ the settings: 上限 off (⑤ 給料の使いみち and ⑥'s お知らせ taken out at the user's call, 2026-11-25: what was set stays saved)
  await p.click("#moneySettings"); await p.waitForTimeout(500);
  await p.fill("#bt17MonthMax", ""); await p.fill("#bt17WeekDays", ""); await p.dispatchEvent("#bt17WeekDays", "change"); await p.waitForTimeout(300);
  const s = await setting(p, "bt17");
  ok(!("monthMax" in s) && !("weekDays" in s) && JSON.stringify(s.split) === JSON.stringify([{ name: "貯金", pct: 30 }, { name: "自由", pct: 20 }]) && s.annivChk === true, "④ kept (⑤⑥'s saved too): " + JSON.stringify(s));
  await p.keyboard.press("Escape"); await p.waitForTimeout(500);
  ok((await p.isHidden("#bt17Caps")) && !(await p.$("#bt17Split")), "④ on the page (⑤ gone)");
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})();
