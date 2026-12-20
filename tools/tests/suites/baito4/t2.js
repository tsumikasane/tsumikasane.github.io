// バイト その4 ④⑤⑦ and the job's settings (①②③⑥): what is typed in
const { chromium } = require("playwright");
const { P, at, phone, seed, openShift, shiftRow, addShift } = require("./lib");
const { stepMoneyMonth } = require("../r17/moneymonth");
const { DATA, today } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((s) => s.id === id);
const job = async (p, id) => (await setting(p, "jobs")).items.find((j) => j.id === id);
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today));
  // (塾 only from 11/1, so its 有給 and its months stay out of the way)
  const data = { ...DATA, shifts: DATA.shifts.filter((x) => x.jobId === "j1"), settings: [{ ...DATA.settings[0], items: DATA.settings[0].items.map((j) => (j.id === "j1" ? { ...j, autoIn: undefined } : j)) }] };
  await seed(p, data, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(800);
  // ④ a メモ as a shift goes in, from シフトを追加 (the form under the month taken out at the user's call, 2026-11-30, tools/REMOVED.md)
  await addShift(p, "2026-11-29", { job: "j1", start: "10:00", end: "14:00", rest: 0, memo: "代わり（田中さん）" });
  let sh = (await ls(p, "shifts")).find((x) => x.date === "2026-11-29");
  ok(sh && sh.memo === "代わり（田中さん）" && !(await p.$("#shiftMemo")), "④ シフトを追加's メモ (the form's gone): " + JSON.stringify(sh));
  // and changed in its sheet
  await openShift(p, sh.id);
  ok((await p.inputValue("#reShiftMemo")) === "代わり（田中さん）", "④ in the sheet");
  await p.fill("#reShiftMemo", "代わり"); await p.locator("#recSave").click(); await p.waitForTimeout(600);
  ok((await ls(p, "shifts")).find((x) => x.id === sh.id).memo === "代わり", "④ changed");
  await openShift(p, sh.id);
  await p.fill("#reShiftMemo", ""); await p.locator("#recSave").click(); await p.waitForTimeout(600);
  ok(!("memo" in (await ls(p, "shifts")).find((x) => x.id === sh.id)), "④ taken off");
  // ⑤ 休憩の目安: it filled the form's 休憩 by the length, till the form was taken out (2026-11-30, tools/REMOVED.md); the
  // setting stays (a shift made from the calendar's バイト plans is given it). Its switch in 設定 taken out too, 2026-12-12
  // (the user's call, tools/REMOVED.md, baitonorest): the calendar's 休憩を長さから turned it on and off, till it was taken out too (2026-12-16); it stays saved, read by nothing
  ok(!(await p.$("#shiftRest")), "⑤ the form's 休憩: gone");
  await p.click("#moneySettings"); await p.waitForTimeout(500);
  ok(!(await p.$("#bt4AutoRest")), "⑤ 休憩の目安's switch in 設定: gone");
  // ①②⑥ the job's rows, there and saved (③ 1回ごとに引かれる額: its row taken out at the user's call, 2026-12-14; a deduct
  // saved before stays as the form is saved)
  const f = '#jobForms [data-job="j1"]';
  ok(await p.isChecked(`${f} [data-f="ot"]`) && (await p.inputValue(`${f} [data-f="bandFrom"]`)) === "06:00" && (await p.inputValue(`${f} [data-f="bandPlus"]`)) === "100" && !(await p.$(`${f} [data-f="deduct"]`)) && !(await p.isChecked(`${f} [data-f="autoIn"]`)), "①②⑥ the job's form, ③'s row gone");
  await p.locator(`${f} [data-f="ot"]`).uncheck({ force: true }); await p.locator(`${f} [data-f="autoIn"]`).check({ force: true }); await p.waitForTimeout(800);
  let j1 = await job(p, "j1");
  ok(j1.ot === false && j1.autoIn === today && j1.band.plus === 100 && j1.deduct === 300, "① off, ⑥ on from today, ③'s deduct kept: " + JSON.stringify(j1));
  await p.keyboard.press("Escape"); await p.waitForTimeout(500);
  if (await p.evaluate(() => !!document.querySelector("dialog[open]"))) { await p.click("#sheetClose").catch(() => {}); await p.waitForTimeout(400); }
  // ① off: 11/2's 9 時間 is 9,000 (no 250), ③ none taken (the deduct still saved is no longer taken off, 2026-12-14)
  const n1 = await shiftRow(p, "n1");
  ok(n1.includes("9,000 円"), "① off: " + n1);
  // ⑤ (the form's 休憩 it filled in: gone with the form, 2026-11-30; its switch in 設定, 2026-12-12)
  ok(!(await p.$("#bt4AutoRest")) && !(await p.$("#shiftRest")), "⑤ still no switch, no form's 休憩");
  // ⑤④ ひとことで: taken out with ひとことでシフト (2026-11-18, the user's call); 休憩 and メモ are checked above
  ok(!(await p.$("#bt3QuickText")), "⑤④ (taken out) ひとことでシフト: gone");
  // ⑦ 前払い: its 前払いを記録 (the button and its form) taken out at the user's call, 2026-12-20 (tools/REMOVED.md); one put in
  // before stays: 5,000 from November's; what is left for 給料日; 収入に入れる puts in that; deleted with its 収入
  const blk = '#jobSum .job-block';
  const before = await txt(p, blk);
  ok(!(await p.$(`${blk} .bt4-adv-open`)) && !(await p.$(`${blk} .bt4-adv-form`)) && !before.includes("前払いを記録"), "⑦ 前払いを記録: gone", before);
  const m = /見込み\s*([\d,]+)\s*円/.exec(before), est = Number(m[1].replace(/,/g, ""));
  // (one recorded before the button went: put in as it saved them)
  await p.evaluate(({ P, today }) => {
    const st = JSON.parse(localStorage.getItem(P + "settings") || "[]").filter((x) => x.id !== "bt4Adv");
    st.push({ id: "bt4Adv", items: [{ id: "adv1", jobId: "j1", ym: "2026-11", date: today, amount: 5000, ex: "advx1" }], updatedAt: Date.now() });
    localStorage.setItem(P + "settings", JSON.stringify(st));
    const ex = JSON.parse(localStorage.getItem(P + "expenses") || "[]");
    ex.push({ id: "advx1", date: today, kind: "in", category: "給与", amount: 5000, memo: "カフェの前払い（11月分）", createdAt: Date.now() });
    localStorage.setItem(P + "expenses", JSON.stringify(ex));
  }, { P, today });
  await p.reload(); await p.waitForTimeout(800);
  const adv = (await setting(p, "bt4Adv")).items[0], inc = (await ls(p, "expenses")).find((e) => e.id === adv.ex);
  ok(adv.jobId === "j1" && adv.ym === "2026-11" && adv.amount === 5000 && adv.date === today && inc && inc.kind === "in" && inc.amount === 5000 && inc.memo === "カフェの前払い（11月分）", "⑦ kept: " + JSON.stringify([adv, inc]));
  const after = await txt(p, blk), left = (est - 5000).toLocaleString("en-US");
  ok(after.includes("前払い 11/26 5,000 円") && after.includes(`給料日（12/25）に入るのは 約 ${left} 円`), "⑦ said: " + after);
  await p.click(`${blk} .job-act`); await p.waitForTimeout(500);
  ok((await p.inputValue("#exAmount")) === String(est - 5000), "⑦ 収入に入れる: what is left " + (await p.inputValue("#exAmount")));
  await p.locator('#exForm button[type="submit"]').click(); await p.waitForTimeout(500);
  ok((await ls(p, "expenses")).some((e) => e.pay === "j1|2026-11" && e.amount === est - 5000), "⑦ marked as the month's pay");
  await p.click('#moneyParts button[data-part="job"]'); await p.waitForTimeout(400);
  await stepMoneyMonth(p, -1); // (収入に入れる went to 12月, the month of 給料日)
  // (その3 ⑥ 実際の給料, against what was left after the 前払い: taken out at the user's call, 2026-11-30, tools/REMOVED.md)
  ok(!(await txt(p, blk)).includes("実際の給料") && (await txt(p, blk)).includes("収入に入れました"), "⑦ the pay in: 収入に入れました (その3 ⑥ 実際の給料 gone)", await txt(p, blk));
  await p.click(`${blk} .bt4-adv-x`); await p.waitForTimeout(500);
  ok(!(await setting(p, "bt4Adv")).items.length && !(await ls(p, "expenses")).some((e) => e.id === adv.ex), "⑦ deleted with its 収入");
  await p.screenshot({ path: (process.argv[2] || __dirname) + "/baito4-form.png", fullPage: true });
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})();
