// つみあげる's きのうのまとめ (the user's call, 2026-12-11: 「きのうのまとめタイルを削除して」), taken out with all it showed.
// In the morning (07:30), yesterday's ToDo done, 勉強, a run, 支出 and 体重 put in, on a device that had きのうのまとめ first in
// its saved order, folded and in 完了: no tile of it in まだ or 完了, none of its words (its name, yesterday's date, its rows,
// 「…は、記録がありませんでした」), the other tiles one after another with no gap; the gear's list of tiles without it; タイルの
// 見本's シンプル: ToDo alone (those always shown aside); the records and the saved settings kept as they were; 320 wide and
// dark: no sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { part, allTiles } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-11", Y = "2026-12-10", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const RECS = {
  todos: [{ id: "t1", text: "例のメモ", done: true, doneAt: T(Y, "20:00"), createdAt: T("2026-12-08", "09:00") }, { id: "t2", text: "例の目標", done: false, due: DAY, createdAt: T(Y, "09:00") }],
  study: [{ id: "s1", date: Y, minutes: 45, createdAt: T(Y, "19:00") }],
  workouts: [{ id: "w1", date: Y, type: "ランニング", km: 3, minutes: 20, createdAt: T(Y, "07:00") }],
  expenses: [{ id: "x1", date: Y, kind: "out", category: "食費", amount: 1200, createdAt: T(Y, "12:00") }],
  weights: [{ id: Y, date: Y, kg: 60, createdAt: T(Y, "07:30") }],
};
const HOME = { id: "home", order: ["h5yday", "todo", "journal", "study"], fold: ["h5yday"], updatedAt: T(Y, "21:00") };
const DONE = { id: "homeDone", day: DAY, keys: ["h5yday"], updatedAt: T(DAY, "07:00") };
const GONE = /きのうのまとめ|記録がありませんでした|12月10日（木）/;
const ALWAYS = ["tomorrow", "prep", "missed"];
const lsOf = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = (p, id) => p.evaluate(({ P, id }) => JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id) || null, { P, id });
// the tiles showing: each one's key, its height, and the space over it from the one before (or the grid's top)
const look = (p) => p.evaluate(() => {
  const g = document.getElementById("homeTiles"), kids = [...g.children];
  return { keys: kids.map((t) => t.dataset.tile || null), empty: kids.filter((t) => !t.dataset.tile || !t.getBoundingClientRect().height).length,
    words: g.innerText, rows: [...new Set(kids.map((t) => Math.round(t.getBoundingClientRect().top)))].sort((a, b) => a - b),
    gap: parseFloat(getComputedStyle(g).rowGap) || 0, bottoms: kids.map((t) => Math.round(t.getBoundingClientRect().bottom)) };
});
// each row of tiles starts right under the one before (the grid's gap alone between them)
const tight = (s) => s.rows.every((top, i) => i === 0 || s.bottoms.some((b) => Math.abs(top - b - s.gap) <= 2));
async function device(b, width = 393) {
  const p = await phone(b, at("07:30", DAY), { deviceScaleFactor: 1, viewport: { width, height: 852 } });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { ...RECS, settings: [HOME, DONE] }, "home"); await wait(p, 1200);
  return p;
}
const shut = async (p) => { await p.click("#sheetCancel").catch(() => {}); await p.keyboard.press("Escape"); await wait(p, 700); };
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. the morning: no きのうのまとめ in まだ or 完了, none of its words; the others there, one after another, no gap
  const all = await allTiles(p);
  ok(!all.includes("h5yday") && ["todo", "journal", "study"].every((k) => all.includes(k)), "1. no きのうのまとめ in まだ or 完了; ToDo, 日記, 勉強 there", all);
  for (const w of ["todo", "done"]) {
    await part(p, w);
    const s = await look(p);
    ok(!GONE.test(s.words) && !s.empty && !s.keys.includes("h5yday"), `1. ${w === "todo" ? "まだ" : "完了"}: none of its words (its name, yesterday's date, 記録がありませんでした), no empty place`, { keys: s.keys, words: s.words.slice(0, 160) });
    ok(tight(s), `1. ${w === "todo" ? "まだ" : "完了"}: the tiles one after another, no gap`, s);
  }
  await part(p, "todo");
  const first = (await look(p)).keys[0];
  ok(first !== "h5yday" && !!first, "1. the first tile: not きのうのまとめ (first in the saved order before)", first);

  // 2. the gear's list of tiles: no きのうのまとめ
  await p.click("#homeSettings"); await wait(p, 700);
  const list = await p.evaluate(() => document.getElementById("tileList")?.innerText ?? "");
  ok(!!list && !list.includes("きのうのまとめ") && list.includes("ToDo"), "2. the gear's list of tiles: no きのうのまとめ", list.slice(0, 200));

  // 3. タイルの見本's シンプル: ToDo alone (those always shown aside)
  await p.click('#h5Set [data-set="simple"]'); await wait(p, 500);
  await shut(p);
  const simple = (await allTiles(p)).filter((k) => !ALWAYS.includes(k));
  ok(JSON.stringify(simple) === JSON.stringify(["todo"]), "3. シンプル: ToDo alone, no きのうのまとめ", simple);

  // 4. the records and the saved settings kept as they were
  const kept = { todos: (await lsOf(p, "todos")).length, study: (await lsOf(p, "study")).length, workouts: (await lsOf(p, "workouts")).length, expenses: (await lsOf(p, "expenses")).length, weights: (await lsOf(p, "weights")).length };
  ok(JSON.stringify(kept) === JSON.stringify({ todos: 2, study: 1, workouts: 1, expenses: 1, weights: 1 }), "4. yesterday's records kept", kept);
  const home = await setting(p, "home");
  ok(!!home && JSON.stringify(home.order) === JSON.stringify(HOME.order), "4. the saved order kept as it was (きのうのまとめ's key passed over)", home);
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.close();

  // 5. 320 wide, dark: none of it, no sideways scroll
  const q = await device(b, 320);
  await q.emulateMedia({ colorScheme: "dark" }); await wait(q, 300);
  const s5 = await look(q);
  ok(!GONE.test(s5.words) && !s5.keys.includes("h5yday") && tight(s5), "5. 320 dark: no きのうのまとめ, the tiles with no gap", s5.keys);
  ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "5. 320 dark: no sideways scroll");
  ok(!q.errs.length && !q.real.length, "5. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
