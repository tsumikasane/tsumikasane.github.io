// 天気 (the user's call, 2026-12-07: 「天気ページの設定の「外に出やすいのは ○/○（○）：くもり ○°、降水確率 ○%。晴れて乾きやすい
// 日は、なさそうです。季節のめやす：最高気温が15°を下回る日が続きます。そろそろ冬物（コート）を出す時期です。」が表示される機能を
// 削除して」, the figures as ○): under 1週間, the week's best (天気 その3 ③: 外に出やすいのは…, 洗濯日和は… or 晴れて乾きやすい日
// は、なさそうです, この1週間は、雨の日が多そうです) and the season's signs (その8 ⑧: 季節のめやす：…) gone, in a winter week, a
// summer week and a wet one: the days' list with the next heading just under it. Kept: the days' list (11/19's 冬日) (目次's
// 1週間 too, till the 目次 was taken out at the user's call, 「113,114,115をお願い」, 2026-12-19: only かんたん表示 there), the room before the next section (8px, as between the others) (この1か月 too, till it was taken out at the user's call,
// 2026-12-07, wxnomonth). 320 wide: the same, no sideways scroll.
// On weather7's forecast, the page as it is; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { phone, seed } = require("./lib");
const D = require("../weather7/data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
const GONE = ["外に出やすいのは", "洗濯日和は", "晴れて乾きやすい日は", "雨の日が多そうです", "季節のめやす", "冬物（コート）を出す時期です", "夏物を出す時期です", "朝晩の暖房が必要な時期です", "冷房が必要な時期です", "氷点下の朝があります"];
// the weeks: weather7's (winter: 15° and under, -1° on 11/19, rain on 11/19 and 11/20), a summer one (30° / 22°, fine), a wet one
const winter = () => D.forecast();
const summer = () => { const f = D.forecast(), n = f.daily.time.length; Object.assign(f.daily, { weather_code: Array(n).fill(1), temperature_2m_max: Array(n).fill(30), temperature_2m_min: Array(n).fill(22), precipitation_probability_max: Array(n).fill(10), apparent_temperature_max: Array(n).fill(31) }); return f; };
const wet = () => { const f = D.forecast(), n = f.daily.time.length; Object.assign(f.daily, { weather_code: Array(n).fill(63), precipitation_probability_max: Array(n).fill(90) }); return f; };
// the 16 days: 14〜18° / 5〜8°
const long = () => { const time = Array.from({ length: 16 }, (_, i) => new Date(Date.UTC(2026, 10, 16 + i)).toISOString().slice(0, 10)); return { daily: { time, weather_code: time.map(() => 1), temperature_2m_max: time.map((d, i) => 14 + (i % 5)), temperature_2m_min: time.map((d, i) => 5 + (i % 4)), precipitation_probability_max: time.map(() => 10) } }; };
async function open(b, fc, o = {}) {
  const p = await phone(b, new Date(`${D.DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await p.route("https://api.open-meteo.com/**", (r) => {
    const u = r.request().url();
    return r.fulfill(json(u.includes("latitude=43.06,38.27") ? [] : u.includes("latitude=35.68,34.69") ? D.places() : u.includes("latitude=34.69") || u.includes("latitude=35.01") ? D.osaka() : u.includes("past_days=31") ? D.month() : u.includes("forecast_days=16") ? long() : u.includes("models=") ? { daily: { time: [] } } : fc()));
  });
  await p.route("https://archive-api.open-meteo.com/**", (r) => r.fulfill(json(D.archive(r.request().url()))));
  await p.route("https://air-quality-api.open-meteo.com/**", (r) => r.fulfill(json({ hourly: { time: [], pm2_5: [], dust: [] } })));
  await p.route("https://mreversegeocoder.gsi.go.jp/**", (r) => r.fulfill(json({ results: { muniCd: "13101" } })));
  await seed(p, D.all(), "tsumi"); await wait(p, 1200); // (天気's tile on つみかさね's page since the user's call, 2026-12-09)
  await p.click('.tile[data-tile="weather"]'); await wait(p, 2200);
  return p;
}
// under 1週間: the days, what comes next and how far under them; the words anywhere on the page (as shown, and hidden); 目次;
// sideways scroll
async function look(p) {
  return p.evaluate((GONE) => {
    const sh = document.getElementById("daySheet"), ul = sh.querySelector("ul.wx-days"), n = ul?.nextElementSibling, said = sh.innerText + "\n" + sh.textContent;
    return { days: ul ? ul.querySelectorAll(":scope > li").length : 0, head: ul?.previousElementSibling?.textContent ?? null,
      next: n ? (n.matches("h3.group-head") ? "H3:" : n.tagName + ":") + n.textContent.trim().slice(0, 20) : null,
      gap: n ? Math.round(n.getBoundingClientRect().top - ul.getBoundingClientRect().bottom) : null,
      there: ["wx3Best", "wx8Season"].filter((id) => document.getElementById(id)), words: GONE.filter((w) => said.includes(w)),
      cold: ul?.querySelector("li:nth-child(4) .wx8-tag")?.textContent ?? null,
      chip: JSON.stringify([...document.querySelectorAll("#wx7Jump button")].map((x) => x.dataset.key)) === '["simple"]',
      side: Math.max(sh.scrollWidth - sh.clientWidth, document.documentElement.scrollWidth - innerWidth) };
  }, GONE);
}
const bare = (s) => !!s && s.head === "1週間" && s.days >= 5 && /^H3:/.test(s.next || "") && s.gap >= 22 && s.gap <= 26 && !s.there.length && !s.words.length;
const kept = (s) => !!s && s.chip;
(async () => {
  const b = await chromium.launch();

  // 1. 393 wide, a winter week: under 1週間 the days, the next heading (雨の日の予定) just under them; no 外に出やすいのは…,
  // no 季節のめやす：…; 11/19's 冬日 kept; only かんたん表示 at the top
  const p = await open(b, winter);
  let s = await look(p);
  ok(bare(s) && s.next.startsWith("H3:雨の日の予定"), "1. winter: 1週間's days, then 雨の日の予定 (24px); no 外に出やすいのは…, no 季節のめやす：…", s);
  ok(!!s && s.cold === "冬日" && kept(s), "1. kept: 11/19's 冬日 (the 目次 taken out: only かんたん表示 at the top)", s && { cold: s.cold, chip: s.chip });
  ok(!!s && s.side <= 0, "1. no sideways scroll", s && s.side);

  // 2. a summer week (30° / 22°): neither (no 夏物を出す時期, no 冷房が必要な時期, no 外に出やすいのは, no 洗濯日和)
  const q = await open(b, summer);
  s = await look(q);
  ok(bare(s) && kept(s), "2. summer: 1週間's days, the next heading just under them; none of the words", s);

  // 3. a wet week: neither (no この1週間は、雨の日が多そうです, no 晴れて乾きやすい日は、なさそうです)
  const r = await open(b, wet);
  s = await look(r);
  ok(bare(s) && kept(s), "3. wet: 1週間's days, the next heading just under them; none of the words", s);

  // 4. 320 wide: the same, no sideways scroll
  const t = await open(b, winter, { viewport: { width: 320, height: 700 } });
  s = await look(t);
  ok(bare(s) && kept(s) && s.side <= 0, "4. 320 wide: the same; no sideways scroll", s);

  // 5. no errors; the real notification server never asked
  const all = [p, q, r, t];
  ok(all.every((x) => !x.errs.length && !x.real.length), "5. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
