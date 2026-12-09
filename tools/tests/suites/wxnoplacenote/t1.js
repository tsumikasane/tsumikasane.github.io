// 天気 (the user's call, 2026-12-07: 「天気ページの設定の「探す名前は国土地理院の地名検索に、場所（1km ほどの細かさ）は天気を
// 調べるために Open-Meteo に、警報・注意報の市区町村を調べるために国土地理院に送ります。登録した場所は、この端末にだけ置き
// ます。」の文言を削除して」, the words alone): under the weather page, 場所 (its places, 名前で探す, 現在地にする) with nothing
// under it, the next heading (表示する項目) 12px under 現在地にする's card, as under the cards there; the words nowhere (on the
// page, shown or hidden). Kept, as before: a name looked for at 国土地理院's 地名検索 (the name typed sent there); 登録して使う,
// the place used and kept on this device alone (its wxPlaces; none of it in the account's settings), the weather asked of
// Open-Meteo and the 市区町村 of 国土地理院 to about 1 km (0.01°); 現在地にする, where the phone is, to about 1 km; nothing
// finer sent anywhere. 320 wide: the same, no sideways scroll. On weather7's forecast; no errors; the real notification
// server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("../weather7/data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
const GONE = ["探す名前は国土地理院の地名検索に", "天気を調べるために Open-Meteo に", "警報・注意報の市区町村を調べるために国土地理院に送ります", "登録した場所は、この端末にだけ置きます"];
// 名古屋 as 国土地理院's 地名検索 gives it, and where the phone is: both finer than 1 km
const NAGOYA = [{ type: "Feature", geometry: { type: "Point", coordinates: [136.906398, 35.181446] }, properties: { addressCode: "", title: "愛知県名古屋市" } }];
const HERE = { geolocation: { latitude: 35.68123, longitude: 139.76712 }, permissions: ["geolocation"] };
const FINE = /35\.181|136\.906|35\.681|139\.767/;
// the 16 days: 14〜18° / 5〜8°
const long = () => { const time = Array.from({ length: 16 }, (_, i) => new Date(Date.UTC(2026, 10, 16 + i)).toISOString().slice(0, 10)); return { daily: { time, weather_code: time.map(() => 1), temperature_2m_max: time.map((d, i) => 14 + (i % 5)), temperature_2m_min: time.map((d, i) => 5 + (i % 4)), precipitation_probability_max: time.map(() => 10) } }; };
async function open(b, o = {}) {
  const p = await phone(b, new Date(`${D.DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, ...HERE, ...o });
  p.real = []; p.fine = []; p.gsi = []; p.meteo = []; p.muni = [];
  p.on("request", (rq) => { if (FINE.test(rq.url()) || FINE.test(rq.postData() || "")) p.fine.push(rq.url()); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await p.route("https://msearch.gsi.go.jp/**", (r) => { p.gsi.push(r.request().url()); return r.fulfill(json(NAGOYA)); });
  await p.route("https://geocoding-api.open-meteo.com/**", (r) => r.fulfill(json({ results: [] })));
  await p.route("https://api.open-meteo.com/**", (r) => {
    const u = r.request().url();
    p.meteo.push(u);
    return r.fulfill(json(u.includes("latitude=43.06,38.27") ? [] : u.includes("latitude=35.68,34.69") ? D.places() : u.includes("latitude=34.69") || u.includes("latitude=35.01") ? D.osaka() : u.includes("past_days=31") ? D.month() : u.includes("forecast_days=16") ? long() : u.includes("models=") ? { daily: { time: [] } } : D.forecast()));
  });
  await p.route("https://archive-api.open-meteo.com/**", (r) => r.fulfill(json(D.archive(r.request().url()))));
  await p.route("https://air-quality-api.open-meteo.com/**", (r) => r.fulfill(json({ hourly: { time: [], pm2_5: [], dust: [] } })));
  await p.route("https://mreversegeocoder.gsi.go.jp/**", (r) => { const u = r.request().url(); p.muni.push(u); return r.fulfill(json({ results: { muniCd: u.includes("lat=35.18") ? "23101" : "13101" } })); });
  await seed(p, D.all(), "tsumi"); await wait(p, 1200); // (天気's tile on つみかさね's page since the user's call, 2026-12-09)
  await p.click('.tile[data-tile="weather"]'); await wait(p, 2200);
  return p;
}
// under the page: 場所 there (名前で探す, 現在地にする), what comes after 現在地にする's card, the next heading and how far
// under the card; the words anywhere (the page as shown, and the sheet's words, those hidden too); sideways scroll
async function look(p) {
  return p.evaluate((GONE) => {
    const box = document.getElementById("wxMoreBox"), here = document.getElementById("wxHere2"), card = here?.closest("ul"), n = card?.nextElementSibling;
    const heads = box ? [...box.querySelectorAll("h3.group-head")] : [], i = heads.findIndex((h) => h.textContent === "場所"), next = i >= 0 ? heads[i + 1] || null : null;
    const said = document.body.innerText + "\n" + (document.getElementById("daySheet")?.textContent || "") + "\n" + (box?.textContent || "");
    return { shown: !!box && !box.hidden, place: i >= 0, find: !!document.getElementById("wxFindIn") && !!document.getElementById("wxFindGo"), here: here ? here.textContent : null,
      after: n ? (n.matches("p.group-foot") ? "foot" : n === next || n.contains(next) ? "next" : n.tagName) : null,
      next: next ? next.textContent : null, gap: next && card ? Math.round(next.getBoundingClientRect().top - card.getBoundingClientRect().bottom) : null,
      words: GONE.filter((w) => said.includes(w)), side: document.documentElement.scrollWidth - innerWidth };
  }, GONE);
}
const bare = (s) => !!s && s.shown && s.place && s.find && s.here === "現在地にする" && s.after === "next" && s.next === "表示する項目" && s.gap >= 10 && s.gap <= 14 && !s.words.length;
const kept = (p) => p.evaluate((P) => ({ place: JSON.parse(localStorage.getItem(P + "wxPlace") || "null"), places: JSON.parse(localStorage.getItem(P + "wxPlaces") || "[]"), settings: localStorage.getItem(P + "settings") || "" }), P);
(async () => {
  const b = await chromium.launch();

  // 1. 393 wide: 場所 (名前で探す, 現在地にする), nothing under 現在地にする's card: 表示する項目 next, 12px under it; the words nowhere
  const p = await open(b);
  await p.locator("#wxHere2").scrollIntoViewIfNeeded();
  let s = await look(p);
  ok(bare(s), "1. 場所: 名前で探す, 現在地にする, nothing under them (no 「探す名前は国土地理院の地名検索に、…」「登録した場所は、この端末にだけ置きます。」); 表示する項目 12px under", s);
  ok(!!s && s.side <= 0, "1. no sideways scroll", s && s.side);

  // 2. 名前で探す 「名古屋」: the name sent to 国土地理院's 地名検索, 愛知県名古屋市 found; 登録して使う: used and kept on this
  // device (wxPlaces), none of it in the account's settings; the weather (Open-Meteo) and the 市区町村 (国土地理院) asked to
  // about 1 km
  await p.fill("#wxFindIn", "名古屋");
  await p.click("#wxFindGo"); await wait(p, 800);
  const found = await p.evaluate(() => [...document.querySelectorAll("#wxFoundBox .wx-pname")].map((x) => x.textContent));
  ok(p.gsi.length === 1 && p.gsi[0].includes("q=" + encodeURIComponent("名古屋")) && found.length === 1 && found[0].startsWith("愛知県名古屋市"), "2. 名前で探す: 「名古屋」 sent to 国土地理院's 地名検索; 愛知県名古屋市 found", { gsi: p.gsi, found });
  const asked = p.meteo.length, munis = p.muni.length;
  await p.locator("#wxFoundBox button", { hasText: "登録して使う" }).click(); await wait(p, 2200);
  const k = await kept(p);
  ok(!!k.place && k.place.lat === 35.18 && k.place.lon === 136.91 && k.places.some((x) => x.name === "愛知県名古屋市" && x.lat === 35.18 && x.lon === 136.91) && !k.settings.includes("名古屋"),
    "2. 登録して使う: the place 35.18, 136.91, kept on this device (wxPlaces), none of it in the account's settings", { place: k.place, places: k.places, settings: k.settings.includes("名古屋") });
  const meteo = p.meteo.slice(asked), muni = p.muni.slice(munis);
  ok(meteo.some((u) => u.includes("latitude=35.18&longitude=136.91")) && muni.some((u) => u.includes("lat=35.18&lon=136.91")), "2. the weather asked of Open-Meteo, the 市区町村 of 国土地理院, at 35.18, 136.91", { meteo: meteo.slice(0, 3), muni });
  s = await look(p);
  ok(bare(s), "2. after: 場所 with nothing under it, the words nowhere", s);

  // 3. 現在地にする: where the phone is, to about 1 km (35.68, 139.77), the weather asked so; nothing finer sent anywhere
  const before = p.meteo.length;
  await p.click("#wxHere2"); await wait(p, 2200);
  const h = await kept(p);
  ok(!!h.place && h.place.lat === 35.68 && h.place.lon === 139.77 && p.meteo.slice(before).some((u) => u.includes("latitude=35.68&longitude=139.77")), "3. 現在地にする: 35.68, 139.77, the weather asked so", { place: h.place, meteo: p.meteo.slice(before, before + 3) });
  ok(!p.fine.length, "3. nothing finer than about 1 km sent anywhere", p.fine);

  // 4. 320 wide: the same, no sideways scroll
  const r = await open(b, { viewport: { width: 320, height: 700 } });
  await r.locator("#wxHere2").scrollIntoViewIfNeeded();
  s = await look(r);
  ok(bare(s) && s.side <= 0, "4. 320 wide: 場所 with nothing under it, 表示する項目 12px under; no sideways scroll", s);

  // 5. no errors; the real notification server never asked
  const all = [p, r];
  ok(all.every((x) => !x.errs.length && !x.real.length), "5. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
