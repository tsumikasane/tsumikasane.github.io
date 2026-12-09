// つみあげる：設定の天気 (the user's call, 2026-12-07: 「つみあげるページの設定の「天気は Open-Meteo から取ります。場所はこの端末
// にだけ置き、1kmほどの細かさにして送ります」の文言を削除して」, the words alone): the gear's sheet, 天気 and its buttons with
// nothing under them (the words nowhere in the sheet, nor on the page). Kept, as before: 現在地で天気を出す asking for the
// place, kept on this device to about 1 km (35.68, 139.77) and sent so (nothing finer, anywhere), the day's weather on the
// tile; 天気の場所を消す; the weather page's 場所 (名前で探す, 現在地にする; the words under it, 「…場所（1km ほどの細かさ）は天気を
// 調べるために Open-Meteo に…」「登録した場所は、この端末にだけ置きます。」, taken out too at the user's call, 2026-12-07,
// wxnoplacenote: none of them). 320 wide: the same, no sideways scroll. No errors; the real notification server never asked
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
// the gear's sheet: 天気's head, its buttons shown, what comes after them, the words anywhere (the page as it shows, and the
// sheet's words, those hidden too), sideways scroll
async function sheet(p) {
  return p.evaluate((GONE) => {
    const g = document.getElementById("tilesGroup"), ul = document.getElementById("wxHere")?.closest("ul"), n = ul?.nextElementSibling;
    const said = document.body.innerText + "\n" + (g?.textContent || "");
    return { shown: !!g && !g.hidden, head: ul?.previousElementSibling?.textContent ?? null,
      rows: ul ? [...ul.querySelectorAll("li")].filter((li) => !li.hidden).map((li) => li.textContent.trim()) : null,
      after: n ? n.tagName + ":" + n.textContent.slice(0, 40) : null, words: GONE.filter((w) => said.includes(w)),
      side: document.documentElement.scrollWidth - innerWidth };
  }, GONE);
}
const bare = (s, rows) => !!s && s.shown && s.head === "天気" && JSON.stringify(s.rows) === JSON.stringify(rows) && s.after === null && !s.words.length;
const place = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "wxPlace") || "null"), P);
(async () => {
  const b = await chromium.launch();

  // 1. 393 wide, no place yet: the sheet's 天気, 現在地で天気を出す, nothing under it; the words nowhere
  const p = await device(b, HERE);
  await p.locator("#homeSettings").click(); await wait(p, 600);
  let s = await sheet(p);
  ok(bare(s, ["現在地で天気を出す"]), "1. the sheet's 天気: 現在地で天気を出す, nothing under it (no 「天気は Open-Meteo から取ります。…」)", s);
  ok(!!s && s.side <= 0, "1. no sideways scroll", s && s.side);

  // 2. 現在地で天気を出す: the place kept on this device to about 1 km, and sent so to Open-Meteo, nothing finer, as before
  await p.locator("#wxHere").click(); await wait(p, 1500);
  s = await sheet(p);
  const kept = await place(p), sent = p.asked.find((u) => u.startsWith("https://api.open-meteo.com/v1/forecast?"));
  ok(!!kept && kept.lat === 35.68 && kept.lon === 139.77, "2. the place kept on this device, to about 1 km (35.68, 139.77)", kept);
  ok(!!sent && sent.includes("latitude=35.68&longitude=139.77&") && !p.fine.length, "2. sent to Open-Meteo so; nothing finer sent anywhere", { sent, fine: p.fine });
  ok(bare(s, ["現在地にしなおす", "天気の場所を消す"]), "2. the sheet: 現在地にしなおす and 天気の場所を消す, nothing under them", s);

  // 3. the tile: the day's weather, as before
  await p.locator("#sheetDone").click(); await wait(p, 600);
  await toTile(p, "weather");
  const tile = await p.evaluate(() => document.querySelector('#tsTiles > .tile[data-tile="weather"]')?.innerText.replace(/\s+/g, " ").trim() ?? null);
  ok(!!tile && tile.startsWith("天気 雨 18° / 9° 降水確率 80%"), "3. the weather tile (on つみかさね's page since 2026-12-09): きょうの天気 (雨 18° / 9° 降水確率 80%)", tile);

  // 4. 天気の場所を消す: the place forgotten, 現在地で天気を出す alone again, nothing under it
  await p.click('.menu button[data-tab="home"]'); await wait(p, 700); // (the gear: つみあげる's; 天気's tile looked at on つみかさね's page above)
  await p.locator("#homeSettings").click(); await wait(p, 600);
  await p.locator("#wxForget").click(); await wait(p, 400);
  s = await sheet(p);
  const gone = await place(p);
  ok(!gone && bare(s, ["現在地で天気を出す"]), "4. 天気の場所を消す: forgotten; 現在地で天気を出す alone, nothing under it", { gone, s });
  await p.locator("#sheetDone").click(); await wait(p, 600);

  // 5. the weather page's 場所 there (名前で探す, 現在地にする); the words under it (taken out too, 2026-12-07): none of them
  await toTile(p, "weather");
  await p.click('#tsTiles > .tile[data-tile="weather"] .tile-head'); await wait(p, 1200);
  const more = await p.evaluate(() => { const x = document.getElementById("wxMoreBox"); return x ? { shown: !x.hidden, text: x.textContent, place: !!document.getElementById("wxFindIn") && !!document.getElementById("wxHere2") } : null; });
  ok(!!more && more.shown && more.place && !PLACE_WORDS.some((w) => more.text.includes(w)), "5. 天気's page, 場所: 名前で探す, 現在地にする; none of 「…場所（1km ほどの細かさ）は天気を調べるために Open-Meteo に…」「登録した場所は、この端末にだけ置きます。」 (taken out too)",
    more && { shown: more.shown, place: more.place, has: PLACE_WORDS.map((w) => more.text.includes(w)) });

  // 6. 320 wide: the sheet's 天気 the same, no sideways scroll
  const r = await device(b, { ...HERE, viewport: { width: 320, height: 700 } });
  await r.locator("#homeSettings").click(); await wait(r, 600);
  s = await sheet(r);
  ok(bare(s, ["現在地で天気を出す"]) && s.side <= 0, "6. 320 wide: 天気 with nothing under it; no sideways scroll", s);

  // 7. no errors; the real notification server never asked
  const all = [p, r];
  ok(all.every((x) => !x.errs.length && !x.real.length), "7. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
