// 天気, what the user had taken out (2026-12-22, tools/REMOVED.md): 「ほかのお知らせ」 (水分補給・荒れた天気・雪・休みの前の晩・
// 空気（黄砂など）), 1時間ごと（48時間）'s heading and graph, and the three days きのう・きょう・あした, each as a feature; and three
// notes under 表示する項目 and ページの出し方, the words alone. On a device that had the five notifications on, with weather each
// would tell of (heat, thunder, snow, days off, 黄砂): none sent to the notification server (the test's own), what the device
// kept as it was, the others (外の予定) as before; the air and the 16 days, read by them alone, no longer asked for. Kept:
// 気温・風・湿度・雨量・紫外線 and the 48 hours, clear of the card over them; the sections picked and put in order; かんたん表示. 320
// wide and dark: the same, no sideways scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("../weather7/data");
const { withOuts } = require("../weather7/outs");
const { sent } = require("../weather7/sent");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
const KEPT = { wxDrink: 1, wxStorm: 1, wxSnowAlert: 1, wxRestAlert: 1, wxAirAlert: 1 }, FIVE = /^wx-(drink|storm|snow|rest|air):/;
const NOTES = ["オフにした項目は、天気のページに出しません", "並べた順番も、アカウントの設定に残ります", "かんたん表示は、1時間ごと・雨・1週間だけを出します"];
// weather7's forecast, with thunder today at 14 and 15時, snow on 11/17 (3 cm) and a hot, damp 11/18 (33°, 暑さ指数 over
// 31); 11/21〜23 are days off
function forecast() {
  const f = D.forecast(), H = f.hourly;
  H.time.forEach((t, i) => {
    const h = Number(t.slice(11, 13));
    if (t.startsWith("2026-11-16") && (h === 14 || h === 15)) { H.weather_code[i] = 95; H.precipitation[i] = 25; H.precipitation_probability[i] = 90; }
    if (t.startsWith("2026-11-17") && h >= 12 && h <= 14) H.snowfall[i] = 1;
    if (t.startsWith("2026-11-18") && h >= 9 && h <= 17) { H.temperature_2m[i] = 33; H.shortwave_radiation[i] = 700; }
  });
  return f;
}
const airTimes = Array.from({ length: 120 }, (_, i) => new Date(Date.UTC(2026, 10, 16, i)).toISOString().slice(0, 16));
const air = { hourly: { time: airTimes, pm2_5: airTimes.map(() => 60), dust: airTimes.map(() => 120), ozone: airTimes.map(() => 60) } };
async function open(b, more, o = {}) {
  const p = await phone(b, new Date("2026-11-16T10:00:00+09:00"), { deviceScaleFactor: 1, ...o });
  p.calls = []; p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await p.route("https://api.open-meteo.com/**", (r) => { const u = r.request().url(); p.calls.push(u); return r.fulfill(json(u.includes("past_days=31") ? D.month() : u.includes("models=") ? { daily: { time: [] } } : /latitude=[^&]*(,|%2C)/.test(u) ? D.places() : u.includes("latitude=34.69") ? D.osaka() : forecast())); });
  await p.route("https://archive-api.open-meteo.com/**", (r) => r.fulfill(json(D.archive(r.request().url()))));
  await p.route("https://air-quality-api.open-meteo.com/**", (r) => { p.calls.push(r.request().url()); return r.fulfill(json(air)); });
  await p.route("https://mreversegeocoder.gsi.go.jp/**", (r) => r.fulfill(json({ results: { muniCd: "13101" } })));
  await seed(p, D.all(more), "tsumi"); await p.waitForTimeout(1200);
  await p.click('.tile[data-tile="weather"]'); await p.waitForTimeout(1500);
  return p;
}
// the page as it's drawn: its sections in order (the hours by their switch), its words, what was taken out if it's there,
// the switch's place under what comes before it
const look = (p) => p.evaluate((notes) => {
  const R = Math.round, body = document.getElementById("calPanelBody"), sheet = document.getElementById("daySheet"), text = sheet.textContent;
  const kids = [...body.querySelectorAll(":scope > *")].filter((e) => e.offsetParent), i = kids.findIndex((e) => e.id === "wx3Seg"), seg = kids[i], hours = seg && kids[i + 1];
  return { order: [...body.querySelectorAll(":scope > h3, :scope > #wx3Seg")].map((e) => (e.id === "wx3Seg" ? "[hours]" : e.textContent.trim())), heads: [...sheet.querySelectorAll("h3.group-head")].map((e) => e.textContent.trim()),
    out: ["#wx10NoteBox", "#wx10DrinkOn", "#wx11StormOn", "#wx12SnowOn", "#wx13RestOn", "#wx13AirOn", ".wx2-graph", ".wx2-legend", "#wx10Three", ".wx10-three"].filter((s) => document.querySelector(s)), notes: notes.filter((n) => text.includes(n)),
    seg: seg ? [...seg.querySelectorAll("button")].map((x) => x.textContent) : null, hours: hours && hours.classList.contains("wx-hours") ? hours.querySelectorAll("[role=listitem]").length : 0,
    over: seg && i > 0 ? R(seg.getBoundingClientRect().top - kids[i - 1].getBoundingClientRect().bottom) : null, side: Math.max(document.documentElement.scrollWidth - innerWidth, sheet.scrollWidth - sheet.clientWidth) };
}, NOTES);
const good = (x) => !x.out.length && !x.notes.length && !x.heads.some((h) => h === "ほかのお知らせ" || h.startsWith("1時間ごと")) && JSON.stringify(x.seg) === '["気温","風","湿度","雨量","紫外線"]' && x.hours === 48 && x.over >= 8 && x.order[0] === "[hours]" && x.side <= 1;
const setting = (p, id) => p.evaluate(({ P, id }) => JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id) || null, { P, id });
(async () => {
  const b = await chromium.launch(), all = [];
  const p = await open(b, withOuts(KEPT)); all.push(p);
  // 1. what was taken out, not there; the hours and what they show, clear of the day's card
  let x = await look(p);
  ok(good(x), "1. no ほかのお知らせ, no graph, no three days, none of the three notes; 気温〜紫外線 and the 48 hours first, clear of the card over them", x);
  // 2. the five notifications: none sent though on before; 外の予定 as before (朝の天気 till 2027-01-02); the list of the weather's without them
  const l = await sent(p);
  ok(l.tags.some((t) => t.startsWith("wx-outplan:")) && !l.tags.some((t) => FIVE.test(t)), "2a. sent to the notification server: 外の予定, none of the five", l.tags);
  await p.locator("#wx14Notes summary").scrollIntoViewIfNeeded(); await p.click("#wx14Notes summary"); await p.waitForTimeout(200);
  const names = await p.$$eval("#wx14NoteList .wx14-nl", (n) => n.map((y) => y.textContent));
  ok(names.length === 5 && names.includes("外の予定と雨") && !names.some((n) => ["水分補給", "荒れた天気", "雪", "休みの前の晩", "空気（黄砂など）"].includes(n)), "2b. 天気のお知らせの一覧: the five there are, none of the five", names);
  const kept = await p.evaluate(({ P, ks }) => ks.map((k) => localStorage.getItem(P + k)), { P, ks: Object.keys(KEPT) });
  ok(kept.every((v) => v === "1"), "2c. what the device kept of them: as it was", kept);
  // 3. asked for: the forecast, neither the air nor the 16 days
  ok(p.calls.length > 0 && !p.calls.some((u) => u.includes("air-quality") || u.includes("forecast_days=16")), "3. the air and the 16 days no longer asked for", p.calls.filter((u) => u.includes("air-quality") || u.includes("forecast_days=16")));
  // 4. the hours' figure changed, as before
  const cell = () => p.textContent(".wx-hours .wx-t"), t0 = await cell();
  await p.click('#wx3Seg [data-view="wind"]'); await p.waitForTimeout(300);
  const t1 = await cell();
  ok(/°/.test(t0) && /m/.test(t1) && (await look(p)).hours === 48, "4. 風 pressed: the wind by the hour, as before", [t0, t1]);
  await p.click('#wx3Seg [data-view="temp"]'); await p.waitForTimeout(300);
  // 5. the sections picked: 1時間ごと off and on again
  await p.locator("#wx7Show summary").scrollIntoViewIfNeeded(); await p.click("#wx7Show summary"); await p.waitForTimeout(200);
  await p.click("#wx7s-hours"); await p.waitForTimeout(500);
  x = await look(p);
  ok(x.seg === null && !x.order.includes("[hours]") && !(await p.$(".wx-hours")) && JSON.stringify((await setting(p, "wxHide"))?.keys) === '["hours"]', "5a. 1時間ごと off: the hours and their switch gone, kept in the settings", [x.order, await setting(p, "wxHide")]);
  await p.click("#wx7s-hours"); await p.waitForTimeout(500);
  ok(good(await look(p)), "5b. on again: back as it was", await look(p));
  // 6. put in order: 雨 up past 1時間ごと, then the page's own order again
  await p.locator("#wx11Order summary").scrollIntoViewIfNeeded(); await p.click("#wx11Order summary"); await p.waitForTimeout(200);
  await p.click('#wx11OrderList [data-key="rain"] [data-move="up"]'); await p.waitForTimeout(500);
  x = await look(p);
  ok(x.order[0] === "雨" && x.order[1] === "[hours]" && x.over >= 8 && (await setting(p, "wxOrder"))?.keys.indexOf("rain") === 0, "6a. 雨 moved up past 1時間ごと: so on the page, kept in the settings, the switch clear of 雨's card", [x.order, x.over, await setting(p, "wxOrder")]);
  await p.click("#wx11OrderReset"); await p.waitForTimeout(500);
  ok(good(await look(p)) && !(await setting(p, "wxOrder")), "6b. はじめの順番にもどす: back as it was", await look(p));
  // 7. かんたん表示: 1時間ごと・雨・1週間 alone
  await p.locator("#wx10SimpleOn").scrollIntoViewIfNeeded(); await p.click("#wx10SimpleOn"); await p.waitForTimeout(500);
  x = await look(p);
  ok(JSON.stringify(x.order) === '["[hours]","雨","1週間"]' && x.over >= 8 && (await p.$("#wx10EveOn")) !== null, "7. かんたん表示 on: 1時間ごと・雨・1週間 alone, as before; 夜はあしたを先に there", [x.order, x.over]);
  // 8. 320 wide and dark
  const s = await open(b, {}, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(s);
  x = await look(s);
  ok(good(x), "8. 320 wide and dark: the same, no sideways scroll", x);
  for (const y of all) ok(!y.errs.length && !y.real.length, "no errors; the real notification server never asked", { errs: y.errs, real: y.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
