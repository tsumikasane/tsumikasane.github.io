// つみあげる：設定の天気 (the user's call, 2026-12-07: 「つみあげるページの設定の「天気は Open-Meteo から取ります。場所はこの端末
// にだけ置き、1kmほどの細かさにして送ります」の文言を削除して」, the words alone): the gear's sheet, 天気 and its buttons with
// nothing under them (the words nowhere in the sheet, nor on the page). Kept, as before: 現在地で天気を出す asking for the
// place, kept on this device to about 1 km (35.68, 139.77) and sent so (nothing finer, anywhere), the day's weather on the
// tile; 天気の場所を消す; the weather page's 場所 (名前で探す, 現在地にする; the words under it, 「…場所（1km ほどの細かさ）は天気を
// 調べるために Open-Meteo に…」「登録した場所は、この端末にだけ置きます。」, taken out too at the user's call, 2026-12-07,
// wxnoplacenote: none of them). 320 wide: the same, no sideways scroll. No errors; the real notification server never asked
// (2026-12-19, the user's call, 「128,129,130,131をお願い」: the gear's 天気 (its heading, 現在地で天気を出す／現在地にしなおす,
// 天気の場所を消す) moved to 天気's page's 場所: the gear has no 天気 now; the tile's 天気を出す asks as 現在地で天気を出す did;
// 天気の場所を消す under 現在地にする, with a place)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { toTile } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const GONE = ["天気は Open-Meteo から取ります", "場所はこの端末にだけ置き、", "1km ほどの細かさにして送ります"];
// (the words under the weather page's 場所: taken out too, 2026-12-07, wxnoplacenote)
const PLACE_WORDS = ["場所（1km ほどの細かさ）は天気を調べるために Open-Meteo に", "登録した場所は、この端末にだけ置きます。"];
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
// a forecast: today (11/9) rain, 18° / 9°, 降水確率 80%; tomorrow fine
function forecast() {
  const hours = [], prob = [];
  for (const d of ["2026-11-09", "2026-11-10"]) for (let h = 0; h < 24; h++) { hours.push(`${d}T${String(h).padStart(2, "0")}:00`); prob.push(d === "2026-11-09" && h >= 16 ? 70 : 5); }
  return { daily: { time: ["2026-11-09", "2026-11-10"], weather_code: [61, 1], temperature_2m_max: [18.4, 20.1], temperature_2m_min: [9.2, 11.0], precipitation_probability_max: [80, 10] }, hourly: { time: hours, precipitation_probability: prob } };
}
// where the phone is, finer than 1 km
const HERE = { geolocation: { latitude: 35.68123, longitude: 139.76712 }, permissions: ["geolocation"] };
const FINE = /35\.681|139\.767/;
async function device(b, o = {}) {
  const p = await phone(b, at("14:15"), { deviceScaleFactor: 1, ...o });
  p.real = []; p.asked = []; p.fine = [];
  p.on("request", (rq) => { if (FINE.test(rq.url()) || FINE.test(rq.postData() || "")) p.fine.push(rq.url()); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await p.context().route("https://api.open-meteo.com/**", (r) => { p.asked.push(r.request().url()); return r.fulfill(json(forecast())); });
  await p.context().route("https://archive-api.open-meteo.com/**", (r) => r.fulfill(json({ daily: { time: [] } })));
  await p.context().route("https://air-quality-api.open-meteo.com/**", (r) => r.fulfill(json({ hourly: { time: [], pm2_5: [], dust: [] } })));
  await p.context().route("https://mreversegeocoder.gsi.go.jp/**", (r) => r.fulfill(json({ results: { muniCd: "13101" } })));
  await seed(p, {}, "home"); await wait(p, 1000);
  return p;
}
// the gear's sheet: its heads, 天気's buttons anywhere in the page, the words anywhere (the page as it shows, and the
// sheet's words, those hidden too), sideways scroll
async function sheet(p) {
  return p.evaluate((GONE) => {
    const g = document.getElementById("tilesGroup");
    const said = document.body.innerText + "\n" + (g?.textContent || "");
    return { shown: !!g && !g.hidden, heads: g ? [...g.querySelectorAll("h3.group-head")].map((h) => h.textContent) : null,
      here: !!document.getElementById("wxHere"), gearForget: !!g?.querySelector("#wxForget"),
      words: GONE.filter((w) => said.includes(w)), side: document.documentElement.scrollWidth - innerWidth };
  }, GONE);
}
// no 天気 in the gear (moved to 天気's page's 場所, 2026-12-19)
const bare = (s) => !!s && s.shown && !s.heads.includes("天気") && !s.here && !s.gearForget && !s.words.length;
// 天気's page's 場所: 現在地にする, and 天気の場所を消す under it with a place, in one card
const placeCard = (p) => p.evaluate(() => {
  const here = document.getElementById("wxHere2"), card = here?.closest("ul");
  return { rows: card ? [...card.querySelectorAll("li")].filter((li) => !li.hidden).map((li) => li.textContent.trim()) : null, forgetIn: !!card?.querySelector("#wxForget") };
});
const place = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "wxPlace") || "null"), P);
(async () => {
  const b = await chromium.launch();

  // 1. 393 wide, no place yet: the sheet has no 天気 (moved to 天気's page, 2026-12-19); the words nowhere
  const p = await device(b, HERE);
  await p.locator("#homeSettings").click(); await wait(p, 600);
  let s = await sheet(p);
  ok(bare(s), "1. the sheet: no 天気 (its buttons on 天気's page since 2026-12-19); no 「天気は Open-Meteo から取ります。…」", s);
  ok(!!s && s.side <= 0, "1. no sideways scroll", s && s.side);
  await p.locator("#sheetDone").click(); await wait(p, 600);

  // 2. the tile's 天気を出す (現在地で天気を出す's in the gear before): the place kept on this device to about 1 km, and sent
  // so to Open-Meteo, nothing finer, as before
  await toTile(p, "weather");
  await p.locator('#tsTiles > .tile[data-tile="weather"] .wx-ask').click(); await wait(p, 1500);
  const kept = await place(p), sent = p.asked.find((u) => u.startsWith("https://api.open-meteo.com/v1/forecast?"));
  ok(!!kept && kept.lat === 35.68 && kept.lon === 139.77, "2. the place kept on this device, to about 1 km (35.68, 139.77)", kept);
  ok(!!sent && sent.includes("latitude=35.68&longitude=139.77&") && !p.fine.length, "2. sent to Open-Meteo so; nothing finer sent anywhere", { sent, fine: p.fine });

  // 3. the tile: the day's weather, as before
  const tile = await p.evaluate(() => document.querySelector('#tsTiles > .tile[data-tile="weather"]')?.innerText.replace(/\s+/g, " ").trim() ?? null);
  ok(!!tile && tile.startsWith("天気 雨 18° / 9° 降水確率 80%"), "3. the weather tile (on つみかさね's page since 2026-12-09): きょうの天気 (雨 18° / 9° 降水確率 80%)", tile);

  // 4. 天気's page's 場所: 現在地にする and 天気の場所を消す under it (from the gear, 2026-12-19); 天気の場所を消す: the
  // place forgotten, 現在地にする alone again
  await p.click('#tsTiles > .tile[data-tile="weather"] .tile-head'); await wait(p, 1200);
  await p.locator("#wxHere2").scrollIntoViewIfNeeded();
  let c = await placeCard(p);
  ok(JSON.stringify(c.rows) === '["現在地にする","天気の場所を消す"]' && c.forgetIn, "4. 天気's page, 場所: 現在地にする, 天気の場所を消す under it, in one card", c);
  await p.locator("#wxForget").click(); await wait(p, 600);
  c = await placeCard(p);
  const gone = await place(p);
  ok(!gone && JSON.stringify(c.rows) === '["現在地にする"]', "4. 天気の場所を消す: forgotten; 現在地にする alone", { gone, c });

  // 5. the weather page's 場所 there (名前で探す, 現在地にする); the words under it (taken out too, 2026-12-07): none of them
  const more = await p.evaluate(() => { const x = document.getElementById("wxMoreBox"); return x ? { shown: !x.hidden, text: x.textContent, place: !!document.getElementById("wxFindIn") && !!document.getElementById("wxHere2") } : null; });
  ok(!!more && more.shown && more.place && !PLACE_WORDS.some((w) => more.text.includes(w)), "5. 天気's page, 場所: 名前で探す, 現在地にする; none of 「…場所（1km ほどの細かさ）は天気を調べるために Open-Meteo に…」「登録した場所は、この端末にだけ置きます。」 (taken out too)",
    more && { shown: more.shown, place: more.place, has: PLACE_WORDS.map((w) => more.text.includes(w)) });

  // 6. 320 wide: the sheet's 天気 the same, no sideways scroll
  const r = await device(b, { ...HERE, viewport: { width: 320, height: 700 } });
  await r.locator("#homeSettings").click(); await wait(r, 600);
  s = await sheet(r);
  ok(bare(s) && s.side <= 0, "6. 320 wide: no 天気 in the sheet; no sideways scroll", s);

  // 7. no errors; the real notification server never asked
  const all = [p, r];
  ok(all.every((x) => !x.errs.length && !x.real.length), "7. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
