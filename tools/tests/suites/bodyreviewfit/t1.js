// からだ's ふりかえり, in the card's width (the user's call, 2026-12-08: 「からだページのふりかえりタイルが横にスライドしないと
// いけないんだけど、それをスライドせずに一目で全体を見れるようにできる？」): nothing to slide sideways, 週ごと and 月ごと, at 393,
// 375 and 320 wide. Each column's unit under its name (kg, kg, %, 日, kcal), the values alone, the ○回 under the 週 or 月; the
// values as they were (worked out here on their own). 393 wide: each name and each 週 on one line. 375: the 週 still on one
// line. 320: the numbers a little smaller, a 週 or a 月 on two lines only between its parts (11/29〜・12/5, 2026年・12月),
// never inside a number. No page errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const MINUS = "−";
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const T = (d, h = 7) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const round1 = (x) => Math.round(x * 10) / 10;
const md = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`;
const HEADS = (first) => [[first], ["平均", "体重"], ["前から"], ["体脂肪", "率"], ["運動"], ["摂取"]];
const UNITS = [null, "kg", "kg", "%", "日", "kcal"];
// a value alone: a number (a sign before it, commas in it) or —, no unit
const CELL = new RegExp(`^(—|[${MINUS}+±]?\\d{1,3}(,\\d{3})*(\\.\\d)?)$`);
// made-up records for days back from today: 体重 two days in three (体脂肪率 not on every one), 運動 every third day, two
// meals every other day
function data(today, days) {
  const weights = [], workouts = [], meals = [];
  for (let i = days; i >= 0; i--) {
    const d = addDays(today, -i);
    if (i % 3 !== 2) { const r = { id: d, date: d, kg: round1(108 - (days - i) * 0.04 + (((i * 5) % 4) - 1.5) * 0.2), createdAt: T(d) }; if (i % 5) r.fat = round1(33 - (days - i) * 0.02); weights.push(r); }
    if (i % 3 === 0) workouts.push({ id: "w" + i, date: d, type: "ランニング", km: 3, minutes: 20, createdAt: T(d, 18) });
    if (i % 2 === 1) meals.push({ id: "a" + i, date: d, slot: "朝食", text: "パン", kcal: 700, createdAt: T(d, 8) }, { id: "b" + i, date: d, slot: "夕食", text: "ごはん", kcal: 1100 + ((i * 37) % 600), createdAt: T(d, 19) });
  }
  return { weights, workouts, meals, settings: [] };
}
// what the table should hold, worked out here: the periods (the week from Sunday, as the app's first), their 週 or 月, and
// each one's ○回 and values
function expect(D, today, by) {
  const ps = [];
  if (by === "week") {
    let s = addDays(today, -new Date(today + "T12:00:00Z").getUTCDay());
    for (let i = 0; i < 8; i++, s = addDays(s, -7)) { const e = addDays(s, 6); ps.push({ from: s, to: e, when: i === 0 ? ["今週"] : [`${md(s)}〜`, s.slice(5, 7) === e.slice(5, 7) ? String(Number(e.slice(8))) : md(e)] }); }
  } else {
    let y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7));
    for (let i = 0; i < 6; i++) {
      const ym = `${y}-${String(m).padStart(2, "0")}`;
      ps.push({ from: ym + "-01", to: `${ym}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`, when: i === 0 ? ["今月"] : String(y) === today.slice(0, 4) ? [`${m}月`] : [`${y}年`, `${m}月`] });
      if (--m === 0) { m = 12; y--; }
    }
  }
  for (const p of ps) {
    const rs = D.weights.filter((r) => r.id <= today && r.id >= p.from && r.id <= p.to), fs = rs.filter((r) => r.fat > 0);
    p.n = rs.length; p.kg = rs.length ? rs.reduce((s, r) => s + r.kg, 0) / rs.length : null; p.fat = fs.length ? fs.reduce((s, r) => s + r.fat, 0) / fs.length : null;
    p.wo = new Set(D.workouts.filter((w) => w.date >= p.from && w.date <= p.to && w.date <= today).map((w) => w.date)).size;
    const byDay = new Map();
    for (const m of D.meals) if (m.date >= p.from && m.date <= p.to) byDay.set(m.date, (byDay.get(m.date) || 0) + m.kcal);
    const ks = [...byDay.values()];
    p.kcal = ks.length ? ks.reduce((s, v) => s + v, 0) / ks.length : 0;
  }
  return ps.map((p, i) => {
    const b = ps[i + 1], d = p.kg !== null && b && b.kg !== null ? p.kg - b.kg : null;
    return { when: p.when, n: p.n ? `${p.n}回` : null, cells: [p.kg === null ? "—" : p.kg.toFixed(1), d === null ? "—" : (d > 0 ? "+" : d < 0 ? MINUS : "±") + Math.abs(d).toFixed(1),
      p.fat === null ? "—" : p.fat.toFixed(1), p.wo ? String(p.wo) : "—", p.kcal ? Math.round(p.kcal).toLocaleString("en-US") : "—"] };
  });
}
// the table as shown: each head's name (its parts) and unit, each row's 週 or 月 (its parts), its ○回 and values; how many
// lines a name or a 週 takes, whether a part or a value is ever split, whether the ○回 is under the 週; how far it sticks
// out of the card and the page; the values' size
const look = (p) => p.evaluate(() => {
  const r = (e) => e.getBoundingClientRect();
  const lines = (n) => { const g = document.createRange(); g.selectNodeContents(n); return [...g.getClientRects()].filter((x) => x.width > 0).length; };
  const rows = (sp) => sp.map((s) => r(s).top).sort((a, b) => a - b).filter((t, i, a) => i === 0 || t - a[i - 1] > 2).length;
  const sc = document.querySelector("#wtReview .ch-scroll"), t = document.getElementById("wtReviewTable");
  const head = [...t.querySelectorAll("thead th")].map((th) => { const sp = [...th.querySelectorAll("span")]; return { name: sp.map((s) => s.textContent), unit: th.querySelector("small")?.textContent ?? null, rows: rows(sp), whole: sp.every((s) => lines(s) === 1) }; });
  const body = [...t.querySelectorAll("tbody tr")].map((tr) => {
    const th = tr.querySelector("th"), sp = [...th.querySelectorAll("span")], sm = th.querySelector("small"), tds = [...tr.querySelectorAll("td")];
    return { when: sp.map((s) => s.textContent), n: sm?.textContent ?? null, rows: rows(sp), whole: sp.every((s) => lines(s) === 1),
      under: !sm || r(sm).top >= Math.max(...sp.map((s) => r(s).bottom)) - 1, cells: tds.map((td) => td.textContent), one: tds.every((td) => lines(td) === 1) };
  });
  return { shown: !document.getElementById("wtReview").hidden && r(t).height > 0, head, body, scroll: sc.scrollWidth - sc.clientWidth, out: Math.round(r(t).right - r(sc).right),
    side: document.documentElement.scrollWidth - innerWidth, px: getComputedStyle(t.querySelector("tbody td")).fontSize };
});
const fits = (t) => t.shown && t.scroll <= 0 && t.out <= 0 && t.side <= 0;
const where = (t) => ({ scroll: t.scroll, out: t.out, side: t.side });
const by = async (p, x) => { await p.click(`#wtReviewBy [data-by="${x}"]`); await wait(p, 250); };
// the values, ○回 and 週 or 月 as worked out; the values alone and each on one line, the ○回 under the 週
const same = (t, E) => J(t.body.map((x) => ({ when: x.when, n: x.n, cells: x.cells }))) === J(E);
const tidy = (t) => t.body.every((x) => x.under && x.one && x.whole && x.cells.every((c) => CELL.test(c))) && t.head.every((h) => h.whole);
async function open(b, today, D, o = {}) {
  const p = await phone(b, new Date(`${today}T12:30:00+09:00`), { deviceScaleFactor: 1, ...o });
  await seed(p, D, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const today = "2026-12-08", D = data(today, 62), W = expect(D, today, "week"), M = expect(D, today, "month");
  const p = await open(b, today, D);

  // 1. 393 wide, 週ごと: nothing to slide sideways; the heads with their units under them; each name and each 週 on one line;
  // 8 weeks, 今週 first, the ○回 under the 週, the values alone
  let t = await look(p);
  ok(fits(t), "1. 393 wide, 週ごと: nothing to slide sideways", where(t));
  ok(J(t.head.map((h) => h.name)) === J(HEADS("週")) && J(t.head.map((h) => h.unit)) === J(UNITS), "1. 週, 平均体重, 前から, 体脂肪率, 運動, 摂取; kg, kg, %, 日, kcal under them", t.head);
  ok(t.head.every((h) => h.rows === 1) && t.body.every((x) => x.rows === 1), "1. each name and each 週 on one line", { head: t.head.map((h) => h.rows), body: t.body.map((x) => x.rows) });
  ok(t.body.length === 8 && t.body[0].when[0] === "今週" && same(t, W), "1. 8 weeks, 今週 first: the ○回 and values as worked out", { got: t.body.slice(0, 3), want: W.slice(0, 3) });
  ok(tidy(t) && t.px === "15px", "1. the ○回 under the 週; the values alone (no units), each on one line, at their size", { px: t.px, body: t.body.slice(0, 2) });

  // 2. 月ごと: the same, 6 months, 今月 first
  await by(p, "month");
  t = await look(p);
  ok(fits(t) && J(t.head.map((h) => h.name)) === J(HEADS("月")) && J(t.head.map((h) => h.unit)) === J(UNITS), "2. 月ごと: nothing to slide sideways; 月 first, the units under the names", { ...where(t), head: t.head });
  ok(t.body.length === 6 && t.body[0].when[0] === "今月" && same(t, M) && tidy(t) && t.body.every((x) => x.rows === 1), "2. 6 months, 今月 first: as worked out, the values alone", { got: t.body, want: M });

  // 3. 375 wide: nothing to slide sideways either way; the 週 still on one line, a name on two only between its parts
  await p.setViewportSize({ width: 375, height: 812 }); await wait(p, 300);
  t = await look(p);
  ok(fits(t) && same(t, M) && tidy(t), "3. 375 wide, 月ごと: nothing to slide sideways", where(t));
  await by(p, "week");
  t = await look(p);
  ok(fits(t) && same(t, W) && tidy(t), "3. 375 wide, 週ごと: nothing to slide sideways; no part or value split", where(t));
  ok(t.body.every((x) => x.rows === 1), "3. each 週 on one line", t.body.map((x) => x.rows));

  // 4. 320 wide: nothing to slide sideways; the values a little smaller, as they were; 11/29〜・12/5 on two lines, only
  // between its parts
  await p.setViewportSize({ width: 320, height: 700 }); await wait(p, 300);
  t = await look(p);
  const cross = t.body.find((x) => x.when.length === 2 && x.when[1].includes("/"));
  ok(fits(t) && same(t, W) && tidy(t) && t.px === "13px", "4. 320 wide, 週ごと: nothing to slide sideways; the values a little smaller (13px)", { ...where(t), px: t.px });
  ok(!!cross && cross.rows === 2 && cross.whole, "4. a week into the next month: two lines, only between 〜 and the end", cross);
  await by(p, "month");
  t = await look(p);
  ok(fits(t) && same(t, M) && tidy(t), "4. 320 wide, 月ごと: nothing to slide sideways", where(t));
  ok(!p.errs.length, "no page errors", p.errs);

  // 5. in February, 320 wide, 月ごと: last year's months as 2026年・12月, on two lines only between the year and the month;
  // nothing to slide sideways either way
  const feb = "2027-02-10", D2 = data(feb, 200), M2 = expect(D2, feb, "month"), W2 = expect(D2, feb, "week");
  const q = await open(b, feb, D2, { viewport: { width: 320, height: 700 } });
  await by(q, "month");
  t = await look(q);
  const last = t.body.filter((x) => x.when.length === 2);
  ok(fits(t) && same(t, M2) && tidy(t), "5. February, 320 wide, 月ごと: nothing to slide sideways; as worked out", { ...where(t), got: t.body.map((x) => x.when) });
  ok(J(t.body.map((x) => x.when)) === J([["今月"], ["1月"], ["2026年", "12月"], ["2026年", "11月"], ["2026年", "10月"], ["2026年", "9月"]]) && last.length === 4 && last.every((x) => x.rows === 2 && x.whole), "5. 2026年・12月: two lines, only between the year and the month", t.body.map((x) => [x.when, x.rows]));
  await by(q, "week");
  t = await look(q);
  ok(fits(t) && same(t, W2) && tidy(t), "5. February, 320 wide, 週ごと: nothing to slide sideways", where(t));
  ok(!q.errs.length, "5. no page errors", q.errs);

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
