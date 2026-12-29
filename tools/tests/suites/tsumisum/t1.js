// つみかさね's まとめ (the user's call, 2026-12-10): 「「今週のまとめ 今月のまとめ ことしのまとめ 」を1つにタイルに統合したい」,
// 案A picked. One tile where the three were (after きょうの記録, before あの日から), named まとめ, 今週・今月・ことし picked at its
// top; under it what that one's tile had: 今週's against last week (its four rows; its line, 「今週の○日間（先週の同じ日までと
// 比べて）」, taken out at the user's call, 2026-12-15, tsumisumnoline), 今月's sums (支出 among them),
// ことしの's (no 支出). 今週 at first; the choice kept on this device (after a reload too); picked, the part under it drawn
// anew, the control itself left in place (its thumb's slide). Nothing this month: nothing under 今月 (as its name alone
// was). Light, dark, 320 wide: each part whole, nothing out sideways. The records as they were. No errors; the real
// notification server never asked. The records are made up
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-10", T = (d, hm = "12:00") => Date.parse(`${d}T${hm}:00+09:00`);
const ORDER = "h3recs,tssum,h5since,h3streak,h3time,weather,h3line,h4memo,h5links,goal";
const DATA = {
  study: [["2026-12-08", 60], ["2026-12-09", 30], ["2026-12-01", 45], ["2026-11-10", 120], ["2026-10-05", 90], ["2026-06-12", 150]]
    .map(([d, m], i) => ({ id: "s" + i, date: d, minutes: m, createdAt: T(d) })),
  workouts: [["2026-12-07", "ランニング", 3], ["2026-12-09", "筋トレ", 0], ["2026-12-02", "ランニング", 2], ["2026-11-15", "ランニング", 5], ["2026-08-01", "ランニング", 4]]
    .map(([d, type, km], i) => ({ id: "w" + i, date: d, type, km, minutes: 30, createdAt: T(d) })),
  todos: [["2026-12-08", "a"], ["2026-12-10", "b"], ["2026-12-01", "c"], ["2026-11-20", "d"], ["2026-09-03", "e"]]
    .map(([d, x], i) => ({ id: "t" + i, text: "例のToDo " + x, done: true, doneAt: T(d, "10:00"), createdAt: T(d, "08:00") })),
  expenses: [["2026-12-08", 1200], ["2026-12-09", 800], ["2026-12-02", 3000], ["2026-11-25", 4000]]
    .map(([d, a], i) => ({ id: "x" + i, date: d, kind: "out", category: "食費", amount: a, createdAt: T(d) })),
  journal: ["2026-12-07", "2026-12-09", "2026-11-10"].map((d) => ({ id: d, date: d, text: "例の日記", createdAt: T(d, "21:00") })),
  weights: [["2026-01-05", 62], ["2026-12-01", 60.5], ["2026-12-09", 60.2]].map(([d, kg]) => ({ id: d, date: d, kg, createdAt: T(d) })),
};
// last month's alone: nothing this month (nor this week)
const NOV = { study: [{ id: "s0", date: "2026-11-20", minutes: 90, createdAt: T("2026-11-20") }], journal: [{ id: "2026-11-21", date: "2026-11-21", text: "例の日記", createdAt: T("2026-11-21") }] };
// (ToDo's 「先週 ○件 完了」 and 支出's 「先週 ○ 円」: taken out at the user's call, 2026-12-21, IMG_1562 and IMG_1563; 勉強's and 運動's
// 「先週 ○」 too on 2026-12-29, 「1、2、3をお願い」)
const WEEK = { line: null, rows: ["勉強1時間30分", "運動2日", "ToDo2件完了", "支出2,000円"] };
const MONTH = ["記録した日5日", "勉強2時間15分", "運動した日3日ラン5km", "日記2日", "ToDo3件完了", "支出5,000円", "体重−0.3kg12/1（火）から"];
const YEAR = ["記録した日12日", "勉強8時間15分", "運動した日5日ラン14km", "日記3日", "ToDo5件完了", "体重−1.8kg1/5（月）から"];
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
// the tile as it shows: its name and icon, the parts to pick and the one picked, what is under them (the line, the rows,
// how many things), how far its bottom is below them; the old tiles; the tiles' order; anything cut or out sideways; the
// choice kept
const look = (p) => p.evaluate((P) => {
  const tile = document.querySelector('#tsTiles [data-tile="tssum"]');
  const out = { tab: document.documentElement.dataset.tab, order: [...document.querySelectorAll("#tsTiles > .tile")].map((t) => t.dataset.tile).join(),
    old: ["h3week", "h5month", "h5year"].filter((k) => document.querySelector(`[data-tile="${k}"]`)), wide: document.documentElement.scrollWidth > innerWidth,
    kept: localStorage.getItem(P + "tsSum") };
  if (!tile) return out;
  const r = tile.getBoundingClientRect(), head = tile.querySelector(".tile-head"), seg = tile.querySelector(".ts-sum-seg"), body = tile.querySelector(".ts-sum-body");
  const btns = [...(seg?.querySelectorAll("button") || [])];
  const cut = [...tile.querySelectorAll("li .h3-k, li .h3-v, .ts-sum-seg button")].filter((x) => x.scrollWidth > x.clientWidth + 1 || x.getBoundingClientRect().right > r.right + 0.5).map((x) => x.textContent);
  return { ...out, name: head?.innerText.trim(), icon: head?.querySelector("use")?.getAttribute("href"), plain: !!head?.classList.contains("plain"), wideTile: tile.classList.contains("wide"),
    parts: btns.map((x) => x.textContent).join(), on: btns.filter((x) => x.getAttribute("aria-pressed") === "true").map((x) => x.textContent).join(), label: seg?.getAttribute("aria-label"),
    hit: btns.map((x) => Math.round(x.getBoundingClientRect().height)), line: tile.querySelector(".sub")?.innerText.replace(/\s+/g, "") || null,
    rows: [...tile.querySelectorAll("li")].map((li) => li.innerText.replace(/\s+/g, "")), kids: body ? body.children.length : -1,
    kinds: [".h3-week", ".h5-month", ".h5-year"].filter((c) => tile.querySelector(c)).join(), big: !!tile.querySelector(".big"),
    below: seg ? Math.round(r.bottom - seg.getBoundingClientRect().bottom) : null, segTop: seg && head ? Math.round(seg.getBoundingClientRect().top - head.getBoundingClientRect().bottom) : null, cut };
}, P);
const pick = async (p, k) => { await p.click(`#tsTiles [data-tile="tssum"] [data-sum="${k}"]`); await wait(p, 300); return look(p); };
const base = (s) => !!s && s.tab === "tsumi" && s.order === ORDER && !s.old.length && s.name === "まとめ" && s.icon === "#i-cal-month" && s.plain && s.wideTile
  && s.parts === "今週,今月,ことし" && s.label === "まとめる期間" && s.hit.every((h) => h >= 32) && !s.big && s.segTop >= 0 && s.segTop <= 8 && !s.cut.length && !s.wide;
