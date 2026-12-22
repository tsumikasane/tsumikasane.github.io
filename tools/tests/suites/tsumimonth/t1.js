// つみかさね's 今月のまとめ (the user's call, 2026-12-09): 「つみかさねページに新しく「今月のまとめ」タイルを実装して」. A new tile
// on つみかさね's page, between 今週のまとめ and ことしのまとめ: the month so far counted as ことしのまとめ counts the year
// (記録した日, 勉強, 運動した日 and the run, 日記, ToDo done, the weight since its first this month), and 支出 as 家計簿's
// month has it (a day later this month in it too, money in not). Last month's records not in it; ことしのまとめ as before
// (its sums with last month's, no 支出). Nothing this month: its name alone, as ことしのまとめ's (no words under it). Light,
// dark, 320 wide; nothing out sideways; the records as they were. No errors; the real notification server never asked. The
// records are made up
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-09", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const ORDER = "h3recs,tssum,h5since,h3streak,h3time,weather,h3line,h4memo,h5links,goal"; // (tssum, まとめ: 今週・今月・ことしのまとめ in one, 2026-12-10, tsumisum; h3time, the year's ring: from つみあげる, 2026-12-09, tsumiyearring; 天気・きょうのタイムライン・メモ・リンク: from つみあげる, 2026-12-09, tsumimoved)
// this month (to the 9th): 7 days with records; last month's: 90 分 of 勉強, 900 円 spent
const THIS = {
  study: [{ id: "s1", date: "2026-12-02", minutes: 60, createdAt: T("2026-12-02") }, { id: "s2", date: "2026-12-08", minutes: 30, createdAt: T("2026-12-08") }],
  workouts: [{ id: "w1", date: "2026-12-03", type: "ランニング", km: 5, minutes: 30, createdAt: T("2026-12-03") }, { id: "w2", date: "2026-12-07", type: "筋トレ", minutes: 20, createdAt: T("2026-12-07") }],
  journal: [{ id: "2026-12-05", date: "2026-12-05", text: "よく歩いた", createdAt: T("2026-12-05", "21:00") }, { id: "2026-12-07", date: "2026-12-07", text: "本を読んだ", createdAt: T("2026-12-07", "21:00") }],
  todos: [{ id: "t1", text: "本を返す", done: true, doneAt: T("2026-12-04", "10:00"), createdAt: T("2026-12-01") }, { id: "t2", text: "部屋を片づける", done: true, doneAt: T("2026-12-08", "18:00"), createdAt: T("2026-12-01") }],
  expenses: [{ id: "x1", date: "2026-12-01", kind: "out", category: "食費", amount: 1500, createdAt: T("2026-12-01") }, { id: "x2", date: "2026-12-06", kind: "out", category: "日用品", amount: 2300, createdAt: T("2026-12-06") },
    { id: "x3", date: "2026-12-06", kind: "in", category: "給料", amount: 5000, createdAt: T("2026-12-06") }, { id: "x4", date: "2026-12-20", kind: "out", category: "食費", amount: 700, createdAt: T("2026-12-06") }],
  weights: [{ id: "2026-12-01", date: "2026-12-01", kg: 60, createdAt: T("2026-12-01") }, { id: "2026-12-08", date: "2026-12-08", kg: 59.4, createdAt: T("2026-12-08") }],
};
const LAST = { study: [{ id: "s0", date: "2026-11-20", minutes: 90, createdAt: T("2026-11-20") }], expenses: [{ id: "x0", date: "2026-11-28", kind: "out", category: "食費", amount: 900, createdAt: T("2026-11-28") }] };
const both = () => ({ ...THIS, study: [...THIS.study, ...LAST.study], expenses: [...THIS.expenses, ...LAST.expenses] });
const ROWS = ["記録した日7日", "勉強1時間30分", "運動した日2日ラン5km", "日記2日", "ToDo2件完了", "支出4,500円", "体重−0.6kg12/1（火）から"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, opts = {}) {
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1, ...opts });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
// the tile as it shows: its name, icon and rows, how far its bottom is below its name; the tiles' order; ことしのまとめ's rows.
// (まとめ's 今月 and ことし since the user's call, 2026-12-10: 今週・今月・ことしのまとめ in one, tsumisum: ことし pressed for its
// rows, then 今月; what is under 今週・今月・ことし and how far the tile's bottom is below them)
const look = (p) => p.evaluate(() => {
  const tile = document.querySelector('#tsTiles [data-tile="tssum"]');
  const rows = (t, c) => [...(t?.querySelectorAll(c + " li") || [])].map((li) => li.innerText.replace(/\s+/g, ""));
  const pick = (k) => tile?.querySelector(`[data-sum="${k}"]`)?.click();
  pick("year");
  const year = rows(tile, ".h5-year");
  pick("month");
  const out = { tab: document.documentElement.dataset.tab, order: [...document.querySelectorAll("#tsTiles > .tile")].map((t) => t.dataset.tile).join(),
    year, wide: document.documentElement.scrollWidth > innerWidth };
  if (!tile) return out;
  const r = tile.getBoundingClientRect(), head = tile.querySelector(".tile-head"), seg = tile.querySelector(".ts-sum-seg");
  const cut = [...tile.querySelectorAll("li .h3-k, li .h3-v")].filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent);
  return { ...out, tile: true, text: tile.innerText.replace(/\s+/g, ""), name: head?.innerText.trim(), icon: head?.querySelector("use")?.getAttribute("href"),
    plain: !!head?.classList.contains("plain"), kids: tile.querySelector(".ts-sum-body")?.children.length ?? -1, sub: !!tile.querySelector(".sub"), big: !!tile.querySelector(".big"),
    rows: rows(tile, ".h5-month"), cut, below: seg ? Math.round(r.bottom - seg.getBoundingClientRect().bottom) : null, wideTile: tile.classList.contains("wide") };
});
const full = (s) => !!s && s.tab === "tsumi" && s.tile && s.order === ORDER && s.name === "まとめ" && s.icon === "#i-cal-month" && s.plain && s.wideTile
  && !s.sub && !s.big && JSON.stringify(s.rows) === JSON.stringify(ROWS) && !s.cut.length && !s.wide;
