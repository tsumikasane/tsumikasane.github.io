// つみあげる's きょうのふりかえり (the user's call, 2026-12-02): 「つみあげるページのきょうのふりかえりタイルを削除して」.
// At 21:00 with the day's records in, and the tile first in the order and given a size before: no きょうのふりかえり
// tile in まだ or 完了, nor its words (the day's blocks, its list, 日記を書く, 文字で送る); あしたの準備 there; the gear's
// list of tiles without it, and 夜のタイル's words of あしたの準備 alone; with it in the hidden list, nothing of it at the
// foot either; the records and the settings kept from before as they were; 日記 opened from its own tile; at 21:00
// with no settings, あしたの準備 on top; the next morning, no きのうのまとめ (taken out at the user's call, 2026-12-11); no sideways scroll; no errors; nothing
// asked of the notification server
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const { part } = require("../homeparts/parts");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-02", tmr = "2026-12-03", T = (h, d = today) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = /きょうのふりかえり|きょう積んだブロック|日記を書く|文字で送る|日記は書きました/;
const RECORDS = {
  todos: [{ id: "t1", text: "洗濯", done: true, doneAt: T(19), due: today, createdAt: T(8) }, { id: "t2", text: "レポート提出", done: false, due: tmr, createdAt: T(8) }],
  study: [{ id: "s1", date: today, minutes: 90, createdAt: T(15) }],
  workouts: [{ id: "w1", date: today, type: "ランニング", km: 4, minutes: 26, createdAt: T(7) }],
  meals: [{ id: "m1", date: today, slot: "朝食", text: "パン", kcal: 450, createdAt: T(8) }],
  weights: [{ id: today, date: today, kg: 65.2, createdAt: T(7) }],
  expenses: [{ id: "x1", date: today, kind: "out", category: "食費", amount: 1200, createdAt: T(12) }],
  events: [{ id: "e1", date: tmr, time: "09:00", title: "ゼミ", createdAt: T(8) }],
};
const KINDS = Object.keys(RECORDS);
// the tiles' settings kept from before (with the account): きょうのふりかえり first in the order, a size given it
const HOME = { id: "home", order: ["review", "weather", "tomorrow", "todo", "journal"], size: { review: "half" }, updatedAt: T(9) };
const kept = (p) => p.evaluate(({ P, KINDS }) => Object.fromEntries([...KINDS, "settings"].map((k) => [k, localStorage.getItem(P + k)])), { P, KINDS });
// the tiles of both parts (まだ, 完了): their keys, and anything of きょうのふりかえり among them
async function tiles(p) {
  const keys = [], bad = [];
  for (const w of ["todo", "done"]) {
    await part(p, w);
    const r = await p.evaluate(() => ({ keys: [...document.querySelectorAll("#homeTiles > .tile")].map((t) => t.dataset.tile),
      els: [...document.querySelectorAll('.tile[data-tile="review"], .rv-act, .rv-note, .h2-share')].map((x) => x.className), text: document.getElementById("homeTiles").textContent }));
    keys.push(...r.keys);
    if (r.els.length) bad.push({ w, els: r.els });
    const m = r.text.match(GONE);
    if (m) bad.push({ w, said: m[0] });
  }
  await part(p, "todo");
  return { keys, bad };
}
async function guard(p) {
  // the notification server stood in for (nothing is to be asked of it here); the real one never reached
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  p.asked = [];
  await p.context().route("https://push.example.test/**", (route) => { p.asked.push(route.request().url()); return route.fulfill({ status: 404, contentType: "application/json", body: "{}" }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (route) => { p.asked.push(route.request().url()); return route.abort(); });
  await p.context().route("https://api.open-meteo.com/**", (route) => route.abort());
}
(async () => {
  const b = await chromium.launch();
  let p = await phone(b, new Date(`${today}T21:00:00+09:00`), { deviceScaleFactor: 1 });
  await guard(p);
  await seed(p, { ...RECORDS, settings: [HOME] }, "home");
  await p.waitForTimeout(1000);
  const before = await kept(p);

  // 1. the tiles, まだ's and 完了's: no きょうのふりかえり, nor its words; あしたの準備 there
  const t = await tiles(p);
  ok(!t.keys.includes("review") && !t.bad.length, "1. no きょうのふりかえり tile (no blocks of the day, 日記を書く, 文字で送る), in まだ or 完了", t);
  ok(t.keys.includes("tomorrow") && t.keys.includes("journal") && t.keys.includes("todo") && !t.keys.includes("weather"), "1. あしたの準備, 日記, ToDo there (天気, kept in the order, on つみかさね's page since 2026-12-09)", t.keys);
  await p.screenshot({ path: out + "/homenoreview-2100.png", fullPage: true });

  // 2. the gear's sheet: not among the tiles; 夜のタイル of あしたの準備 alone
  await p.click("#homeSettings"); await p.waitForTimeout(500);
  const set = await p.evaluate(() => ({ keys: [...document.querySelectorAll("#tileList li")].map((li) => li.dataset.key), list: document.getElementById("tileList").textContent,
    pm: document.getElementById("h2PmFrom")?.getAttribute("aria-label"), h2: document.getElementById("h2Set")?.textContent || "" }));
  ok(!set.keys.includes("review") && !set.list.includes("きょうのふりかえり") && set.keys.includes("tomorrow"), "2. the gear's list of tiles: no きょうのふりかえり", set.keys);
  // (「夜のタイルは、あしたの準備です。」 under タイルの出し方: taken out at the user's call, 2026-12-07, homeshownote)
  ok(set.pm === "あしたの準備を出しはじめる時刻" && set.h2.includes("夜のタイル") && !set.h2.includes("ふりかえり"), "2. 夜のタイル: あしたの準備 alone", set);
  await p.screenshot({ path: out + "/homenoreview-settings.png" });
  await p.keyboard.press("Escape"); await p.waitForTimeout(400);

  // 3. what was kept: the records, and the tiles' settings (きょうのふりかえり in them still), as they were
  const after = await kept(p);
  ok(KINDS.every((k) => after[k] === before[k]), "3. the records as they were", KINDS.filter((k) => after[k] !== before[k]));
  const home = JSON.parse(after.settings || "[]").find((x) => x.id === "home") || {};
  ok(JSON.stringify(home.order) === JSON.stringify(HOME.order) && JSON.stringify(home.size) === JSON.stringify(HOME.size), "3. the tiles' settings kept as they were", home);

  // 4. 日記: its own tile opens it
  await p.locator('.tile[data-tile="journal"] .tile-head').click(); await p.waitForTimeout(700);
  ok(await p.evaluate(() => document.documentElement.dataset.tab) === "journal", "4. 日記's own tile opens 日記");
  ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), "no sideways scroll");
  ok(!p.asked.length, "nothing asked of the notification server", p.asked);
  ok(!p.errs.length, "no errors", p.errs);
  await p.close();

  // 5. in the hidden list from before: nothing of it at the foot (ほかのページ) either
  p = await phone(b, new Date(`${today}T21:00:00+09:00`), { deviceScaleFactor: 1 });
  await guard(p);
  await seed(p, { ...RECORDS, settings: [{ ...HOME, hidden: ["review", "study"] }] }, "home");
  await p.waitForTimeout(1000);
  const t5 = await tiles(p);
  const dock = await p.evaluate(() => { const d = document.getElementById("h2Dock"); return d ? { keys: [...d.querySelectorAll("[data-dock]")].map((x) => x.dataset.dock), text: d.textContent } : null; });
  ok(!t5.keys.includes("review") && !t5.keys.includes("study") && !t5.bad.length, "5. hidden before: no きょうのふりかえり tile (勉強 hidden as it was)", t5);
  ok(!!dock && dock.keys.includes("study") && !dock.keys.includes("review") && !dock.text.includes("ふりかえり"), "5. ほかのページ: 勉強, no きょうのふりかえり", dock);
  ok(!p.asked.length && !p.errs.length, "5. no errors, nothing asked of the notification server", { asked: p.asked, errs: p.errs });
  await p.close();

  // 6. no settings at all: あしたの準備 on top at 21:00
  p = await phone(b, new Date(`${today}T21:00:00+09:00`), { deviceScaleFactor: 1 });
  await guard(p);
  await seed(p, RECORDS, "home");
  await p.waitForTimeout(1000);
  const t6 = await tiles(p);
  ok(t6.keys[0] === "tomorrow" && !t6.keys.includes("review") && !t6.bad.length, "6. no settings: あしたの準備 on top, no きょうのふりかえり", t6);
  ok(!p.asked.length && !p.errs.length, "6. no errors, nothing asked of the notification server", { asked: p.asked, errs: p.errs });
  await p.close();

  // 7. the next morning: きのうのまとめ (the day before's records) there till it was taken out at the user's call
  // (2026-12-11, tools/REMOVED.md): not there now, nor its words
  p = await phone(b, new Date(`${tmr}T07:30:00+09:00`), { deviceScaleFactor: 1 });
  await guard(p);
  await seed(p, RECORDS, "home");
  await p.waitForTimeout(1000);
  const t7 = await tiles(p);
  const yday = await p.evaluate(() => document.querySelector('.tile[data-tile="h5yday"]')?.textContent || "");
  const words7 = await p.$eval("#homeTiles", (e) => e.innerText);
  ok(!t7.keys.includes("h5yday") && !yday && !words7.includes("きのうのまとめ") && !t7.keys.includes("review") && !t7.bad.length, "7. the next morning: no きのうのまとめ (taken out 2026-12-11)", { keys: t7.keys, yday });
  ok(!p.asked.length && !p.errs.length, "7. no errors, nothing asked of the notification server", { asked: p.asked, errs: p.errs });
  await p.close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
