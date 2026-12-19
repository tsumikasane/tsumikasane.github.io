// カレンダー その10 ①〜⑩ (on the hooked copy at 8816)
process.env.URL0 = process.env.URL0 || "http://localhost:8816/";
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
const turns = (p, d) => p.evaluate((d) => window.__cal10.turns(d), d);
async function open(data = make(), when = "10:30", day = today) { const p = await phone(b, at(when, day), { deviceScaleFactor: 1 }); await seed(p, data, "calendar"); await p.waitForTimeout(900); return p; }
let b;

(async () => {
  b = await chromium.launch();
  let p = await open();
  ok(!p.errs.length, "the page opens, no error", p.errs);

  // ① the 2nd and 4th Mondays
  ok((await turns(p, "2026-11-09")).includes("サークル") && (await turns(p, "2026-11-23")).includes("サークル") && !(await turns(p, "2026-11-16")).includes("サークル") && (await turns(p, "2026-12-14")).includes("サークル") && (await turns(p, "2026-12-28")).includes("サークル"), "① 11/9, 11/23, 12/14, 12/28");
  ok((await p.evaluate(() => window.__cal10.ics("e1"))).includes("RRULE:FREQ=MONTHLY;BYDAY=2MO,4MO"), "① .ics: BYDAY=2MO,4MO");
  await openDayOf(p, "11月23日");
  ok((await txt(p, "#calDayList")).includes("毎月第2・第4月曜"), "① said in the day's list", await txt(p, "#calDayList"));
  await p.locator("#calDayList .row-btn", { hasText: "サークル" }).first().click(); await p.waitForTimeout(700);
  ok(await p.isHidden("#edNths"), "① none for this turn alone");
  await p.click('#edScope [data-scope="all"]'); await p.waitForTimeout(300);
  const picked = await p.evaluate(() => [...document.querySelectorAll("#edNths input")].map((x) => (x.checked ? "x" : "-") + (x.disabled ? "d" : "")).join(" "));
  ok(await p.isVisible("#edNths") && picked === "- xd - x -", "① すべての回: 第2 (its own) and 第4", picked);
  // (毎月第2・第4月曜日 with no （） since the user's call, 2026-12-19; 毎月（第2・第4月曜日） till then)
  ok((await p.evaluate(() => document.getElementById("edRepeat").selectedOptions[0].textContent)) === "毎月第2・第4月曜日", "① the menu says so");
  await closeSheet(p);
  // a new one on the 1st and 3rd Mondays
  await p.click("#calAdd"); await p.waitForTimeout(700);
  await p.fill("#planTitle", "読書会");
  await setVal(p, "planDate", "2026-11-02"); await p.waitForTimeout(150);
  await p.selectOption("#planRepeat", "monthlyNth"); await p.waitForTimeout(200);
  await p.click('#planNths label[data-n="3"]'); await p.waitForTimeout(150);
  await p.click("#planSave"); await p.waitForTimeout(700);
  const club = (await ls(p, "events")).find((e) => e.title === "読書会");
  ok(club && club.repeat === "monthlyNth" && JSON.stringify(club.nths) === "[1,3]", "① saved: 第1・第3", club);
  ok((await turns(p, "2026-11-16")).includes("読書会") && (await turns(p, "2026-12-07")).includes("読書会") && !(await turns(p, "2026-11-09")).includes("読書会"), "① its turns");
  await closeSheet(p);

  // ② a turn's note
  await openDayOf(p, "11月18日");
  ok((await txt(p, "#calDayList")).includes("この回：テーマは自己紹介"), "② the turn's note in the list");
  await closeSheet(p);
  await openPlan(p, "11月25日", "英会話");
  await p.fill("#cal10TurnNote", "発表の練習"); await p.press("#cal10TurnNote", "Enter"); await p.waitForTimeout(500);
  ok((await ev(p, "e2")).turnNotes?.["2026-11-25"] === "発表の練習" && (await ev(p, "e2")).turnNotes?.["2026-11-18"] === "テーマは自己紹介", "② kept for that turn", (await ev(p, "e2")).turnNotes);
  await closeSheet(p);

  // ③ a year ago
  await openDayOf(p, "11月16日");
  ok(nos(await txt(p, ".cal10-ago")) === "1年前のきょう合宿", "③ a year ago", await txt(p, ".cal10-ago"));
  await p.click(".cal10-ago"); await p.waitForTimeout(500);
  ok((await txt(p, "#sheetTitle")).includes("11月16日") && (await txt(p, "#calDayList")).includes("合宿"), "③ that day at a press", await txt(p, "#sheetTitle"));
  await closeSheet(p);

  // ⑩ 支度の時間: taken out at the user's call, 2026-12-07, tools/REMOVED.md (calnofields) — 面接's 支度 (30 分, kept as it was)
  // not used: free up to its start (14:00), nothing of 支度 in the day's list nor in the form, no そろそろ支度. (⑨ by train:
  // 移動手段 taken out at the user's call, 2026-12-03, tools/REMOVED.md; the plan's 電車 kept. Its 移動時間 (30 分) too, 2026-12-03)
  ok(JSON.stringify(await p.evaluate(() => window.__cal10.free("2026-11-17"))) === "[[540,840],[900,1320]]", "⑩ (taken out) free: up to its start (14:00), its 支度 and 移動時間 not used", await p.evaluate(() => window.__cal10.free("2026-11-17")));
  await openDayOf(p, "11月17日");
  const row = nos(await txt(p, "#calDayList"));
  ok(row.includes("面接") && !/移動|出発|電車|支度/.test(row), "⑩ (taken out) in the day's list: no 支度 (⑨ 電車で and 移動 30 分・13:30 出発: taken out, 2026-12-03)", row);
  await p.locator("#calDayList .row-btn", { hasText: "面接" }).first().click(); await p.waitForTimeout(700);
  ok(!(await p.$("#edBy, #edPrep, #edPrepFoot")) && !(await txt(p, "#evEdit")).includes("支度"), "⑩ (taken out) in the form: no 支度の時間 (⑨ 移動手段: taken out 2026-12-03)", await txt(p, "#evEdit"));
  await closeSheet(p);
  ok((await ev(p, "e6")).prep === 30 && (await ev(p, "e6")).by === "電車", "⑩ (taken out) its 支度 (30 分) kept as it was", await ev(p, "e6"));
  const al = await p.evaluate(() => window.__cal10.alarms(Date.now()));
  ok(al.some((a) => a.tag === "e6:2026-11-17") && !al.some((a) => /^cal-prep:/.test(a.tag) || /支度/.test(a.title)), "⑩ (taken out) no そろそろ支度 (its 通知 as before)", al.map((a) => a.tag));
  // (⑨ 出発のお知らせ, which said 電車で: taken out at the user's call, 2026-11-30, tools/REMOVED.md; そろそろ支度 without it)
  ok(!al.some((a) => /^cal-(leave|soon):/.test(a.tag) || /そろそろ出発|まもなく出発/.test(a.title)), "⑨ no 出発のお知らせ (taken out)", al.map((a) => a.tag));

  // ④ countdowns: at the calendar's foot (at 週's right), the nearest; pressed, the two, nearest first (on their own page since
  // the user's call, 2026-12-03, back to the calendar with 戻る). In 予定, their list and ⑧ the days with nothing (with
  // 空き時間を探す): taken out at the user's call (2026-12-02, tools/REMOVED.md)
  const cdb = await p.evaluate(() => document.getElementById("calCd")?.textContent || "");
  ok(cdb === "旅行あと17日", "④ at the foot: 旅行 あと17日", cdb);
  await p.evaluate(() => document.getElementById("calCd").click()); await p.waitForTimeout(800);
  const cd = await p.evaluate(() => [...document.querySelectorAll("#cdPage [data-cd]")].map((x) => x.textContent.replace(/\s+/g, "")));
  ok(cd.length === 2 && cd[0].startsWith("旅行") && cd[0].endsWith("あと17日") && cd[1].startsWith("誕生日") && cd[1].endsWith("あと57日"), "④ pressed: the countdowns' page, nearest first", cd);
  await p.click("#backBtn"); await p.waitForTimeout(800);
  await p.click("#calFind"); await p.waitForTimeout(700);
  ok(!(await p.$('.cal10-count, .cal5-free, [data-k="free--1"]')) && !/カウントダウン|予定のない日|空き時間を探す/.test(await txt(p, "#findView")), "④⑧ (taken out) in 予定: no countdowns' list, no 予定のない日");
  await closeSheet(p);

  // ⑥ a start time used often
  await p.click("#calAdd"); await p.waitForTimeout(700);
  ok(await p.isVisible('#planStarts [data-time="10:00"]'), "⑥ よく使う 10:00");
  await p.click('#planStarts [data-time="10:00"]'); await p.waitForTimeout(200);
  ok((await p.inputValue("#planTime")) === "10:00", "⑥ put in", await p.inputValue("#planTime"));
  await closeSheet(p);

  // ⑤ the notifications to come (their list in the gear taken out, 2026-12-10), ⑦ one's own stamps, in the gear
  await p.click("#calSettings"); await p.waitForTimeout(800);
  const up = await p.evaluate(() => window.__cal10.alarms(Date.now()).map((a) => `${a.title} ${a.body || ""}`).join(" / ")), listed = await p.evaluate(() => !!document.getElementById("cal10Up") || /これから届く予定のお知らせ/.test(document.getElementById("daySheet").innerText));
  ok(!listed && up.includes("面接") && !up.includes("そろそろ支度") && !up.includes("そろそろ出発"), "⑤ not listed in the gear (taken out, 2026-12-10), 面接's still made (そろそろ出発 taken out, 2026-11-30; そろそろ支度, 2026-12-07)", up && up.slice(0, 300));
  await p.click('.cal10-palette [data-s="🎓"]'); await p.waitForTimeout(300);
  ok(!(await setting(p, "calendar")).stampSet, "⑦ not an eleventh");
  const pal = await p.evaluate(() => [...document.querySelectorAll(".cal10-palette [data-s]")].map((x) => { const h = x.querySelector("svg.lc use")?.getAttribute("href"); return { s: x.dataset.s, icon: !!(h && document.querySelector("symbol" + h)), label: x.getAttribute("aria-label") }; }));
  const odd = pal.filter((x) => !x.icon || /\p{Extended_Pictographic}/u.test(x.label));
  ok(pal.length === 42 && !odd.length && new Set(pal.map((x) => x.label)).size === 42, "⑦ each of the 42 a Lucide icon from the sprite, named in words", odd.length ? odd : pal.length);
  await p.click('.cal10-palette [data-s="⭐"]'); await p.waitForTimeout(300);
  await p.click('.cal10-palette [data-s="🎓"]'); await p.waitForTimeout(300);
  const ss = (await setting(p, "calendar")).stampSet;
  ok(ss && ss.length === 10 && ss.includes("🎓") && !ss.includes("⭐"), "⑦ ⭐ out, 🎓 in", ss);
  await closeSheet(p);
  await openDayOf(p, "11月19日");
  ok(await p.isVisible('#cal4Day [data-stamp="🎓"]') && !(await p.isVisible('#cal4Day [data-stamp="⭐"]')), "⑦ in the day's sheet");
  await closeSheet(p);

  ok(!p.errs.length, "no error on the way", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
