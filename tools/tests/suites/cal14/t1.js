// カレンダー その14 ①〜⑩ (on the hooked copy at 8960)
process.env.URL0 = process.env.URL0 || "http://localhost:8960/";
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
const alarms = (p) => p.evaluate(() => window.__cal14.alarms(Date.now()));
const iso = (a) => (a ? new Date(a.at).toISOString() : null);
async function open(when = "10:00", day = today, data = make()) { const p = await phone(b, at(when, day), { deviceScaleFactor: 1 }); await seed(p, data, "calendar"); await p.waitForTimeout(900); return p; }
// the message's 元に戻す, taken out at the user's call (2026-12-02, tools/REMOVED.md): the message shows, alone
const noUndo = (p) => p.evaluate(() => !!document.querySelector("#status.show, #sheetStatus.show") && ![...document.querySelectorAll("#status button, #sheetStatus button")].some((b) => b.textContent.includes("元に戻す")));
let b;

(async () => {
  b = await chromium.launch();
  let p = await open();
  ok(!p.errs.length, "the page opens, no error", p.errs);

  // ① 午後 where 終日 is, in its place among the day's
  await openDayOf(p, "11月17日");
  const rows = await p.evaluate(() => [...document.querySelectorAll("#calDayList .row-btn")].map((b) => b.querySelector(".chip.when")?.textContent + " " + b.querySelector(".text")?.textContent));
  ok(JSON.stringify(rows) === '["終日 掃除","10:00〜11:00 歯医者","午後 買い物","19:00〜21:00 夕食"]', "① 午後, after the morning's", rows);
  // ⑤ the way from the plan before
  await p.locator("#calDayList .row-btn", { hasText: "夕食" }).first().click(); await p.waitForTimeout(700);
  const way = await p.evaluate(() => { const a = document.querySelector('.cal14-way [data-k="way"]'); return a && [a.getAttribute("href"), a.textContent]; });
  ok(way && way[0] === "https://www.google.com/maps/dir/?api=1&origin=%E9%A7%85%E5%89%8D%E3%82%AF%E3%83%AA%E3%83%8B%E3%83%83%E3%82%AF&destination=%E3%83%AC%E3%82%B9%E3%83%88%E3%83%A9%E3%83%B3&travelmode=transit" && way[1] === "前の「歯医者」（駅前クリニック）からの経路", "⑤ from 歯医者's place", way);
  // ⑨ 日にち未定に戻す（延期）: taken out at the user's call (2026-12-07, tools/REMOVED.md, calnoedcards): not offered
  ok(!(await p.$("#cal14LaterCard, #cal14Later")) && !/日にち未定に戻す|延期/.test(await txt(p, "#daySheet")), "⑨ (taken out) not offered for a plan that does not repeat");
  await closeSheet(p);
  await openPlan(p, "11月17日", "歯医者");
  ok(!(await p.isVisible(".cal14-way")), "⑤ none for the first with a place");
  ok(!(await p.$("#cal14LaterCard, #cal14Later")) && !!(await ev(p, "e4")) && !((await setting(p, "calendar"))?.someday || []).length, "⑨ (taken out) 歯医者 not put off: on the calendar still, nothing in 日にち未定");
  await closeSheet(p);

  // ① a new plan at night, no time
  await p.click("#calAdd"); await p.waitForTimeout(700);
  await p.fill("#planTitle", "映画");
  ok(await p.isHidden("#planPartRow"), "① none with a time");
  await p.click("#planAllDay"); await p.waitForTimeout(300);
  ok(await p.isVisible("#planPartRow"), "① for a plan without a time");
  await p.selectOption("#planPart", "ev"); await p.waitForTimeout(150);
  // ⑩ the names put in before
  const names = await p.evaluate(() => [...document.querySelectorAll("#cal14NameList option")].map((o) => o.value));
  ok((await p.getAttribute("#planTitle", "list")) === "cal14NameList" && names[0] === "面接" && names.includes("買い物") && names.includes("旅行") && names.filter((n) => n === "線形代数").length === 1, "⑩ the names offered, newest first", names);
  await p.click("#planSave"); await p.waitForTimeout(800);
  const film = (await ls(p, "events")).find((e) => e.title === "映画");
  ok(film && film.part === "ev" && !film.time, "① saved", film);
  await closeSheet(p);

  // ⑥ the class's turns called off and deleted
  await openPlan(p, "11月16日", "線形代数");
  const gone = await p.evaluate(() => [...document.querySelectorAll(".cal14-gone li")].map((x) => x.innerText.replace(/\s+/g, "")));
  ok(JSON.stringify(gone) === '["11/9（月）中止戻す","11/2（月）削除戻す","10/26（月）この回だけ変えた"]', "⑥ listed", gone);
  await p.click('.cal14-gone [data-gone="2026-11-09"]'); await p.waitForTimeout(600);
  ok(!(await ev(p, "e1")).cancel, "⑥ 中止 put back", (await ev(p, "e1")).cancel);
  await p.click('.cal14-gone [data-gone="2026-11-02"]'); await p.waitForTimeout(600);
  ok(JSON.stringify((await ev(p, "e1")).skip) === '["2026-10-26"]' && (await p.evaluate(() => window.__cal14.turns("2026-11-02"))).includes("線形代数"), "⑥ 削除 put back", (await ev(p, "e1")).skip);
  ok(!(await p.$("#cal14LaterCard, #cal14Later")), "⑨ (taken out) none for a repeat");
  await closeSheet(p);

  // ③ the timetable's 先生 and メモ
  await p.evaluate(() => window.__cal14.tt()); await p.waitForTimeout(800);
  await p.click("#tt-1-1"); await p.waitForTimeout(400);
  await p.fill("#ttTeacher", "田中先生"); await p.fill("#ttNote", "教科書：線形代数入門");
  await p.click("#ttSave"); await p.waitForTimeout(900);
  const item = (await setting(p, "timetable")).items[0];
  ok(item.teacher === "田中先生" && item.note === "教科書：線形代数入門" && item.room === "A101", "③ kept with the class", item);
  await closeSheet(p);
  await openDayOf(p, "11月16日");
  ok(nos(await txt(p, "#calDayList")).includes("先生：田中先生"), "③ the teacher in the day's list");
  await p.locator("#calDayList .row-btn", { hasText: "線形代数" }).first().click(); await p.waitForTimeout(700);
  ok(nos(await txt(p, ".cal14-class")).startsWith("授業のこと先生：田中先生メモ：教科書：線形代数入門"), "③ in the class opened", await txt(p, ".cal14-class"));
  await closeSheet(p);

  // ④ 旅行's days
  await openPlan(p, "11月20日", "旅行");
  ok((await p.evaluate(() => document.querySelectorAll(".cal14-trip-row").length)) === 3 && (await p.inputValue("#cal14Trip0")) === "移動・ホテル", "④ a line a day");
  await p.fill("#cal14Trip1", "京都観光"); await p.press("#cal14Trip1", "Enter"); await p.waitForTimeout(600);
  ok((await ev(p, "e7")).trip["2026-11-21"] === "京都観光", "④ kept", (await ev(p, "e7")).trip);
  await p.evaluate(() => { window.__shared = []; navigator.share = (d) => { window.__shared.push(d); return Promise.resolve(); }; });
  await p.click('[data-k="trip-share"]'); await p.waitForTimeout(300);
  const tripText = (await p.evaluate(() => window.__shared))[0]?.text;
  ok(tripText === "旅行（11/20〜11/22）\n1日目 11/20（金） 移動・ホテル\n2日目 11/21（土） 京都観光\n3日目 11/22（日）", "④ sent as words", tripText);
  await closeSheet(p);
  await openDayOf(p, "11月21日");
  ok(nos(await txt(p, "#calDayList")).includes("2日目：京都観光"), "④ that day's line in its list", await txt(p, "#calDayList"));
  await closeSheet(p);

  // ⑦ the notifications (② 出発の前にも, まもなく出発: taken out at the user's call with 出発のお知らせ, 2026-11-30,
  // tools/REMOVED.md: none, though its 10 minutes are kept in the settings)
  // (⑦ 1日のふりかえりのお知らせ: taken out with the plan's ふりかえり at the user's call, 2026-12-03, tools/REMOVED.md: none,
  // though it was on in the settings, kept there as it was)
  let al = await alarms(p);
  ok(!al.some((a) => /^cal-(soon|leave):/.test(a.tag) || /まもなく出発|そろそろ出発/.test(a.title)), "② no まもなく出発 (taken out)", al.map((a) => a.tag));
  ok(!al.some((a) => /^cal-review:/.test(a.tag) || /の予定のふりかえり/.test(a.title)), "⑦ (taken out) no 1日のふりかえり", al.filter((a) => /review|ふりかえり/.test(a.tag + a.title)));

  // ⑧ the days gone by, from the gear (⑦ 1日のふりかえりのお知らせ, taken out 2026-12-03, and ② 出発の前にも, 2026-11-30: not)
  await p.click("#calSettings"); await p.waitForTimeout(800);
  ok(!(await p.$("#cal14Soon")) && !(await p.$("#cal14ReviewOn")) && !(await p.evaluate(() => [...document.querySelectorAll("h3.group-head")].some((h) => h.textContent === "1日のふりかえりのお知らせ"))), "⑦ and ② not in the gear");
  ok(JSON.stringify((await setting(p, "calendar")).review14) === '{"on":true,"at":"21:30"}', "⑦ its setting kept as it was", (await setting(p, "calendar")).review14);
  await p.click("#cal14PastDim"); await p.waitForTimeout(400);
  ok((await setting(p, "calendar")).pastDim === true, "⑧ on");
  await closeSheet(p);
  ok(await p.evaluate(() => { const c = (md) => [...document.querySelectorAll(".cal-day")].find((x) => x.getAttribute("aria-label").startsWith(md)); return c("11月15日").classList.contains("cal14-past") && !c("11月16日").classList.contains("cal14-past"); }), "⑧ the days before today paler");
  ok(!p.errs.length, "no error on the way", p.errs);

  // ⑦ (taken out, 2026-12-03) none, with today's ふりかえり written before or not; those written kept as they were
  const d2 = make();
  for (const e of d2.events) if (e.id === "e1" || e.id === "e8") e.notes = { [today]: { mood: "good", text: "よかった" } };
  p = await open("10:00", today, d2);
  al = await alarms(p);
  ok(!al.some((a) => /^cal-review:/.test(a.tag)), "⑦ (taken out) none, today's or tomorrow's");
  ok((await ev(p, "e1")).notes?.[today]?.text === "よかった" && (await ev(p, "e8")).notes?.[today]?.mood === "good", "⑦ the ふりかえり written kept as they were");
  ok(!p.errs.length, "no error", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
