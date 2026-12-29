// つみかさね's まとめ, 今週: the line over its rows, 「今週（先週と比べて）」 (the week's 7th day) and 「今週の○日間（先週の同じ日まで
// と比べて）」 (before it), taken out at the user's call (2026-12-15: 「4と5をお願い」), the words alone. On the week's 4th day
// and its 7th: no line over 今週's rows, none of its words in the tile; the rows (勉強, 運動, ToDo, 支出, the numbers alone) as
// they were; from the parts to pick to the first row, the same space as under 今月; 320 wide and dark: nothing cut or out
// sideways; no errors; the real notification server never asked. The records are made up
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const T = (d, hm = "12:00") => Date.parse(`${d}T${hm}:00+09:00`);
const DATA = {
  study: [["2026-12-07", 60], ["2026-12-08", 30], ["2026-11-30", 45]].map(([d, m], i) => ({ id: "s" + i, date: d, minutes: m, createdAt: T(d) })),
  workouts: [["2026-12-07", "ランニング", 3], ["2026-12-01", "ランニング", 2]].map(([d, type, km], i) => ({ id: "w" + i, date: d, type, km, minutes: 30, createdAt: T(d) })),
  todos: [["2026-12-08", "a"], ["2026-12-02", "b"]].map(([d, x], i) => ({ id: "t" + i, text: "例のToDo " + x, done: true, doneAt: T(d, "10:00"), createdAt: T(d, "08:00") })),
  expenses: [["2026-12-08", 1200], ["2026-12-01", 3000]].map(([d, a], i) => ({ id: "x" + i, date: d, kind: "out", category: "食費", amount: a, createdAt: T(d) })),
};
// (運動 and ToDo the same as last week: their 「先週と同じ」 taken out at the user's call, 2026-12-20, the number alone)
// (支出's 「先週 ○ 円」, and ToDo's 「先週 ○件 完了」: taken out at the user's call, 2026-12-21, IMG_1563 and IMG_1562; 勉強's
// 「先週 ○分」 and 運動's 「先週 ○日」 on 2026-12-29, 「1、2、3をお願い」)
const ROWS = ["勉強1時間30分", "運動1日", "ToDo1件完了", "支出1,200円"];
const GONE = /先週と比べて|先週の同じ日まで|今週の\d+日間|今週（/;
async function device(b, day, opts = {}) {
  const p = await phone(b, at("14:15", day), { deviceScaleFactor: 1, ...opts });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "tsumi"); await wait(p, 1200);
  return p;
}
// the tile as it shows: the part picked, the line over the rows (if any), the rows, the words, the space from the parts to
// pick to the first row, anything cut or out sideways
const look = (p) => p.evaluate(() => {
  const tile = document.querySelector('#tsTiles [data-tile="tssum"]');
  if (!tile) return null;
  const r = tile.getBoundingClientRect(), seg = tile.querySelector(".ts-sum-seg"), li = tile.querySelector("li");
  const cut = [...tile.querySelectorAll("li .h3-k, li .h3-v, .ts-sum-seg button")].filter((x) => x.scrollWidth > x.clientWidth + 1 || x.getBoundingClientRect().right > r.right + 0.5).map((x) => x.textContent);
  return { on: [...tile.querySelectorAll(".ts-sum-seg button")].filter((x) => x.getAttribute("aria-pressed") === "true").map((x) => x.textContent).join(),
    line: tile.querySelector(".sub")?.innerText.replace(/\s+/g, "") || null, rows: [...tile.querySelectorAll("li")].map((x) => x.innerText.replace(/\s+/g, "")),
    words: tile.innerText.replace(/\s+/g, " "), week: !!tile.querySelector(".h3-week"),
    space: seg && li ? Math.round(li.getBoundingClientRect().top - seg.getBoundingClientRect().bottom) : null, cut, wide: document.documentElement.scrollWidth > innerWidth };
});
const pick = async (p, k) => { await p.click(`#tsTiles [data-tile="tssum"] [data-sum="${k}"]`); await wait(p, 300); return look(p); };
(async () => {
  const b = await chromium.launch();
  // 1. the week's 4th day (Wednesday; the week from Sunday) and 2. its 7th (Saturday): no line over 今週's rows
  for (const [n, day, rows] of [[1, "2026-12-09", ROWS], [2, "2026-12-12", ROWS]]) {
    const p = await device(b, day);
    const w = await look(p);
    ok(!!w && w.on === "今週" && w.week && !w.line && !GONE.test(w.words), `${n}. ${day}: 今週 with no line over its rows (no 「今週の○日間（先週の同じ日までと比べて）」, no 「今週（先週と比べて）」)`, w);
    ok(!!w && J(w.rows) === J(rows), `${n}. ${day}: 今週's rows as they were (勉強・運動・ToDo・支出, the numbers alone)`, w && w.rows);
    const m = await pick(p, "month");
    ok(!!w && !!m && m.on === "今月" && w.space !== null && Math.abs(w.space - m.space) <= 1, `${n}. ${day}: from the parts to pick to the first row, 今週 as 今月`, { week: w && w.space, month: m && m.space });
    const back = await pick(p, "week");
    ok(!!back && !back.line && J(back.rows) === J(rows), `${n}. ${day}: 今週 picked again: no line, the rows as before`, back);
    ok(!p.errs.length && !p.real.length, `${n}. no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
    await p.close();
  }
  // 3. 320 wide, dark: no line, nothing cut or out sideways
  const q = await device(b, "2026-12-09", { viewport: { width: 320, height: 852 } });
  await q.emulateMedia({ colorScheme: "dark" }); await wait(q, 300);
  const s = await look(q);
  ok(!!s && !s.line && !GONE.test(s.words) && J(s.rows) === J(ROWS) && !s.cut.length && !s.wide, "3. 320 dark: 今週 with no line, the rows whole, nothing out sideways", s);
  ok(!q.errs.length && !q.real.length, "3. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
