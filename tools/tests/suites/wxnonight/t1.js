// 天気 (the user's call, 2026-12-10: 「「夜の空／その日の夜の月：三日月（月齢 2.1）／雲の間から、月や星が見えるかもしれません。／
// 月の出 ○・月の入り ○／空のイベント／12/14（月）の夜　ふたご座流星群／…／1/7（木）の夜　新月／月明かりがなく、星を見るのにいい夜
// です」天気のこの文言を削除して」): 夜の空 and 空のイベント on the weather page (their headings and lines: the night's moon
// and clouds, the moon's rise and set; the meteor showers, full and new moons, with their words; 天気 その2 ⑤, その5 ⑧⑨)
// gone, today and on a day ahead; nor their chips at the top, nor in 表示する項目 and ページの出し方 under the page; no gap
// where they were (the one before them, then 1週間; 予定の時間の天気, then 1週間, with a plan today). The account's settings
// from before (空のイベント hidden, 夜の空 and it put up in the order) kept as they were, counted nowhere, the rest drawn in
// their order. Kept: 夕焼け・星空's notification (a clear night on 11/17: 今夜はしし座流星群 at 20:00 among those to come).
// 320 wide and dark: the same, no sideways scroll. On weather7's forecast; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("../weather7/data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
const GONE = /夜の空|空のイベント|月齢|月の出|月の入り|流星群|満月|新月|星を見るのにいい夜|月や星|月明かり/;
// the settings from before: 空のイベント hidden, and 夜の空 and it put first in the order
const ORDER = ["night", "events", "week", "hours", "rain", "out", "commute", "plans", "rainplans", "outplans", "places", "other", "records"];
const BEFORE = [{ id: "wxHide", keys: ["events"], updatedAt: 1 }, { id: "wxOrder", keys: ORDER, updatedAt: 1 }];
// the 16 days: 14〜18° / 5〜8°
const long = () => { const time = Array.from({ length: 16 }, (_, i) => new Date(Date.UTC(2026, 10, 16 + i)).toISOString().slice(0, 10)); return { daily: { time, weather_code: time.map(() => 1), temperature_2m_max: time.map((d, i) => 14 + (i % 5)), temperature_2m_min: time.map((d, i) => 5 + (i % 4)), precipitation_probability_max: time.map(() => 10) } }; };
// weather7's forecast with a clear night on 11/17 (しし座流星群's)
function forecast() {
  const f = D.forecast(), H = f.hourly;
  for (let h = 20; h <= 23; h++) H.cloud_cover[H.time.indexOf(`2026-11-17T${h}:00`)] = 10;
  return f;
}
async function open(b, o = {}, more = {}) {
  const p = await phone(b, new Date(`${D.DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await p.route("https://api.open-meteo.com/**", (r) => {
    const u = r.request().url();
    return r.fulfill(json(u.includes("latitude=43.06,38.27") ? [] : u.includes("latitude=35.68,34.69") ? D.places() : u.includes("latitude=34.69") || u.includes("latitude=35.01") ? D.osaka() : u.includes("past_days=31") ? D.month() : u.includes("forecast_days=16") ? long() : u.includes("models=") ? { daily: { time: [] } } : forecast()));
  });
  await p.route("https://archive-api.open-meteo.com/**", (r) => r.fulfill(json(D.archive(r.request().url()))));
  await p.route("https://air-quality-api.open-meteo.com/**", (r) => r.fulfill(json({ hourly: { time: [], pm2_5: [], dust: [] } })));
  await p.route("https://mreversegeocoder.gsi.go.jp/**", (r) => r.fulfill(json({ results: { muniCd: "13101" } })));
  await seed(p, D.all(more), "tsumi"); await wait(p, 1200); // (天気's tile on つみかさね's page)
  await p.click('.tile[data-tile="weather"]'); await wait(p, 2200);
  return p;
}
// the page: its headings (and their keys), the night's and the events' own (lines, anchors, switches), the words, the
// chips at the top, 表示する項目 and ページの出し方 under the page; sideways scroll
async function look(p) {
  return p.evaluate((words) => {
    const body = document.getElementById("calPanelBody"), sh = document.getElementById("daySheet"), said = sh.innerText + "\n" + sh.textContent;
    const hs = [...body.querySelectorAll("h3.group-head")];
    return { heads: hs.map((h) => h.textContent.trim()), keys: hs.map((h) => h.id.replace(/^wx7-/, "")),
      els: [...document.querySelectorAll(".wx2-night, .wx5-moon, .wx5-ev, #wx5Events, #wx7-night, #wx7-events, #wx7s-night, #wx7s-events")].map((x) => x.id || x.className),
      words: (said.match(new RegExp(words)) || [null])[0], chips: [...document.querySelectorAll("#wx7Jump button")].map((x) => x.dataset.key + ":" + x.textContent),
      show: [...document.querySelectorAll("#wx7ShowList li")].map((x) => x.textContent.trim()), showSum: document.getElementById("wx7ShowSum")?.textContent ?? null,
      order: [...document.querySelectorAll("#wx11OrderList li")].map((x) => x.dataset.key + ":" + x.querySelector("span").textContent), reset: document.getElementById("wx11OrderReset")?.hidden ?? null,
      side: Math.max(sh.scrollWidth - sh.clientWidth, document.documentElement.scrollWidth - innerWidth) };
  }, GONE.source);
}
// none of it: no heading, lines or words; not in the chips, 表示する項目, ページの出し方
const bare = (s) => !!s && !s.heads.some((h) => h === "夜の空" || h === "空のイベント") && !s.els.length && !s.words
  && !s.chips.some((c) => /^(night|events):|夜の空|空のイベント/.test(c)) && s.show.length > 5 && !s.show.some((x) => /夜の空|空のイベント/.test(x))
  && s.order.length > 5 && !s.order.some((x) => /^(night|events):|夜の空|空のイベント/.test(x));
// no gap: 1週間 right after the one before it, on the page and in the chips; in ページの出し方, right after 予定の天気
const closed = (s) => { const i = s.heads.indexOf("1週間"), k = s.keys[i - 1], c = (x) => s.chips.findIndex((y) => y.startsWith(x + ":"));
  return i > 0 && !!k && c("week") >= 0 && c("week") === c(k) + 1 && s.order.indexOf("week:1週間") === s.order.indexOf("plans:予定の天気") + 1; };
// これから届く天気のお知らせ: each one's time and title
const told = (p) => p.$$eval("#wx6NextList li", (l) => l.map((li) => `${li.querySelector(".wx6-nt")?.textContent || ""} ${li.querySelector(".wx6-nn")?.textContent || ""}`));
const settingOf = (p, id) => p.evaluate(({ P, id }) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id) || null), { P, id });
(async () => {
  const b = await chromium.launch();

  // 1. 393 wide, today: no 夜の空, no 空のイベント (headings, lines, words); not in the chips, 表示する項目, ページの出し方;
  // 1週間 right after the one before them
  const p = await open(b);
  let s = await look(p);
  ok(bare(s), "1. no 夜の空 or 空のイベント: no heading, lines or words; not in the chips, 表示する項目 or ページの出し方", s && { heads: s.heads, els: s.els, words: s.words, chips: s.chips, show: s.show, order: s.order });
  ok(closed(s), "1. no gap: 1週間 right after the one before (the page, the chips); after 予定の天気 in ページの出し方", s && { heads: s.heads, keys: s.keys, chips: s.chips, order: s.order });
  ok(!!s && s.showSum === "天気のページに出す項目を選ぶ" && s.reset === true && s.side <= 0, "1. nothing hidden, the order the page's own; no sideways scroll", s && { sum: s.showSum, reset: s.reset, side: s.side });

  // 2. a day ahead (11/17): none of it either; then today again
  await p.click(".wx-days li:nth-child(2) button"); await wait(p, 500);
  s = await look(p);
  ok(bare(s) && closed(s), "2. 11/17: no 夜の空 or 空のイベント, no gap", s && { heads: s.heads, els: s.els, words: s.words });
  await p.click(".wx-days li:nth-child(1) button"); await wait(p, 500);

  // 3. kept: 夕焼け・星空 on, 今夜はしし座流星群 on 11/17 at 20:00 among those to come; off again, gone
  await p.locator("#wx10SkyOn").scrollIntoViewIfNeeded();
  ok((await told(p)).every((x) => !x.includes("流星群")), "3. 夕焼け・星空 off: none to come", await told(p));
  await p.click("#wx10SkyOn"); await wait(p, 600);
  let l = await told(p);
  ok(l.some((x) => /20:00/.test(x) && x.includes("今夜はしし座流星群")), "3. 夕焼け・星空 on: 今夜はしし座流星群 at 20:00 (kept)", l);
  await p.click("#wx10SkyOn"); await wait(p, 600);
  l = await told(p);
  ok(l.every((x) => !x.includes("流星群")), "3. off again: gone", l);

  // 4. a plan today at 15:00: 予定の時間の天気, then 1週間
  const t = await open(b, {}, { events: [{ id: "e9", date: D.DAY, time: "15:00", title: "ゼミ", createdAt: 1 }] });
  s = await look(t);
  const i = s ? s.heads.indexOf("予定の時間の天気") : -1;
  ok(bare(s) && i >= 0 && s.heads[i + 1] === "1週間" && closed(s), "4. a plan today: 予定の時間の天気, then 1週間, nothing between", s && { heads: s.heads });

  // 5. the settings from before (空のイベント hidden, 夜の空 and it put up in the order): kept as they were, counted nowhere;
  // 1週間 first, then 1時間ごと; はじめの順番にもどす there
  const q = await open(b, {}, { settings: BEFORE });
  s = await look(q);
  ok(bare(s) && s.heads[0] === "1週間" && s.order[0] === "week:1週間" && s.order[1] === "hours:1時間ごと", "5. from before: none of it; 1週間 first, then 1時間ごと (the order kept, less them)", s && { heads: s.heads, order: s.order });
  ok(!!s && s.showSum === "天気のページに出す項目を選ぶ" && s.reset === false, "5. from before: nothing counted as hidden; はじめの順番にもどす there", s && { sum: s.showSum, reset: s.reset });
  const kept5 = [await settingOf(q, "wxHide"), await settingOf(q, "wxOrder")];
  ok(J(kept5) === J(BEFORE), "5. wxHide and wxOrder kept as they were (night and events in them)", kept5);

  // 6. 320 wide, dark: the same, no sideways scroll
  const r = await open(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  s = await look(r);
  ok(bare(s) && closed(s) && s.side <= 0, "6. 320 wide, dark: none of it; no gap; no sideways scroll", s && { heads: s.heads, words: s.words, side: s.side });

  // 7. no errors; the real notification server never asked
  const all = [p, t, q, r];
  ok(all.every((x) => !x.errs.length && !x.real.length), "7. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
