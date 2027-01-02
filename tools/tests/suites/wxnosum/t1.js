// 天気 (the user's call, 2026-12-23): the day in a sentence, 「きょうは○、最高 ○°・最低 ○°。…服装は○。…傘を持っていこう。」 (天気 その7 ③),
// taken out of the day's card: the date and, right under it, the weather's picture and word, 降水確率 and the temperatures, then
// the grid (風・湿度・紫外線…), for today (this day with its 天気のことば, 小春日和, between them) and a rainy day pressed in
// 1週間. Kept: 天気のことば (その13 ③) on its days; the grid's figures; 外の予定のお知らせ's own words
// (きょうの天気：…, on a rainy morning 「…傘を持っていこう」), as sent to the notification server. 320 wide: the same, no sideways
// scroll. On weather7's forecast; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("../weather7/data");
const { OUTS } = require("../weather7/outs");
const { sent } = require("../weather7/sent");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
// the 16 days: 14〜18° / 5〜8°
const long = () => { const time = Array.from({ length: 16 }, (_, i) => new Date(Date.UTC(2026, 10, 16 + i)).toISOString().slice(0, 10)); return { daily: { time, weather_code: time.map(() => 1), temperature_2m_max: time.map((d, i) => 14 + (i % 5)), temperature_2m_min: time.map((d, i) => 5 + (i % 4)), precipitation_probability_max: time.map(() => 10) } }; };
async function open(b, o = {}) {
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
  await seed(p, D.all({ events: OUTS }), "tsumi"); await wait(p, 1200); // (天気's tile on つみかさね's page since the user's call, 2026-12-09)
  await p.click('.tile[data-tile="weather"]'); await wait(p, 2200);
  return p;
}
// the card: the date, the words, what comes right under the date, the space between them, the grid's names, its whole text
const card = (p) => p.evaluate(() => {
  const c = document.querySelector("#daySheet .wx-daycard"), h = c?.querySelector(".wx-dayhead"), big = c?.querySelector(".wx-big"), sh = document.getElementById("daySheet");
  if (!c || !h || !big) return null;
  return { head: h.textContent, between: [...c.children].slice([...c.children].indexOf(h) + 1, [...c.children].indexOf(big)).map((x) => x.textContent), gap: Math.round(h.nextElementSibling.getBoundingClientRect().top - h.getBoundingClientRect().bottom), word: big.querySelector(".wx-word").textContent.replace(/\s+/g, " "),
    hl: big.querySelector(".wx-hl").textContent.replace(/\s+/g, ""), dts: [...c.querySelectorAll(".wx-dl dt")].map((x) => x.textContent), text: c.innerText.replace(/\s+/g, " "),
    said: (sh.innerText + document.body.innerText).replace(/\s+/g, " "), sum: !!document.getElementById("wx7Sum") || !!document.querySelector(".wx7-sum"),
    side: Math.max(document.documentElement.scrollWidth - innerWidth, sh.scrollWidth - sh.clientWidth) };
});
const GONE = /(きょう|あした|[)）])は(晴れ|くもり|雨|雪)[^。]*、最高|服装は|傘を持っていこう/;
(async () => {
  const b = await chromium.launch();
  for (const w of [393, 320]) {
    const p = await open(b, w === 393 ? {} : { viewport: { width: 320, height: 700 } }), n = `${w} wide,`;
    // 1. today
    let c = await card(p);
    ok(!!c && !c.sum && !GONE.test(c.said), `${n} today: the sentence is gone from the page`, c && c.text);
    ok(!!c && /^きょう・/.test(c.head) && c.between.length === 1 && c.between[0].startsWith("小春日和") && c.gap >= 0 && c.gap <= 24, `${n} today: only 天気のことば (小春日和) between the date and the weather, right under it`, c);
    ok(!!c && /降水確率 \d+%/.test(c.word) && c.hl === "15°/7°" && ["風", "日の出", "日の入り"].every((k) => c.dts.includes(k)), `${n} today: the weather, 降水確率, the temperatures and the grid stay`, c);
    ok(!!c && c.side <= 0, `${n} no sideways scroll`, c && c.side);
    // 2. a rainy day (11/19) pressed in 1週間
    await p.evaluate(() => [...document.querySelectorAll(".wx-days button")].find((x) => x.textContent.includes("11/19") || x.textContent.includes("19")).click()); await wait(p, 700);
    c = await card(p);
    ok(!!c && /19/.test(c.head) && !c.sum && !GONE.test(c.text) && !c.between.length && c.gap >= 0 && c.gap <= 16, `${n} 11/19, rain: no sentence either, the weather under the date`, c);
    ok(!!c && /雨/.test(c.word) && c.hl === "9°/-1°", `${n} 11/19: its weather and temperatures`, c && [c.word, c.hl]);
    if (w === 393) {
      // 3. 外の予定のお知らせ: its words as before (朝の天気のお知らせ's looked at till it was taken out, 2027-01-02)
      await p.locator("#wx9OutOn").scrollIntoViewIfNeeded(); await p.click("#wx9OutOn"); await wait(p, 700);
      await sent(p);
      const s = JSON.parse(p.put.filter((x) => x.path === "/d/dev1").pop().body).alarms.filter((a) => /^wx-outplan:/.test(a.tag)).map((a) => [a.tag, a.title, a.body]);
      ok(s.length === 2 && s[0][1] === "あしたの「BBQ」は雨の予報です" && s[0][2].startsWith("12:00ごろの降水確率"), "外の予定のお知らせ: its words as before", s);
    }
    ok(!p.errs.length && !p.real.length, `${n} no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
