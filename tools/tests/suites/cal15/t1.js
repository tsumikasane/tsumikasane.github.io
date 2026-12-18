// カレンダー その15 ①〜⑩ (on the hooked copy at 8961)
process.env.URL0 = process.env.URL0 || "http://localhost:8961/";
const { chromium } = require("playwright");
const { phone, seed, at, P } = require("./lib");
const { make, today } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const txts = (p, sel) => p.evaluate((sel) => [...document.querySelectorAll(sel)].map((x) => x.innerText.replace(/\s+/g, " ").trim()), sel);
const nos = (s) => String(s || "").replace(/\s+/g, "");
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const ev = async (p, id) => (await ls(p, "events")).find((e) => e.id === id);
const openDayOf = async (p, md) => { await p.evaluate((md) => [...document.querySelectorAll(".cal-day")].find((x) => x.getAttribute("aria-label").startsWith(md)).click(), md); await p.waitForTimeout(700); };
const openPlan = async (p, md, title) => { await openDayOf(p, md); await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await p.waitForTimeout(700); };
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await p.waitForTimeout(700); } };
const alarms = (p) => p.evaluate(() => window.__cal15.alarms(Date.now()));
const iso = (a) => (a ? new Date(a.at).toISOString() : null);
async function open(when = "10:00", day = today, data = make()) { const p = await phone(b, at(when, day), { deviceScaleFactor: 1 });
  // the push server: a made-up one (the real one is never asked)
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => r.abort());
  await seed(p, data, "calendar"); await p.waitForTimeout(900); return p; }
// the message's 元に戻す, taken out at the user's call (2026-12-02, tools/REMOVED.md): the message shows, alone
const noUndo = (p) => p.evaluate(() => !!document.querySelector("#status.show, #sheetStatus.show") && ![...document.querySelectorAll("#status button, #sheetStatus button")].some((b) => b.textContent.includes("元に戻す")));
let b;