(async () => {
  const b = await chromium.launch();
  // ---- 1. light, records this month and last: this month's alone; ことしのまとめ as before
  let p = await device(b);
  await seed(p, both(), "tsumi"); await wait(p, 1200);
  let s = await look(p);
  ok(full(s), "1. light: まとめ's 今月 (今月のまとめ till 2026-12-10), this month's sums (支出 as 家計簿's month, money in not; last month's not)", s);
  ok(JSON.stringify(s.year) === JSON.stringify(["記録した日9日", "勉強3時間", "運動した日2日ラン5km", "日記2日", "ToDo2件完了", "体重−0.6kg12/1（火）から"]),
    "1. ことしのまとめ as before: last month's in it, no 支出", s.year);
  const kept = { study: (await ls(p, "study")).length, expenses: (await ls(p, "expenses")).length, todos: (await ls(p, "todos")).length, weights: (await ls(p, "weights")).length };
  ok(JSON.stringify(kept) === JSON.stringify({ study: 3, expenses: 5, todos: 2, weights: 2 }), "1. the records as they were", kept);
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // ---- 2. nothing this month (last month's alone): its name alone, nothing under it; ことしのまとめ with last month's
  p = await device(b);
  await seed(p, LAST, "tsumi"); await wait(p, 1200);
  s = await look(p);
  ok(!!s && s.tile && s.order === ORDER && s.text === "まとめ今週今月ことし" && s.kids === 0 && !s.sub && !s.big && !s.rows.length && s.below >= 0 && s.below <= 20 && !s.wide,
    "2. nothing this month: its name alone, no words, no room under it", s);
  ok(JSON.stringify(s.year) === JSON.stringify(["記録した日2日", "勉強1時間30分"]), "2. ことしのまとめ with last month's", s.year);
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // ---- 3. dark and 4. 320 wide, records this month and last
  for (const [n, opts] of [["3. dark", { colorScheme: "dark" }], ["4. 320 wide", { viewport: { width: 320, height: 700 } }]]) {
    p = await device(b, opts);
    await seed(p, both(), "tsumi"); await wait(p, 1200);
    s = await look(p);
    ok(full(s), `${n}: this month's sums as in light; names and numbers whole, nothing out sideways`, s);
    ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
