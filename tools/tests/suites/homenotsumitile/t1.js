// つみあげる's つみかさね tile (the user's call, 2026-12-05): 「つみあげるページのつみかさねタイルを削除して」. The tile taken out:
// on つみあげる neither in まだ nor in 完了 (no tile of that name, no つみねこ in a tile's corner); not in the gear's list of
// tiles; not among the tiles 「記録をしっかり」 (タイルの見本) shows. A saved order, hidden list, fold list and today's opened
// list naming it (from before) read past: the others in their order, none folded, its page not among the hidden tiles'
// pages (ほかのページ), the saved settings left as they were. つみかさね's page and its blocks kept: from the menu, the stairs.
// The records as they were. No sideways scroll; no errors; the real notification server never asked
// (天気 on つみかさね's page since the user's call, 2026-12-09: 睡眠 the tile opened today in 完了 in its place; not among
// 記録をしっかり's tiles nor in the app's own order on つみあげる)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { part, allTiles } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-05", Y = Date.parse("2026-12-04T09:00:00+09:00"), T = (hm) => Date.parse(`${today}T${hm}:00+09:00`);
const MEALS = [
  { id: "m1", date: today, slot: "朝食", text: "パンとたまご", createdAt: T("08:00") },
  { id: "m2", date: today, slot: "昼食", text: "うどん", createdAt: T("12:30") },
  { id: "m0", date: "2026-12-04", slot: "夕食", text: "カレー", createdAt: Y },
];
const JOURNAL = [{ id: "2026-12-04", date: "2026-12-04", text: "よく歩いた", createdAt: Y }];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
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
  const HOME = { id: "home", order: ["weather", "todo", "journal", "study", "diet", "move", "routine", "money", "job", "tsumi", "goal"], hidden: ["goal", "study", "tsumi"], fold: ["tsumi"], updatedAt: Y };
  const p = await device(b, "14:15");
  await seed(p, { meals: MEALS, journal: JOURNAL, settings: [HOME, { id: "homeDone", day: today, keys: ["tsumi", "journal"], updatedAt: T("09:00") }] }, "home"); await wait(p, 1200);

  // 1–2. not on つみあげる; what was saved read past
  await part(p, "todo"); const todo = await tilesNow(p);
  await part(p, "done"); const done = await tilesNow(p);
  await part(p, "todo");
  const all = [...todo, ...done];
  ok(all.length > 5 && !all.some((t) => t.k === "tsumi" || t.name === "つみかさね"), "1. no つみかさね tile on つみあげる, neither in まだ nor in 完了", all.map((t) => t.k + ":" + t.name));
  const corner = await p.evaluate(() => ({ cat: document.querySelectorAll("#homeTiles svg.neko").length, words: /ブロックが積みあがります/.test(document.getElementById("homeTiles").innerText) }));
  ok(!corner.cat && !corner.words, "1. no つみねこ in a tile's corner, no 「記録すると、ブロックが積みあがります」", corner);
  ok(mainOf(todo.map((t) => t.k)).join(",") === "todo,routine,diet,move,okane" && done.map((t) => t.k).join(",") === "journal" && !all.some((t) => t.k === "goal"),
    "2. an order, a hidden list and today's opened tiles naming it: the others in their order, 勉強 (hidden) hidden, 目標 on つみかさね's page, 日記 (opened today) in 完了", { todo: todo.map((t) => t.k), done: done.map((t) => t.k) });
  ok(!(await p.$("#homeTiles > .tile.h5-fold")), "2. a fold list naming it alone: none folded");
  const dock = await p.evaluate(() => [...document.querySelectorAll("#h2Dock [data-dock]")].map((x) => x.dataset.dock + ":" + x.textContent.trim()));
  ok(dock.some((x) => x.startsWith("study:")) && !dock.some((x) => x.startsWith("tsumi:") || x.startsWith("goal:") || x.includes("つみかさね")), "2. ほかのページ (the hidden tiles' pages): 勉強's, not つみかさね's nor (its tile there now) 目標's", dock);
  const kept = (await ls(p, "settings")).find((x) => x.id === "home");
  ok(JSON.stringify(kept?.order) === JSON.stringify(HOME.order) && JSON.stringify(kept?.hidden) === JSON.stringify(HOME.hidden) && JSON.stringify(kept?.fold) === JSON.stringify(HOME.fold), "2. the saved order, hidden list and fold list left as they were", kept);
  ok(!(await wide(p)), "no sideways scroll");

  // 3. the gear: not in the list of tiles
  await p.click("#homeSettings"); await wait(p, 700);
  const gear = await p.evaluate(() => [...document.querySelectorAll("#tileList > li")].map((li) => [li.dataset.key, li.querySelector(".tname")?.firstChild?.textContent ?? ""]));
  ok(gear.length > 5 && !gear.some((x) => x[0] === "tsumi" || x[1] === "つみかさね") && gear.some((x) => x[0] === "okane"), "3. the gear's list of tiles: no つみかさね", gear);

  // 4. タイルの見本 記録をしっかり: pressed, its tiles alone, つみかさね not among them
  await p.click('#h5Set [data-set="rec"]'); await wait(p, 500);
  await p.click("#sheetCancel").catch(() => {}); await p.keyboard.press("Escape"); await wait(p, 700);
  const rec = mainOf(await allTiles(p)).sort();
  ok(JSON.stringify(rec) === JSON.stringify(["diet", "journal", "move", "okane", "routine", "study", "todo"]), "4. 記録をしっかり pressed: its tiles alone, no つみかさね (天気 among them till it went to つみかさね's page, 2026-12-09)", rec);
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });

  // 5. つみかさね's page kept: from the menu, its stairs; the records as they were
  await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 1200);
  const page = await p.evaluate(() => ({ tab: document.documentElement.dataset.tab, stairs: !!document.getElementById("tsumiCanvas")?.getBoundingClientRect().height, empty: !!document.getElementById("tsumiSub") && !document.getElementById("tsumiSub").hidden })); // (the words there while there was no record, and their line, taken out 2026-12-09)
  ok(page.tab === "tsumi" && page.stairs && !page.empty, "5. つみかさね's page from the menu: its stairs, the blocks there", page);
  const meals = await ls(p, "meals"), journal = await ls(p, "journal");
  ok(meals.length === MEALS.length && MEALS.every((m) => meals.some((x) => x.id === m.id && x.text === m.text)) && journal.length === 1 && journal[0].text === "よく歩いた", "5. the records as they were", { meals: meals.length, journal: journal.length });
  ok(!(await wide(p)) && !p.errs.length && !p.real.length, "no sideways scroll, no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // ---- 6. nothing saved: the app's own order, without it
  const q = await device(b, "14:15");
  await seed(q, { meals: MEALS }, "home"); await wait(q, 1200);
  const fresh = await allTiles(q);
  ok(fresh.length > 5 && !fresh.includes("tsumi") && mainOf(fresh).join(",") === "todo,journal,study,routine,diet,move,okane" && !fresh.includes("weather"),
    "6. nothing saved: the app's order without it (天気 and 目標 on つみかさね's page)", fresh);
  ok(!(await wide(q)) && !q.errs.length && !q.real.length, "no sideways scroll, no page errors there, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
