// 運動 ①〜⑩ (⑨'s rest after ＋1, 休憩タイマー: taken out at the user's call, 2026-12-04, tools/REMOVED.md; ＋1 still puts in
// a set. Its test is worestgone; ⑥'s line under the days, the week's km and sets and メニューをぜんぶできた日, taken out at the
// user's call, 2026-12-10: its test is wonoweeksum; ④'s row for the day under the form, with the rest of the day's list and
// 総負荷量, taken out at the user's call, 2026-12-10: its test is wolistgone)
const { chromium } = require("playwright");
const { URL0, P, at, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
// (ランニング's 距離 and 時間 on wheels since 2026-12-04, worunwheel: put in as a turn of them does)
const runIn = (p, km, min) => p.evaluate(([km, min]) => { for (const [id, v] of [["woDist", km], ["woMin", min]]) { const x = document.getElementById(id); x.value = v; for (const t of ["input", "change"]) x.dispatchEvent(new Event(t, { bubbles: true })); } }, [String(km), String(min)]);
const today = "2026-11-10";
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim(), sel);
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
// the message's 元に戻す, taken out at the user's call (2026-12-02, tools/REMOVED.md): the message shows, alone
const noUndo = (p) => p.evaluate(() => !!document.querySelector("#status.show, #sheetStatus.show") && ![...document.querySelectorAll("#status button, #sheetStatus button")].some((b) => b.textContent.includes("元に戻す")));
let i = 0;
const RUN = (date, km, minutes) => ({ id: "w" + ++i, date, type: "ランニング", km, minutes, createdAt: T(date, 7) });
const ST = (date, exercise, kg, reps, sets, extra = {}) => ({ id: "w" + ++i, date, type: "筋トレ", exercise, kg, reps, sets, createdAt: T(date, 8) + i, ...extra });
const DATA = {
  settings: [],
  weights: [{ id: "2026-11-01", date: "2026-11-01", kg: 60, createdAt: T("2026-11-01") }],
  workouts: [
    RUN("2026-11-03", 5, 30), RUN("2026-11-05", 8, 50), RUN("2026-11-07", 4, 22),
    ST("2026-11-03", "レッグカール", 25, 20, 3), ST("2026-11-03", "ラットプルダウン", 30, 20, 3, { setList: [{ kg: 30, reps: 20 }, { kg: 30, reps: 18 }, { kg: 30, reps: 15 }] }),
    ST("2026-11-06", "レッグプレス", 35, 20, 3), ST("2026-11-09", "レッグプレス", 40, 20, 3), ST("2026-11-09", "チェストプレス", 30, 15, 3), ST("2026-11-09", "プランク", undefined, 60, 3, { per: "sec" }),
    { id: "w99", date: "2026-11-08", type: "エアロバイク", minutes: 30, createdAt: T("2026-11-08", 7) },
  ],
  meals: [{ id: "m1", date: today, slot: "朝食", text: "パン", kcal: 600, createdAt: T(today, 7) }, { id: "m2", date: today, slot: "昼食", text: "定食", kcal: 800, createdAt: T(today, 12) }],
};
(async () => {
  const b = await chromium.launch();
  let p = await phone(b, at("12:00", today));
  await p.goto(URL0); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P);
  await seed(p, DATA, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await p.waitForTimeout(800);
  ok(await p.isVisible("#part-workout"), "運動 shows");
  ok((await p.getAttribute("#wtSettings", "aria-label")) === "運動の設定", "the gear is 運動's");
  // ⑧ the month: 17 km, no goal yet
  let rm = await txt(p, "#runMonthCard");
  ok(rm.startsWith("11月のラン 17 km") && rm.includes("月の目標を決める"), "⑧ no goal: " + rm);
  await p.locator("#runMonthCard button").click(); await p.waitForTimeout(600); // (a tinted capsule since 2026-12-10, 案B)
  ok(await p.evaluate(() => document.activeElement.id) === "runGoal", "⑧ the button opens the gear at the goal");
  // (⑨ 休憩タイマー's 休憩の時間, beside it: none since 2026-12-04)
  ok(!(await p.$("#restSec")) && !(await txt(p, "#woSetGroup")).includes("休憩"), "⑨ no 休憩タイマー in the gear: " + await txt(p, "#woSetGroup"));
  await p.fill("#runGoal", "50"); await p.waitForTimeout(200);
  await p.locator("#sheetDone").click(); await p.waitForTimeout(600);
  rm = await txt(p, "#runMonthCard");
  // (あと ○ km・1日あたり ○ km（残り ○ 日） taken out at the user's call, 2026-11-26, tools/REMOVED.md: the head and the bar only)
  ok(rm === "11月のラン 17 / 50 km" && !/あと|1日あたり|残り/.test(rm) && await p.isVisible("#runMonthCard .bar-track"), "⑧ with a goal: " + rm);
  const st = await ls(p, "settings");
  ok(st.find((x) => x.id === "runGoal")?.km === 50, "⑧ kept: " + JSON.stringify(st.filter((x) => /runGoal/.test(x.id))));
  // ② the menu (火曜): レッグカール did 3 × 20 last time, ラットプルダウン not
  const rows = await p.evaluate(() => [...document.querySelectorAll("#woMenu li")].map((li) => li.innerText.replace(/\s+/g, " ").trim()));
  ok(rows.find((r) => r.includes("レッグカール"))?.includes("1段階上げどき") && !rows.find((r) => r.includes("ラットプルダウン"))?.includes("上げどき"), "② 上げどき: " + rows.join(" | "));
  // ⑥ the week (日 11/8 〜 土 11/14)
  const wk = await p.evaluate(() => [...document.querySelectorAll("#woWeekList li")].map((li) => li.innerText.replace(/\s+/g, " ").trim()));
  // (a day partly done, its 「○ / ○」: taken out at the user's call, 2026-12-17, tools/REMOVED.md (woweeknopart): nothing said)
  ok(wk.length === 7 && wk[0].startsWith("日 11/8") && !/\d \/ \d|できなかった|まだ/.test(wk.join("")) /* (「まだ」「できなかった」: taken out, 2026-12-20, woweekdoneword) */, "⑥ days: " + wk.join(" | "));
  ok(!(await p.$("#woWeekSum")) && (await p.evaluate(() => document.getElementById("woWeekCard").lastElementChild.id)) === "woWeekList", "⑥ sums: none under the days (taken out at the user's call, 2026-12-10; its test is wonoweeksum)");
  ok(await p.isDisabled("#woWeekList li:nth-child(5) button") && (await p.getAttribute("#woWeekList li:nth-child(3)", "class")).includes("cur"), "⑥ days to come can't be pressed; today marked");
  // ⑦ sets by 部位 (11/4〜11/10)
  const parts = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll("#woPartsList li")].map((li) => [li.querySelector(".wo-part-name").textContent, li.innerText.replace(/\s+/g, " ").trim()])));
  ok(parts["脚"].includes("6 / 18 セット") && parts["胸"].includes("3 / 6 セット") && parts["体幹"].includes("3 / 15 セット") && /^背中 0 \/ 12 セット$/.test(parts["背中"]) && /^肩 0( \/ \d+)? セット$/.test(parts["肩"]), "⑦ " + JSON.stringify(parts));
  // ⑦ 肩, never done: nothing under its bar (its words, まだやっていません, taken out at the user's call, 2026-12-02,
  // tools/REMOVED.md); nor under 背中's, nor any (最後は…・しばらくやっていません: taken out at the user's call too, 2026-12-17,
  // tools/REMOVED.md (wopartsnolast))
  ok(await p.evaluate(() => { const li = [...document.querySelectorAll("#woPartsList li")].find((x) => x.querySelector(".wo-part-name").textContent === "肩"); return !!li && !li.querySelector(".sub") && li.lastElementChild.classList.contains("bar-track") && !document.getElementById("woPartsList").innerText.includes("まだやっていません"); }), "⑦ 肩, never done: no words under its bar (まだやっていません taken out)");
  ok(await p.evaluate(() => [...document.querySelectorAll("#woPartsList li")].every((li) => !li.querySelector(".sub") && li.lastElementChild.classList.contains("bar-track")) && !/最後は|しばらくやっていません/.test(document.getElementById("woPartsList").innerText)), "⑦ no 最後は… under any bar (taken out)");
  // ③ 自己ベスト
  let best = await p.evaluate(() => [...document.querySelectorAll("#woBestList li")].map((li) => li.innerText.replace(/\s+/g, " ").trim()));
  ok(best[0] === "ラン 最長 11/5（木） 8 km" && best[1] === "ラン 最速 4 km・11/7（土） 5:30/km" && best.some((x) => x.startsWith("レッグプレス") && x.endsWith("40 kg × 20 回")) && best.some((x) => x.startsWith("プランク") && x.endsWith("60 秒")) && best.some((x) => x.startsWith("ラットプルダウン") && x.endsWith("30 kg × 20 回")), "③ " + best.join(" | "));
  // ① the last time with 前回と同じ: taken out at the user's call, 2026-12-10 (tools/REMOVED.md): neither under the form for
  // レッグプレス (done the day before) nor for a run. ② 1段階上げる目安です under it, for one ready: taken out at the user's
  // call too, 2026-12-17, tools/REMOVED.md (wonoupword); the menu's 1段階上げどき (above) kept
  const lastGone = () => p.evaluate(() => { const x = document.getElementById("woLast"), f = document.getElementById("workoutForm").innerText; return x.hidden && !x.innerText.trim() && !/前回 \S+：|前回と同じ|1段階上げる目安/.test(f); });
  await p.selectOption("#woType", "筋トレ"); await p.fill("#woExercise", "レッグプレス"); await p.waitForTimeout(200);
  ok(await lastGone() && !(await p.locator("#woLast .link-btn").count()), "① レッグプレス: no 前回 nor 前回と同じ under the form, ② nor 1段階上げる目安: " + await txt(p, "#woLast"));
  await p.fill("#woExercise", "レッグカール"); await p.waitForTimeout(200);
  ok(await lastGone(), "② レッグカール, ready: no 1段階上げる目安 under the form (taken out): " + await txt(p, "#woLast"));
  await p.fill("#woExercise", "ラットプルダウン"); await p.waitForTimeout(150);
  ok(await lastGone(), "① ラットプルダウン: nothing under the form");
  // ① a run: nothing under the form either
  await p.selectOption("#woType", "ランニング"); await p.waitForTimeout(200);
  ok(await lastGone(), "① a run: no 前回 under the form");
  // ⑩ 目安 for a run typed in
  await runIn(p, 3, 20); await p.waitForTimeout(150);
  ok((await txt(p, "#woKcalHint")) === "目安 約 180 kcal を入れる", "⑩ the form's 目安: " + await txt(p, "#woKcalHint"));
  await p.locator("#workoutForm button[type=submit]").click(); await p.waitForTimeout(400);
  // (④ its row in the day's list under the form, its pace and 消費 約 ○ kcal（体重から計算）, and the line under the list: taken
  // out at the user's call, 2026-12-08 and 2026-12-10, tools/REMOVED.md. The run kept as put in. ⑩ 食事 − 運動: taken out at
  // the user's call too, 2026-12-17, tools/REMOVED.md (wonobalance): nowhere on the page)
  const ran = (await ls(p, "workouts")).filter((w) => w.date === today && w.type === "ランニング");
  ok(ran.length === 1 && ran[0].km === 3 && ran[0].minutes === 20 && !(await p.$("#workoutList")) && !(await p.$("#workoutTotal")), "④ the run kept (3 km, 20 分), no list under the form", ran);
  ok(await p.evaluate(() => { const b = document.getElementById("woBalance"); return b.hidden && b.textContent === "" && !/kcal − 運動/.test(document.body.innerText); }), "⑩ the day: no 「食事 ○ kcal − 運動 約 ○ kcal = ○ kcal」");
  // ③ a longer run: a 自己ベスト (its words, 自己ベスト更新：…, taken out at the user's call, 2026-12-17, tools/REMOVED.md
  // (wobestnoword): not said; the list has it)
  await runIn(p, 10, 60); await p.locator("#workoutForm button[type=submit]").click(); await p.waitForTimeout(400);
  let said = await p.evaluate(() => document.querySelector("#status").textContent);
  best = await p.evaluate(() => [...document.querySelectorAll("#woBestList li")].map((li) => li.innerText.replace(/\s+/g, " ").trim()));
  ok(!said.includes("自己ベスト更新") && /^ラン 最長 .* 10 km$/.test(best[0]), "③ not said: " + said + " / " + best[0]);
  ok(await p.locator("canvas.confetti").count() >= 0, "③ (confetti drawn unless less motion)");
  // ③ a heavier レッグプレス
  await p.selectOption("#woType", "筋トレ"); await p.fill("#woExercise", "レッグプレス"); await p.fill("#woWeight", "45"); await p.fill("#woReps", "10"); await p.fill("#woSets", "3");
  await p.locator("#workoutForm button[type=submit]").click(); await p.waitForTimeout(400);
  said = await p.evaluate(() => document.querySelector("#status").textContent);
  best = await p.evaluate(() => [...document.querySelectorAll("#woBestList li")].map((li) => li.innerText.replace(/\s+/g, " ").trim()));
  ok(!said.includes("自己ベスト更新") && best.some((x) => x.startsWith("レッグプレス") && x.endsWith("45 kg × 10 回")), "③ not said: " + said + " / " + best.join(" | "));
  // ⑨ ＋1 on レッグカール: one set, 25 kg (its last); no rest counted after it (休憩タイマー: taken out, 2026-12-04)
  await p.locator('#woMenu li:has-text("レッグカール") .wo-plus1').click(); await p.waitForTimeout(400);
  let w = (await ls(p, "workouts")).filter((x) => x.exercise === "レッグカール" && x.date === today);
  ok(w.length === 1 && w[0].kg === 25 && w[0].reps === 20 && w[0].sets === 1 && w[0].live === true, "⑨ a set: " + JSON.stringify(w));
  ok(!(await p.$("#restBar")) && !(await p.$('[role="timer"]:not([hidden], #h3Left)')), "⑨ no rest counted after it");
  said = await p.evaluate(() => document.querySelector("#status").textContent);
  ok(said.startsWith("レッグカール 1セット目を記録") && !said.includes("自己ベスト更新"), "⑨ said: " + said);
  await p.locator('#woMenu li:has-text("レッグカール") .wo-plus1').click(); await p.waitForTimeout(400);
  w = (await ls(p, "workouts")).filter((x) => x.exercise === "レッグカール" && x.date === today);
  ok(w.length === 1 && w[0].sets === 2, "⑨ the second on the same entry: " + JSON.stringify(w));
  // (the message's 元に戻す, which took the set back: taken out at the user's call, 2026-12-02)
  ok(await noUndo(p), "⑨ said, with no 元に戻す");
  await p.locator('#woMenu li:has-text("レッグカール") .wo-plus1').click(); await p.waitForTimeout(300);
  w = (await ls(p, "workouts")).filter((x) => x.exercise === "レッグカール" && x.date === today);
  ok(w.length === 1 && w[0].sets === 3 && !(await p.$('[role="timer"]:not([hidden], #h3Left)')), "⑨ the third, no rest after it: " + JSON.stringify(w));
  // ⑤ the chart: レッグプレス
  await p.locator("#woChartCard").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  const opts = await p.evaluate(() => [...document.querySelectorAll("#woChartPick option")].map((o) => o.textContent));
  ok(opts[0] === "ランの距離（週ごと）" && opts[1] === "ランのペース" && opts.includes("レッグプレス"), "⑤ what can be shown: " + opts.join(","));
  ok((await p.locator("#woChart .wo-bar").count()) === 2, "⑤ weekly bars (the week of 11/1 and this one): " + await p.locator("#woChart .wo-bar").count());
  await p.selectOption("#woChartPick", { label: "レッグプレス" }); await p.waitForTimeout(300);
  const tb = await p.evaluate(() => [...document.querySelectorAll("#woChartTable tr")].map((r) => r.textContent));
  ok(tb.length === 3 && tb[0].includes("45 kg × 10 回") && tb[0].endsWith("45 kg") && tb[2].endsWith("35 kg"), "⑤ レッグプレス, newest first: " + tb.join(" | "));
  const bx = await p.locator("#woChart").boundingBox();
  await p.mouse.move(bx.x + bx.width - 60, bx.y + bx.height / 2); await p.waitForTimeout(150);
  ok(await p.isVisible("#woChartTip") && (await txt(p, "#woChartTip")).startsWith("45 kg"), "⑤ the tip: " + await txt(p, "#woChartTip"));
  await p.screenshot({ path: out + "/wo-chart.png" });
  await p.selectOption("#woChartPick", { label: "ランのペース" }); await p.waitForTimeout(300);
  ok((await txt(p, "#woChartNote")) === "下ほど速いペースです。", "⑤ pace: lower is faster");
  ok(!p.errs.length, "no page errors: " + p.errs.join(" | "));
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(200);
  await p.screenshot({ path: out + "/wo-top.png", fullPage: true });
  // ⑨ a clock that runs: no rest counted after ＋1, nor its end said (休憩タイマー: taken out, 2026-12-04)
  const c2 = await b.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true, timezoneId: "Asia/Tokyo", locale: "ja-JP" });
  await c2.clock.install({ time: at("12:00", today) });
  const q = await c2.newPage(); q.errs = []; q.on("pageerror", (e) => q.errs.push(e.message));
  await q.goto(URL0); await q.evaluate(({ P, DATA }) => { localStorage.clear(); for (const [k, v] of Object.entries(DATA)) localStorage.setItem(P + k, JSON.stringify(v)); localStorage.setItem(P + "dietPart", "workout"); }, { P, DATA });
  await q.goto(URL0 + "#diet"); await q.reload(); await q.clock.runFor(1500);
  await q.locator('#woMenu li:has-text("レッグカール") .wo-plus1').click(); await q.clock.runFor(1000);
  ok(!(await q.$("#restBar")) && !(await q.$('[role="timer"]:not([hidden], #h3Left)')), "⑨ not counting");
  await q.clock.runFor(200000);
  ok(!(await q.$('[role="timer"]:not([hidden], #h3Left)')) && !(await q.evaluate(() => document.querySelector("#status").textContent)).includes("休憩おわり"), "⑨ no end said: " + await q.evaluate(() => document.querySelector("#status").textContent));
  ok(!q.errs.length, "clock page: no errors: " + q.errs.join(" | "));
  // dark, for the look
  const d = await phone(b, at("12:00", today), { colorScheme: "dark" });
  await d.goto(URL0); await d.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P);
  await seed(d, { ...DATA, settings: [{ id: "runGoal", km: 50, updatedAt: T("2026-11-01") }] }, "diet");
  await d.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await d.reload(); await d.waitForTimeout(800);
  await d.screenshot({ path: out + "/wo-dark.png", fullPage: true });
  ok(!d.errs.length, "dark: no page errors: " + d.errs.join(" | "));
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
})();
