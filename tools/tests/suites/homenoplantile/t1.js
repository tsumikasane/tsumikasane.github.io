// つみあげる's きょうの予定 (the user's call, 2026-12-03): 「つみあげるページの今日の予定タイルを削除して」. The tile taken out:
// on つみあげる neither in まだ nor in 完了, no tile of that name; not in the gear's list of tiles; in no タイルの見本 (シンプル
// 「天気・ToDo・タイムライン」 since きょうのタイムライン was put in it, 2026-12-03; 予定とToDo's words 「ToDo・タイムライン・バイトなど」); a saved order, hidden list, fold list and today's
// opened list naming it (from before) read past: the others in their order, the hidden one hidden, none folded, no errors.
// The plans themselves kept: きょうのタイムライン (alike, so kept) with each of today's and いま among them, its head to
// カレンダー at today with today's plans there, the plans in the account as they were. With nothing saved, the app's own
// order without it. Two half tiles to a row as before: one left without a partner before a wide one takes the next half
// one up beside it (the user's call), so with this half tile gone ルーティーン comes up beside 勉強 (and, つみかさね's tile taken
// out too, 2026-12-05, 家計簿 left without a partner before バイト, the next half one up beside it). No sideways scroll; no errors; the real notification server never asked
// (天気 and きょうのタイムライン on つみかさね's page since the user's call, 2026-12-09: きょうのタイムライン looked at there; シンプル
// 「ToDo」 and 予定とToDo 「ToDo・バイト」 since then; 睡眠 the tile opened today in 完了 in 天気's place. 家計簿's, 予算の残り's
// and バイト's tiles in one, お金, a whole row, since the user's call, 2026-12-10, homeokane: お金 where 家計簿 was, alone on
// its row; 予定とToDo 「ToDo・お金」, 記録をしっかり 「…ルーティーン・お金・睡眠など」)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { part, toTile, allTiles } = require("../homeparts/parts");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03", Y = Date.parse("2026-12-02T09:00:00+09:00");
const EVENTS = [
  { id: "e1", date: today, time: "09:00", endTime: "10:00", title: "朝ゼミ", createdAt: Y },
  { id: "e2", date: today, time: "14:00", endTime: "15:00", title: "研究室", createdAt: Y },
  { id: "e3", date: today, time: "15:00", title: "面談", createdAt: Y },
  { id: "e4", date: today, title: "レポート締め切り", createdAt: Y },
  { id: "e5", date: today, time: "18:30", endTime: "20:00", title: "サークル", createdAt: Y },
];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
// the tiles of the part showing: their keys and the names on their heads
const tilesNow = (p) => p.$$eval("#homeTiles > .tile", (l) => l.map((t) => ({ k: t.dataset.tile, name: (t.querySelector(".tile-head .lbl") || t.querySelector(".tile-head"))?.textContent.trim() ?? "" })));
// the record pages' tiles alone (not those that come only at their hours, nor その2〜その6's)
const mainOf = (keys) => keys.filter((k) => !/^h\d/.test(k) && !["tomorrow", "prep", "missed"].includes(k));
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
async function device(b, hm) {
  const p = await phone(b, at(hm, today), { deviceScaleFactor: 1 });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
(async () => {
  const b = await chromium.launch();
  // ---- 14:15, with what was saved before naming it: an order, a hidden list, a fold list and today's opened tiles
  const p = await device(b, "14:15");
  await seed(p, { events: EVENTS, settings: [
    { id: "home", order: ["weather", "todo", "calendar", "journal", "study", "diet", "move", "routine", "money", "job", "tsumi", "goal"], hidden: ["calendar", "goal"], fold: ["calendar"], updatedAt: Y },
    { id: "homeDone", day: today, keys: ["calendar", "h4sleep", "okane"], updatedAt: Date.parse(`${today}T08:00:00+09:00`) },
  ] }, "home"); await wait(p, 1200);

  // 1–3. not on つみあげる; what was saved read past
  await part(p, "todo"); const todo = await tilesNow(p);
  await part(p, "done"); const done = await tilesNow(p);
  await part(p, "todo");
  const all = [...todo, ...done];
  ok(all.length > 5 && !all.some((t) => t.k === "calendar" || t.name === "きょうの予定"), "1. no きょうの予定 on つみあげる, neither in まだ nor in 完了", all.map((t) => t.k + ":" + t.name));
  ok(mainOf(todo.map((t) => t.k)).join(",") === "todo,journal,study,routine,diet" && done.map((t) => t.k).join(",") === "okane" && !all.some((t) => t.k === "goal" || t.k === "h4sleep"),
    "2. an order, a hidden list and today's opened tiles naming it: the others in their order (two to a row, packed), 目標 (its key left hidden) on つみかさね's page, お金 (opened today) in 完了; 睡眠's key passed over (睡眠's tile: taken out at the user's call, 2026-12-29)", { todo: todo.map((t) => t.k), done: done.map((t) => t.k) });
  const rows = await p.evaluate(() => { const l = [...document.querySelectorAll("#homeTiles > .tile")].map((t) => ({ k: t.dataset.tile, top: Math.round(t.getBoundingClientRect().top) }));
    const out = []; for (const x of l) { const r = out.find((y) => Math.abs(y.top - x.top) <= 2); if (r) r.ks.push(x.k); else out.push({ top: x.top, ks: [x.k] }); } return out.map((r) => r.ks.join("+")); });
  ok(["todo+journal", "study+routine", "diet"].every((r) => rows.includes(r)) && rows.length === 3, "2. two to a row, no gap: ToDo and 日記, 勉強 and ルーティーン; ダイエット a row (つみかさね's tile taken out, 2026-12-05; 目標 on つみかさね's page)", rows);
  ok(!(await p.$("#homeTiles > .tile.h5-fold")), "3. a fold list naming it: none folded");

  // 4. きょうのタイムライン kept: each of today's plans, the one going on big, the others to come under it, the one over
  // faded on the band alone (on つみかさね's page since the user's call, 2026-12-09; 案C since 2026-12-10, tsumilinec)
  await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 800);
  const tl = await p.evaluate(() => { const t = document.querySelector('#tsTiles > .tile[data-tile="h3line"]'), f = (n) => (n ? n.innerText.replace(/[\s  ]+/g, "") : null);
    return t ? { big: f(t.querySelector(".h3-next-big")), sub: f(t.querySelector(".h3-next-sub")), rows: [...t.querySelectorAll(".h3-line li")].map(f), over: [...t.querySelectorAll(".h3-day-blk")].map((x) => x.classList.contains("past")) } : null; });
  ok(JSON.stringify(tl) === JSON.stringify({ big: "14:00研究室", sub: "15:00まで", rows: ["15:00面談", "18:30サークル〜20:00", "終日レポート締め切り"], over: [true, false, false, false] }),
    "4. きょうのタイムライン kept (on つみかさね's page): 研究室 going on, big, 「15:00まで」 alone (its 「いま」 taken out, 2026-12-18); the others to come in time order under it; 朝ゼミ over, faded on the band", tl);
  await p.click('.menu button[data-tab="home"]'); await wait(p, 700);
  ok(!(await wide(p)), "no sideways scroll");
  await p.screenshot({ path: out + "/homenoplantile.png" });

  // 5–6. the gear: not in the list of tiles; the タイルの見本 without it
  await p.click("#homeSettings"); await wait(p, 700);
  const gear = await p.evaluate(() => ({
    list: [...document.querySelectorAll("#tileList > li")].map((li) => [li.dataset.key, li.querySelector(".tname")?.firstChild?.textContent ?? "", li.querySelector(".tile-pick")?.getAttribute("aria-checked")]),
    sets: [...document.querySelectorAll("#h5Set [data-set]")].map((x) => [x.dataset.set, x.querySelector(".h5-set-name")?.firstChild?.textContent ?? "", x.querySelector("small")?.textContent ?? ""]),
    text: document.getElementById("tilesGroup")?.innerText ?? "" }));
  ok(gear.list.length > 5 && !gear.list.some((x) => x[0] === "calendar" || x[1] === "きょうの予定") && !gear.list.some((x) => x[0] === "h3line" || x[0] === "weather")
    && !gear.list.some((x) => x[0] === "goal") && gear.list.some((x) => x[0] === "todo" && x[2] === "true"),
    "5. the gear's list of tiles: no きょうの予定 (きょうのタイムライン and 天気 on つみかさね's page since 2026-12-09, 目標 since 2026-12-22)", gear.list);
  ok(JSON.stringify(gear.sets) === JSON.stringify([["simple", "シンプル", "ToDo"], ["plan", "ToDoとお金", "ToDo・お金"], ["rec", "記録をしっかり", "ToDo・日記・勉強・ダイエット・ルーティーン・お金"], ["all", "ぜんぶ", "すべてのタイルを出す"]])
    && !gear.text.includes("きょうの予定"), "6. タイルの見本: シンプル 「ToDo」, ToDoとお金 「ToDo・お金」 (予定とToDo before 2026-12-19), 記録をしっかり 「ToDo・日記・…・お金」 (睡眠 in ダイエット's since 2026-12-29) (天気 and きょうのタイムライン on つみかさね's page since 2026-12-09; お金 since 2026-12-10); no きょうの予定 in the gear's tiles", gear.sets);
  await p.screenshot({ path: out + "/homenoplantile-gear.png" });

  // 7–8. シンプル: ToDo alone (天気 and きょうのタイムライン, put in 2026-12-03, on つみかさね's page since 2026-12-09); ぜんぶ:
  // every tile, no きょうの予定
  await p.click('#h5Set [data-set="simple"]'); await wait(p, 500);
  await p.click("#sheetCancel").catch(() => {}); await p.keyboard.press("Escape"); await wait(p, 700);
  const simple = (await allTiles(p)).filter((k) => !["tomorrow", "prep", "missed", "h5yday"].includes(k)).sort();
  ok(JSON.stringify(simple) === JSON.stringify(["todo"]), "7. シンプル pressed: ToDo alone", simple);
  await p.click("#homeSettings"); await wait(p, 700);
  await p.click('#h5Set [data-set="all"]'); await wait(p, 500);
  await p.click("#sheetCancel").catch(() => {}); await p.keyboard.press("Escape"); await wait(p, 700);
  const every = await allTiles(p);
  ok(["todo", "journal"].every((k) => every.includes(k)) && !["calendar", "weather", "h3line", "goal"].some((k) => every.includes(k)), "8. ぜんぶ pressed: every tile, no きょうの予定 (天気, きょうのタイムライン and 目標 on つみかさね's page)", every);

  // 9. きょうのタイムライン's head (on つみかさね's page): カレンダー, at today, today's plans there
  await toTile(p, "h3line");
  await p.click('#tsTiles > .tile[data-tile="h3line"] .tile-head'); await wait(p, 900);
  const cal = await p.evaluate(() => ({ tab: document.documentElement.dataset.tab, rows: [...document.querySelectorAll("#calDayList .row-btn")].map((x) => x.innerText.replace(/\s+/g, " ").trim()) }));
  ok(cal.tab === "calendar" && EVENTS.every((e) => cal.rows.some((r) => r.includes(e.title))), "9. きょうのタイムライン's head: カレンダー at today, today's plans there", cal);
  await p.screenshot({ path: out + "/homenoplantile-cal.png" });

  // 10. the plans in the account as they were
  const ev = await ls(p, "events");
  const pick = (e) => [e.id, e.title, e.date, e.time || "", e.endTime || ""];
  ok(ev.length === EVENTS.length && JSON.stringify(EVENTS.map(pick)) === JSON.stringify(EVENTS.map((e) => pick(ev.find((x) => x.id === e.id) || {}))), "10. the plans in the account as they were", ev.map(pick));
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });

  // ---- 11. nothing saved, the morning: the app's own order, without it (ToDo, then 日記)
  const q = await device(b, "08:00");
  await seed(q, { events: EVENTS }, "home"); await wait(q, 1200);
  const fresh = await allTiles(q);
  ok(!fresh.includes("calendar") && mainOf(fresh).join(",") === "todo,journal,study,routine,diet,okane" && !fresh.includes("h3line") && !fresh.includes("weather"),
    "11. nothing saved: the app's order without it (two to a row, packed); きょうのタイムライン and 天気 on つみかさね's page", fresh);
  ok(!(await wide(q)) && !q.errs.length && !q.real.length, "no sideways scroll, no page errors there, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
