// きょう その3 ①〜⑩, through the hook build at 8801 and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8801/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("./data");
const { part, partNow, toTile, allTiles } = require("../homeparts/parts");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const flat = (s) => (s ?? "").replace(/[\s  ]+/g, "");
const tileTxt = (p, k) => p.evaluate((k) => document.querySelector(`.tile[data-tile="${k}"]`)?.innerText ?? null, k).then(flat);
// (⑦'s tile: お金's 今月の予算 since the user's call, 2026-12-10, homeokane: 家計簿's, 今月の予算's and バイト's in one, in 完了
// with a 家計簿 record today: looked for in the part it is in, the part shown before shown again)
async function budgetTxt(p) {
  const was = await partNow(p);
  await toTile(p, "okane");
  const t = await p.evaluate(() => document.querySelector('.tile[data-tile="okane"] .dt-col[data-col="budget"]')?.innerText ?? null);
  await part(p, was);
  return flat(t);
}
const H = (p, f, ...a) => p.evaluate(({ f, a }) => window.__h3[f](...a), { f, a });
const lsSet = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "settings") || "[]"), P);
const lsOf = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
(async () => {
  const b = await chromium.launch();
  let p = await phone(b, new Date("2026-11-14T13:30:00+09:00"), { deviceScaleFactor: 1 });
  await seed(p, D.all(), "home"); await p.waitForTimeout(1000);
  const keys = await p.$$eval("#homeTiles > .tile", (l) => l.map((t) => t.dataset.tile));
  const every = await allTiles(p);
  ok(every.includes("okane") && !every.includes("h3spend") && !keys.includes("h3line") && !keys.includes("h3theme") && !keys.includes("h3water") && !keys.includes("h3now"), "the new tiles on きょう (②, ③ and ⑧ taken out; ① and ⑥ on つみかさね's page; ⑦ in お金 since 2026-12-10)", { keys, every })
  // ⑤ 今週のまとめ and ⑩ きょうの記録 (the user's call, 2026-11-26), ④ 続けている記録 (2026-11-27) and ① the year's ring,
  // 2026年 (2026-12-09, tsumiyearring): on つみかさね's page, ④ then ① under the others, not on きょう; ⑥ きょうのタイムライン
  // after them there (with 天気, メモ and リンク: the user's call, 2026-12-09, tsumimoved)
  const onTs = await p.$$eval("#tsTiles > .tile", (l) => l.map((t) => t.dataset.tile));
  ok(!keys.includes("h3recs") && !keys.includes("h3week") && !keys.includes("tssum") && !keys.includes("h3streak") && !keys.includes("h3time") && onTs.includes("h3recs") && onTs.includes("tssum") && !onTs.includes("h3week") && onTs.join().includes("h3streak,h3time,weather,h3line"), "⑤⑩④①⑥ on つみかさね's page, not on きょう", { keys, onTs });;
  // ① time: the year alone, as a ring (きょう・今週・今月 taken out at the user's call, 2026-11-23, tools/REMOVED.md); its tile
  // on つみかさね's page since 2026-12-09
  const pr = await H(p, "prog", "2026-11-14T12:00:00+09:00");
  ok(pr.y === 2026 && pr.year === 86 && !("yearLeft" in pr) && Math.abs(pr.f - 317.5 / 365) < 1e-9 && !("day" in pr) && !("week" in pr) && !("month" in pr), "① the year gone (no day, week or month; the days left in it gone with the last day's words, 2026-12-03)", pr);
  const tt = await tileTxt(p, "h3time");
  // (the year under the per cent and the days left under the ring: taken out at the user's call, 2026-12-03, tools/REMOVED.md;
  // the ring still read out by its year. Its name the year, 2026年, since 2026-12-07: 時間の進み till then)
  // (beside the ring since the user's call, 2027-01-01: what is left of the year, tsumiyearleft)
  ok(tt === "2026年87%残り1,138時間30分0秒", "① its tile: named 2026年, the year's ring, its per cent alone in it (no 2026年 under it, no あと47日); beside it 残り 1,138時間30分0秒", tt);
  const rg = await p.$eval('#tsTiles > .tile[data-tile="h3time"]', (t) => { const r = t.querySelector(".h3-ring"), d = (r?.querySelector(".arc")?.getAttribute("stroke-dasharray") || "0 1").split(" ").map(Number); return { v: r?.getAttribute("aria-valuenow"), l: r?.getAttribute("aria-label"), f: d[0] / d[1], rows: t.querySelectorAll("li, .h3-bar").length }; });
  ok(rg.v === "87" && rg.l === "2026年" && Math.abs(rg.f - 317.5625 / 365) < 1e-4 && rg.rows === 0, "① the ring as far as the year has gone, no bars", rg);
  const ends = [await H(p, "timeTile", "2026-12-31T22:00:00+09:00"), await H(p, "timeTile", "2027-01-01T00:00:00+09:00")];
  ok(ends[0].t === "2026年99%残り2時間0分0秒" && ends[0].arc && ends[1].t === "2027年0%残り8,760時間0分0秒" && !ends[1].arc, "① the year's last day (no 「きょうが最後の日」, 2026-12-03), and its first moment (no arc; named 2027年, no あと364日)", ends);
  // ② 水分 and ③ きょうのテーマ: taken out at the user's call (2026-11-20, tools/REMOVED.md)
  ok(!(await p.$('.tile[data-tile="h3water"]')) && !(await p.$('.tile[data-tile="h3theme"]')) && !(await p.$(".h3-theme-in")) && !(await p.$(".h3-plus")), "②③ gone");
  // ④ streaks
  const st = await H(p, "streaks");
  ok(st.length === 2 && st[0].k === "journal" && st[0].n === 4 && !st[0].today && st[1].k === "weight" && st[1].n === 3 && st[1].today, "④ 日記 4 (today not yet), 体重 3", st);
  const stT = await p.evaluate(() => document.querySelector('#tsTiles .tile[data-tile="h3streak"]')?.textContent.replace(/[\s  ]+/g, "") ?? null);
  ok(stT && stT.startsWith("続けている記録") && stT.includes("日記4日きょう記録すると5日"), "④ its tile, on つみかさね's page", stT);
  // ⑤ week (Sunday first, as the app starts): 11/08〜11/14 against 11/01〜11/07 (how many days of the week, days, is no
  // more given since the line over the rows, 「今週の○日間…」, was taken out at the user's call, 2026-12-15)
  const wk = await H(p, "week");
  ok(wk.days === undefined && wk.was === undefined && wk.study === 90 && wk.move === 2 && wk.spend === 800 && wk.done === 1, "⑤ this week, no last week's beside it (taken out at the user's call, 2026-12-29)", wk);
  // (its tile, まとめ's 今週 since the user's call, 2026-12-10: 今週・今月・ことしのまとめ in one, 今週 at first, tsumisum)
  ok((await tileTxt(p, "tssum")).includes("勉強1時間30分運動2日") && !(await tileTxt(p, "tssum")).includes("先週"), "⑤ its tile, まとめ's 今週: this week's alone, no 先週", await tileTxt(p, "tssum"));
  // ⑥ timeline
  const ln = await tileTxt(p, "h3line");
  // (案C since the user's call, 2026-12-10, tsumilinec: the next big, the others to come under it; the minutes to it,
  // 「あと ○ 分」, taken out at the user's call, 2026-12-17, tools/REMOVED.md)
  ok(ln.startsWith("きょうのタイムライン15:00洗濯") && !ln.includes("あと1時間30分") && ln.endsWith("18:30友だちとごはん〜20:00") && !ln.includes("歯医者"), "⑥ the next big, the one to come under it", ln);
  ok(await p.$$eval('.tile[data-tile="h3line"] .h3-day-blk', (l) => l.map((x) => x.classList.contains("past")).join() === "true,false"), "⑥ the one over faded (on the band alone)");
  // ⑦ spend: what is left of the month's budget (the user's call, 2026-11-18): 60000 − 20000 − 800 today = 39200
  const sp = await H(p, "spend");
  ok(sp.budget === 60000 && sp.spent === 20800 && sp.left === 39200 && sp.next === null, "⑦ the month's rest", sp);
  // (its name 今月の予算, 使えるお金 till then, and the number alone, 「今月あと使える」 under it taken out: the user's call,
  // 2026-12-07, homebudgetname)
  const bt = await budgetTxt(p);
  ok(bt === "今月の予算39,200円", "⑦ its place on お金 (its 今月の予算: the number alone)", bt);
  // ⑧ 次にすること: taken out at the user's call (2026-11-27, tools/REMOVED.md): no tile, nor its button, with a ToDo late
  // (請求書を送る) that it showed first; the ToDo itself on ToDo's tile still
  ok(!(await p.$('.tile[data-tile="h3now"]')) && !(await p.$(".h3-nowbtn")) && !(await p.textContent("#homeTiles")).includes("次にすること"), "⑧ gone (taken out)");
  await p.click('#homeParts [data-part="done"]'); await p.waitForTimeout(600); // (ToDo's tile in 完了: one done today)
  ok((await tileTxt(p, "todo")).includes("期限切れ1請求書を送る"), "⑧ the late ToDo on ToDo's tile still", await tileTxt(p, "todo"));
  await p.click('#homeParts [data-part="todo"]'); await p.waitForTimeout(600);
  // ⑩ records: 日記 not yet, 体重 done, 勉強 done, 運動 not today, 食事 none kept
  const rc = await H(p, "recs");
  ok(JSON.stringify(rc.map((x) => [x.k, x.done])) === JSON.stringify([["journal", false], ["weight", true], ["workout", false], ["study", true]]), "⑩ the kinds kept and done", rc);
  await p.click('.menu button[data-tab="tsumi"]'); await p.waitForTimeout(600); // (on つみかさね's page since 2026-11-26)
  ok((await tileTxt(p, "h3recs")).startsWith("きょうの記録2/4"), "⑩ its tile", await tileTxt(p, "h3recs"));
  await p.click('.h3-rec[data-k="workout"]'); await p.waitForTimeout(700);
  ok((await p.textContent("#sheetTitle")) === "運動を記録", "⑩ a kind not done opens its form", await p.textContent("#sheetTitle"));
  await p.click("#sheetCancel"); await p.waitForTimeout(500);
  await p.click('.menu button[data-tab="home"]'); await p.waitForTimeout(600);
  // ⑨ the greeting was taken out (the user's call, 2026-11-16): none under the date, nor its switch
  ok(!(await p.$("#h3Greet")), "⑨ no greeting (taken out)");
  await p.screenshot({ path: out + "/h3-home.png", fullPage: true });
  // the settings: no switch for it
  await p.click("#homeSettings"); await p.waitForTimeout(600);
  ok(!(await p.$("#h3WaterGoal")) && !(await p.textContent("#h3Set")).includes("水分"), "② no word on the water tile in the gear's sheet (taken out)");
  ok(!(await p.$("#h3GreetOn")) && !(await p.textContent("#h3Set")).includes("あいさつ"), "⑨ no switch for it (taken out)");
  await p.click("#sheetCancel").catch(() => {}); await p.keyboard.press("Escape"); await p.waitForTimeout(500);
  await p.evaluate(() => window.scrollTo(0, 0));
  // hidden tiles: not in ほかのページ
  ok(!(await p.$('.h2-dock-btn[data-dock^="h3"]')), "not in ほかのページ");
  ok(!p.errs.length, "no page errors", p.errs);
  await p.close();
  // the morning, nothing to do: おはよう, ひと休み; the evening: こんばんは
  p = await phone(b, new Date("2026-11-14T07:00:00+09:00"), { deviceScaleFactor: 1 });
  await seed(p, { journal: D.all().journal, bodyDays: [{ id: D.DAY, date: D.DAY, water: 600, createdAt: D.T(D.DAY, 7) }], settings: [{ id: "bd2Water", goal: 1500 }] }, "home"); await p.waitForTimeout(800);
  ok(!(await p.$('.tile[data-tile="h3water"]')) && !(await p.$('.tile[data-tile="h3theme"]')), "②③ not back, with からだ's water and its aim put in before");
  ok(!(await p.$('.tile[data-tile="h3now"]')) && !(await p.textContent("#homeTiles")).includes("ひと休み"), "⑧ not back with nothing to do (no ひと休み)");
  ok((await tileTxt(p, "h3line")).includes("なし") && (await budgetTxt(p)) === "今月の予算まだ", "⑥⑦ none");
  await p.emulateMedia({ colorScheme: "dark" }); await p.waitForTimeout(200);
  await p.screenshot({ path: out + "/h3-dark.png", fullPage: true });
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "no sideways scroll");
  ok(!p.errs.length, "no page errors (morning)", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