(async () => {
  b = await chromium.launch();
  let p = await open();
  ok(!p.errs.length, "the page opens, no error", p.errs);

  // ① the notifications at a time of the day, for 歯医者 tomorrow at 10:00
  let al = await alarms(p);
  const eve = al.find((a) => a.tag === "cal-clock:e3:2026-11-17:1@21:00"), morn = al.find((a) => a.tag === "cal-clock:e3:2026-11-17:0@07:30");
  ok(eve && iso(eve) === "2026-11-16T12:00:00.000Z" && eve.title === "歯医者" && eve.body === "あした 10:00〜11:00\n駅前クリニック", "① 前の日 21:00", eve);
  ok(morn && iso(morn) === "2026-11-16T22:30:00.000Z" && morn.body === "きょう 10:00〜11:00\n駅前クリニック", "① 当日 7:30", morn);
  const pushed = await p.evaluate(() => window.__cal15.push());
  ok(pushed[0]?.[0] === "cal15Clock" && JSON.stringify(pushed).includes('[{"k":1,"at":"21:00"},{"k":0,"at":"07:30"}]'), "① what the server is sent has them", pushed);

  // ⑨ the year's 大事な予定: taken out with 大事な予定 (the user's call, 2026-11-23), and 年 itself (2026-11-24)
  ok(!(await p.$('#calViews [data-view="year"]')) && !(await p.$(".cal15-stars")), "⑨ the year's 大事な予定: gone (taken out), and 年 too");

  // ② the plans as a table (予定を表（CSV）で書き出す, under ほかのカレンダー in the gear): taken out with it at the user's
  // call, 2026-12-03, tools/REMOVED.md
  await p.click("#calSettings"); await p.waitForTimeout(800);
  ok(!(await p.$("#cal15Csv")) && !/予定を表（CSV）で書き出す/.test(await txt(p, "#labelsGroup")), "② 表で書き出す: gone from the gear (taken out)");
  await closeSheet(p);

  // ④ a new plan at the next free time (ゼミ till 12:00, 面接 at 14:00 with 30 minutes to get there)
  await p.click("#calAdd"); await p.waitForTimeout(700);
  ok(await p.evaluate(() => document.getElementById("planForm").contains(document.getElementById("planClock"))), "① kept in the form (a draft has it)");
  ok(!(await p.$('[data-start="free"]')), "④ 次の空き: gone (taken out, 2026-11-23)");
  await p.fill("#planTitle", "美容院");
  await p.evaluate(() => { for (const [id, v] of [["planTime", "12:00"], ["planEndTime", "13:00"]]) { const t = document.getElementById(id); t.value = v; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); } });
  await p.waitForTimeout(200);
  ok((await p.inputValue("#planDate")) === today && (await p.inputValue("#planTime")) === "12:00" && (await p.inputValue("#planEndTime")) === "13:00", "(12:00〜13:00, typed: the free time as it was)", [await p.inputValue("#planTime"), await p.inputValue("#planEndTime")]);
  // ① set on the 通知アラーム page
  await p.click("#planAlarmBtn"); await p.waitForTimeout(500);
  ok(await p.isVisible("#cal15ClockBox") && (await p.inputValue("#cal15ClockDay")) === "1" && (await p.inputValue("#cal15ClockAt")) === "21:00", "① 時刻で決める, 前の日 21:00 at first");
  await p.click("#cal15ClockAdd"); await p.waitForTimeout(200);
  await p.selectOption("#cal15ClockDay", "0"); await p.fill("#cal15ClockAt", "11:00"); await p.click("#cal15ClockAdd"); await p.waitForTimeout(200);
  await p.click("#cal15ClockAdd"); await p.waitForTimeout(200);
  ok(JSON.stringify(await txts(p, ".cal15-clock-list .text")) === '["前の日 21:00","当日 11:00"]', "① two, the same one not twice", await txts(p, ".cal15-clock-list .text"));
  await p.click('[data-clock="1@21:00"]'); await p.waitForTimeout(200);
  ok(JSON.stringify(await txts(p, ".cal15-clock-list .text")) === '["当日 11:00"]' && (await p.inputValue("#planClock")) === "0@11:00", "① 外す");
  await p.evaluate(() => [...document.querySelectorAll("#alarmList button")].find((x) => x.textContent === "1時間前").click()); await p.waitForTimeout(200);
  await p.click("#sheetCancel"); await p.waitForTimeout(400);
  ok((await txt(p, "#planAlarmText")) === "1時間前、当日 11:00", "① the row says both", await txt(p, "#planAlarmText"));
  await p.click("#planSave"); await p.waitForTimeout(800);
  const made = (await ls(p, "events")).find((e) => e.title === "美容院");
  ok(made && JSON.stringify(made.clock) === '[{"k":0,"at":"11:00"}]' && JSON.stringify(made.alarms) === "[60]" && made.time === "12:00", "① saved", made);
  al = await alarms(p);
  ok(iso(al.find((a) => a.tag === `cal-clock:${made?.id}:2026-11-16:0@11:00`)) === "2026-11-16T02:00:00.000Z", "① its notification at 11:00");
  await closeSheet(p);

  // ① in the plan opened; ⑥ the plans before and after: taken out at the user's call (2026-12-09, tools/REMOVED.md,
  // calnoprevnext): none under the form, この予定を削除 right after it
  await openPlan(p, "11月17日", "歯医者");
  ok((await txt(p, "#edAlarmText")) === "前の日 21:00、当日 07:30" && await p.isVisible("#edSayRow"), "① the row, and ひとこと offered", await txt(p, "#edAlarmText"));
  const nav = await p.evaluate(() => ({ nav: document.querySelectorAll("#cal15Nav, .cal15-nav, [data-k='nav-prev'], [data-k='nav-next']").length,
    words: ["前の予定", "次の予定"].filter((w) => document.getElementById("daySheet").innerText.includes(w)),
    del: (() => { let n = document.getElementById("evEdit").nextElementSibling; while (n && !n.getClientRects().length) n = n.nextElementSibling; return !!n && n.contains(document.getElementById("edDelete")); })() }));
  ok(nav.nav === 0 && !nav.words.length && nav.del, "⑥ (taken out, 2026-12-09) 前の予定・次の予定: none under the form, この予定を削除 right after it", nav);
  await closeSheet(p);

  // ⑦ 予約番号: taken out at the user's call (2026-12-03, tools/REMOVED.md): not at the top of the plan opened, not in the
  // form, not in 文字で送る; the plan's 予約番号 kept as it was, a change saved from the form keeping it
  await openPlan(p, "11月16日", "面接");
  ok(!(await p.$(".cal15-resv, #edResv, #planResv, [data-k='resv-copy']")) && !nos(await txt(p, "#daySheet")).includes("予約番号"),
    "⑦ (taken out) 予約番号: not at the top of the plan opened, not in the form", await txt(p, "#daySheet"));
  // (the plan's own この予定を文字で送る: taken out at the user's call, 2026-12-07, calnoedcards; 文字で送る from the long press's menu)
  ok(!(await p.$("#edShare")), "⑦ the plan's own この予定を文字で送る: none (taken out, 2026-12-07)");
  await closeSheet(p);
  await p.evaluate(() => { window.__shared = []; navigator.share = (d) => { window.__shared.push(d); return Promise.resolve(); }; });
  await openDayOf(p, "11月16日");
  await p.locator("#calDayList li[data-ev]", { hasText: "面接" }).first().dispatchEvent("contextmenu"); await p.waitForTimeout(400);
  await p.click('#cal16Menu [data-k="m-share"]'); await p.waitForTimeout(800);
  const said7 = (await p.evaluate(() => window.__shared))[0]?.text || "";
  ok(said7.startsWith("面接\n") && said7.includes("\n場所：本社") && !said7.includes("予約番号") && !said7.includes("AB-1234"), "⑦ (taken out) 文字で送る (the long press's): no 予約番号, the rest as before", said7);
  await p.waitForTimeout(600); // (the click a long press ends in is let go for a moment)
  await p.locator("#calDayList .row-btn", { hasText: "面接" }).first().click(); await p.waitForTimeout(700);
  await p.fill("#edPlace", "本社 3階"); await p.click("#sheetSave"); await p.waitForTimeout(800);
  const e2s = await ev(p, "e2");
  ok(e2s.place === "本社 3階" && e2s.resv === "AB-1234", "⑦ a change saved from the form: the plan's 予約番号 kept as it was", e2s);
  await closeSheet(p);

  // ③ 仮の予定's days: under a day with a time, nothing (its 「…と重なっています」「ほかの予定と重なりません」: taken out at the
  // user's call, 2026-12-16); under the all-day one, nothing too (its 「この日の予定：○○」: taken out, 2026-12-18)
  await openPlan(p, "11月19日", "打ち合わせ");
  const cands = await txts(p, ".cal-decide .cal15-cand");
  ok(JSON.stringify(cands) === "[]" && !/重な|この日の予定|ほかの予定がありません/.test(await txt(p, ".cal-decide")) && (await p.locator(".cal-decide li").count()) === 3, "③ (taken out) under the days nothing, the all-day one too (2026-12-18); the 3 days there", cands);
  await closeSheet(p);

  // ⑤ 11/18's plans called off at once (the message's 元に戻す: taken out at the user's call, 2026-12-02)
  await openDayOf(p, "11月18日");
  await p.click("#cal6DayBtn"); await p.waitForTimeout(300);
  await p.click('[data-k="day-cx"]'); await p.waitForTimeout(800);
  ok(JSON.stringify((await ev(p, "e4")).cancel) === '["2026-11-18"]' && JSON.stringify((await ev(p, "e5")).cancel) === '["2026-11-18"]', "⑤ both called off (the repeat this turn)");
  ok(await noUndo(p), "⑤ said, with no 元に戻す");
  await closeSheet(p);

  // ⑧ 予定の時間's 移動の時間 (the way there and back this week, under the labels): taken out with 予定の時間 at the user's
  // call (2026-12-02, tools/REMOVED.md): not in 予定; the plans' 移動時間 and 帰りの移動時間 kept as they were
  await p.click("#calFind"); await p.waitForTimeout(700);
  ok(!(await p.$(".cal15-travel, .cal-sum")) && !nos(await txt(p, "#findList")).includes("移動の時間"), "⑧ (taken out) 移動の時間: not in 予定", await txt(p, "#findList"));
  const e3t = await ev(p, "e3");
  ok((await ev(p, "e2")).travel === 30 && e3t.travel === 15 && e3t.travelBack === 20, "⑧ the plans' 移動時間 and 帰りの移動時間 kept", e3t);
  await closeSheet(p);

  // ⑩ the timetable as a picture (時間割を画像で送る): taken out with 時間割を文字で送る at the user's call (2026-12-18,
  // tools/REMOVED.md): neither under the timetable, nothing to draw it with; the timetable as it was
  await p.evaluate(() => window.__cal15.tt()); await p.waitForTimeout(800);
  const sheet10 = await txt(p, "#calPanelBody");
  ok(!(await p.$("#cal15TTImg, #cal8TTShare, .tt-share")) && !/時間割を(画像|文字)で送る/.test(sheet10), "⑩ (taken out) 時間割を画像で送る・文字で送る: not under the timetable", sheet10);
  ok((await p.evaluate(() => window.__cal15.ttDrawn())) === null, "⑩ (taken out) nothing to draw the picture with");
  ok(["線形代数", "英語"].every((w) => sheet10.includes(w)) && !!(await p.$(".tt-card")), "⑩ the timetable kept as it was", sheet10);
  ok(!p.errs.length, "no error on the way", p.errs);

  // ① none for a turn called off or a 仮 plan
  const d2 = make();
  for (const e of d2.events) { if (e.id === "e3") e.cancel = ["2026-11-17"]; if (e.id === "e6") e.clock = [{ k: 0, at: "09:00" }]; }
  p = await open("10:00", today, d2);
  al = await alarms(p);
  ok(!al.some((a) => a.tag.startsWith("cal-clock:e3:") || a.tag.startsWith("cal-clock:e6:")), "① none called off, none 仮");
  ok(!p.errs.length, "no error", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
