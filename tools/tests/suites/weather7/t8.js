// 天気 その14 ①〜⑩, through weather7's hook build at 8809 (きょう・天気's ports all taken) and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8809/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("./data");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const flat = (s) => (s ?? "").replace(/[\s  ]+/g, "");
const txt = (p, sel) => p.evaluate((sel) => [...document.querySelectorAll(sel)].map((x) => x.textContent).join("｜"), sel).then(flat);
const W = (p, f, ...a) => p.evaluate(({ f, a }) => window.__wx14[f](...a), { f, a });
const T = (hm, d = D.DAY) => Date.parse(`${d}T${hm}:00+09:00`);
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
const ix = (H, t) => H.time.indexOf(t);
// the forecast: an east wind of 6 m/s at 8時 and 5 at 18時 today; rain 12 mm on 11/19 and 6 on 11/20
function forecast() {
  const f = D.forecast(), H = f.hourly;
  H.wind_speed_10m[ix(H, "2026-11-16T08:00")] = 6; H.wind_speed_10m[ix(H, "2026-11-16T18:00")] = 5;
  f.daily.precipitation_sum = [0, 0, 0, 0, 12, 6, 0, 0];
  return f;
}
// the next week known (11/15〜11/29, rain on 11/24 (火), cloud on 11/26 (木))
function twoWeeks() {
  const f = forecast(), time = Array.from({ length: 15 }, (_, i) => new Date(Date.UTC(2026, 10, 15 + i)).toISOString().slice(0, 10)), n = time.length;
  Object.assign(f.daily, { time, weather_code: time.map((d) => (d === "2026-11-24" ? 61 : d === "2026-11-26" ? 3 : 1)), temperature_2m_max: time.map(() => 15), temperature_2m_min: time.map(() => 7), precipitation_probability_max: time.map((d) => (d === "2026-11-24" ? 80 : 10)),
    apparent_temperature_max: Array(n).fill(14), apparent_temperature_min: Array(n).fill(5), sunrise: time.map((d) => `${d}T06:20`), sunset: time.map((d) => `${d}T16:30`), uv_index_max: Array(n).fill(3), wind_speed_10m_max: Array(n).fill(3),
    precipitation_sum: Array(n).fill(0), wind_direction_10m_dominant: Array(n).fill(0), wind_gusts_10m_max: Array(n).fill(6) });
  return f;
}
// the 16 days: 14〜18° / 5〜8°
const long = () => { const time = Array.from({ length: 16 }, (_, i) => new Date(Date.UTC(2026, 10, 16 + i)).toISOString().slice(0, 10)); return { daily: { time, weather_code: time.map(() => 1), temperature_2m_max: time.map((d, i) => 14 + (i % 5)), temperature_2m_min: time.map((d, i) => 5 + (i % 4)), precipitation_probability_max: time.map(() => 10) } }; };
async function open(b, when, more = {}, fc = forecast) {
  const p = await phone(b, new Date(when), { deviceScaleFactor: 1 });
  await p.route("https://api.open-meteo.com/**", (r) => {
    const u = r.request().url();
    return r.fulfill(json(u.includes("latitude=43.06,38.27") ? [] : u.includes("latitude=35.68,34.69") ? D.places() : u.includes("latitude=34.69") || u.includes("latitude=35.01") ? D.osaka() : u.includes("past_days=31") ? D.month() : u.includes("forecast_days=16") ? long() : u.includes("models=") ? { daily: { time: [] } } : fc()));
  });
  await p.route("https://archive-api.open-meteo.com/**", (r) => r.fulfill(json(D.archive(r.request().url()))));
  await p.route("https://air-quality-api.open-meteo.com/**", (r) => r.fulfill(json({ hourly: { time: [], pm2_5: [], dust: [] } })));
  await p.route("https://mreversegeocoder.gsi.go.jp/**", (r) => r.fulfill(json({ results: { muniCd: "13101" } })));
  await seed(p, D.all(more), "tsumi"); await p.waitForTimeout(1200); // (天気's tile on つみかさね's page since the user's call, 2026-12-09)
  await p.click('.tile[data-tile="weather"]'); await p.waitForTimeout(2200);
  return p;
}
const setting = (p, id) => p.evaluate(({ P, id }) => (JSON.parse(localStorage.getItem(P + "settings")) || []).find((x) => x.id === id), { P, id });
(async () => {
  const b = await chromium.launch();
  let p = await open(b, "2026-11-16T10:00:00+09:00", { settings: [{ id: "wxCommute", on: true, go: "08:00", back: "18:00", weekdays: true, updatedAt: 1 }, { id: "wxRoute", dir: 90, updatedAt: 1 }] });

  // ① the sky's colour: sunny today, rain on 11/19
  ok((await p.getAttribute(".wx-daycard", "class")) === "card wx-daycard wx14-sky sun", "① today in the sun's colour", await p.getAttribute(".wx-daycard", "class"));
  // ④ eastward: head wind there, tail wind back
  ok((await txt(p, "#wx14Wind")) === flat("行き（8:00）は向かい風（東の風 6 m/s）。帰り（18:00）は追い風（東の風 5 m/s）。向かい風のときは、時間に余裕をもって"), "④ head wind there, tail wind back", await txt(p, "#wx14Wind"));
  // ⑧ the week's rain against the normal: taken out at the user's call (2026-11-30, tools/REMOVED.md)
  ok(!(await p.$("#wx14WeekRain")) && !(await txt(p, ".wx-days, #calPanelBody")).includes("この1週間の雨の量"), "⑧ (taken out) no 1週間の雨の量");
  // ⑩ the 16 days as a graph: taken out with 2週間（8日目から） at the user's call (2026-11-25, tools/REMOVED.md)
  ok(!(await p.$("#wx14Long")) && !(await p.$("#wx5Long")) && !(await p.$$eval("#calPanelBody > h3.group-head", (l) => l.some((x) => x.textContent.startsWith("2週間")))), "⑩ the 16 days' graph gone, with 2週間");
  // ① 11/19's rain colour (③ the plants, in 暮らしのひとこと: taken out 2026-11-18)
  await p.click(".wx-days li:nth-child(4) button"); await p.waitForTimeout(400);
  ok((await p.getAttribute(".wx-daycard", "class")).endsWith("wx14-sky rain"), "① rain's colour on 11/19", await p.getAttribute(".wx-daycard", "class"));
  await p.click(".wx-days li:nth-child(1) button"); await p.waitForTimeout(400);
  // ① turned off
  await p.locator("#wx14SkyOn").scrollIntoViewIfNeeded();
  await p.click("#wx14SkyOn"); await p.waitForTimeout(400);
  ok((await p.getAttribute(".wx-daycard", "class")) === "card wx-daycard", "① turned off");
  await p.click("#wx14SkyOn"); await p.waitForTimeout(400);
  // ⑤ readiness (防災の備え), under 防災: taken out with it at the user's call (2026-11-24, tools/REMOVED.md)
  ok(!(await p.$("#wx14Prep")) && !(await p.$("#wx14Meet")), "⑤ gone");

  // ②⑥⑨ 日の出・日の入り, 週の天気, 季節の変わり目: taken out with 「日の出・日の入りと、季節のお知らせ」 at the user's call
  // (2026-12-07, tools/REMOVED.md; wxnosunseason): no heading, no switches; on before on this device (kept), none of theirs
  ok(!(await p.$("#wx14Box, #wx14RiseOn, #wx14SetOn, #wx14SunBefore, #wx14WeekOn, #wx14SeasonOn")), "②⑥⑨ (taken out) no 日の出・日の入りと、季節のお知らせ");
  await p.evaluate((P) => { localStorage.setItem(P + "wxSunAlert", JSON.stringify({ rise: true, set: true, before: 30 })); localStorage.setItem(P + "wxSeasonAlert", "1"); localStorage.setItem(P + "wxWeekAlert", "1"); }, P);
  const al = await W(p, "alarms", T("10:00"));
  ok(!al.some((a) => /^wx-(sun|season|week):/.test(a.tag)), "②⑥⑨ (taken out) none of their notifications, though on before", al.map((a) => a.tag));
  // ⑦ the list: 1 on (外の予定と雨, as the switches are); its setting a press away. 5 rows (朝の天気, あしたの天気, 雨の降り出す前 and やむとき taken out with their settings, 2027-01-02; 気圧が下がる前 and 熱中症・凍結
  // taken out with 体調のお知らせ, 2026-12-02; 日の出, 日の入り, 週の天気, 季節の変わり目 with ②⑥⑨, 2026-12-07;
  // 夕焼け・星空 at the user's call, 「113,114,115をお願い」, 2026-12-19; 水分補給, 荒れた天気, 雪, 休みの前の晩, 空気 with
  // ほかのお知らせ, 2026-12-22)
  await p.locator("#wx9OutOn").scrollIntoViewIfNeeded();
  await p.click("#wx9OutOn"); await p.waitForTimeout(300);
  await p.locator("#wx14Notes summary").scrollIntoViewIfNeeded();
  await p.click("#wx14Notes summary"); await p.waitForTimeout(200);
  const ons = await p.$$eval("#wx14NoteList li.on .wx14-nl", (l) => l.map((x) => x.textContent)), names = await p.$$eval("#wx14NoteList .wx14-nl", (l) => l.map((x) => x.textContent));
  ok((await txt(p, "#wx14NotesSum")) === flat("天気のお知らせの一覧（オン 1個）") && JSON.stringify(names) === JSON.stringify(["外の予定と雨", "出かける前に傘", "帰りが雨なら", "傘の忘れもの", "見守りの場所"]) && JSON.stringify(ons) === JSON.stringify(["外の予定と雨"]), "⑦ 1 on, 5 rows", [await txt(p, "#wx14NotesSum"), names, ons]);
  await p.screenshot({ path: out + "/wx14-notes.png" });
  await p.click('#wx14NoteList [aria-label="外の予定と雨の設定へ"]'); await p.waitForTimeout(900);
  ok((await p.evaluate(() => document.activeElement && document.activeElement.id)) === "wx9OutOn", "⑦ to 外の予定と雨's switch");
  ok(await p.evaluate(() => document.getElementById("daySheet").scrollWidth <= document.getElementById("daySheet").clientWidth + 1), "no sideways scroll");
  ok(!p.errs.length, "no page errors", p.errs);
  await p.close();

  // ⑥ the week known (Saturday 11/21), on before (kept): taken out (2026-12-07), no 来週の天気 on Sunday 20:00; ① today's card after dark
  p = await open(b, "2026-11-21T19:00:00+09:00", {}, twoWeeks);
  await p.evaluate((P) => localStorage.setItem(P + "wxWeekAlert", "1"), P);
  const wk = (await W(p, "alarms", T("19:00", "2026-11-21"))).filter((a) => a.tag.startsWith("wx-week:") || a.title === "来週の天気");
  ok(wk.length === 0, "⑥ (taken out) no 来週の天気, though on before", wk);
  await p.click(".wx-days li:nth-child(1) button"); await p.waitForTimeout(400);
  ok((await p.getAttribute(".wx-daycard", "class")).endsWith("wx14-sky night"), "① today after dark: the night's", await p.getAttribute(".wx-daycard", "class"));
  ok(!p.errs.length, "no page errors (Saturday)", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
