// バイト その16 ①②③④⑤⑨⑩: what is pressed and typed
process.env.URL0 = process.env.URL0 || "http://localhost:8877/";
const { chromium } = require("playwright");
const { P, at, phone, seed, addShift } = require("./lib");
const { DATA, today } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((s) => s.id === id);
const job = async (p, id) => (await setting(p, "jobs")).items.find((j) => j.id === id);
const tags = (p) => p.evaluate(() => window.__bt16.alarms(Date.now()).map((a) => a.tag));
const shown = (p, id) => p.evaluate((id) => getComputedStyle(document.getElementById(id)).display !== "none" && !document.getElementById(id).hidden, id);
// the message's 元に戻す, taken out at the user's call (2026-12-02, tools/REMOVED.md): the message shows, alone
const noUndo = (p) => p.evaluate(() => !!document.querySelector("#status.show, #sheetStatus.show") && ![...document.querySelectorAll("#status button, #sheetStatus button")].some((b) => b.textContent.includes("元に戻す")));
// what's kept, all of it (keep), put back as it was the way another tab of the app saving would (putBack: its storage
// listener takes the records up, the page left as it is): what these steps took back with 元に戻す, for the ones after
const keep = (p) => p.evaluate(() => JSON.stringify(Object.entries(localStorage)));
async function putBack(p, kept) {
  const q = await p.context().newPage();
  await q.goto(new URL("__blank__", p.url()).href); // (the same site, not the app)
  await q.evaluate((kept) => { const was = new Map(JSON.parse(kept)); for (const k of Object.keys(localStorage)) if (!was.has(k)) localStorage.removeItem(k); for (const [k, v] of was) if (localStorage.getItem(k) !== v) localStorage.setItem(k, v); }, kept);
  await q.close(); await p.waitForTimeout(600);
}
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today));
  await seed(p, DATA, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(900);
  // ② まだ仮のシフト's card, its 確定にする and まとめて確定: taken out at the user's call, 2026-12-19 (「78をお願い」,
  // tools/REMOVED.md, baitopassgone). The 2 仮 made 確定 from 給料の見込み's ぜんぶ確定にする (その6 ⑧, kept), said with no 元に戻す
  // (taken out 2026-12-02); put back as it was kept, 仮 again
  const kept2 = await keep(p);
  ok(!(await p.$("#bt16Tent")) && (await txt(p, "#jobSum .bt6-tent")).includes("仮のシフト 2 回をふくみます"), "② no まだ仮のシフト card; 給料の見込み's 仮のシフト 2 回 kept: " + (await txt(p, "#jobSum .bt6-tent")));
  await p.click("#jobSum .bt6-tent .link-btn"); await p.waitForTimeout(400);
  ok(!(await ls(p, "shifts")).some((x) => x.tentative) && !(await tags(p)).some((t) => t.startsWith("bt16-tent")), "② all 確定 from ぜんぶ確定にする (no お知らせ: taken out 2026-12-12)");
  ok(await noUndo(p), "② said, with no 元に戻す");
  await putBack(p, kept2);
  ok((await ls(p, "shifts")).filter((x) => x.tentative).length === 2, "② (put back as it was kept: 仮 again)");
  // ④ 出した; 取り消す (the 締め切り's お知らせ, その2 ⑨: taken out at the user's call, 2026-12-12: none either way)
  await p.click("#bt16AskBtn"); await p.waitForTimeout(400);
  ok((await setting(p, "bt16")).asked["2026-12"] === "2026-11-20" && !(await tags(p)).includes("bt2-ask:2026-11-25") && (await txt(p, "#bt16Asked")) === "12月のシフト希望：出しました（11/20） 取り消す", "④ given: " + (await txt(p, "#bt16Asked")));
  await p.click("#bt16AskBtn"); await p.waitForTimeout(400);
  ok(!("2026-12" in (await setting(p, "bt16")).asked) && !(await tags(p)).some((t) => t.startsWith("bt2-ask")) && (await txt(p, "#bt16Asked")) === "12月のシフト希望：まだ出していません（締め切り 11月25日（水）） 出した", "④ taken back (no お知らせ: taken out 2026-12-12): " + (await txt(p, "#bt16Asked")));
  // ① ページに出すカード taken out at the user's call (2026-12-12, tools/REMOVED.md): no way from the page's foot to the cards, none
  // in the settings; what was put away (これから届くお知らせ) stays saved
  ok(!(await p.$("#bt16CardsLink")) && !(await p.$("#bt16CardsBox")) && JSON.stringify((await setting(p, "bt16")).hide) === JSON.stringify(["bt10AlarmsCard"]), "① no カードを選ぶ; kept: " + JSON.stringify((await setting(p, "bt16")).hide));
  await p.click("#moneySettings"); await p.waitForTimeout(600);
  // ⑤ 早めに着く (its field: taken out with the job's 通勤 at the user's call, 2026-12-19, 「80をお願い」, baitocommutegone:
  // none to type in) and ③ 定期券の期限's field (taken out at the user's call, 2026-12-19, baitopassgone): the job saved again
  // (its 電話 typed), カフェ's 10 分前, 通勤 30 and 11/23 kept as saved; ⑨ 最低賃金 taken out 2026-11-25: its 1,100 円 stays saved
  ok(!(await p.$('#jobForms [data-f="pass"]')) && !(await p.$('#jobForms [data-f="early"]')) && !(await p.$('#jobForms [data-f="commute"]')), "③⑤ no 定期券の期限, 早めに着く or 通勤 field (taken out 2026-12-19)");
  await p.fill('#jobForms [data-job="j1"] [data-f="tel"]', "03-0000-0000"); await p.waitForTimeout(900);
  const j1 = await job(p, "j1");
  ok(j1.tel === "03-0000-0000" && j1.early === 10 && j1.commute === 30 && j1.pass === "2026-11-23" && (await setting(p, "bt16")).minWage === 1100, "③⑤ saved again; 10 分前, 通勤 30 and ③'s 11/23 kept (⑨'s 1,100 円 too): " + JSON.stringify(j1));
  await p.keyboard.press("Escape"); await p.waitForTimeout(500);
  ok((await shown(p, "bt6Cal")) && !(await p.$("#bt10AlarmsCard")), "① on the page: every card (no カードを選ぶ, 2026-12-12; これから届くお知らせ itself taken out, 2026-12-19, baitoalarmsgone)");
  ok(!(await txt(p, "#bt3Next")).includes("に出ると間に合います"), "⑤ no 「16:30 に出ると間に合います」 (taken out 2026-12-19): " + (await txt(p, "#bt3Next")));
  ok(!(await p.$("#bt16Pass")) && !(await tags(p)).some((t) => t.startsWith("bt16-pass")), "③ no card (taken out 2026-12-19), no お知らせ (taken out 2026-12-12): " + JSON.stringify(await tags(p)));
  ok(!(await p.$("#bt16Min")), "⑨ 最低賃金: gone");
  // ⑩ 9:00〜1:00 (16 時間): said as it goes in, from シフトを追加 (the form under the month taken out at the user's call, 2026-11-30, tools/REMOVED.md; on its row too, till the month's
  // list was taken out, 2026-11-26). 勤務カレンダー on the page for its day (put away and back here till ① was taken out, 2026-12-12)
  await p.clock.setFixedTime(at("12:01", today));
  await addShift(p, "2026-11-28", { job: "j1", start: "09:00", end: "01:00", rest: 0 });
  ok((await txt(p, "#status")).includes("09:00〜01:00は 16 時間の勤務です（次の日の 01:00 まで）。時刻をたしかめてください"), "⑩ said: " + (await txt(p, "#status")));
  const nw = (await ls(p, "shifts")).find((x) => x.date === "2026-11-28");
  ok(nw && nw.start === "09:00" && nw.end === "01:00", "⑩ it went in: " + JSON.stringify(nw));
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})();
