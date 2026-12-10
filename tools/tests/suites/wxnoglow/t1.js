// 天気 (the user's call, 2026-12-07: 「天気ページの設定の「朝焼け・夕焼け／夕焼け：見えにくそう（雲が厚い） 日の入り ○。○ごろから、
// 光がやわらかくなります／冬至（○/○）まで、日は短くなっていきます あと○日」機能を削除して」): 朝焼け・夕焼け on the weather page
// (its heading; 朝焼け：… 日の出 ○, 夕焼け：… 日の入り ○。○ごろから、光がやわらかくなります; 冬至（○/○）まで、日は短くなっていきます
// あと○日; 天気 その3 ⑤④) gone, today and on a day ahead; nor its chip at the top, nor in 表示する項目 and ページの出し方 under
// the page (the one before, then 1週間; 空のイベント till it was taken out, 2026-12-10). The account's settings from before (朝焼け・夕焼け hidden, put up in the order) kept as they
// were, counted nowhere, the rest drawn in their order. Kept: the day card's 日の出・日の入り and 日の長さ; 夕焼け・星空's
// notification (夕焼けがきれいに見えそうです, today at 16:04, in これから届く天気のお知らせ). 320 wide: the same, no sideways
// scroll. On weather7's forecast; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("../weather7/data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
const GONE = /朝焼け|夕焼け：|光がやわらかくなります|(冬至|夏至)（|日は(短く|長く)なっていきます/;
// the settings from before: 朝焼け・夕焼け hidden, and 1週間 and it put first in the order
const ORDER = ["week", "glow", "hours", "rain", "out", "commute", "plans", "night", "events", "rainplans", "outplans", "places", "other", "month", "records"];
const BEFORE = [{ id: "wxHide", keys: ["glow"], updatedAt: 1 }, { id: "wxOrder", keys: ORDER, updatedAt: 1 }];
// the 16 days: 14〜18° / 5〜8°
const long = () => { const time = Array.from({ length: 16 }, (_, i) => new Date(Date.UTC(2026, 10, 16 + i)).toISOString().slice(0, 10)); return { daily: { time, weather_code: time.map(() => 1), temperature_2m_max: time.map((d, i) => 14 + (i % 5)), temperature_2m_min: time.map((d, i) => 5 + (i % 4)), precipitation_probability_max: time.map(() => 10) } }; };
async function open(b, o = {}, more = {}) {
  const p = await phone(b, new Date(`${D.DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await p.route("https://api.open-meteo.com/**", (r) => {
    const u = r.request().url();
    return r.fulfill(json(u.includes("latitude=43.06,38.27") ? [] : u.includes("latitude=35.68,34.69") ? D.places() : u.includes("latitude=34.69") || u.includes("latitude=35.01") ? D.osaka() : u.includes("past_days=31") ? D.month() : u.includes("forecast_days=16") ? long() : u.includes("models=") ? { daily: { time: [] } } : D.forecast()));
  });
  await p.route("https://archive-api.open-meteo.com/**", (r) => r.fulfill(json(D.archive(r.request().url()))));
  await p.route("https://air-quality-api.open-meteo.com/**", (r) => r.fulfill(json({ hourly: { time: [], pm2_5: [], dust: [] } })));
  await p.route("https://mreversegeocoder.gsi.go.jp/**", (r) => r.fulfill(json({ results: { muniCd: "13101" } })));
  await seed(p, D.all(more), "tsumi"); await wait(p, 1200); // (天気's tile on つみかさね's page since the user's call, 2026-12-09)
  await p.click('.tile[data-tile="weather"]'); await wait(p, 2200);
  return p;
}
// the page: its headings, those of 朝焼け・夕焼け's own (its lines, its anchor), the words (as shown, and hidden), the chips at
// the top, 表示する項目 and ページの出し方 under the page; the day card; sideways scroll
async function look(p) {
  return p.evaluate((words) => {
    const body = document.getElementById("calPanelBody"), sh = document.getElementById("daySheet"), said = sh.innerText + "\n" + sh.textContent, card = document.querySelector(".wx-daycard");
    return { heads: [...body.querySelectorAll("h3.group-head")].map((h) => h.textContent.trim()), keys: [...body.querySelectorAll("h3.group-head")].map((h) => h.id.replace(/^wx7-/, "")), els: [...document.querySelectorAll(".wx3-glow-am, .wx3-glow-pm, .wx3-sol, #wx7-glow, #wx7s-glow")].map((x) => x.id || x.className),
      words: (said.match(new RegExp(words)) || [null])[0], chips: [...document.querySelectorAll("#wx7Jump button")].map((x) => x.dataset.key + ":" + x.textContent),
      show: [...document.querySelectorAll("#wx7ShowList li")].map((x) => x.textContent.trim()), showSum: document.getElementById("wx7ShowSum")?.textContent ?? null,
      order: [...document.querySelectorAll("#wx11OrderList li")].map((x) => x.dataset.key + ":" + x.querySelector("span").textContent), reset: document.getElementById("wx11OrderReset")?.hidden ?? null,
      card: card ? card.innerText.replace(/\s+/g, " ") : "", side: Math.max(sh.scrollWidth - sh.clientWidth, document.documentElement.scrollWidth - innerWidth) };
  }, GONE.source);
}
// none of it: no heading, lines or words; not in the chips, 表示する項目, ページの出し方
const bare = (s) => !!s && !s.heads.includes("朝焼け・夕焼け") && !s.els.length && !s.words && !s.chips.some((c) => c.startsWith("glow:") || c.includes("朝焼け"))
  && s.show.length > 5 && !s.show.some((x) => x.includes("朝焼け")) && s.order.length > 5 && !s.order.some((x) => x.startsWith("glow:") || x.includes("朝焼け"));
// no gap: 1週間 right after the one before it, on the page and in the chips; in ページの出し方, right after 予定の天気
// (空のイベント, then 1週間, till 夜の空 and 空のイベント were taken out at the user's call, 2026-12-10)
const closed = (s) => { if (!s) return false; const i = s.heads.indexOf("1週間"), k = s.keys[i - 1], c = (x) => s.chips.findIndex((y) => y.startsWith(x + ":"));
  return i > 0 && !!k && c("week") >= 0 && c("week") === c(k) + 1 && s.order.indexOf("week:1週間") === s.order.indexOf("plans:予定の天気") + 1; };
// the day card's 日の出 6:18・日の入り 16:34 and 日の長さ
const kept = (s) => !!s && /日の出 6:18/.test(s.card) && /日の入り 16:34/.test(s.card) && /日の長さ \d+時間\d+分/.test(s.card);
// これから届く天気のお知らせ: each one's time and title
const told = (p) => p.$$eval("#wx6NextList li", (l) => l.map((li) => `${li.querySelector(".wx6-nt")?.textContent || ""} ${li.querySelector(".wx6-nn")?.textContent || ""}`));
const settingOf = (p, id) => p.evaluate(({ P, id }) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id) || null), { P, id });
(async () => {
  const b = await chromium.launch();

  // 1. 393 wide, today: no 朝焼け・夕焼け (heading, 夕焼け：…・日の入り ○。○ごろから、光がやわらかくなります, 冬至まで あと○日);
  // not in the chips, 表示する項目, ページの出し方; 1週間 right after the one before, on the page and in the order
  const p = await open(b);
  let s = await look(p);
  ok(bare(s), "1. no 朝焼け・夕焼け: no heading, lines or words; not in the chips, 表示する項目 or ページの出し方", s && { heads: s.heads, els: s.els, words: s.words, chips: s.chips, show: s.show, order: s.order });
  ok(closed(s), "1. 1週間 right after the one before (the page, the chips; after 予定の天気 in ページの出し方)", s && { heads: s.heads, order: s.order });
  ok(!!s && s.showSum === "天気のページに出す項目を選ぶ" && s.reset === true && s.side <= 0, "1. nothing hidden, the order the page's own; no sideways scroll", s && { sum: s.showSum, reset: s.reset, side: s.side });

  // 2. kept: the day card's 日の出・日の入り and 日の長さ
  ok(kept(s), "2. kept: the day card's 日の出 6:18・日の入り 16:34 and 日の長さ", s && s.card.slice(0, 300));

  // 3. a day ahead (11/17, its dawn and dusk to come): none of it either; then today again
  await p.click(".wx-days li:nth-child(2) button"); await wait(p, 500);
  s = await look(p);
  ok(bare(s) && /日の出 \d+:\d\d/.test(s.card), "3. 11/17: no 朝焼け・夕焼け (no 朝焼け：…, 夕焼け：…, nor the solstice); its day card there", s && { heads: s.heads, els: s.els, words: s.words });
  await p.click(".wx-days li:nth-child(1) button"); await wait(p, 500);

  // 4. kept: 夕焼け・星空 on, 夕焼けがきれいに見えそうです today at 16:04 among those to come; off again, gone
  await p.locator("#wx10SkyOn").scrollIntoViewIfNeeded();
  ok((await told(p)).every((x) => !x.includes("夕焼け")), "4. 夕焼け・星空 off: none to come", await told(p));
  await p.click("#wx10SkyOn"); await wait(p, 600);
  let l = await told(p);
  ok(l.some((x) => /16:04/.test(x) && x.includes("夕焼けがきれいに見えそうです")), "4. 夕焼け・星空 on: 夕焼けがきれいに見えそうです today at 16:04 (kept)", l);
  await p.click("#wx10SkyOn"); await wait(p, 600);
  l = await told(p);
  ok(l.every((x) => !x.includes("夕焼け")), "4. off again: gone", l);

  // 5. the settings from before (朝焼け・夕焼け hidden, put up in the order): kept as they were, counted nowhere; 1週間 first,
  // then the rest in the page's order; はじめの順番にもどす there
  const q = await open(b, {}, { settings: BEFORE });
  s = await look(q);
  ok(bare(s) && s.heads[0] === "1週間" && s.order[0] === "week:1週間" && s.order[1] === "hours:1時間ごと", "5. from before: no 朝焼け・夕焼け; 1週間 first, then 1時間ごと (the order kept, less it)", s && { heads: s.heads, order: s.order });
  ok(!!s && s.showSum === "天気のページに出す項目を選ぶ" && s.reset === false, "5. from before: nothing counted as hidden; はじめの順番にもどす there", s && { sum: s.showSum, reset: s.reset });
  const kept5 = [await settingOf(q, "wxHide"), await settingOf(q, "wxOrder")];
  ok(J(kept5) === J(BEFORE), "5. wxHide and wxOrder kept as they were (glow in them)", kept5);

  // 6. 320 wide: the same, no sideways scroll
  const r = await open(b, { viewport: { width: 320, height: 700 } });
  s = await look(r);
  ok(bare(s) && closed(s) && kept(s) && s.side <= 0, "6. 320 wide: no 朝焼け・夕焼け; 1週間 right after the one before; the day card kept; no sideways scroll", s && { heads: s.heads, words: s.words, side: s.side });

  // 7. no errors; the real notification server never asked
  const all = [p, q, r];
  ok(all.every((x) => !x.errs.length && !x.real.length), "7. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
