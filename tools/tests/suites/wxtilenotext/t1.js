// つみあげる：天気 (the user's call, 2026-12-07: 「天気タイルの「いる場所のきょうの天気を出せます」という文言を削除して」, the
// words alone): the weather tile with no place yet, its head 天気 and 天気を出す just under it, nothing more (no .sub, the
// words nowhere on the page). Kept, as before: 天気を出す asking for the place and showing the day's weather, the place kept;
// the place forgotten (タイルの設定's 天気の場所を消す), the button alone again; the place not allowed, that said over the
// button; the weather page's 「天気を出す場所を決めてください。…」 (the tile's このタイルについて: taken out at the
// user's call, 2026-12-07, homenoabout). 320 wide: the same, no sideways scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { toTile } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const GONE = "いる場所のきょうの天気を出せます";
const LEAD = "天気を出す場所を決めてください。下の「場所」から、現在地か、名前で探して決められます。";
const DENIED = /^天気 (位置情報の利用が許可されていません。端末の設定で許可すると出せます|現在地がわかりませんでした) 天気を出す$/;
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
// a forecast: today (11/9) rain, 18° / 9°, 降水確率 80%; tomorrow fine
function forecast() {
  const hours = [], prob = [];
  for (const d of ["2026-11-09", "2026-11-10"]) for (let h = 0; h < 24; h++) { hours.push(`${d}T${String(h).padStart(2, "0")}:00`); prob.push(d === "2026-11-09" && h >= 16 ? 70 : 5); }
  return { daily: { time: ["2026-11-09", "2026-11-10"], weather_code: [61, 1], temperature_2m_max: [18.4, 20.1], temperature_2m_min: [9.2, 11.0], precipitation_probability_max: [80, 10] }, hourly: { time: hours, precipitation_probability: prob } };
}
const HERE = { geolocation: { latitude: 35.68123, longitude: 139.76712 }, permissions: ["geolocation"] };
async function device(b, o = {}) {
  const p = await phone(b, at("14:15"), { deviceScaleFactor: 1, ...o });
  p.real = []; p.asked = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await p.context().route("https://api.open-meteo.com/**", (r) => { p.asked.push(r.request().url()); return r.fulfill(json(forecast())); });
  await p.context().route("https://archive-api.open-meteo.com/**", (r) => r.fulfill(json({ daily: { time: [] } })));
  await p.context().route("https://air-quality-api.open-meteo.com/**", (r) => r.fulfill(json({ hourly: { time: [], pm2_5: [], dust: [] } })));
  await p.context().route("https://mreversegeocoder.gsi.go.jp/**", (r) => r.fulfill(json({ results: { muniCd: "13101" } })));
  await seed(p, {}, "tsumi"); await wait(p, 1000); // (天気's tile on つみかさね's page since the user's call, 2026-12-09)
  return p;
}
// the weather tile: its words, its .sub, its button (and whether it comes right after the head, how far under it), the
// words gone anywhere on the page, sideways scroll
async function look(p) {
  await toTile(p, "weather");
  return p.evaluate((GONE) => {
    const t = document.querySelector('#tsTiles > .tile[data-tile="weather"]');
    if (!t) return null;
    const head = t.querySelector(".tile-head"), btn = t.querySelector(".wx-ask");
    return { text: t.innerText.replace(/\s+/g, " ").trim(), subs: t.querySelectorAll(".sub").length, btn: btn ? btn.textContent : null,
      next: !!btn && head.nextElementSibling === btn, gap: btn ? Math.round(btn.getBoundingClientRect().top - head.getBoundingClientRect().bottom) : null,
      page: document.body.innerText.includes(GONE), side: document.documentElement.scrollWidth - innerWidth };
  }, GONE);
}
const alone = (s) => !!s && s.text === "天気 天気を出す" && s.subs === 0 && s.btn === "天気を出す" && s.next && s.gap >= 0 && s.gap <= 12 && !s.page;
(async () => {
  const b = await chromium.launch();

  // 1. 393 wide, no place yet: 天気 and 天気を出す just under it, nothing more; the words nowhere on the page
  const p = await device(b, HERE);
  let s = await look(p);
  ok(alone(s), "1. no place yet: the tile 「天気」 and 天気を出す just under it, nothing more (no 「いる場所のきょうの天気を出せます」)", s);
  ok(s && s.side <= 0, "1. no sideways scroll", s && s.side);

  // 2. its menu (its このタイルについて: taken out at the user's call, 2026-12-07, homenoabout); on つみかさね's page (since
  // 2026-12-09) none, as its other tiles there
  await p.evaluate(() => document.querySelector('#tsTiles > .tile[data-tile="weather"]').dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }))); await wait(p, 400);
  const about = await p.evaluate(() => ({ menu: !!document.getElementById("h2TileMenu")?.open, items: [...document.querySelectorAll("#h2TileGroup button")].map((x) => x.textContent), guide: !!document.getElementById("h6Guide") }));
  ok(!about.menu && !about.guide, "2. no menu on つみかさね's page (as its other tiles there); no このタイルについて (taken out at the user's call, 2026-12-07)", about);
  await p.keyboard.press("Escape"); await wait(p, 400);

  // 3. 天気を出す: the day's weather where the phone is, the place kept (to 1 km), as before
  await p.locator('#tsTiles > .tile[data-tile="weather"] .wx-ask').click(); await wait(p, 1500);
  s = await look(p);
  const kept = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "wxPlace") || "null"), P);
  ok(!!s && s.text.startsWith("天気 雨 18° / 9° 降水確率 80%") && !s.page && p.asked.length >= 1, "3. 天気を出す: きょうの天気 (雨 18° / 9° 降水確率 80%)", { text: s && s.text, asked: p.asked.length });
  ok(!!kept && kept.lat === 35.68 && kept.lon === 139.77, "3. the place kept on this device", kept);

  // 4. 天気の場所を消す (on 天気's page's 場所 since 2026-12-19, the user's call 「128,129,130,131をお願い」; in タイルの設定
  // before): the button alone again
  await p.click('#tsTiles > .tile[data-tile="weather"] .tile-head'); await wait(p, 1200);
  await p.locator("#wxForget").scrollIntoViewIfNeeded(); await p.locator("#wxForget").click(); await wait(p, 400);
  await p.locator("#sheetDone").click(); await wait(p, 600);
  s = await look(p);
  const gone = await p.evaluate((P) => localStorage.getItem(P + "wxPlace"), P);
  ok(alone(s) && !gone, "4. the place forgotten: 天気 and 天気を出す alone again", { s, gone });

  // 5. the weather page with no place: 「天気を出す場所を決めてください。…」, as before
  await p.click('#tsTiles > .tile[data-tile="weather"] .tile-head'); await wait(p, 1200);
  const lead = await p.evaluate(() => document.querySelector(".td-panel-lead")?.textContent ?? null);
  ok(lead === LEAD, "5. 天気's page with no place: 「天気を出す場所を決めてください。…」, as before", lead);

  // 6. the place not allowed: said over 天気を出す, as before
  const q = await device(b);
  await q.locator('#tsTiles > .tile[data-tile="weather"] .wx-ask').click(); await wait(q, 1500);
  s = await look(q);
  ok(!!s && DENIED.test(s.text) && s.subs === 1 && !s.page, "6. not allowed: that said, 天気を出す under it", s && s.text);

  // 7. 320 wide: the same, no sideways scroll
  const r = await device(b, { ...HERE, viewport: { width: 320, height: 700 } });
  s = await look(r);
  ok(alone(s) && s.side <= 0, "7. 320 wide: 天気 and 天気を出す alone; no sideways scroll", s);

  // 8. no errors; the real notification server never asked
  const all = [p, q, r];
  ok(all.every((x) => !x.errs.length && !x.real.length), "8. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
