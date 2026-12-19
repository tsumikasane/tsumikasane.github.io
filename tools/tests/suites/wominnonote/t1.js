// 運動's 記録の推移, 「運動の時間（週ごと）」 (the user's call, 2026-12-17, 保留中の修正案の111, tools/REMOVED.md): the words under
// it, 「時間の書いていない筋トレは、1セット2.5分として数えています。」, taken out. Here runs and 筋トレ (no time written) over 12
// weeks: picked, the chart says none of it, its note empty and taking no room (数字で見る right under the chart). Kept: the
// chart's bars and its table as before (a 筋トレ week counted 2.5 分 a set), 「ランの距離（月ごと）」 its この月・前の月.
// (「消費カロリー（週ごと）」's same words: taken out there too at the user's call, 2026-12-19 (保留中の修正案の50): its note empty
// and taking no room, its bars as before; test mealsaltstockgone) 393 light and 320 dark: no sideways scroll; no errors; the real notification server
// never asked. (All here made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-17";
const T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const add = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
// a run of 25 分 every 3rd day for 12 weeks; スクワット 4 sets (no time: 10 分) every 7th day; a weight (for 消費カロリー)
const WO = [];
for (let i = 80; i >= 0; i -= 3) { const d = add(DAY, -i); WO.push({ id: `r${i}`, date: d, type: "ランニング", km: 4, minutes: 25, createdAt: T(d, "07:00") }); }
for (let i = 77; i >= 0; i -= 7) { const d = add(DAY, -i); WO.push({ id: `s${i}`, date: d, type: "筋トレ", exercise: "スクワット", reps: 10, sets: 4, createdAt: T(d, "20:00") }); }
const NOTE = "時間の書いていない筋トレは、1セット2.5分として数えています。";
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const errs = [], real = [];
async function device(b, data, o = {}) {
  const p = await phone(b, at("19:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [], ...data }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1500);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
// the chart picked, its note (words, height), the card's words, its bars, the room between the chart and 数字で見る, the table's
// last row, how far the page sticks out
const pick = async (p, v) => { await p.selectOption("#woChartPick", v); await wait(p, 400); };
const look = (p) => p.evaluate(() => {
  const card = document.getElementById("woChartCard"), note = document.getElementById("woChartNote"), r = (e) => e.getBoundingClientRect();
  const rows = [...document.querySelectorAll("#woChartTable tr")].map((tr) => tr.textContent.replace(/\s+/g, " ").trim());
  return { shown: !card.hidden && card.offsetHeight > 0, pick: document.getElementById("woChartPick").value, note: note.textContent, noteH: note.offsetHeight,
    text: card.innerText.replace(/\s+/g, " "), bars: document.querySelectorAll("#woChart .wo-bar").length,
    gap: Math.round(r(document.querySelector("#woChartCard details.ch-table")).top - r(document.getElementById("woChartWrap")).bottom), first: rows[0] || null,
    side: document.documentElement.scrollWidth - innerWidth };
});

async function run(b, tag, o) {
  const p = await device(b, { workouts: WO, weights: [{ id: DAY, date: DAY, kg: 60, createdAt: T(DAY, "07:00") }] }, o);
  // 1. 運動の時間（週ごと）: no note, no room for it
  await pick(p, "dt10min");
  let s = await look(p);
  ok(s.shown && s.pick === "dt10min" && s.note === "" && !s.text.includes("1セット2.5分"), `${tag}: 運動の時間: no 「${NOTE}」`, s && { note: s.note, text: s.text.slice(0, 200) });
  ok(s.noteH === 0, `${tag}: 運動の時間: its note takes no room`, s.noteH);
  const gapMin = s.gap;
  ok(s.bars >= 10 && /^12\/13〜12\/19 ?35 ?分$/.test(s.first || ""), `${tag}: 運動の時間: the bars as before, the table's week 12/13〜 35 分 (a run of 25 分 and 4 sets × 2.5 分)`, { bars: s.bars, first: s.first });
  ok(s.side <= 0, `${tag}: nothing out sideways`, s.side);
  // 2. 消費カロリー（週ごと）: its words gone too (2026-12-19), no room for them; the bars as before
  await pick(p, "dt10kcal");
  s = await look(p);
  ok(s.pick === "dt10kcal" && s.note === "" && s.noteH === 0 && !s.text.includes("1セット2.5分") && s.bars >= 10, `${tag}: 消費カロリー: no 「${NOTE}」 either, the bars as before`, { note: s.note, h: s.noteH, bars: s.bars });
  ok(s.gap === gapMin, `${tag}: 消費カロリー: no room left between the chart and 数字で見る`, { kcal: s.gap, min: gapMin });
  // 3. ランの距離（月ごと）: この月・前の月 kept; back to 運動の時間: none again
  await pick(p, "dt10run");
  s = await look(p);
  ok(/^この月 \d+ km・前の月 \d+ km。$/.test(s.note), `${tag}: ランの距離: 「この月 ○ km・前の月 ○ km。」 as before`, s.note);
  await pick(p, "dt10min");
  s = await look(p);
  ok(s.note === "" && s.noteH === 0 && s.gap === gapMin, `${tag}: 運動の時間 again: no words, no room`, { note: s.note, h: s.noteH, gap: s.gap });
  ok(J(await ls(p, "workouts")) === J(WO), `${tag}: the records as they were`);
  await done(p);
}

(async () => {
  const b = await chromium.launch();
  await run(b, "393");
  await run(b, "320 dark", { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
