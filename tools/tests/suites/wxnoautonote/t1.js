// 天気 (the user's call, 2026-12-07: 「天気ページの設定の「オンにすると、天気を開いたときに、いる場所が3km以上変わっていれば
// 現在地に切りかえます（位置情報を許可しているとき）。」の文言を削除して」, the words alone): under the weather page, 場所's
// 現在地に合わせる with nothing under it, the places kept just under it (12px, as between the cards there); the words nowhere
// (on the page, shown or hidden). Kept, as before (天気 その3 ⑩): with it on, the weather page opened 3 km and more from the
// place in use (the phone at 横浜, the place 東京): the place where the phone is (現在地, 35.44, 139.64); under 3 km: kept;
// the phone's place not allowed: kept, never asked on its own; a place picked by hand: it stops (off); turned on: it asks
// and follows. 320 wide: the same, no sideways scroll. On weather7's forecast; no errors; the real notification server
// never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("../weather7/data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
const GONE = ["オンにすると、天気を開いたときに", "いる場所が3km以上変わっていれば現在地に切りかえます", "（位置情報を許可しているとき）"];
// the phone at 横浜 (about 29 km from 東京, 35.68 139.77), or about 1.4 km from it
const FAR = { geolocation: { latitude: 35.4437, longitude: 139.638 }, permissions: ["geolocation"] };
const NEAR = { geolocation: { latitude: 35.6895, longitude: 139.7792 }, permissions: ["geolocation"] };
// the 16 days: 14〜18° / 5〜8°
const long = () => { const time = Array.from({ length: 16 }, (_, i) => new Date(Date.UTC(2026, 10, 16 + i)).toISOString().slice(0, 10)); return { daily: { time, weather_code: time.map(() => 1), temperature_2m_max: time.map((d, i) => 14 + (i % 5)), temperature_2m_min: time.map((d, i) => 5 + (i % 4)), precipitation_probability_max: time.map(() => 10) } }; };
async function open(b, o = {}, more = {}) {
  const p = await phone(b, new Date(`${D.DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  // the times the phone's place is asked for
  await p.context().addInitScript(() => { window.__geo = 0; const g = navigator.geolocation; if (!g) return; const f = g.getCurrentPosition.bind(g); g.getCurrentPosition = (...a) => { window.__geo++; return f(...a); }; });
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
// under the page: 場所's heading, 現在地に合わせる and its switch, what comes next and how far under it; the words anywhere
// (the page as shown, and the sheet's words, those hidden too); sideways scroll
async function look(p) {
  return p.evaluate((GONE) => {
    const sw = document.getElementById("wx3AutoOn"), form = sw?.closest("form"), n = form?.nextElementSibling, sh = document.getElementById("daySheet");
    const said = document.body.innerText + "\n" + (sh?.textContent || "") + "\n" + (document.getElementById("wxMoreBox")?.textContent || "");
    return { head: form?.previousElementSibling?.textContent ?? null, row: form ? form.textContent.replace(/\s+/g, "") : null, on: sw ? sw.checked : null,
      next: n ? n.tagName + (n.id ? "#" + n.id : "") : null, gap: n && form ? Math.round(n.getBoundingClientRect().top - form.getBoundingClientRect().bottom) : null,
      words: GONE.filter((w) => said.includes(w)), side: Math.max(document.documentElement.scrollWidth - innerWidth, sh ? sh.scrollWidth - sh.clientWidth : 0) };
  }, GONE);
}
const bare = (s, on) => !!s && s.head === "場所" && s.row === "現在地に合わせる" && s.on === on && s.next === "UL#wxPlaceList" && s.gap >= 10 && s.gap <= 14 && !s.words.length;
const kept = (p) => p.evaluate((P) => ({ place: JSON.parse(localStorage.getItem(P + "wxPlace") || "null"), auto: localStorage.getItem(P + "wxAuto"), asked: window.__geo }), P);
const at = (k, lat, lon, name) => !!k.place && k.place.lat === lat && k.place.lon === lon && k.place.name === name;
(async () => {
  const b = await chromium.launch();

  // 1. 393 wide, 現在地に合わせる on, the phone at 横浜: opened, the place where the phone is (現在地, 35.44, 139.64); under the
  // page, 現在地に合わせる (on) with nothing under it, the places kept 12px under it; the words nowhere
  const p = await open(b, FAR, { wxAuto: 1 });
  await p.locator("#wx3AutoOn").scrollIntoViewIfNeeded();
  let k = await kept(p), s = await look(p);
  ok(at(k, 35.44, 139.64, "現在地") && k.auto === "1", "1. on, opened 29 km from 東京: the place where the phone is (現在地, 35.44, 139.64)", k);
  ok(bare(s, true), "1. 場所: 現在地に合わせる (on), nothing under it (no 「オンにすると、…現在地に切りかえます（位置情報を許可しているとき）。」); the places 12px under", s);
  ok(!!s && s.side <= 0, "1. no sideways scroll", s && s.side);

  // 2. a place picked by hand (東京): it stops following, the switch off
  await p.locator('.wx3-place[aria-label^="東京、"]').click(); await wait(p, 900);
  k = await kept(p); s = await look(p);
  ok(at(k, 35.68, 139.77, "東京") && !k.auto && bare(s, false), "2. 東京 picked by hand: in use, 現在地に合わせる off; nothing under it", { k, s });

  // 3. turned on: it asks for the phone's place and follows (現在地, 35.44, 139.64)
  const asked = k.asked;
  await p.click("#wx3AutoOn"); await wait(p, 1500);
  k = await kept(p); s = await look(p);
  ok(at(k, 35.44, 139.64, "現在地") && k.auto === "1" && k.asked > asked && bare(s, true), "3. turned on: asked, the place where the phone is again; nothing under it", { k, s });

  // 4. on, the phone about 1.4 km from 東京: opened, 東京 kept
  const q = await open(b, NEAR, { wxAuto: 1 });
  k = await kept(q);
  ok(at(k, 35.68, 139.77, "東京") && k.auto === "1", "4. on, under 3 km: 東京 kept", k);

  // 5. on, the phone's place not allowed: opened, 東京 kept, the phone's place never asked for on its own
  const r = await open(b, { geolocation: FAR.geolocation }, { wxAuto: 1 });
  k = await kept(r);
  ok(at(k, 35.68, 139.77, "東京") && k.auto === "1" && k.asked === 0, "5. on, not allowed: 東京 kept, never asked", k);

  // 6. 320 wide (off): the same, no sideways scroll
  const t = await open(b, { viewport: { width: 320, height: 700 } });
  await t.locator("#wx3AutoOn").scrollIntoViewIfNeeded();
  s = await look(t);
  ok(bare(s, false) && s.side <= 0, "6. 320 wide: 現在地に合わせる with nothing under it, the places 12px under; no sideways scroll", s);

  // 7. no errors; the real notification server never asked
  const all = [p, q, r, t];
  ok(all.every((x) => !x.errs.length && !x.real.length), "7. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
