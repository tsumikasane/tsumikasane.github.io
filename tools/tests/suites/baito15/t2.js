// バイト その15 ①②③⑧⑩: what is pressed and typed (⑦ 年末調整と源泉徴収票 は使う人が消した: 2026-11-18)
process.env.URL0 = process.env.URL0 || "http://localhost:8876/";
const { chromium } = require("playwright");
const { P, at, phone, seed, shiftRow, addShift } = require("./lib");
const { DATA, today } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((s) => s.id === id);
const job = async (p, id) => (await setting(p, "jobs")).items.find((j) => j.id === id);
const tags = (p) => p.evaluate(() => window.__bt15.alarms(Date.now()).filter((a) => /^bt15-/.test(a.tag)).map((a) => a.tag));
const copied = (p) => p.evaluate(() => window.__copied);
// the message's 元に戻す, taken out at the user's call (2026-12-02, tools/REMOVED.md): the message shows, alone
const noUndo = (p) => p.evaluate(() => !!document.querySelector("#status.show, #sheetStatus.show") && ![...document.querySelectorAll("#status button, #sheetStatus button")].some((b) => b.textContent.includes("元に戻す")));
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today));
  await p.addInitScript(() => { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); window.__copied = ""; Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t) => { window.__copied = t; } }, configurable: true }); });
  await seed(p, DATA, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(900);
  // ③ 連絡のひな形（自分で作る）: taken out at the user's call (2026-11-19, tools/REMOVED.md); settings bt15 tpls stays
  ok(!(await p.$("#bt15Tpl")), "③ gone");
  // ⑩ the 2 days (3 till まかない stopped being taken off, 2026-12-14) put in as 仮 at once (taken back with the message's 元に戻す till it was taken out at the user's call, 2026-12-02)
  await p.click("#bt15ReachAdd"); await p.waitForTimeout(500);
  const tent = (await ls(p, "shifts")).filter((x) => x.tentative).map((x) => [x.date, x.start, x.end, x.jobId]).sort();
  ok(JSON.stringify(tent) === JSON.stringify([["2026-11-23", "17:00", "22:00", "j1"], ["2026-11-30", "17:00", "22:00", "j1"]]) && (await p.isHidden("#bt15Reach")), "⑩ " + JSON.stringify(tent));
  ok(await noUndo(p), "⑩ said, with no 元に戻す");
  // ① a shift to 23:45: said as it goes in, from シフトを追加 (the form under the month taken out at the user's call, 2026-11-30, tools/REMOVED.md)
  await p.clock.setFixedTime(at("12:01", today));
  // (お店から駅まで, its 15 分 added to the end and said 「（駅まで 15 分）」: taken out at the user's call, 2026-12-21; 15 stays saved)
  await addShift(p, "2026-11-27", { job: "j1", start: "18:00", end: "23:45", rest: 0 });
  ok((await txt(p, "#status")).includes("終電（23:40）に間に合わないかもしれません") && !(await txt(p, "#status")).includes("駅まで"), "① said, no 駅まで: " + (await txt(p, "#status")));
  // ① a shift to 23:30, 10 minutes before the last train: no more said (with the 15 分 to the station, it was till 2026-12-21)
  await p.clock.setFixedTime(at("12:02", today));
  await p.evaluate(() => { const s = document.getElementById("status"); s.textContent = ""; s.classList.remove("show"); }); // (the 23:45's words put away first)
  await addShift(p, "2026-11-28", { job: "j1", start: "18:00", end: "23:30", rest: 0 });
  ok(!(await txt(p, "#status")).includes("終電"), "① to 23:30: not said: " + (await txt(p, "#status")));
  // ② 1分ごとに, the job's ⑦ tick (j.fuyo) kept as its form is saved; ⑧ お知らせ off
  await p.click("#moneySettings"); await p.waitForTimeout(500);
  await p.selectOption('#jobForms [data-job="j1"] [data-f="round"]', "0"); await p.waitForTimeout(900);
  ok(!("round" in (await job(p, "j1"))) && (await job(p, "j1")).fuyo === true && (await job(p, "j1")).toStation === 15, "② each minute; ⑦'s tick kept, お店から駅まで's 15 kept");
  ok(!(await p.$("#bt15HuntChk")) && (await setting(p, "bt15")).taxChk === true && !(await tags(p)).length, "⑧ its お知らせ gone (⑦'s taxChk kept, nothing sent): " + JSON.stringify(await tags(p)));
  await p.keyboard.press("Escape"); await p.waitForTimeout(500);
  ok((await shiftRow(p, "c2")).includes("5,096 円") && !(await p.$("#jobSum .bt15-notes")), "② the 11/9 shift: " + (await shiftRow(p, "c2")));
  // ⑧ バイト探し: taken out at the user's call (2026-11-19, tools/REMOVED.md); what was put in stays
  ok(!(await p.$("#bt15Hunt")) && (await setting(p, "bt15")).hunt.some((x) => x.name === "本屋"), "⑧ gone, what was put in kept");
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})();
