// バイト その5 ①②③④⑤⑥: what is typed in
const { chromium } = require("playwright");
const { P, at, phone, seed, openShift, addShift } = require("./lib");
const { stepMoneyMonth } = require("../r17/moneymonth");
const { DATA, today, job } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((s) => s.id === id);
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today));
  // (no slip, no 有給, no 行かなかった, and the job without its 電話・住所・持ち物・通勤)
  const plain = { id: job.id, name: job.name, wage: 1000, fare: 0, night: true, cutoff: 0, payday: 25 };
  await seed(p, { ...DATA, settings: [{ id: "jobs", items: [plain], updatedAt: 1 }] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(800);
  const est = async () => Number(/見込み\s*([\d,]+)\s*円/.exec(await txt(p, "#jobSum"))[1].replace(/,/g, ""));
  const base = await est();
  // ① a 時給 for that shift alone, as it goes in from シフトを追加 (the form under the month taken out at the user's call, 2026-11-30, tools/REMOVED.md)
  await addShift(p, "2026-11-29", { start: "10:00", end: "14:00", rest: 0, wage: 1300 });
  let sh = (await ls(p, "shifts")).find((x) => x.date === "2026-11-29");
  ok(sh && sh.wage === 1300 && !(await p.$("#shiftWage")) && (await est()) === base + 5200, "① シフトを追加's 時給 (the form's gone): " + JSON.stringify(sh));
  // in the sheet: set and taken off
  await openShift(p, "n1");
  ok((await p.inputValue("#reShiftWage")) === "", "① n1 has none");
  await p.fill("#reShiftWage", "1100"); await p.locator("#recSave").click(); await p.waitForTimeout(600);
  ok((await ls(p, "shifts")).find((x) => x.id === "n1").wage === 1100, "① set in the sheet");
  await openShift(p, "n1");
  await p.fill("#reShiftWage", ""); await p.locator("#recSave").click(); await p.waitForTimeout(600);
  ok(!("wage" in (await ls(p, "shifts")).find((x) => x.id === "n1")), "① taken off");
  // ひとことでシフト: taken out (2026-11-18, the user's call); a shift's own 時給 is the form's, above
  ok(!(await p.$("#bt3QuickText")), "① (taken out) ひとことでシフト: gone");
  // ⑥ 行かなかった: its making in the shift's sheet (「この勤務に行かなかったとき」, 休んだ・代わってもらった・なくなった) taken
  // out at the user's call (2026-12-12, tools/REMOVED.md, baitonooff): none in n3's sheet. One made before (n3 休んだ, kept
  // as the sheet kept it): out of the pay (said in the month with もどす, putting it back, till it was taken out at the user's
  // call, 2026-12-19, tools/REMOVED.md, baitomapswapgone: not said, nothing to press, kept as it was)
  const before = await est();
  await openShift(p, "n3");
  ok(!(await p.$("#recForm [data-off]")) && !(await txt(p, "#recForm")).includes("この勤務に行かなかったとき"), "⑥ (taken out) none in the sheet");
  await p.keyboard.press("Escape"); await p.waitForTimeout(600);
  await p.evaluate((P) => {
    const sh = JSON.parse(localStorage.getItem(P + "shifts")), keep = sh.splice(sh.findIndex((x) => x.id === "n3"), 1)[0], st = JSON.parse(localStorage.getItem(P + "settings"));
    localStorage.setItem(P + "shifts", JSON.stringify(sh));
    st.push({ id: "bt5Off", items: [{ id: "f9", why: "absent", at: Date.now(), shift: keep }], updatedAt: Date.now() }); localStorage.setItem(P + "settings", JSON.stringify(st));
  }, P);
  await p.reload(); await p.waitForTimeout(900);
  ok(!(await ls(p, "shifts")).some((x) => x.id === "n3") && (await est()) === before - 5000, "⑥ one made before: out of the pay");
  ok(!/行かなかった勤務|11\/16 休んだ|もどす/.test(await txt(p, "#jobSum")) && !(await p.$("#jobSum .bt5-off-back")), "⑥ (taken out) not said in the month, no もどす");
  ok(!(await ls(p, "shifts")).some((x) => x.id === "n3") && (await setting(p, "bt5Off")).items.length === 1 && (await est()) === before - 5000, "⑥ kept as it was");
  // ② 有給を使った日を記録: taken out with its card at the user's call (2026-11-28, tools/REMOVED.md): nowhere to put one in
  ok(!(await p.$("#bt4Leave")) && !(await p.$(".bt5-leave-open")) && !(await txt(p, "#moneyJob")).includes("有給を使った日を記録") && !(await setting(p, "bt5Leave")) && (await est()) === before - 5000, "② 有給を使った日を記録: gone");
  // ③ October's slip, its 給料日 (11/25) gone by
  await stepMoneyMonth(p, -1);
  await p.click("#jobSum .bt5-slip-open"); await p.waitForTimeout(300);
  await p.fill('#jobSum [data-s="gross"]', "10000"); await p.fill('#jobSum [data-s="tax"]', "200"); await p.fill('#jobSum [data-s="ins"]', "60");
  await p.click("#jobSum .bt5-slip-form .btn"); await p.waitForTimeout(500);
  const slip = (await setting(p, "bt5Slip")).items["j1|2026-10"];
  ok(slip && slip.gross === 10000 && slip.tax === 200 && slip.ins === 60 && !("other" in slip), "③ kept: " + JSON.stringify(slip));
  ok(/手取り 9,740\s円/.test(await txt(p, "#jobSum")), "③ 手取り");
  // ④⑤ the job's 電話・住所・持ち物 (its 通勤 field: taken out at the user's call, 2026-12-19, 「80をお願い」, baitocommutegone)
  await p.click("#moneySettings"); await p.waitForTimeout(500);
  const f = '#jobForms [data-job="j1"]';
  ok(!(await p.$(`${f} [data-f="commute"]`)) && !(await p.$(`${f} [data-f="early"]`)), "⑤ (taken out, 2026-12-19) no 通勤, no 早めに着く");
  await p.fill(`${f} [data-f="tel"]`, "090-0000-1111"); await p.fill(`${f} [data-f="addr"]`, "駅前ビル 2F"); await p.fill(`${f} [data-f="bring"]`, "エプロン");
  await p.waitForTimeout(900);
  const j = (await setting(p, "jobs")).items[0];
  ok(j.tel === "090-0000-1111" && j.addr === "駅前ビル 2F" && j.bring === "エプロン" && !("commute" in j), "④⑤ saved: " + JSON.stringify(j));
  await p.fill(`${f} [data-f="addr"]`, ""); await p.waitForTimeout(900);
  ok(!("addr" in (await setting(p, "jobs")).items[0]), "④ emptied: none");
  await p.keyboard.press("Escape"); await p.waitForTimeout(500);
  const nx = await txt(p, "#bt3Next");
  ok(!nx.includes("に出ると間に合います") && nx.includes("持ち物：エプロン") && !(await p.$("#bt3Next a[href*='maps']")), "④⑤ next: " + nx);
  await p.screenshot({ path: (process.argv[2] || __dirname) + "/baito5-form.png", fullPage: true });
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})();
