// 天気 (the user's call, 2026-12-07: 「天気ページの設定の「きょうとあした、雨や雪が降り出す前と、やむ少し前（10分前）に
// お知らせします（6時〜22時）。アプリを開いたときの予報から決めるので、ときどき開いてください。」の文言を削除して」, the
// words alone): under the weather page, 雨のお知らせ (降り出す前, いつ, やむとき) with nothing under it, the next heading (外の予定
// のお知らせ) 24px under its card, as after the cards there; the words nowhere (on the page, shown or hidden). Kept, as before
// (天気 その3 ①, その4 ⑩): rain today 15時〜17時, tomorrow at 6時 and at 12時: in これから届く天気のお知らせ, 1時間ほどで雨が
// 降りそうです at 14:00 and at 11:00 tomorrow (not at 5:00, before 6時), まもなく雨がやみそうです 10 minutes before each end
// (16:50, 6:50 and 12:50 tomorrow); 降り出す前 off: those before gone (いつ not to be chosen), やむとき still; on again, 30分前:
// 30分ほどで… at 14:30 and 11:30; やむとき off: those gone. 夜は鳴らさない off throughout (the 6時〜22時 the rain's own). 320
// wide: the same, no sideways scroll. On weather7's forecast; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("../weather7/data");
const { sent } = require("../weather7/sent");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
const GONE = ["きょうとあした、雨や雪が降り出す前と", "やむ少し前（10分前）にお知らせします", "アプリを開いたときの予報から決めるので", "ときどき開いてください"];
// 雨のお知らせ on (1時間前, やむとき on); 夜は鳴らさない off
const MORE = { wxRainAlert: { on: true, before: 60, end: true }, wxNightQuiet: { on: false, from: "22:00", to: "06:00" } };
// weather7's forecast, with rain today (11/16) at 15時 and 16時, tomorrow at 6時 and at 12時
const WET = ["2026-11-16T15:00", "2026-11-16T16:00", "2026-11-17T06:00", "2026-11-17T12:00"];
function rainy() {
  const f = D.forecast(), H = f.hourly;
  for (const t of WET) { const i = H.time.indexOf(t); H.precipitation_probability[i] = 70; H.weather_code[i] = 61; H.precipitation[i] = 2; }
  return f;
}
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
    return r.fulfill(json(u.includes("latitude=43.06,38.27") ? [] : u.includes("latitude=35.68,34.69") ? D.places() : u.includes("latitude=34.69") || u.includes("latitude=35.01") ? D.osaka() : u.includes("past_days=31") ? D.month() : u.includes("forecast_days=16") ? long() : u.includes("models=") ? { daily: { time: [] } } : rainy()));
  });
  await p.route("https://archive-api.open-meteo.com/**", (r) => r.fulfill(json(D.archive(r.request().url()))));
  await p.route("https://air-quality-api.open-meteo.com/**", (r) => r.fulfill(json({ hourly: { time: [], pm2_5: [], dust: [] } })));
  await p.route("https://mreversegeocoder.gsi.go.jp/**", (r) => r.fulfill(json({ results: { muniCd: "13101" } })));
  await seed(p, D.all(MORE), "tsumi"); await wait(p, 1200); // (天気's tile on つみかさね's page since the user's call, 2026-12-09)
  await p.click('.tile[data-tile="weather"]'); await wait(p, 2200);
  return p;
}
// under the page: 雨のお知らせ's heading and card (the rows' names, the choices of いつ left out), what is under the card in its
// box, the next heading and how far under the card; the words anywhere (the page as shown, and the sheet's words, those hidden
// too); sideways scroll
async function look(p) {
  return p.evaluate((GONE) => {
    const box = document.getElementById("wx3RainBox"), form = document.getElementById("wx3RainOn")?.closest("form"), sh = document.getElementById("daySheet"), more = document.getElementById("wxMoreBox");
    const heads = more ? [...more.querySelectorAll("h3.group-head")] : [], i = heads.findIndex((h) => h.textContent === "雨のお知らせ"), next = i >= 0 ? heads[i + 1] || null : null;
    const names = form ? (() => { const c = form.cloneNode(true); c.querySelectorAll("select").forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, ""); })() : null;
    const said = document.body.innerText + "\n" + (sh?.textContent || "") + "\n" + (more?.textContent || "");
    return { head: box?.firstElementChild?.textContent ?? null, row: names, last: !!box && !!form && box.lastElementChild === form,
      notes: box ? box.querySelectorAll("p").length : null, next: next ? next.textContent : null, gap: next && form ? Math.round(next.getBoundingClientRect().top - form.getBoundingClientRect().bottom) : null,
      words: GONE.filter((w) => said.includes(w)), side: Math.max(document.documentElement.scrollWidth - innerWidth, sh ? sh.scrollWidth - sh.clientWidth : 0) };
  }, GONE);
}
const bare = (s) => !!s && s.head === "雨のお知らせ" && s.row === "降り出す前いつやむとき" && s.last && s.notes === 0 && s.next === "外の予定のお知らせ" && s.gap >= 22 && s.gap <= 26 && !s.words.length;
// the notifications to come, as sent to the notification server (the list これから届く天気のお知らせ taken out at the user's call,
// 2026-12-19): each one's time and words, the rain's alone; 雨のお知らせ as kept, the switches
const told = async (p) => { const s = await sent(p); return { list: s.list.filter((x) => /雨が降りそうです|雨がやみそうです/.test(x)),
  ...(await p.evaluate((P) => ({ kept: JSON.parse(localStorage.getItem(P + "wxRainAlert") || "null"), on: document.getElementById("wx3RainOn")?.checked ?? null, before: document.getElementById("wx3RainBefore")?.value ?? null,
  shut: document.getElementById("wx3RainBefore")?.disabled ?? null, end: document.getElementById("wx4RainEnd")?.checked ?? null }), P)) }; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ENDS = ["きょう 16:50 まもなく雨がやみそうです", "あした 6:50 まもなく雨がやみそうです", "あした 12:50 まもなく雨がやみそうです"];
const sorted = (l) => [...l].sort((a, b) => { const k = (x) => (x.startsWith("きょう") ? 0 : 1) * 10000 + (+/(\d+):(\d+)/.exec(x)[1]) * 60 + +/(\d+):(\d+)/.exec(x)[2]; return k(a) - k(b); });
(async () => {
  const b = await chromium.launch();

  // 1. 393 wide: 雨のお知らせ (降り出す前, いつ, やむとき), nothing under its card: 外の予定のお知らせ next, 24px under it; the words
  // nowhere
  const p = await open(b);
  await p.locator("#wx3RainOn").scrollIntoViewIfNeeded();
  let s = await look(p);
  ok(bare(s), "1. 雨のお知らせ: 降り出す前・いつ・やむとき, nothing under them (no 「きょうとあした、雨や雪が降り出す前と、…ときどき開いてください。」); 外の予定のお知らせ 24px under", s);
  ok(!!s && s.side <= 0, "1. no sideways scroll", s && s.side);

  // 2. as kept (on, 1時間前, やむとき on): 1時間ほどで雨が降りそうです at 14:00 today and at 11:00 tomorrow (the 6時 rain's at
  // 5:00 not, before 6時); まもなく雨がやみそうです at 16:50 today, 6:50 and 12:50 tomorrow
  let x = await told(p);
  const ALL = sorted(["きょう 14:00 1時間ほどで雨が降りそうです", "あした 11:00 1時間ほどで雨が降りそうです", ...ENDS]);
  ok(x.on === true && x.before === "60" && x.shut === false && x.end === true && same(x.list, ALL), "2. before the rain, 1時間前 (14:00, 11:00 tomorrow; none before 6時), and 10 minutes before it stops (16:50, 6:50 and 12:50 tomorrow)", x);

  // 3. 降り出す前 off: those before the rain gone, いつ not to be chosen; those as it stops still
  await p.click("#wx3RainOn"); await wait(p, 500);
  x = await told(p);
  ok(x.on === false && x.shut === true && x.kept && x.kept.on === false && same(x.list, ENDS), "3. 降り出す前 off: none before the rain, those as it stops still", x);

  // 4. on again, いつ 30分前: 30分ほどで雨が降りそうです at 14:30 and at 11:30 tomorrow (the 6時 rain's at 5:30 not)
  await p.click("#wx3RainOn"); await wait(p, 500);
  await p.selectOption("#wx3RainBefore", "30"); await wait(p, 500);
  x = await told(p);
  ok(x.on === true && x.before === "30" && x.kept && x.kept.before === 30 && same(x.list, sorted(["きょう 14:30 30分ほどで雨が降りそうです", "あした 11:30 30分ほどで雨が降りそうです", ...ENDS])), "4. on again, 30分前: 14:30 and 11:30 tomorrow (none before 6時)", x);

  // 5. やむとき off: those as it stops gone, those before the rain still
  await p.click("#wx4RainEnd"); await wait(p, 500);
  x = await told(p);
  ok(x.end === false && x.kept && x.kept.end === false && same(x.list, ["きょう 14:30 30分ほどで雨が降りそうです", "あした 11:30 30分ほどで雨が降りそうです"]), "5. やむとき off: none as it stops, those before the rain still", x);
  s = await look(p);
  ok(bare(s), "5. after: 雨のお知らせ with nothing under it, the words nowhere", s);

  // 6. 320 wide: the same, no sideways scroll
  const t = await open(b, { viewport: { width: 320, height: 700 } });
  await t.locator("#wx3RainOn").scrollIntoViewIfNeeded();
  s = await look(t);
  ok(bare(s) && s.side <= 0, "6. 320 wide: 雨のお知らせ with nothing under it, 外の予定のお知らせ 24px under; no sideways scroll", s);

  // 7. no errors; the real notification server never asked
  const pages = [p, t];
  ok(pages.every((y) => !y.errs.length && !y.real.length), "7. no page errors, the real notification server never asked", pages.map((y) => ({ errs: y.errs, real: y.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
