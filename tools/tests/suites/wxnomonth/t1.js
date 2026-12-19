// 天気 (the user's call, 2026-12-07: 「天気ページの設定の「この1か月／晴れ ○日・くもり ○日・雨 ○日 ○/○（○）〜○/○（○）（雨と雪は
// 1 mm 以上の日）／いちばん暑かったのは ○/○（○）（○°） いちばん寒かったのは ○/○（○）（○°）／雨の量は、合わせて ○ mm／カレンダーで
// 見る」機能を削除して」, the figures as ○): この1か月 on the weather page (its heading; the days by their weather, the warmest
// and the coldest, the rain in all, カレンダーで見る and its calendar; 天気 その4 ②) gone; nor its chip at the top, nor in
// 表示する項目 and ページの出し方 under the page (the sections ending with ほかの場所の1週間). The account's settings from before
// (この1か月 hidden, put first in the order) kept as they were, counted nowhere, the rest drawn in their order. Kept: the month
// gone by, still asked for and kept on this device (wxMonth), for 天気と記録（この1か月） (出費・勉強 on rainy days and the rest;
// 天気 その13 ⑧), under ほかの場所の1週間. 320 wide: the same, no sideways scroll. On weather7's forecast and month (its rainy
// days 10/20・25・30, 11/4・9・14); no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("../weather7/data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
const GONE = /晴れ \d+日・|雨と雪は 1 mm 以上の日|いちばん暑かったのは|いちばん寒かったのは|雨の量は、合わせて|カレンダーで見る/;
// the settings from before: この1か月 hidden, and it and 1週間 put first in the order
const ORDER = ["month", "week", "hours", "rain", "out", "commute", "plans", "night", "events", "rainplans", "outplans", "places", "other", "records"];
const BEFORE = [{ id: "wxHide", keys: ["month"], updatedAt: 1 }, { id: "wxOrder", keys: ORDER, updatedAt: 1 }];
// 出費 and 勉強 on the rainy days (11/4・9・14) and the rest (as weather7's t7)
const ex = [["2026-11-14", 2400], ["2026-11-09", 1800], ["2026-11-04", 3000], ["2026-11-10", 800], ["2026-11-11", 600], ["2026-11-12", 1000], ["2026-11-13", 500]].map(([date, amount], i) => ({ id: "x" + i, kind: "out", date, amount, createdAt: 1 + i }));
const st = [["2026-11-14", 30], ["2026-11-10", 90], ["2026-11-11", 60], ["2026-11-12", 120], ["2026-11-09", 20]].map(([date, minutes], i) => ({ id: "s" + i, date, minutes, createdAt: 1 + i }));
// the 16 days: 14〜18° / 5〜8°
const long = () => { const time = Array.from({ length: 16 }, (_, i) => new Date(Date.UTC(2026, 10, 16 + i)).toISOString().slice(0, 10)); return { daily: { time, weather_code: time.map(() => 1), temperature_2m_max: time.map((d, i) => 14 + (i % 5)), temperature_2m_min: time.map((d, i) => 5 + (i % 4)), precipitation_probability_max: time.map(() => 10) } }; };
async function open(b, o = {}, more = {}) {
  const p = await phone(b, new Date(`${D.DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = []; p.calls = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await p.route("https://api.open-meteo.com/**", (r) => {
    const u = r.request().url(); p.calls.push(u);
    return r.fulfill(json(u.includes("latitude=43.06,38.27") ? [] : u.includes("latitude=35.68,34.69") ? D.places() : u.includes("latitude=34.69") || u.includes("latitude=35.01") ? D.osaka() : u.includes("past_days=31") ? D.month() : u.includes("forecast_days=16") ? long() : u.includes("models=") ? { daily: { time: [] } } : D.forecast()));
  });
  await p.route("https://archive-api.open-meteo.com/**", (r) => r.fulfill(json(D.archive(r.request().url()))));
  await p.route("https://air-quality-api.open-meteo.com/**", (r) => r.fulfill(json({ hourly: { time: [], pm2_5: [], dust: [] } })));
  await p.route("https://mreversegeocoder.gsi.go.jp/**", (r) => r.fulfill(json({ results: { muniCd: "13101" } })));
  await seed(p, D.all(more), "tsumi"); await wait(p, 1200); // (天気's tile on つみかさね's page since the user's call, 2026-12-09)
  await p.click('.tile[data-tile="weather"]'); await wait(p, 2200);
  return p;
}
// the page: its headings, この1か月's own (its card, lines, calendar), the words (as shown, and hidden), the chips at the top,
// 表示する項目 and ページの出し方 under the page; 天気と記録; what this device kept of the month; sideways scroll
async function look(p) {
  return p.evaluate(({ words, P }) => {
    const body = document.getElementById("calPanelBody"), sh = document.getElementById("daySheet"), said = sh.innerText + "\n" + sh.textContent, m = JSON.parse(localStorage.getItem(P + "wxMonth") || "null");
    return { heads: [...body.querySelectorAll("h3.group-head")].map((h) => h.textContent.trim()),
      els: [...document.querySelectorAll('.wx4-month, .wx4-mcount, .wx4-mtemp, .wx4-mrain, .wx4-month-cal, .wx4-cal, .wx4-cd, #wx7-month, #wx7s-month, [aria-label="この1か月の天気"]')].map((x) => x.id || x.className || x.getAttribute("aria-label")),
      words: (said.match(new RegExp(words)) || [null])[0], chips: [...document.querySelectorAll("#wx7Jump button")].map((x) => x.dataset.key + ":" + x.textContent),
      show: [...document.querySelectorAll("#wx7ShowList li")].map((x) => x.textContent.trim()), showSum: document.getElementById("wx7ShowSum")?.textContent ?? null,
      order: [...document.querySelectorAll("#wx11OrderList li")].map((x) => x.dataset.key + ":" + x.querySelector("span").textContent), reset: document.getElementById("wx11OrderReset")?.hidden ?? null,
      rec: [...document.querySelectorAll("#wx13Records .wx-line")].map((x) => x.textContent.replace(/\s+/g, "")), month: m && Array.isArray(m.time) ? m.time.length : null,
      side: Math.max(sh.scrollWidth - sh.clientWidth, document.documentElement.scrollWidth - innerWidth) };
  }, { words: GONE.source, P });
}
// none of it: no heading, card, lines, calendar or words; not in the chips, 表示する項目, ページの出し方
const bare = (s) => !!s && !s.heads.includes("この1か月") && !s.els.length && !s.words && !s.chips.some((c) => c.startsWith("month:") || c.endsWith(":この1か月"))
  && s.show.length > 5 && !s.show.includes("この1か月") && s.order.length > 5 && !s.order.some((x) => x.startsWith("month:") || x.includes(":この1か月"));
const settingOf = (p, id) => p.evaluate(({ P, id }) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id) || null), { P, id });
(async () => {
  const b = await chromium.launch();

  // 1. 393 wide: no この1か月 (heading, 晴れ ○日・くもり ○日・雨 ○日, いちばん暑かった・寒かった, 雨の量, カレンダーで見る); not in the
  // chips, 表示する項目, ページの出し方; the sections end with ほかの場所の1週間
  const p = await open(b);
  let s = await look(p);
  ok(bare(s), "1. no この1か月: no heading, lines, calendar or words; not in the chips, 表示する項目 or ページの出し方", s && { heads: s.heads, els: s.els, words: s.words, chips: s.chips, show: s.show, order: s.order });
  ok(!!s && s.heads.at(-1) === "ほかの場所の1週間" && J(s.order.slice(-2)) === J(["other:ほかの場所", "records:天気と記録"]) && J(s.chips) === J(["simple:かんたん表示"]), "1. the sections end with ほかの場所の1週間 (the page; in ページの出し方, 天気と記録 next; the chips at the top taken out at the user's call, 2026-12-19: only かんたん表示)", s && { heads: s.heads, order: s.order, chips: s.chips });
  ok(!!s && s.showSum === "天気のページに出す項目を選ぶ" && s.reset === true && s.side <= 0, "1. nothing hidden, the order the page's own; no sideways scroll", s && { sum: s.showSum, reset: s.reset, side: s.side });

  // 2. kept: the month gone by, asked for (past_days=31) and kept on this device
  ok(p.calls.some((u) => u.includes("past_days=31")) && !!s && s.month >= 30, "2. kept: the month gone by asked for and kept (wxMonth)", s && { month: s.month, asked: p.calls.filter((u) => u.includes("past_days=31")).length });

  // 3. with 出費 and 勉強 kept: 天気と記録（この1か月） under ほかの場所の1週間, as before; この1か月 still nowhere
  const q = await open(b, {}, { expenses: ex, study: st });
  s = await look(q);
  ok(bare(s) && s.heads.at(-1) === "天気と記録（この1か月）" && s.heads.at(-2) === "ほかの場所の1週間" && s.rec.length === 2 && s.rec[0].startsWith("出費：晴れ・くもりの日") && s.rec[0].includes("（24日と6日の平均）") && s.rec[1].startsWith("勉強：晴れ・くもりの日"),
    "3. kept: 天気と記録（この1か月）（出費・勉強, the 24 days and the 6 rainy ones） under ほかの場所の1週間; no この1か月", s && { heads: s.heads, rec: s.rec, words: s.words });

  // 4. the settings from before (この1か月 hidden, put first in the order): kept as they were, counted nowhere; 1週間 first,
  // then the rest in the page's order; はじめの順番にもどす there
  const r = await open(b, {}, { settings: BEFORE });
  s = await look(r);
  ok(bare(s) && s.heads[0] === "1週間" && s.order[0] === "week:1週間" && s.order[1] === "hours:1時間ごと", "4. from before: no この1か月; 1週間 first, then 1時間ごと (the order kept, less it)", s && { heads: s.heads, order: s.order });
  ok(!!s && s.showSum === "天気のページに出す項目を選ぶ" && s.reset === false, "4. from before: nothing counted as hidden; はじめの順番にもどす there", s && { sum: s.showSum, reset: s.reset });
  const kept4 = [await settingOf(r, "wxHide"), await settingOf(r, "wxOrder")];
  ok(J(kept4) === J(BEFORE), "4. wxHide and wxOrder kept as they were (month in them)", kept4);

  // 5. 320 wide: the same, no sideways scroll
  const t = await open(b, { viewport: { width: 320, height: 700 } });
  s = await look(t);
  ok(bare(s) && s.heads.at(-1) === "ほかの場所の1週間" && s.side <= 0, "5. 320 wide: no この1か月; ほかの場所の1週間 the last; no sideways scroll", s && { heads: s.heads, words: s.words, side: s.side });

  // 6. no errors; the real notification server never asked
  const all = [p, q, r, t];
  ok(all.every((x) => !x.errs.length && !x.real.length), "6. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
