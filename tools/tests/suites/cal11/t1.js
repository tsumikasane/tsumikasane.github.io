// カレンダー その11 ①〜⑩ (on the hooked copy at 8817)
process.env.URL0 = process.env.URL0 || "http://localhost:8817/";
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
const turns = (p, d) => p.evaluate((d) => window.__cal11.turns(d), d);
async function open(data = make(), when = "10:30", day = today) { const p = await phone(b, at(when, day), { deviceScaleFactor: 1 }); await seed(p, data, "calendar"); await p.waitForTimeout(900); return p; }
// the message's 元に戻す, taken out at the user's call (2026-12-02, tools/REMOVED.md): the message shows, alone
const noUndo = (p) => p.evaluate(() => !!document.querySelector("#status.show, #sheetStatus.show") && ![...document.querySelectorAll("#status button, #sheetStatus button")].some((b) => b.textContent.includes("元に戻す")));
let b;

(async () => {
  b = await chromium.launch();
  let p = await open();
  ok(!p.errs.length, "the page opens, no error", p.errs);

  // ① a week as a ひな形 (and その8's panel with no "null" in it)
  await openDayOf(p, "11月16日");
  await p.click("#cal8TplBtn"); await p.waitForTimeout(300);
  const box = await txt(p, "#cal8TplBox");
  ok(!box.includes("null") && (await txt(p, ".cal11-week-head")) === "1週間のひな形（11/15〜11/21の週）", "① under the day's, the week's", box.slice(0, 200));
  await p.fill("#cal11WeekName", "いつもの週");
  await p.click('[data-k="wtpl-save"]'); await p.waitForTimeout(500);
  const wt = (await setting(p, "calendar")).weekTpls;
  ok(wt && wt.length === 1 && wt[0].name === "いつもの週" && wt[0].plans.map((x) => x.at + x.title).join(",") === "1ゼミ準備,3ジム,4オンライン面談,5飲み会,6歯医者", "① saved, not the repeating ones", wt);
  ok(wt[0].plans.find((x) => x.title === "飲み会")?.meet === "17:30" && wt[0].plans.find((x) => x.title === "歯医者")?.say === "保険証を持っていく", "① with its meet (kept as it was, though ⑩ 集合 is taken out, 2026-12-03) and ② ひとこと kept");
  await closeSheet(p);
  await openDayOf(p, "11月25日");
  await p.click("#cal8TplBtn"); await p.waitForTimeout(300);
  ok((await txt(p, "#cal8TplBox")).includes("予定 5件・月・水・木・金・土"), "① its weekdays", await txt(p, "#cal8TplBox"));
  await p.click("[data-wtpl]"); await p.waitForTimeout(700);
  ok((await turns(p, "2026-11-23")).includes("ゼミ準備") && (await turns(p, "2026-11-25")).includes("ジム") && (await turns(p, "2026-11-27")).includes("飲み会") && (await turns(p, "2026-11-28")).includes("歯医者"), "① put on the week of 11/22");
  ok(await noUndo(p), "① said, with no 元に戻す"); // (the message's 元に戻す: taken out at the user's call, 2026-12-02)
  await closeSheet(p);

  // ② a word in the alarm (the leave's: 出発のお知らせ taken out at the user's call, 2026-11-30; ⑩ the meeting in it: taken
  // out with 集合 at the user's call, 2026-12-03 — 飲み会's meet kept in it, not read: all from its start)
  let al = await p.evaluate(() => window.__cal11.alarms(Date.now()));
  const dent = al.find((a) => a.tag === "e7:2026-11-21"), drink = al.find((a) => a.tag === "e5:2026-11-20");
  ok(dent && dent.body.split("\n").includes("保険証を持っていく"), "② the word in 歯医者's", dent);
  ok(drink && drink.body.split("\n")[1] === "渋谷" && !/集合|ハチ公前/.test(drink.body), "⑩ (taken out) no 集合 in 飲み会's: its place next", drink);
  ok(!al.some((a) => /^cal-leave:/.test(a.tag)), "⑩ no そろそろ出発 (出発のお知らせ taken out)", al.map((a) => a.tag));
  // (its 移動時間 taken out at the user's call too, 2026-12-03, tools/REMOVED.md: the plan's 30 分 kept, not used)
  ok(JSON.stringify(await p.evaluate(() => window.__cal11.free("2026-11-20"))) === "[[630,1080],[1260,1320]]", "⑩ (taken out) free (after 数学) up to 18:00, its start (移動時間 not used)", await p.evaluate(() => window.__cal11.free("2026-11-20")));
  const sent = await p.evaluate(() => window.__cal11.text("e5", "2026-11-20"));
  ok(!/集合|ハチ公前/.test(sent) && sent.includes("場所：渋谷"), "⑩ (taken out) not in the plan's text to send", sent);

  // ⑩ (taken out, 2026-12-03) the day's list and the form: no 集合, and no time to leave (移動時間 taken out, 2026-12-03)
  await openDayOf(p, "11月20日");
  const row = nos(await txt(p, "#calDayList"));
  ok(!/集合|ハチ公前/.test(row) && !row.includes("移動") && !row.includes("出発"), "⑩ (taken out) not in the day's list, nor 移動 30 分・17:30 出発", row);
  await p.locator("#calDayList .row-btn", { hasText: "飲み会" }).first().click(); await p.waitForTimeout(700);
  ok(!(await p.$("#edMeet, #edMeetPlace, #edMeetFoot, #edTravel, #edTravelFoot")), "⑩ (taken out) not in the form: no 集合, no 移動時間 nor 17:30 に出発");
  await closeSheet(p);

  // ⑧ a phone: taken out at the user's call, 2026-12-04 (tools/REMOVED.md): no 電話をかける at the top, no phone number
  // in the form, the plan's tel kept as it was (⑦ オンライン taken out: the user's call, 2026-11-23; its online kept on the
  // plan does nothing)
  await openDayOf(p, "11月19日");
  ok(!(await p.evaluate(() => [...document.querySelectorAll("#calDayList .cal-more")].some((x) => x.textContent.includes("オンライン")))), "⑦ no オンライン under its name (taken out)");
  await p.locator("#calDayList .row-btn", { hasText: "オンライン面談" }).first().click(); await p.waitForTimeout(700);
  const quick = await p.evaluate(() => [...document.querySelectorAll('#daySheet .cal11-quick, #daySheet [data-k="join"], #daySheet [data-k="tel"], #daySheet a[href^="tel:"]')].map((x) => x.outerHTML.slice(0, 80)));
  ok(!quick.length && !(await txt(p, "#daySheet")).includes("電話をかける"), "⑧ (taken out) no 電話をかける at the top (⑦ 参加する taken out)", quick);
  ok(!(await p.$("#edOnline")) && !(await p.$("#edTel")) && await p.isHidden("#edSayRow"), "⑧ (taken out) no phone number in the form, no オンライン (no alarm: no word)");
  ok((await ev(p, "e6"))?.tel === "03-1234-5678", "⑧ (taken out) the plan's tel kept as it was", await ev(p, "e6"));
  await closeSheet(p);

  // ③ the class put in 勉強
  await openPlan(p, "11月13日", "数学");
  ok(nos(await txt(p, ".cal11-study p")) === "11/13の回を勉強の記録に入れる（1時間30分）", "③ offered", await txt(p, ".cal11-study"));
  ok((await p.inputValue("#cal11StudySub")) === "s1", "③ its own 科目 picked");
  await p.click('[data-k="study-go"]'); await p.waitForTimeout(700);
  let st = await ls(p, "study");
  ok(st.length === 1 && st[0].date === "2026-11-13" && st[0].minutes === 90 && st[0].subjectId === "s1" && st[0].note === "数学", "③ in 勉強", st);
  ok((await ev(p, "e4")).studyMade?.["2026-11-13"] === st[0].id && nos(await txt(p, ".cal11-study p")).includes("勉強に記録しました（数学・1時間30分）"), "③ said so", await txt(p, ".cal11-study"));
  await p.click('[data-k="study-undo"]'); await p.waitForTimeout(700);
  st = await ls(p, "study");
  ok(!st.length && !(await ev(p, "e4")).studyMade, "③ 取り消す", [st, (await ev(p, "e4")).studyMade]);
  await closeSheet(p);
  await openPlan(p, "11月16日", "ゼミ準備");
  ok(!(await p.isVisible(".cal11-study")), "③ none for a plan not of study, nor to come");
  await closeSheet(p);

  // ④⑥ a new plan (⑤ 夜中の時刻: taken out at the user's call, 2026-12-09, tools/REMOVED.md)
  await p.click("#calAdd"); await p.waitForTimeout(700);
  await p.fill("#planTitle", "歯医者");
  await setVal(p, "planDate", "2026-11-21"); await p.waitForTimeout(200);
  // (⑥ the same plan said under the name, 「…には、もう「…」（…）があります」: taken out at the user's call, 2026-12-16)
  ok(!(await p.$("#planDup")) && !/には、もう「歯医者」/.test(await txt(p, "#planForm")), "⑥ (taken out) nothing said for the same plan", await txt(p, "#planForm"));
  await p.fill("#planTitle", "掃除"); await p.waitForTimeout(150);
  // ⑤ (taken out, 2026-12-09) at 2:00: nothing under the time (no 夜中の 2時の予定です。 nor 午後の 14:00 にする), the time as
  // put in; 14:00 then put in by hand (saved with ② below)
  await setVal(p, "planTime", "02:00"); await p.waitForTimeout(200);
  ok(!(await p.$('#planNight, .cal11-night, [data-k="night-pm"]')) && !/夜中の|午後の\s*\d/.test(await txt(p, "#daySheet")) && (await p.inputValue("#planTime")) === "02:00" && (await p.inputValue("#planEndTime")) === "03:00", "⑤ (taken out) nothing under 2:00, as put in", [await p.inputValue("#planTime"), await p.inputValue("#planEndTime")]);
  await setVal(p, "planTime", "14:00"); await p.waitForTimeout(200);
  ok((await p.inputValue("#planTime")) === "14:00" && (await p.inputValue("#planEndTime")) === "15:00", "14:00 put in, the end with it", [await p.inputValue("#planTime"), await p.inputValue("#planEndTime")]);
  ok(await p.isHidden("#planUntilQuick"), "④ none while it does not repeat");
  await p.selectOption("#planRepeat", "weekly"); await p.waitForTimeout(300);
  const chips = await p.evaluate(() => [...document.querySelectorAll("#planUntilQuick [data-until]")].map((x) => x.dataset.until).join(","));
  ok(chips === "今月末,3か月,今年いっぱい,学期の終わり", "④ the choices", chips);
  await p.click('#planUntilQuick [data-until="今月末"]'); await p.waitForTimeout(200);
  ok((await p.inputValue("#planUntil")) === "2026-11-30", "④ 今月末", await p.inputValue("#planUntil"));
  await p.click('#planUntilQuick [data-until="学期の終わり"]'); await p.waitForTimeout(200);
  ok((await p.inputValue("#planUntil")) === "2027-02-10" && (await p.getAttribute('#planUntilQuick [data-until="学期の終わり"]', "aria-pressed")) === "true", "④ 学期の終わり", await p.inputValue("#planUntil"));
  // ② put in and saved (⑦ オンライン, ⑧ 電話 and ⑩ 集合: taken out, 2026-11-23, 2026-12-04 and 2026-12-03)
  ok(await p.isHidden("#planSayRow"), "② no word while there is no alarm");
  await setVal(p, "planAlarms", "10"); await p.waitForTimeout(200);
  ok(await p.isVisible("#planSayRow"), "② the word once there is one");
  await p.fill("#planSay", "ゴミ袋を買う");
  ok(!(await p.$("#planTravel")), "no 移動時間 in the new plan's form (taken out, 2026-12-03)");
  ok(!(await p.$("#planOnline")), "⑦ no オンライン in the new plan's form (taken out)");
  ok(!(await p.$("#planTel")), "⑧ no phone number in the new plan's form (taken out, 2026-12-04)");
  ok(!(await p.$("#planMeet, #planMeetPlace")), "⑩ no 集合の時刻 nor 集合場所 in the new plan's form (taken out)");
  await p.click("#planSave"); await p.waitForTimeout(800);
  const made = (await ls(p, "events")).find((e) => e.title === "掃除");
  ok(made && made.repeat === "weekly" && made.repeatUntil === "2027-02-10" && made.say === "ゴミ袋を買う" && !made.online && !("tel" in made) && !("meet" in made) && !("meetPlace" in made) && !("travel" in made) && made.time === "14:00", "②④ saved (⑧ no tel, ⑩ no meet, no travel: taken out)", made);
  await closeSheet(p);

  // ⑨ a day found by its date
  await p.click("#calFind"); await p.waitForTimeout(700);
  await p.fill("#findText", "12/24"); await p.waitForTimeout(500);
  ok((await txt(p, ".cal11-date")) === "12月24日（木）を開く" && !(await txt(p, "#findList")).includes("見つかりませんでした"), "⑨ 12/24", await txt(p, "#findList"));
  await p.fill("#findText", "あした"); await p.waitForTimeout(500);
  ok((await txt(p, ".cal11-date")) === "11月15日（日）を開く", "⑨ あした", await txt(p, ".cal11-date"));
  await p.fill("#findText", "歯医者"); await p.waitForTimeout(500);
  ok(!(await p.isVisible(".cal11-date")), "⑨ none for words");
  await p.fill("#findText", "12/24"); await p.waitForTimeout(500);
  await p.click(".cal11-date button"); await p.waitForTimeout(700);
  ok((await txt(p, "#sheetTitle")).includes("12月24日"), "⑨ opened", await txt(p, "#sheetTitle"));
  await closeSheet(p);

  // ⑩ きょう's きょうの準備: to leave for its start (for the time to meet till 集合 was taken out, 2026-12-03); with
  // 移動時間 taken out too (2026-12-03, tools/REMOVED.md), no きょうの準備 2 hours before leaving: none at 15:30
  p = await open(make(), "15:30", "2026-11-20");
  const prep = await p.evaluate(() => window.__cal11.prep());
  ok(prep === null, "⑩ (taken out) no きょうの準備 at 15:30 for leaving at 17:30 (移動時間 taken out)", prep);

  ok(!p.errs.length, "no error on the way", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