const isWeek = (s) => base(s) && s.on === "今週" && !s.line && JSON.stringify(s.rows) === JSON.stringify(WEEK.rows) && s.kinds === ".h3-week";
const isMonth = (s) => base(s) && s.on === "今月" && !s.line && JSON.stringify(s.rows) === JSON.stringify(MONTH) && s.kinds === ".h5-month";
const isYear = (s) => base(s) && s.on === "ことし" && !s.line && JSON.stringify(s.rows) === JSON.stringify(YEAR) && s.kinds === ".h5-year";
(async () => {
  const b = await chromium.launch();
  // ---- 1. light: one まとめ where the three were, 今週 at first, as 今週のまとめ was
  let p = await device(b);
  await seed(p, DATA, "tsumi"); await wait(p, 1200);
  let s = await look(p);
  ok(isWeek(s) && s.kept === null, "1. light: one まとめ where the three were (no 今週・今月・ことしのまとめ tiles), 今週・今月・ことし at its top, 今週 at first: its rows as 今週のまとめ's (no line over them, 2026-12-15)", s);
  // ---- 2. 今月 pressed: 今月のまとめ's sums, the control the same, kept on this device
  await p.evaluate(() => { document.querySelector("#tsTiles .ts-sum-seg").dataset.mark = "1"; });
  s = await pick(p, "month");
  const same = await p.evaluate(() => document.querySelector("#tsTiles .ts-sum-seg")?.dataset.mark === "1");
  ok(isMonth(s) && s.kept === "month", "2. 今月 pressed: 今月のまとめ's sums (支出 among them, the weight since its first this month), no 今週's line; kept", s);
  ok(same, "2. the control left in place (drawn anew under it alone)", same);
  // ---- 3. ことし pressed: ことしのまとめ's sums (no 支出)
  s = await pick(p, "year");
  ok(isYear(s) && s.kept === "year", "3. ことし pressed: ことしのまとめ's sums (no 支出); kept", s);
  // ---- 4. reloaded: ことし still; 今週 pressed again: as at first
  await p.reload(); await wait(p, 1500);
  s = await look(p);
  ok(isYear(s), "4. reloaded: ことし still picked, its sums", s);
  s = await pick(p, "week");
  ok(isWeek(s) && s.kept === "week", "4. 今週 pressed again: its rows as at first (no line over them); kept", s);
  const kept = { study: (await ls(p, "study")).length, workouts: (await ls(p, "workouts")).length, todos: (await ls(p, "todos")).length, expenses: (await ls(p, "expenses")).length,
    journal: (await ls(p, "journal")).length, weights: (await ls(p, "weights")).length };
  ok(JSON.stringify(kept) === JSON.stringify({ study: 6, workouts: 5, todos: 5, expenses: 4, journal: 3, weights: 3 }), "4. the records as they were", kept);
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // ---- 5. nothing this month (last month's alone): nothing under 今月, no room left; ことし with last month's; 今週 its rows
  p = await device(b);
  await seed(p, NOV, "tsumi"); await wait(p, 1200);
  s = await look(p);
  ok(!!s && s.on === "今週" && s.rows.length === 4 && s.rows[0] === "勉強0分", "5. 今週 with nothing this week: its four rows (0分; 先週と同じ beside it taken out at the user's call, 2026-12-20)", s);
  s = await pick(p, "month");
  ok(!!s && s.on === "今月" && s.kids === 0 && !s.rows.length && !s.line && s.below >= 0 && s.below <= 20 && !s.wide, "5. 今月, nothing this month: nothing under it (as its name alone was), no room left", s);
  s = await pick(p, "year");
  ok(!!s && s.on === "ことし" && JSON.stringify(s.rows) === JSON.stringify(["記録した日2日", "勉強1時間30分", "日記1日"]), "5. ことし: last month's in it", s);
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // ---- 6. dark and 7. 320 wide: each part as in light, whole, nothing out sideways
  for (const [n, opts] of [["6. dark", { colorScheme: "dark" }], ["7. 320 wide", { viewport: { width: 320, height: 700 } }]]) {
    p = await device(b, opts);
    await seed(p, DATA, "tsumi"); await wait(p, 1200);
    const w = await look(p), m = await pick(p, "month"), y = await pick(p, "year");
    ok(isWeek(w) && isMonth(m) && isYear(y), `${n}: 今週, 今月 and ことし as in light; names, numbers and the parts to pick whole, nothing out sideways`, { w, m, y });
    ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
