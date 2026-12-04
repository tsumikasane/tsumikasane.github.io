// カレンダー その8 ①〜⑩ (on the hooked copy at 8814)
process.env.URL0 = process.env.URL0 || "http://localhost:8814/";
const { chromium } = require("playwright");
const { phone, seed, at, P } = require("./lib");
const { make, makeTT, today } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const nos = (s) => String(s || "").replace(/\s+/g, "");
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const ev = async (p, id) => (await ls(p, "events")).find((e) => e.id === id);
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id) || null;
const openDayOf = async (p, md) => { await p.evaluate((md) => [...document.querySelectorAll(".cal-day")].find((x) => x.getAttribute("aria-label").startsWith(md)).click(), md); await p.waitForTimeout(700); };
const openPlan = async (p, md, title) => { await openDayOf(p, md); await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await p.waitForTimeout(700); };
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await p.waitForTimeout(700); } };
async function open(data = make(), when = "10:30", day = today) { const p = await phone(b, at(when, day), { deviceScaleFactor: 1 }); await seed(p, data, "calendar"); await p.waitForTimeout(900); return p; }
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
let b;

(async () => {
  b = await chromium.launch();
  let p = await open();
  ok(!p.errs.length, "the page opens, no error", p.errs);

  // ③ the way back: taken out at the user's call (2026-12-04, tools/REMOVED.md), as its 移動時間, the way there, was
  // (2026-12-03): busy from its start to its end, the plan's 30 分 and 40 分 kept but not used; not in the day's list
  ok(JSON.stringify(await p.evaluate(() => window.__cal8.free("2026-11-16"))) === "[[540,600],[690,780],[840,1320]]", "③ free: from its start to its end (移動時間 and 帰りの移動時間 not used)", await p.evaluate(() => window.__cal8.free("2026-11-16")));
  await openDayOf(p, "11月16日");
  ok(nos(await txt(p, "#calDayList")).includes("10:00〜11:30ゼミ") && !(await txt(p, "#calDayList")).includes("帰り") && !(await txt(p, "#calDayList")).includes("ごろ着く"), "③ not said in the day's list", await txt(p, "#calDayList"));
  // ① a note for the day
  await p.fill("#cal8Note", "雨なら中止"); await p.press("#cal8Note", "Enter"); await p.waitForTimeout(500);
  ok((await setting(p, "calendar")).dayNotes?.["2026-11-16"] === "雨なら中止", "① the note kept", (await setting(p, "calendar")).dayNotes);
  await p.locator("#calDayList .row-btn", { hasText: "ゼミ" }).first().click(); await p.waitForTimeout(700);
  ok(!(await p.$("#edTravelBack")) && !(await p.$("#edTravelBackFoot")) && !(await txt(p, "#evEdit")).includes("帰りの移動時間") && !(await txt(p, "#evEdit")).includes("ごろ着きます"), "③ not in the form", await txt(p, "#evEdit"));
  ok((await ev(p, "e1")).travelBack === 40 && (await ev(p, "e1")).travel === 30, "③ the plan's 帰りの移動時間 (40 分) kept as it was", await ev(p, "e1"));
  await closeSheet(p);
  const c16 = await p.evaluate(() => { const c = [...document.querySelectorAll(".cal-day")].find((x) => x.getAttribute("aria-label").startsWith("11月16日")); return { cls: c.className, label: c.getAttribute("aria-label") }; });
  ok(c16.cls.includes("c8note") && c16.label.includes("メモ 雨なら中止"), "① its date marked in the month", c16);

  // ② 次の空き時間へ: taken out with その4's ずらす at the user's call (2026-11-30, tools/REMOVED.md)
  await openPlan(p, "11月17日", "打ち合わせ");
  ok(!(await p.$('[data-k="mv-free"]')) && !(await txt(p, "#evEdit")).includes("次の空き時間"), "② 次の空き時間: gone from the plan opened");
  let e3 = await ev(p, "e3");
  ok(e3.time === "10:00" && e3.endTime === "11:00", "② the plan where it was", e3);
  await closeSheet(p);

  // ④ a ひな形 put on a day (the message's 元に戻す: taken out at the user's call, 2026-12-02), and one kept from a day
  await openDayOf(p, "11月19日");
  await p.click("#cal8TplBtn"); await p.waitForTimeout(300);
  await p.click('#cal8TplBox [data-tpl="t1"]'); await p.waitForTimeout(700);
  let all = await ls(p, "events");
  const run = all.find((e) => e.title === "朝ラン" && e.date === "2026-11-19"), eng = all.find((e) => e.title === "英語" && e.date === "2026-11-19");
  ok(run && run.time === "06:30" && eng && eng.labelId === "l2" && eng.checks?.[0]?.text === "単語帳", "④ 平日's plans on 11/19", [run, eng]);
  ok(await noUndo(p), "④ said, with no 元に戻す");
  await closeSheet(p);
  await openDayOf(p, "11月17日");
  await p.click("#cal8TplBtn"); await p.waitForTimeout(300);
  await p.fill("#cal8TplName", "研究日"); await p.click('#cal8TplBox [data-k="tpl-save"]'); await p.waitForTimeout(500);
  const tpls = (await setting(p, "calendar")).dayTpls;
  ok(tpls.length === 2 && tpls[1].name === "研究日" && tpls[1].plans.map((x) => x.title).join() === "打ち合わせ,授業", "④ 11/17 kept as 研究日", tpls);
  await closeSheet(p);

  // ⑤ the label's hours against its 目安 (今週), in 予定's 予定の時間: taken out with it at the user's call (2026-12-02,
  // tools/REMOVED.md): none in 予定; the 目安 (勉強 10時間) kept as it was
  await p.click("#calFind"); await p.waitForTimeout(700);
  const found0 = nos(await txt(p, "#findList"));
  ok(!(await p.$(".cal-sum")) && !found0.includes("予定の時間") && !found0.includes("/10時間"), "⑤ (taken out) 予定の時間: no hours against the 目安 in 予定", found0);
  ok(JSON.stringify((await setting(p, "calendar")).labelGoals) === JSON.stringify({ l2: 10 }), "⑤ the 目安 kept as it was (勉強 10時間)", (await setting(p, "calendar")).labelGoals);
  // ⑨ what was found, changed at once (the message's 元に戻す: taken out, 2026-12-02; the two deleted put back, for ⑧)
  await p.fill("#findText", "ゼミ"); await p.waitForTimeout(400);
  ok((await txt(p, ".cal8-bulk")).includes("見つかった予定 2件"), "⑨ the two found", await txt(p, ".cal8-bulk"));
  await p.selectOption("#cal8BulkLabel", "l2"); await p.waitForTimeout(600);
  ok((await ev(p, "e1")).labelId === "l2" && (await ev(p, "e7")).labelId === "l2", "⑨ both given 勉強");
  ok(await noUndo(p), "⑨ said, with no 元に戻す");
  const kept9 = await keep(p);
  await p.click("#cal8BulkDel"); await p.waitForTimeout(200);
  ok(!!(await ev(p, "e1")), "⑨ not deleted on the first press");
  await p.click("#cal8BulkDel"); await p.waitForTimeout(600);
  ok(!(await ev(p, "e1")) && !(await ev(p, "e7")), "⑨ deleted on the second");
  ok(await noUndo(p), "⑨ deleted: said, with no 元に戻す");
  await putBack(p, kept9);
  ok(!!(await ev(p, "e1")) && !!(await ev(p, "e7")), "⑨ (put back as it was kept)");
  await closeSheet(p);

  // ⑧ the month printed (「この月を印刷・PDFにする」 in the month picker): taken out at the user's call (2026-12-02,
  // tools/REMOVED.md): no such button there, nothing printed (日数で探す, under it: taken out too, 2026-12-02; 今月に戻る, 2026-12-03)
  await p.evaluate(() => { window.__printed = null; window.print = () => { window.__printed = document.getElementById("cal8Print")?.innerText.replace(/\s+/g, " "); }; });
  await p.click("#calMonthBtn"); await p.waitForTimeout(800);
  const mp = await p.evaluate(() => { const v = document.getElementById("monthView"); return { btn: !!document.getElementById("cal8PrintBtn"), said: /この月を印刷|PDFにする/.test(v.innerText), today: !!document.getElementById("mpToday"), jump: !!v.querySelector(".cal6-jump"), printed: window.__printed, box: !!document.getElementById("cal8Print") }; });
  ok(!mp.btn && !mp.said && !mp.today && !mp.jump && mp.printed === null && !mp.box, "⑧ (taken out) この月を印刷・PDFにする: not in the month picker, nothing printed (日数で探す and 今月に戻る: taken out too)", mp);
  await closeSheet(p);

  // ⑦ the keyboard
  await p.keyboard.press("w"); await p.waitForTimeout(400);
  ok((await p.evaluate(() => window.__cal8.view())) === "week", "⑦ W: 週");
  await p.keyboard.press("m"); await p.waitForTimeout(400);
  await p.keyboard.press("ArrowRight"); await p.waitForTimeout(700);
  ok((await p.evaluate(() => window.__cal8.month())) === "2026-12", "⑦ →: the next month", await p.evaluate(() => window.__cal8.month()));
  await p.keyboard.press("t"); await p.waitForTimeout(500);
  ok((await p.evaluate(() => window.__cal8.month())) === "2026-11", "⑦ T: きょう");
  await p.keyboard.press("y"); await p.waitForTimeout(400);
  ok((await p.evaluate(() => window.__cal8.view())) === "month", "⑦ Y: nothing (年 taken out at the user's call (2026-11-24, tools/REMOVED.md))");
  await p.keyboard.press("n"); await p.waitForTimeout(800);
  ok(await p.isVisible("#planView"), "⑦ N: a new plan");

  // ⑩ the start at a press: いまから〜あしたの朝 (and その15's 次の空き) taken out, the user's call, 2026-11-23
  ok(!(await p.$("#planStarts [data-start]")) && !(await txt(p, "#planView")).includes("いまから"), "⑩ the start's buttons: gone (taken out)");
  await closeSheet(p);
  ok(!p.errs.length, "no error on the way", p.errs);

  // ⑥ the timetable as words
  p = await open(makeTT());
  await p.evaluate(() => { window.__shared = null; navigator.share = (d) => { window.__shared = d; return Promise.resolve(); }; });
  await p.evaluate(() => window.__cal8.tt()); await p.waitForTimeout(800);
  await p.click("#cal8TTShare"); await p.waitForTimeout(400);
  const shared = await p.evaluate(() => window.__shared);
  ok(shared && shared.title === "時間割" && shared.text.includes("月曜\n　1限 09:00〜10:30 線形代数（A101）") && shared.text.includes("水曜\n　3限 13:00〜14:30 英語") && shared.text.startsWith("時間割（10/1（木）〜2027/1/31（日））"), "⑥ the timetable as words", shared);
  ok(!p.errs.length, "no error in the timetable", p.errs);

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
