// カレンダー その5 ①〜⑩ (on the hooked copy at 8811)
process.env.URL0 = process.env.URL0 || "http://localhost:8811/";
const { chromium } = require("playwright");
const { phone, seed, at, P } = require("./lib");
const { make, today } = require("./data");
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
const setVal = (p, id, v) => p.evaluate(({ id, v }) => { const t = document.getElementById(id); t.value = v; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); }, { id, v });
async function open(data = make(), when = "10:00", day = today) { const p = await phone(b, at(when, day), { deviceScaleFactor: 1 }); await seed(p, data, "calendar"); await p.waitForTimeout(900); return p; }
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

  // ④ お休みする期間: taken out at the user's call (2026-12-14, tools/REMOVED.md): a rest set before (英会話 11/23〜12/6) kept
  // as it is, resting nothing — its turns and their 通知アラーム as any
  ok((await p.evaluate(() => window.__cal5.turns("2026-11-25"))).includes("英会話") && (await p.evaluate(() => window.__cal5.turns("2026-12-09"))).includes("英会話"), "④ (taken out) a turn in the rest set before: shown");
  let al = await p.evaluate(() => window.__cal5.alarms(Date.now()));
  ok(al.some((a) => a.tag === "e2:2026-11-18") && al.some((a) => a.tag === "e2:2026-11-25"), "④ (taken out) its 通知アラーム as any", al.map((a) => a.tag));

  // ③ the day's hours (「予定 ○件・合計 ○ 時間 ○ 分」: taken out at the user's call, 2026-12-12, tools/REMOVED.md), ② a run's day
  await openDayOf(p, "11月16日");
  ok(!(await p.$("#cal4Day .cal5-hours")) && !/合計/.test((await txt(p, "#cal4Day")) || ""), "③ the day's plans and hours: gone", await txt(p, "#cal4Day"));
  await closeSheet(p);
  await openDayOf(p, "11月21日");
  ok((await txt(p, "#calDayList")).includes("2日目（全4日）"), "② which day of the run", await txt(p, "#calDayList"));
  await closeSheet(p);

  // ⑨ 今年 何回目 (「同じ名前の予定は、今年 ○回目です」 over the plan opened: taken out at the user's call, 2026-12-17, calnoyearnth)
  await openPlan(p, "11月21日", "美容院");
  ok(await p.evaluate(() => !document.querySelector(".cal5-nth") && !document.querySelector(".cal4-plan") && !/今年 \d+回目/.test(document.body.innerText)), "⑨ the turn this year: gone (2026-12-17)");
  ok(await p.evaluate(() => !document.querySelector(".cal5-pause")), "④ no お休み (taken out 2026-12-14)");
  await closeSheet(p);
  // ④ in the plan opened (お休みする期間, お休みにする・お休みをやめる and its words): taken out at the user's call (2026-12-14,
  // tools/REMOVED.md); the rest set before kept on the plan as it was
  await openPlan(p, "11月18日", "英会話");
  ok(await p.evaluate(() => !document.querySelector(".cal5-pause, #cal5PauseFrom, [data-k^='pause-']") && !/お休みする期間|お休みにする|の回はお休みです/.test(document.getElementById("daySheet").innerText)), "④ (taken out) none of it in the plan opened");
  ok((await ev(p, "e2")).pauseFrom === "2026-11-23" && (await ev(p, "e2")).pauseTo === "2026-12-06", "④ (taken out) the rest set before kept on the plan as it was");
  await closeSheet(p);

  // ⑤ the year's birthdays and anniversaries, under 年's months: taken out with 年 (その2 ⑦) at the user's call
  // (2026-11-24, tools/REMOVED.md)
  ok(!(await p.$('#calViews button[data-view="year"]')) && !(await p.$(".cal5-anniv")) && !(await p.$("#calYear")), "⑤ gone, with 年");

  // ⑥ 来週の予定のお知らせ
  ok(!al.some((a) => a.tag.startsWith("cal-week:")), "⑥ off at first");
  await p.click("#calSettings"); await p.waitForTimeout(700);
  await p.click("#cal5WeekOn"); await p.waitForTimeout(500);
  ok((await setting(p, "calendar"))?.week5?.on === true, "⑥ turned on", (await setting(p, "calendar"))?.week5);
  al = await p.evaluate(() => window.__cal5.alarms(Date.now()));
  const wk = al.find((a) => a.tag === "cal-week:2026-11-16");
  ok(wk && wk.title === "来週の予定 7件" && new Date(wk.at).toISOString() === "2026-11-15T11:00:00.000Z" && wk.body.includes("11/16（月） ゼミ・ゼミ・面接") && wk.body.includes("11/20（金）"), "⑥ on Sunday 20:00, the seven days after", wk);
  await closeSheet(p);

  // ① the length at a press
  await p.click("#calAdd"); await p.waitForTimeout(700);
  await p.fill("#planTitle", "勉強会");
  await setVal(p, "planTime", "10:00"); await p.waitForTimeout(200);
  // (① 長さのボタン, 30分〜3時間, taken out: the user's call, 2026-11-23)
  ok(!(await p.$("#planLens")) && !(await p.$("#edLens")) && !(await p.$('[data-len="90"]')), "① the lengths' buttons: gone (taken out)");
  await closeSheet(p);
  if (await p.evaluate(() => document.getElementById("daySheet").open)) await closeSheet(p);

  // 予定: ⑩ and ⑧ (⑦ 空き時間を探す: taken out at the user's call, 2026-12-02, tools/REMOVED.md)
  p = await open();
  await p.click("#calFind"); await p.waitForTimeout(700);
  ok((await txt(p, ".cal5-dup")).includes("「ゼミ」"), "⑩ the same plan twice said", await txt(p, ".cal5-dup"));
  const kept10 = await keep(p);
  await p.click('.cal5-dup [data-k="dup"]'); await p.waitForTimeout(600);
  ok(!(await ev(p, "e8")) && !!(await ev(p, "e7")), "⑩ made one, the first kept");
  ok(await noUndo(p), "⑩ said, with no 元に戻す");
  await putBack(p, kept10);
  ok(!!(await ev(p, "e8")), "⑩ (put back as it was kept)");
  // ⑦ (taken out)
  ok(!(await p.$('.cal5-free, [data-k^="free-"]')) && !(await txt(p, "#findView")).includes("空き時間を探す"), "⑦ (taken out) 空き時間を探す: gone");
  // ⑧ (putting one in by name, its field and 追加, and the words under them: taken out at the user's call, 2026-12-02,
  // tools/REMOVED.md): the plan with no day listed, with nothing to put one in
  ok((await txt(p, ".cal5-some")).includes("温泉旅行"), "⑧ the plan with no day");
  ok(!(await p.$("#cal5SomeText")) && !(await p.$(".cal5-some-add")) && !(await txt(p, "#findView")).includes("メモしておけます"), "⑧ no field, 追加 or words to put one in (taken out)");
  await p.locator(".cal5-some-go", { hasText: "日を決める" }).first().click(); await p.waitForTimeout(800);
  ok((await p.inputValue("#planTitle")) === "温泉旅行" && (await p.inputValue("#planDate")) === today, "⑧ 日を決める: a new plan of that name");
  await p.click("#planSave"); await p.waitForTimeout(900);
  ok((await ls(p, "events")).some((e) => e.title === "温泉旅行") && !(await setting(p, "calendar")).someday.length, "⑧ added, and gone from the list", (await setting(p, "calendar")).someday);

  ok(!p.errs.length, "no error on the way", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
