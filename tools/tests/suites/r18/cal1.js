// カレンダー ①〜⑩
const { chromium } = require("playwright");
const { URL0, P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-10";
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim(), sel);
const days7 = Array.from({ length: 7 }, (_, i) => addDays(today, i));
const DATA = {
  events: [
    { id: "e1", date: today, title: "授業", time: "10:00", endTime: "12:00", labelId: "l1", createdAt: T(today) },
    { id: "e2", date: addDays(today, 1), title: "歯医者", time: "15:00", endTime: "16:00", createdAt: T(today) },
    { id: "e3", date: addDays(today, -7), title: "ジム", time: "19:00", endTime: "20:00", place: "駅前ジム", createdAt: T(today) },
    { id: "e4", date: addDays(today, -3), title: "ジム", time: "19:00", endTime: "20:00", place: "駅前ジム", createdAt: T(today) },
    { id: "e5", date: addDays(today, -14), title: "ゼミ", time: "13:00", endTime: "14:30", repeat: "weekly", labelId: "l1", createdAt: T(today) },
    { id: "e6", date: addDays(today, 3), title: "旅行", endDate: addDays(today, 4), createdAt: T(today), icsUid: "trip-1@example.com" },
  ],
  labels: [{ id: "l1", name: "大学", color: "blue", createdAt: 1 }],
  shifts: [{ id: "s1", date: today, start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T(today) }, { id: "s2", date: addDays(today, 2), start: "22:00", end: "05:00", rest: 30, jobId: "j1", createdAt: T(today, 10) }],
  settings: [{ id: "jobs", items: [{ id: "j1", name: "コンビニ", wage: 1100, fare: 0, night: true, cutoff: 0, payday: 25 }], updatedAt: 1 }],
  workouts: [{ id: "w1", date: today, type: "ランニング", minutes: 30, km: 5, createdAt: 1 }], study: [{ id: "st1", date: addDays(today, -1), minutes: 60, createdAt: 1 }],
  journal: [{ id: addDays(today, -1), date: addDays(today, -1), text: "日記", createdAt: 1 }], weights: [{ id: today, date: today, kg: 60, createdAt: 1 }],
};
const WX = { day: today, at: T(today, 8), lat: 35.68, lon: 139.77, days: 7, daily: { time: days7, weather_code: [0, 3, 61, 2, 71, 80, 1], temperature_2m_max: [18, 17, 14, 16, 5, 12, 19], temperature_2m_min: [9, 10, 8, 7, -1, 6, 9], precipitation_probability_max: [10, 20, 80, 30, 60, 70, 0] }, hourly: { time: [], precipitation_probability: [] } };
async function open(b, when = "08:30", data = DATA) {
  const p = await phone(b, at(when, today));
  await seed(p, data, "calendar");
  await p.evaluate(({ P, WX }) => { localStorage.setItem(P + "wxPlace", JSON.stringify({ lat: 35.68, lon: 139.77, at: 1 })); localStorage.setItem(P + "wxData", JSON.stringify(WX)); }, { P, WX });
  await p.reload(); await p.waitForTimeout(800);
  return p;
}
const daySheet = async (p, d) => { await p.locator(`.cal-day[aria-label^="${Number(d.slice(5, 7))}月${Number(d.slice(8))}日"]`).first().click(); await p.waitForTimeout(600); };
const closeSheet = async (p) => { await p.keyboard.press("Escape"); await p.waitForTimeout(500); };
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
  let p = await open(b);
  // ① the month
  const cell = await p.evaluate(() => document.querySelector(".cal-day.today").getAttribute("aria-label"));
  ok(cell.includes("バイト 17:00〜22:00") && (await p.evaluate(() => [...document.querySelectorAll(".cal-day.today .bar")].map((x) => x.textContent))).join(",") === "授業,ゼミ,コンビニ", "① the month: the shift by its time among the plans", cell);
  // ⑤ the weather on the next 7 days
  const wxCells = await p.evaluate(() => [...document.querySelectorAll(".cal-day")].filter((c) => c.querySelector(".wx")).map((c) => c.querySelector(".n").textContent + ":" + c.querySelector(".wx").className.replace("wx wx-icon ", "")));
  // (⑤ the calendar's weather was taken out, the user's call of 2026-11-12, fb4d107: きょうの天気 has the week instead)
  ok(wxCells.length === 0 && !cell.includes("降水確率"), "⑤ no weather on the days (taken out)", wxCells);
  // ⑦ the marks
  const marks = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll(".cal-day")].filter((c) => c.querySelector(".marks")).map((c) => [c.querySelector(".n").textContent, c.querySelectorAll(".marks i").length])));
  ok(JSON.stringify(marks) === JSON.stringify({ 9: 2, 10: 2 }) && cell.includes("記録 運動・体重"), "⑦ the marks: 9th 日記・勉強, 10th 運動・体重", marks);
  await p.screenshot({ path: __dirname + "/shots/c-month.png" });

  // ① the day's sheet: the shift by its time, its form there, a new one
  await daySheet(p, today);
  let day = await txt(p, "#calDayList");
  ok(day.indexOf("授業") < day.indexOf("ゼミ") && day.indexOf("ゼミ") < day.indexOf("コンビニ") && day.includes("17:00〜22:00・5 時間"), "① the day's list: the shift among the plans", day);
  ok(await p.isVisible("#dayShiftAdd"), "① シフトを追加 there (a job is set)");
  // ⑥ the free hours: taken out at the user's call (2026-11-18, tools/REMOVED.md)
  ok(!(await p.$("#dayFree")), "⑥ no free hours in the day's sheet");
  // ③ the plans made often: one more today (the message's 元に戻す: taken out at the user's call, 2026-12-02; put back,
  // for ⑧'s hours)
  ok(await txt(p, "#dayOften") === "よく使う ジム 19:00〜20:00", "③ よく使う in the day's sheet", await txt(p, "#dayOften"));
  const kept3 = await keep(p);
  await p.locator("#dayOften button").click(); await p.waitForTimeout(400);
  let evs = await ls(p, "events"), gym = evs.find((e) => e.title === "ジム" && e.date === today);
  ok(gym && gym.time === "19:00" && gym.endTime === "20:00" && gym.place === "駅前ジム" && !gym.repeat, "③ added today with its times and place", gym);
  ok(await noUndo(p), "③ said, with no 元に戻す");
  await putBack(p, kept3);
  ok(!(await ls(p, "events")).some((e) => e.title === "ジム" && e.date === today), "③ (put back as it was kept)");
  // the shift's form in the sheet
  await p.locator('#calDayList button[aria-label^="コンビニの勤務"]').click(); await p.waitForTimeout(400);
  ok(await p.inputValue("#reStart") === "17:00" && await p.inputValue("#reEnd") === "22:00", "① the shift opens in the sheet");
  await p.fill("#reEnd", "21:00"); await p.locator("#recSave").click(); await p.waitForTimeout(400);
  ok((await ls(p, "shifts")).find((x) => x.id === "s1").end === "21:00" && await p.isVisible("#calDayList"), "① saved, back to the day's list");
  await p.locator("#dayShiftAdd").click(); await p.waitForTimeout(400);
  ok(await p.inputValue("#reDate") === today && await p.inputValue("#reStart") === "22:00" && await p.inputValue("#reEnd") === "05:00" && await p.inputValue("#reRest") === "30", "① a new shift: the day, the last one's times", [await p.inputValue("#reDate"), await p.inputValue("#reStart")]);
  await p.fill("#reStart", "09:00"); await p.fill("#reEnd", "12:00"); await p.fill("#reRest", ""); await p.locator("#recSave").click(); await p.waitForTimeout(400);
  let sh = (await ls(p, "shifts")).find((x) => x.start === "09:00");
  ok(sh && sh.date === today && sh.end === "12:00" && sh.jobId === "j1" && await p.isVisible("#calDayList"), "① added with its job, back to the list", sh);
  await closeSheet(p);

  // ② a plan from a few words
  await p.locator("#calAdd").click(); await p.waitForTimeout(500);
  ok(!(await p.$("#planOften")) && !(await txt(p, "#planView")).includes("よく使う"), "③ no よく使う in the new plan's form (taken out at the user's call, 2026-11-18)");
  const cases = [
    ["あした 15時 歯医者", "11月11日（水） 15:00 「歯医者」にする", ["2026-11-11", "15:00", "16:00", "歯医者"]],
    ["金曜18:00-22:00バイト", "11月13日（金） 18:00〜22:00 「バイト」にする", ["2026-11-13", "18:00", "22:00", "バイト"]],
    ["11/20 美容院", "11月20日（金） 終日 「美容院」にする", ["2026-11-20", "", "", "美容院"]],
    ["来週の月曜 午後3時半から 面接", "11月16日（月） 15:30 「面接」にする", ["2026-11-16", "15:30", "16:30", "面接"]],
    ["3日後 締切", "11月13日（金） 終日 「締切」にする", ["2026-11-13", "", "", "締切"]],
    ["5日に支払い", "12月5日（土） 終日 「支払い」にする", ["2026-12-05", "", "", "支払い"]],
    ["夜8時から10時 電話", null, null],
  ];
  for (const [input, says, want] of cases) {
    await p.locator("#planTitle").fill(input); await p.waitForTimeout(120);
    const got = await txt(p, "#planParse");
    if (!says) { ok(got.endsWith("20:00〜22:00 「電話」にする"), "② " + input + " → " + got); continue; }
    ok(got === says, "② " + input + " → " + got, says);
    await p.locator("#planParse button").click(); await p.waitForTimeout(120);
    const f = [await p.inputValue("#planDate"), await p.inputValue("#planTime"), await p.inputValue("#planEndTime"), await p.inputValue("#planTitle")];
    ok(JSON.stringify(f) === JSON.stringify(want) && await p.isHidden("#planParse"), "② put in: " + f.join(" "), want);
  }
  await p.locator("#planTitle").fill("歯医者"); await p.waitForTimeout(120);
  ok(await p.isHidden("#planParse"), "② a name alone: nothing offered");
  await p.locator("#planTitle").fill(""); await p.waitForTimeout(120);
  await closeSheet(p);
  await p.evaluate(() => { document.querySelector("#planTitle").value = ""; });

  // ⑧ the hours by label in 予定 (予定の時間: 今週・今月, 合計, the shifts as バイト): taken out at the user's call (2026-12-02,
  // tools/REMOVED.md): none there
  await p.locator("#calFind").click(); await p.waitForTimeout(500);
  const fl = (await txt(p, "#findList")) || "";
  ok(!(await p.$(".cal-sum")) && !fl.includes("予定の時間") && !fl.includes("合計"), "⑧ (taken out) 予定の時間: not in 予定", fl.slice(0, 120));
  // (① the shifts in これからの予定: taken out with it at the user's call, 2026-12-02, tools/REMOVED.md)
  ok(!fl.includes("これからの予定") && !fl.includes("22:00〜05:00"), "① no これからの予定 (taken out)");
  await closeSheet(p);

  // 週: ① the shift blocks, ⑤ the weather under the days, ⑥ no free bands
  await p.locator('#calViews [data-view="week"]').click(); await p.waitForTimeout(500);
  ok(await p.locator('#tgBody .tg-ev.shift[data-shift="s1"]').count() === 1 && (await p.evaluate(() => [...document.querySelectorAll("#tgBody .tg-ev.shift")].map((x) => x.innerText.replace(/\s+/g, " ")))).includes("コンビニ 〜05:00"), "① 週: the shifts, the part past midnight to its end");
  ok((await p.evaluate(() => [...document.querySelectorAll("#tgHead .wxs")].map((x) => x.textContent))).join(" ") === "", "⑤ 週: no weather under the days (taken out)", await p.evaluate(() => [...document.querySelectorAll("#tgHead .wxs")].map((x) => x.textContent)));
  ok(await p.locator("#tgBody .tg-free").count() === 0, "⑥ 週: no free bands (taken out, 2026-11-18)");
  await p.screenshot({ path: __dirname + "/shots/c-week.png" });
  // 日 (週's 1日 since the user's call, 2026-11-27)
  await p.locator('#calDays [data-days="1"]').click(); await p.waitForTimeout(500);
  ok(!(await txt(p, "#tgWx")), "⑤ 日: no weather for the day (taken out)", await txt(p, "#tgWx"));
  ok(await p.locator("#tgBody .tg-free").count() === 0, "⑥ 日: no free bands (taken out, 2026-11-18)");
  // ④ 授業 held and moved down 3 hours (the message's 元に戻す: taken out at the user's call, 2026-12-02; 授業 put back, for
  // ゼミ's turn at 13:00 moved after it)
  const box = await p.locator('#tgBody .tg-ev[data-ev^="e1|"]').boundingBox(), colH = (await p.locator("#tgBody .tg-col").boundingBox()).height;
  const kept4 = await keep(p);
  await p.mouse.move(box.x + box.width / 2, box.y + 5); await p.mouse.down(); await p.waitForTimeout(600);
  ok(await p.locator("#tgBody .tg-ghost").count() === 1, "④ held: lifted");
  await p.mouse.move(box.x + box.width / 2, box.y + 5 + colH / 8, { steps: 6 }); await p.waitForTimeout(100);
  ok((await txt(p, "#tgBody .tg-ghost .tm")) === "13:00〜15:00", "④ the time it would go to: " + await txt(p, "#tgBody .tg-ghost .tm"));
  await p.mouse.up(); await p.waitForTimeout(500);
  let e1 = (await ls(p, "events")).find((e) => e.id === "e1");
  ok(e1.time === "13:00" && e1.endTime === "15:00" && e1.date === today && await p.isHidden("#sheet .sheet-view:not([hidden]) #evEdit"), "④ moved to 13:00〜15:00, nothing opened", e1);
  ok(await noUndo(p), "④ said, with no 元に戻す");
  await putBack(p, kept4);
  ok((await ls(p, "events")).find((e) => e.id === "e1").time === "10:00", "④ (put back as it was kept)");
  // a press without holding still opens it
  await p.locator('#tgBody .tg-ev[data-ev^="e1|"]').click(); await p.waitForTimeout(500);
  ok(await p.inputValue("#edTitle") === "授業", "④ a plain press still opens the plan");
  await closeSheet(p);
  // a repeat's turn (ゼミ, 13:00) moved: this turn alone
  const zb = await p.locator('#tgBody .tg-ev[data-ev^="e5|"]').boundingBox();
  await p.mouse.move(zb.x + zb.width / 2, zb.y + 5); await p.mouse.down(); await p.waitForTimeout(600);
  await p.mouse.move(zb.x + zb.width / 2, zb.y + 5 + colH / 12, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(500);
  evs = await ls(p, "events");
  const e5 = evs.find((e) => e.id === "e5"), moved = evs.find((e) => e.title === "ゼミ" && e.id !== "e5");
  ok(e5.skip?.includes(today) && moved && moved.date === today && moved.time === "15:00" && moved.endTime === "16:30" && !moved.repeat && moved.labelId === "l1", "④ a repeat's turn alone moved", [e5.skip, moved]);
  ok(await noUndo(p), "④ a repeat's turn: said, with no 元に戻す");
  // the shift moved
  const sb = await p.locator('#tgBody .tg-ev.shift[data-shift="s1"]').boundingBox();
  await p.mouse.move(sb.x + sb.width / 2, sb.y + 5); await p.mouse.down(); await p.waitForTimeout(600);
  await p.mouse.move(sb.x + sb.width / 2, sb.y + 5 + colH / 24, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(500);
  const s1 = (await ls(p, "shifts")).find((x) => x.id === "s1");
  ok(s1.start === "18:00" && s1.end === "22:00", "④ a shift moved an hour, its length kept", s1);
  await p.screenshot({ path: __dirname + "/shots/c-day.png" });
  await p.locator('#calViews [data-view="month"]').click(); await p.waitForTimeout(400);

  // the settings: ⑤⑦⑥ off, the free hours' span
  await p.locator("#calSettings").click(); await p.waitForTimeout(500);
  await p.locator("#calMarks").click({ force: true }); await p.waitForTimeout(300); // (⑤'s switch was taken out with it)
  await p.selectOption("#calFreeFrom", "09:00"); await p.selectOption("#calFreeTo", "21:00"); await p.waitForTimeout(300);
  let cs = (await ls(p, "settings")).find((x) => x.id === "calendar");
  ok(cs && cs.marks === false && cs.freeFrom === "09:00" && cs.freeTo === "21:00", "⑦⑥ kept", cs);
  // ⑨ on
  await p.locator("#calMorningOn").click({ force: true }); await p.waitForTimeout(300);
  ok((await ls(p, "settings")).find((x) => x.id === "calMorning")?.on === true, "⑨ kept on");
  await closeSheet(p);
  ok(await p.locator(".cal-day .wx").count() === 0 && await p.locator(".cal-day .marks").count() === 0, "⑤⑦ off: none on the month");
  await daySheet(p, addDays(today, 1));
  ok(!(await p.$("#dayFree")), "⑥ the span kept for what looks for free time; no list in the day's sheet");
  await closeSheet(p);

  // ⑩ (.ics read in and written out, under ほかのカレンダー in the gear: taken out with it at the user's call, 2026-12-03,
  // tools/REMOVED.md; the table's (CSV) too): none of it in the gear; the plan read in before (旅行, with its UID) as it was
  await p.locator("#calSettings").click(); await p.waitForTimeout(500);
  const gear = await p.evaluate(() => ({ files: document.querySelectorAll('#labelsGroup input[type="file"]').length,
    ids: ["icsFile", "icsExport", "cal15Csv", "cal16CsvIn", "cal16CsvFile"].filter((id) => document.getElementById(id)),
    heads: [...document.querySelectorAll("#labelsGroup h3.group-head")].map((h) => h.textContent),
    said: /ほかのカレンダー|\.ics|（CSV）/.test(document.getElementById("labelsGroup").innerText) }));
  ok(!gear.files && !gear.ids.length && !gear.heads.includes("ほかのカレンダー") && !gear.said, "⑩ (taken out) no ほかのカレンダー in the gear: no .ics or table (CSV) to read in or write out", gear);
  evs = await ls(p, "events");
  const trip = evs.filter((e) => e.title === "旅行");
  ok(trip.length === 1 && trip[0].icsUid === "trip-1@example.com", "⑩ the plan read in before (旅行, its UID) as it was", trip);
  await closeSheet(p);
  ok(!p.errs.length, "no page errors: " + p.errs.join(" | "));
  // dark
  const d = await phone(b, at("08:30", today), { colorScheme: "dark" });
  await seed(d, DATA, "calendar"); await d.evaluate(({ P, WX }) => { localStorage.setItem(P + "wxPlace", JSON.stringify({ lat: 35.68, lon: 139.77, at: 1 })); localStorage.setItem(P + "wxData", JSON.stringify(WX)); }, { P, WX }); await d.reload(); await d.waitForTimeout(800);
  await d.screenshot({ path: __dirname + "/shots/c-dark.png" });
  ok(!d.errs.length, "dark: no page errors: " + d.errs.join(" | "));
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
})();
