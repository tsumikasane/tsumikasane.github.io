// きょう まだ・完了 (the user's call, 2026-11-25), at the page itself (8765) and as a user would: the bar at the foot, the
// tiles of each part, a tile with its record put in today or opened today in 完了, the presses that don't count, a check
// on a tile (it stays a moment, then goes), メモ written, the next day, another device's, the guide and the settings' words
// (both taken out at the user's calls; the settings' words, 2026-12-07: none there now)
// (天気・きょうのタイムライン・メモ・リンク, the ones opened and written here, on つみかさね's page since the user's call,
// 2026-12-09: 目標's head and 睡眠's opened in their place; a plain tile's name looked at, the next morning: きのうの書き忘れ's
// since きのうのまとめ was taken out at the user's call, 2026-12-11, till it was taken out too, 2026-12-15: no plain tile on
// つみあげる now, so the next morning: neither of them there, 完了 empty)
// (家計簿's, 予算の残り's and バイト's tiles in one, お金, since the user's call, 2026-12-10, homeokane: お金 in まだ at first;
// another device's 家計簿 opened (saved before) puts お金 in 完了)
const { chromium } = require("playwright");
const { URL0, P, phone, seed } = require("./lib");
const { part, partNow, toTile, allTiles } = require("./parts");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-11-25", Y = "2026-11-24", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const shown = (p) => p.$$eval("#homeTiles > .tile", (l) => l.map((t) => t.dataset.tile));
const setting = (p, id) => p.evaluate(({ P, id }) => JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id) || null, { P, id });
// the parts nudged at the foot, as they are (the class is on for a moment only)
const bumps = (p) => p.evaluate(() => { if (!window.__bumps) { window.__bumps = []; new MutationObserver((l) => { for (const m of l) if (m.target.classList.contains("hp-bump")) window.__bumps.push(m.target.dataset.part); }).observe(document.getElementById("homeParts"), { subtree: true, attributes: true, attributeFilter: ["class"] }); } return [...new Set(window.__bumps.splice(0))]; });
const none = (p) => p.evaluate(() => document.querySelector("#homeTiles .tiles-none")?.textContent || null);
// a Wednesday: yesterday's 日記 and 勉強, two ルーティーン, a ToDo due today, a plan today (put in yesterday), a goal; today, a
// 固定費 put in by itself and last night's おやすみ (on today's record, put in last night)
const data = () => ({
  journal: [{ id: Y, date: Y, text: "きのうの日記", createdAt: T(Y, "21:00") }],
  // (勉強 on the 6 days to yesterday, none today: the next morning, 勉強 in きのうの書き忘れ, 2026-12-11, till it was taken
  // out, 2026-12-15: no きのうの書き忘れ now)
  study: [{ id: "s0", date: Y, minutes: 30, createdAt: T(Y, "20:00") },
    ...["2026-11-19", "2026-11-20", "2026-11-21", "2026-11-22", "2026-11-23"].map((d, i) => ({ id: "s" + (i + 1), date: d, minutes: 30, createdAt: T(d, "20:00") }))],
  routines: [{ id: "r1", name: "散歩", createdAt: 1 }, { id: "r2", name: "ストレッチ", createdAt: 2 }],
  todos: [{ id: "t1", text: "歯医者の予約", done: false, due: DAY, createdAt: T(Y, "09:00") }, { id: "t2", text: "部屋の掃除", done: false, due: "", createdAt: T(Y, "09:00") }],
  events: [{ id: "e1", date: DAY, title: "打ち合わせ", time: "15:00", endTime: "16:00", createdAt: T(Y, "10:00") }],
  goals: [{ id: "g1", title: "本を24冊読む", criterion: "24冊", deadline: "2027-01-31", depth: 2, done: false, createdAt: T("2026-11-01", "09:00") }],
  expenses: [{ id: "x0", date: DAY, kind: "out", category: "住居", amount: 60000, fixed: "f1", createdAt: T(DAY, "00:01") }],
  bodyDays: [{ id: DAY, date: DAY, bed: "23:30", createdAt: T(Y, "23:30") }],
});
async function open(b, when, d = data(), o = {}) {
  const p = await phone(b, new Date(when), { deviceScaleFactor: 1, ...o });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await seed(p, d, "home"); await p.waitForTimeout(900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  let p = await open(b, `${DAY}T10:00:00+09:00`);

  // the bar: まだ and 完了 at the foot, まだ at first; on きょう alone
  const bar = await p.evaluate(() => { const x = document.getElementById("homeParts"), r = x.getBoundingClientRect();
    return { on: getComputedStyle(x).display, words: [...x.querySelectorAll("button")].map((y) => y.textContent + (y.getAttribute("aria-pressed") === "true" ? "*" : "")).join("|"), label: x.getAttribute("aria-label"), bottom: Math.round(innerHeight - r.bottom), tabTop: Math.round(document.querySelector(".menu").getBoundingClientRect().top), barBottom: Math.round(r.bottom) }; });
  ok(bar.on === "flex" && bar.words === "まだ*|完了" && bar.label === "つみあげるのタイルの表示の切り替え" /* (the page called つみあげる since 2026-11-30, the user's call) */ && bar.barBottom <= bar.tabTop, "the bar: まだ・完了 over the tab bar, まだ at first", bar);
  // every tile まだ at first: nothing of today's yet (yesterday's 日記 and 勉強, a 固定費, last night's おやすみ don't count)
  const all0 = await shown(p);
  ok(["journal", "study", "okane", "todo", "routine"].every((k) => all0.includes(k)) && !["h4sleep", "weather", "h3line", "h4memo", "h5links", "goal", "money", "h3spend", "job"].some((k) => all0.includes(k)),
    "まだ: every tile at first (yesterday's, a 固定費, last night's おやすみ: not today's put in; 天気・きょうのタイムライン・メモ・リンク・目標 on つみかさね's page)", all0);
  await part(p, "done");
  // (完了 with none yet: nothing there, the grid hidden; its words, 「きょう完了したタイルは、まだありません。…」: taken out at the
  // user's call, 2026-12-09)
  const empty = await p.evaluate(() => { const g = document.getElementById("homeTiles"); return { hidden: g.hidden, kids: g.children.length, words: /きょう完了したタイルは/.test(document.body.innerText) }; });
  ok((await shown(p)).length === 0 && (await none(p)) === null && empty.hidden && empty.kids === 0 && !empty.words, "完了: none yet, nothing there (its words taken out, 2026-12-09)", empty);
  await part(p, "todo");
  ok((await allTiles(p)).length === all0.length, "both parts: the same tiles");

  // a tile opened (its page): 勉強's head goes to 勉強 (目標's, till its tile went to つみかさね's page, 2026-12-22; きょうのタイムライン's, to カレンダー, till its tile went to つみかさね's
  // page, 2026-12-09; カウントダウン's, till its tile moved to the calendar's foot, 2026-11-27; きょうの予定's, till its tile
  // was taken out at the user's call, 2026-12-03); kept with the account; back on きょう, in 完了
  await p.click('#homeTiles > .tile[data-tile="study"] .tile-head'); await p.waitForTimeout(700);
  ok((await p.evaluate(() => document.documentElement.dataset.tab)) === "study", "勉強's head: 勉強");
  ok(JSON.stringify(await p.evaluate(() => getComputedStyle(document.getElementById("homeParts")).display)) === '"none"', "the bar: not on 勉強");
  const hd = await setting(p, "homeDone");
  ok(hd && hd.day === DAY && JSON.stringify(hd.keys) === '["study"]', "opened: kept (設定 homeDone: the day and the tile)", hd);
  await p.click('.menu button[data-tab="home"]'); await p.waitForTimeout(2600);
  ok(!(await shown(p)).includes("study") && (await toTile(p, "study")) === "done", "back on きょう: 勉強 in 完了");
  await part(p, "todo");

  // another opened: お金's head (睡眠's till its tile was taken out, 2026-12-29; 天気's, its page a sheet, till its tile went to つみかさね's page,
  // 2026-12-09)
  await p.click('#homeTiles > .tile[data-tile="okane"] .tile-head'); await p.waitForTimeout(700);
  ok((await p.evaluate(() => document.documentElement.dataset.tab)) === "money", "お金's head: 家計簿・バイト");
  await p.click('.menu button[data-tab="home"]'); await p.waitForTimeout(2600);
  ok(!(await shown(p)).includes("okane") && JSON.stringify((await setting(p, "homeDone")).keys) === '["study","okane"]', "お金: in 完了", (await setting(p, "homeDone")).keys);

  // (a press that opens nothing, メモ's 書く then やめる, not counted, and a plain tile looked at, リンク's name, counted: here
  // till メモ and リンク went to つみかさね's page, 2026-12-09; a plain tile's name, きのうの書き忘れ's, the next morning below)

  // a check on ルーティーン's tile: stays while in use and a moment after, then goes, 完了 nudged; not kept as opened
  await bumps(p);
  await p.click('.tile[data-tile="routine"] button[data-rt="r1"]'); await p.waitForTimeout(600);
  await p.click('.tile[data-tile="routine"] button[data-rt="r2"]'); await p.waitForTimeout(1600);
  ok((await shown(p)).includes("routine"), "ルーティーン: two checked, the tile still there while in use");
  await p.waitForTimeout(1000);
  ok(!(await shown(p)).includes("routine") && JSON.stringify(await bumps(p)) === '["done"]', "ルーティーン: then in 完了, 完了 nudged");
  ok(!(await setting(p, "homeDone")).keys.includes("routine"), "ルーティーン: by its record, not kept as opened");
  // its checks taken off (from 完了): back to まだ
  await part(p, "done");
  ok((await shown(p)).includes("routine"), "完了: ルーティーン there");
  await p.click('.tile[data-tile="routine"] button[data-rt="r1"]'); await p.waitForTimeout(300);
  await p.click('.tile[data-tile="routine"] button[data-rt="r2"]'); await p.waitForTimeout(2700);
  ok(!(await shown(p)).includes("routine") && JSON.stringify(await bumps(p)) === '["todo"]', "checks taken off: gone from 完了, まだ nudged");
  await part(p, "todo");
  ok((await shown(p)).includes("routine"), "まだ: ルーティーン back");

  // a ToDo checked on its tile: in 完了 (one done today)
  await p.click('.tile[data-tile="todo"] [data-td="t1"]'); await p.waitForTimeout(2900);
  ok(!(await shown(p)).includes("todo") && (await toTile(p, "todo")) === "done", "ToDo checked on the tile: in 完了");
  await part(p, "todo");

  // (メモ written, staying while its field was in use and going once kept: here till メモ went to つみかさね's page, 2026-12-09)

  // a record put in elsewhere: 日記 written today
  await p.evaluate((P) => { const k = P + "journal", l = JSON.parse(localStorage.getItem(k) || "[]"); l.push({ id: "2026-11-25", date: "2026-11-25", text: "きょうは晴れ", createdAt: Date.now() }); localStorage.setItem(k, JSON.stringify(l)); }, P);
  await p.reload(); await p.waitForTimeout(900);
  ok((await partNow(p)) === "todo" && !(await shown(p)).includes("journal"), "日記 written today: not in まだ (まだ, as the app opens)");
  await part(p, "done");
  const done1 = await shown(p);
  ok(["study", "okane", "todo", "journal"].every((k) => done1.includes(k)) && !done1.includes("routine"), "完了: the ones opened and the ones recorded", done1);
  await p.screenshot({ path: out + "/hp-done.png" });
  await part(p, "todo");
  await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(400);
  const foot = await p.evaluate(() => { const l = [...document.querySelectorAll("#homeTiles > .tile, #h2Dock:not([hidden])")].pop(); return [Math.round(l.getBoundingClientRect().bottom), Math.round(document.getElementById("homeParts").getBoundingClientRect().top)]; });
  ok(foot[0] <= foot[1], "the last tile clear of the bar, scrolled to the foot", foot);
  await p.screenshot({ path: out + "/hp-todo-foot.png" });

  // the gear's sheet: no words on まだ・完了 (「下の「まだ」「完了」では、…」 under タイルの出し方, taken out at the user's call,
  // 2026-12-07: homeshownote; the guide, このページでできること, 2026-11-30)
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(200);
  await p.click("#homeSettings"); await p.waitForTimeout(700);
  ok(!(await p.textContent("#h2Set")).includes("下の「まだ」「完了」では"), "the settings: no 「下の「まだ」「完了」では、…」 (taken out)");
  await p.click("#sheetCancel").catch(() => {}); await p.keyboard.press("Escape"); await p.waitForTimeout(500);
  ok(!p.errs.length, "no page errors", p.errs);

  // the next day: all まだ again (yesterday's opened ones kept, not read)
  await p.context().clock.setFixedTime(new Date("2026-11-26T08:00:00+09:00"));
  await p.reload(); await p.waitForTimeout(900);
  const next = await shown(p);
  ok(["study", "okane", "todo", "journal", "routine"].every((k) => next.includes(k)) && (await setting(p, "homeDone")).day === DAY, "the next day: every tile まだ again", next);
  await part(p, "done");
  ok((await shown(p)).length === 0, "the next day: 完了 empty");
  // (a plain tile looked at counting: きのうの書き忘れ's name, till it was taken out at the user's call, 2026-12-15;
  // きのうのまとめ's, 2026-12-11; リンク's, on つみかさね's page since 2026-12-09. No plain tile on つみあげる now)
  await part(p, "todo");
  ok(!next.includes("h5yday") && !next.includes("missed") && !/きのうのまとめ|きのうの書き忘れ/.test(await p.$eval("#homeTiles", (e) => e.innerText)), "the next morning: no きのうのまとめ (taken out 2026-12-11), no きのうの書き忘れ though 勉強 is missing yesterday (taken out 2026-12-15)", next);
  await p.close();

  // another device's: the tiles it opened (synced as 設定), in 完了 here too; all in 完了: まだ says so. (ダイエット goes by its
  // からだ・食事・運動 all done today alone, not by being opened (the user's call, 2026-12-04): today's 体重, a meal, and the
  // Wednesday's menu, a run of 5 km and its three moves of 3 sets, put in)
  // (and 睡眠, ダイエット's 4th part since 2026-12-28)
  const diet3 = {
    bodyDays: [{ id: DAY, date: DAY, bed: "23:30", wake: "07:00", createdAt: T(DAY, "07:00") }],
    weights: [{ id: DAY, date: DAY, kg: 61.8, createdAt: T(DAY, "07:30") }],
    meals: [{ id: "m1", date: DAY, slot: "朝食", text: "パンとたまご", createdAt: T(DAY, "08:00") }],
    workouts: [{ id: "w1", date: DAY, type: "ランニング", km: 5, minutes: 32, createdAt: T(DAY, "07:00") },
      ...["ヒップアブダクション", "ショルダープレス", "バックプランク"].map((exercise, i) => ({ id: "w" + (i + 2), date: DAY, type: "筋トレ", exercise, sets: 3, kg: 20, reps: 20, createdAt: T(DAY, "07:40") }))],
  };
  p = await open(b, `${DAY}T10:00:00+09:00`, { ...data(), ...diet3, settings: [{ id: "homeDone", day: DAY, keys: ["study", "money"], updatedAt: T(DAY, "09:00") }] });
  ok(!(await shown(p)).includes("study") && !(await shown(p)).includes("okane"), "opened on another device: not in まだ here (家計簿 opened there before お金: お金)");
  const every = await shown(p);
  await p.evaluate(({ P, every, DAY }) => { const l = JSON.parse(localStorage.getItem(P + "settings") || "[]"); l.push({ id: "homeDone", day: DAY, keys: every, updatedAt: Date.now() }); localStorage.setItem(P + "settings", JSON.stringify(l.filter((x, i, a) => x.id !== "homeDone" || i === a.length - 1))); }, { P, every: [...every, "study", "money"], DAY });
  await p.reload(); await p.waitForTimeout(900);
  const bare = await p.evaluate(() => ({ hidden: document.getElementById("homeTiles").hidden, said: document.body.innerText.includes("きょうのタイルは、すべて完了しました。") }));
  ok((await shown(p)).length === 0 && (await none(p)) === null && bare.hidden && !bare.said, "every tile done: まだ nothing (its words, 「きょうのタイルは、すべて完了しました。」, taken out at the user's call, 2026-12-18), the grid hidden", { none: await none(p), ...bare });
  await p.close();

  // a wide screen: the bar at the foot of the column, beside the sidebar
  p = await open(b, `${DAY}T10:00:00+09:00`, data(), { viewport: { width: 1180, height: 820 }, isMobile: false, hasTouch: false });
  const wide = await p.evaluate(() => { const r = document.getElementById("homeParts").getBoundingClientRect(); return [Math.round(r.left), Math.round(innerHeight - r.bottom), getComputedStyle(document.getElementById("homeParts")).display]; });
  ok(wide[0] >= 272 && wide[1] < 40 && wide[2] === "flex", "wide: at the foot of the column", wide);
  await p.screenshot({ path: out + "/hp-wide.png" });
  ok(!p.errs.length, "no page errors (wide)", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
