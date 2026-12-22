// きょう ①〜④: 予定のこれから, バイト, きょうの運動, すぐに記録 (① with きょうの予定's tile, taken out at the user's call,
// 2026-12-03, tools/REMOVED.md: no tile, a saved order naming it read past; the plans in きょうのタイムライン)
// (天気 and きょうのタイムライン on つみかさね's page since the user's call, 2026-12-09: 天気 not in つみあげる's order; the
// timeline looked at there, drawn again there as the minute turns; 案C since 2026-12-10, tsumilinec: the one going on or
// next big, the minutes to it, the others to come under it, those over on the band alone)
// (家計簿's, 予算の残り's and バイト's tiles in one, お金, a whole row, since the user's call, 2026-12-10, homeokane: ② in its
// バイト column; its バイト column to 家計簿's バイト; お金 where 家計簿 was. 「次のバイト」 under the three taken out at the
// user's call, 2026-12-13: ② sees it is not there)
const { chromium } = require("playwright");
const { URL0, P, at, phone, seed, T0 } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-09";
const DATA = {
  events: [
    { id: "e1", date: today, time: "09:00", endTime: "10:00", title: "朝ゼミ", createdAt: T0 },
    { id: "e2", date: today, time: "14:00", endTime: "15:00", title: "研究室", createdAt: T0 },
    { id: "e3", date: today, time: "15:00", title: "面談", createdAt: T0 },
    { id: "e4", date: today, title: "レポート締め切り", createdAt: T0 },
    { id: "e5", date: today, time: "18:30", endTime: "20:00", title: "サークル", createdAt: T0 },
  ],
  settings: [
    { id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1200, fare: 0, night: true, cutoff: 0, payday: 25 }], wall: 1030000, updatedAt: T0 },
    { id: "home", order: ["todo", "calendar", "journal", "study", "diet", "routine", "money", "tsumi", "goal"], hidden: [], updatedAt: T0 },
  ],
  shifts: [
    { id: "s1", date: "2026-11-02", start: "10:00", end: "15:00", rest: 60, jobId: "j1", createdAt: T0 },
    { id: "s2", date: today, start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T0 },
  ],
};
const tileText = (p, key) => p.evaluate((key) => { const t = document.querySelector(`.tile[data-tile="${key}"]`); return t ? t.innerText.replace(/\s+/g, "") : null; }, key);
(async () => {
  const b = await chromium.launch();
  let p = await phone(b, at("14:15"));
  await seed(p, DATA);
  // the order: the new ones beside the ones they go with
  const order = await p.evaluate(() => [...document.querySelectorAll("#homeTiles > .tile")].map((t) => t.dataset.tile).filter((k) => !/^h\d/.test(k)).join(",")); // (きょう その3's and その4's tiles: home3, home4)
  // (カウントダウン, a half tile, at the calendar's foot since 2026-11-27: the rows packed without it)
  // (きょうの予定, a half tile, taken out at the user's call, 2026-12-03: the rows packed without it, ルーティーン up beside 勉強
  // before ダイエット and つみかさね beside 家計簿 before バイト, one left without a partner before a wide one taking the next;
  // つみかさね's tile taken out at the user's call, 2026-12-05; 目標 on つみかさね's page since 2026-12-22; 天気 first till it went to
  // つみかさね's page, 2026-12-09)
  ok(order === "todo,journal,study,routine,diet,okane", "order with a saved one (calendar in it, read past; お金 where 家計簿 was, 2026-12-10): " + order);
  // ① 予定: きょうの予定's tile taken out (2026-12-03); the plans in きょうのタイムライン (on つみかさね's page since
  // 2026-12-09), the hour now among them (the 「いま」 under the one going on: taken out at the user's call, 2026-12-18)
  await p.click('.menu button[data-tab="tsumi"]'); await p.waitForTimeout(700);
  const tl = await tileText(p, "h3line");
  await p.click('.menu button[data-tab="home"]'); await p.waitForTimeout(700);
  ok(!(await p.$('.tile[data-tile="calendar"]')) && !!tl && ["14:00研究室15:00まで", "15:00面談", "17:00カフェ〜22:00", "18:30サークル〜20:00", "終日レポート締め切り"].every((w) => tl.includes(w)) && !tl.includes("朝ゼミ"),
    "① no きょうの予定 (taken out); the plans in きょうのタイムライン (研究室 going on, big; 朝ゼミ over, on the band alone): " + tl);
  // ② バイト (お金's バイト column, since 2026-12-10; 「次のバイト」 under the three taken out at the user's call, 2026-12-13,
  // tools/REMOVED.md, homeokanenoshift: not there)
  const job = await tileText(p, "okane");
  ok(job && job.includes("バイト10,800円") && job.includes("11月分の見込み") && !job.includes("次のバイト") && !job.includes("17:00〜22:00") && !job.includes("1年の目安まで"), "② バイト (in お金; no 「次のバイト」): " + job);
  // ③ きょうの運動 (in ダイエット's 運動 since the user's call, 2026-12-22, homedietmove; each row's 回数・強度 on its right, the run's 走り方 and a move's 「○回 × ○セット」, taken out at the
  // user's call, 2026-12-07, tools/REMOVED.md: the rows a check, the 部位 and the name; the form still filled from the menu)
  let mv = await tileText(p, "diet");
  ok(mv && mv.includes("0/4") && mv.includes("ラン4km") && mv.includes("脚レッグプレス") && mv.endsWith("体幹プランク") && !/ゆっくり|セット|\d+回|\d+分/.test(mv), "③ きょうの運動 (no 回数・強度): " + mv);
  await p.locator('.mv-row[data-mv="m0"]').click(); await p.waitForTimeout(500);
  let sh = await p.evaluate(() => ({ title: sheetTitle.textContent, save: recSave.textContent, del: recDelete.closest(".card").hidden, type: reType.value, ex: reExercise.value, reps: reReps.value, sets: reSets.value, focus: document.activeElement?.id }));
  ok(sh.title === "運動を記録" && sh.save === "追加" && sh.del && sh.type === "筋トレ" && sh.ex === "レッグプレス" && sh.reps === "20" && sh.sets === "3" && sh.focus === "reWeight", "③ レッグプレス pressed: the form filled, 重さ to type", sh);
  await p.keyboard.type("40"); await p.locator("#recSave").click(); await p.waitForTimeout(700);
  const w = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "workouts") || "[]"), P);
  ok(w.length === 1 && w[0].exercise === "レッグプレス" && w[0].kg === 40 && w[0].reps === 20 && w[0].sets === 3 && w[0].date === "2026-11-09" && !("minutes" in w[0]), "③ recorded: " + JSON.stringify(w[0]));
  mv = await tileText(p, "diet");
  const msg = await p.evaluate(() => document.querySelector("#status.show, #sheetStatus.show")?.textContent || "");
  ok(mv.includes("1/4") && await p.locator('.mv-tile li.done .mv-row[data-mv="m0"]').count() === 1 && !/記録しました/.test(msg), "③ checked (運動を記録しました: taken out 2026-12-19): " + mv.slice(0, 20) + " | " + msg);
  // プランク: 60 秒 × 3, nothing to type
  await p.locator('.mv-row[data-mv="m2"]').click(); await p.waitForTimeout(500);
  sh = await p.evaluate(() => ({ ex: reExercise.value, reps: reReps.value, per: rePer.value, sets: reSets.value }));
  ok(sh.ex === "プランク" && sh.reps === "60" && sh.per === "sec" && sh.sets === "3", "③ プランク: 60 秒 × 3", sh);
  await p.locator("#sheetCancel").click(); await p.waitForTimeout(500);
  // ラン: km in, 時間 to type
  await p.locator('.mv-row[data-mv="run"]').click(); await p.waitForTimeout(500);
  sh = await p.evaluate(() => ({ type: reType.value, km: reDist.value, focus: document.activeElement?.id }));
  ok(sh.type === "ランニング" && sh.km === "4" && sh.focus === "reMin", "③ ラン: 4 km, 時間 to type", sh);
  await p.keyboard.type("28"); await p.locator("#recSave").click(); await p.waitForTimeout(700);
  mv = await tileText(p, "diet");
  ok(mv.includes("2/4"), "③ ラン recorded: " + mv.slice(0, 24));
  // ④ すぐに記録 was taken out (the user's call, 2026-11-19)
  ok(!(await p.$('.tile[data-tile="quick"]')) && !(await p.$(".qk")), "④ no すぐに記録 (taken out)");
  // お金's バイト column opens 家計簿 at バイト (the バイト tile's head till 2026-12-10)
  await p.locator('.tile[data-tile="okane"] .dt-col[data-col="job"]').click(); await p.waitForTimeout(600);
  ok(await p.evaluate(() => document.documentElement.dataset.tab === "money" && !document.getElementById("moneyJob").hidden), "② お金's バイト column opens 家計簿's バイト");
  await p.goto(URL0 + "#home"); await p.reload(); await p.waitForTimeout(600);
  await p.screenshot({ path: out + "/home-393.png", fullPage: true });
  ok(!p.errs.length, "no page errors", p.errs);
  await p.close();
  // no jobs, no menu kept: お金 says nothing of how to begin (2026-12-10); 16:40 the past ones fade
  p = await phone(b, at("16:40"));
  await seed(p, { events: DATA.events });
  await p.click('.menu button[data-tab="tsumi"]'); await p.waitForTimeout(700); // (きょうのタイムライン on つみかさね's page since 2026-12-09)
  ok(!(await p.$('.tile[data-tile="calendar"]')) && (await tileText(p, "h3line")).includes("18:30サークル20:00まで") && !(await tileText(p, "h3line")).includes("あと1時間50分"), "① 16:40: no きょうの予定 (taken out); きょうのタイムライン's next, till when (the minutes to it taken out, 2026-12-17)");
  await p.click('.menu button[data-tab="home"]'); await p.waitForTimeout(700);
  ok(!(await tileText(p, "okane")).includes("バイト先を決めると"), "② no jobs: お金 says nothing of how to begin (taken out at the user's call, 2026-12-10)");
  const order2 = await p.evaluate(() => [...document.querySelectorAll("#homeTiles > .tile")].map((t) => t.dataset.tile).filter((k) => !/^h\d/.test(k)).join(",")); // (きょう その3's and その4's tiles: home3, home4)
  ok(order2 === "todo,journal,study,routine,diet,okane", "order with none saved (the rows packed, as above): " + order2);
  await p.screenshot({ path: out + "/home-393-b.png", fullPage: true });
  ok(!p.errs.length, "no page errors", p.errs);
  await p.close();
  // the minute turning: drawn again (きょうの予定's あと45分 to あと44分 till its tile was taken out, 2026-12-03: きょうのタイムライン's
  // いま now, on つみかさね's page since 2026-12-09, drawn again there while the page shows)
  p = await phone(b, at("14:15"));
  await seed(p, { events: DATA.events }, "tsumi");
  await p.clock.setFixedTime(at("14:16"));
  await p.waitForTimeout(61000);
  const ev3 = await p.evaluate(() => parseFloat(document.querySelector('#tsTiles > .tile[data-tile="h3line"] .h3-day-now')?.style.left));
  ok(Math.abs(ev3 - (14 * 60 + 16 - 360) / 10.8) < 0.05, "① a minute on, drawn again: the line now at 14:16 on the band: " + ev3);
  await p.close();
  // 320 and dark, for a look
  for (const [name, o] of [["home-320", { viewport: { width: 320, height: 640 } }], ["home-393d", { colorScheme: "dark" }]]) {
    p = await phone(b, at("14:15"), o);
    await seed(p, DATA);
    await p.screenshot({ path: `${out}/${name}.png`, fullPage: true });
    const over = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    ok(!over && !p.errs.length, `${name}: nothing wider than the screen, no errors`, p.errs);
    await p.close();
  }
  await b.close();
  console.log(fails ? `${fails} FAILED` : "all OK");
})();
