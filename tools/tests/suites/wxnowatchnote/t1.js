// 天気 (the user's call, 2026-12-07: 「天気ページの設定の「場所を登録すると、見守りの場所に選べます。」の文言を削除して」, the
// words alone): under the weather page, 見守りの場所のお知らせ with no place kept: nothing under its card (its note hidden and
// empty), これから届く天気のお知らせ next, close under it (4px, its own margin); the words nowhere (on the page, shown or
// hidden). Kept, as before (天気 その12 ⑨): a place registered (名古屋, from none): to be chosen, 「実家など、登録した場所を選ぶ
// と、…前の日の20時にお知らせします。」 under the card; with places kept, the same words; 大阪 chosen and on: 「あした：雷・激しい
// 雨（15時ごろから）」 under it, and 「大阪：あしたは雷・激しい雨の予報です」 at 20:00 today in これから届く天気のお知らせ. 320
// wide: the same, no sideways scroll. On weather7's forecast (大阪's three days as weather7 t6's); no errors; the real
// notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("../weather7/data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
const GONE = ["場所を登録すると、見守りの場所に選べます", "見守りの場所に選べます"];
const CHOOSE = "実家など、登録した場所を選ぶと、そこで雷・強い雨・強い風・大雪になりそうなとき、前の日の20時にお知らせします。";
const NAGOYA = [{ type: "Feature", geometry: { type: "Point", coordinates: [136.906398, 35.181446] }, properties: { addressCode: "", title: "愛知県名古屋市" } }];
// the place watched over, its three days: thunder and 30 mm at 15時 tomorrow (as weather7 t6's)
function watch() {
  const time = [], z = (v) => time.map(() => v), H = {};
  for (const d of ["2026-11-16", "2026-11-17", "2026-11-18"]) for (let h = 0; h < 24; h++) time.push(`${d}T${String(h).padStart(2, "0")}:00`);
  Object.assign(H, { time, weather_code: z(1), precipitation: z(0), wind_speed_10m: z(3), wind_gusts_10m: z(6), snowfall: z(0) });
  H.weather_code[time.indexOf("2026-11-17T15:00")] = 95; H.precipitation[time.indexOf("2026-11-17T15:00")] = 30;
  return { hourly: H };
}
// the 16 days: 14〜18° / 5〜8°
const long = () => { const time = Array.from({ length: 16 }, (_, i) => new Date(Date.UTC(2026, 10, 16 + i)).toISOString().slice(0, 10)); return { daily: { time, weather_code: time.map(() => 1), temperature_2m_max: time.map((d, i) => 14 + (i % 5)), temperature_2m_min: time.map((d, i) => 5 + (i % 4)), precipitation_probability_max: time.map(() => 10) } }; };
async function open(b, more = {}, o = {}) {
  const p = await phone(b, new Date(`${D.DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await p.route("https://msearch.gsi.go.jp/**", (r) => r.fulfill(json(NAGOYA)));
  await p.route("https://geocoding-api.open-meteo.com/**", (r) => r.fulfill(json({ results: [] })));
  await p.route("https://api.open-meteo.com/**", (r) => {
    const u = r.request().url();
    return r.fulfill(json(u.includes("latitude=43.06,38.27") ? [] : u.includes("latitude=35.68,34.69") ? D.places() : u.includes("forecast_days=3") ? watch() : u.includes("latitude=34.69") || u.includes("latitude=35.01") ? D.osaka() : u.includes("past_days=31") ? D.month() : u.includes("forecast_days=16") ? long() : u.includes("models=") ? { daily: { time: [] } } : D.forecast()));
  });
  await p.route("https://archive-api.open-meteo.com/**", (r) => r.fulfill(json(D.archive(r.request().url()))));
  await p.route("https://air-quality-api.open-meteo.com/**", (r) => r.fulfill(json({ hourly: { time: [], pm2_5: [], dust: [] } })));
  await p.route("https://mreversegeocoder.gsi.go.jp/**", (r) => { const u = r.request().url(); return r.fulfill(json({ results: { muniCd: u.includes("lat=35.18") ? "23101" : "13101" } })); });
  await seed(p, D.all(more), "tsumi"); await wait(p, 1200); // (天気's tile on つみかさね's page since the user's call, 2026-12-09)
  await p.click('.tile[data-tile="weather"]'); await wait(p, 2200);
  return p;
}
// under the page: 見守りの場所のお知らせ's heading and card (the rows' names, the places to choose), its note (hidden or not, its
// words), what is next in sight under the card and how far (これから届く天気のお知らせ: to its line); the words anywhere (the
// page as shown, and the sheet's words, those hidden too); sideways scroll
async function look(p) {
  return p.evaluate((GONE) => {
    const box = document.getElementById("wx12WatchBox"), form = document.getElementById("wx12WatchOn")?.closest("form"), note = document.getElementById("wx12WatchNote");
    const sh = document.getElementById("daySheet"), more = document.getElementById("wxMoreBox"), seen = (x) => !!x && x.getClientRects().length > 0;
    let n = form ? form.nextElementSibling : null;
    while (n && !seen(n)) n = n.nextElementSibling;
    if (!n && box) { n = box.nextElementSibling; while (n && !seen(n)) n = n.nextElementSibling; if (n && seen(n.firstElementChild)) n = n.firstElementChild; }
    const sum = document.getElementById("wx6NextSum");
    const line = sum ? (() => { const r = document.createRange(); r.selectNodeContents(sum); return r.getBoundingClientRect().top; })() : null;
    const names = form ? (() => { const c = form.cloneNode(true); c.querySelectorAll("select").forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, ""); })() : null;
    const said = document.body.innerText + "\n" + (sh?.textContent || "") + "\n" + (more?.textContent || "");
    return { head: box?.firstElementChild?.textContent ?? null, row: names, places: [...document.querySelectorAll("#wx12WatchPlace option")].map((o) => o.textContent),
      hidden: note ? note.hidden : null, shown: seen(note), note: note ? note.textContent.replace(/\s+/g, "") : null,
      next: !n ? null : n === note ? "note" : n.matches("details.wx6-next") ? "これから届く" : n.tagName + "#" + n.id + "." + n.className,
      gap: n && form ? Math.round(n.getBoundingClientRect().top - form.getBoundingClientRect().bottom) : null, words_gap: line != null && form ? Math.round(line - form.getBoundingClientRect().bottom) : null,
      words: GONE.filter((w) => said.includes(w)), side: Math.max(document.documentElement.scrollWidth - innerWidth, sh ? sh.scrollWidth - sh.clientWidth : 0) };
  }, GONE);
}
// no place: お知らせ・場所 (えらぶ alone), the note hidden and empty, これから届く天気のお知らせ next, 4px under the card
const bare = (s) => !!s && s.head === "見守りの場所のお知らせ" && s.row === "お知らせ場所" && JSON.stringify(s.places) === '["えらぶ"]' && s.hidden === true && !s.shown && s.note === ""
  && s.next === "これから届く" && s.gap >= 2 && s.gap <= 6 && !s.words.length;
// これから届く天気のお知らせ: each one's time and words; the watch as kept
const told = (p) => p.evaluate((P) => ({ list: [...document.querySelectorAll("#wx6NextList li")].map((li) => `${li.querySelector(".wx6-nt")?.textContent || ""} ${li.querySelector(".wx6-nn")?.textContent || ""}`),
  kept: JSON.parse(localStorage.getItem(P + "wxWatch") || "null"), on: document.getElementById("wx12WatchOn")?.checked ?? null }), P);
(async () => {
  const b = await chromium.launch();

  // 1. 393 wide, no place kept: 見守りの場所のお知らせ (お知らせ, 場所 with えらぶ alone), nothing under its card: これから届く天気
  // のお知らせ next, 4px under it; the words nowhere
  const p = await open(b, { wxPlaces: [] });
  await p.locator("#wx12WatchOn").scrollIntoViewIfNeeded();
  let s = await look(p);
  ok(bare(s), "1. no place: 見守りの場所のお知らせ (お知らせ・場所), nothing under it (no 「場所を登録すると、見守りの場所に選べます。」); これから届く天気のお知らせ 4px under", s);
  ok(!!s && s.side <= 0, "1. no sideways scroll", s && s.side);

  // 2. a place registered (名前で探す 「名古屋」, 登録して使う): to be chosen; 「実家など、…」 under the card; the words nowhere
  await p.locator("#wxFindIn").scrollIntoViewIfNeeded();
  await p.fill("#wxFindIn", "名古屋");
  await p.click("#wxFindGo"); await wait(p, 800);
  await p.locator("#wxFoundBox button", { hasText: "登録して使う" }).click(); await wait(p, 2200);
  await p.locator("#wx12WatchOn").scrollIntoViewIfNeeded();
  s = await look(p);
  ok(!!s && JSON.stringify(s.places) === '["えらぶ","愛知県名古屋市"]' && s.hidden === false && s.shown && s.note === CHOOSE && s.next === "note" && !s.words.length,
    "2. 名古屋 registered: to be chosen (えらぶ・愛知県名古屋市); 「実家など、登録した場所を選ぶと、…」 under it; the words nowhere", s);

  // 3. places kept (東京・大阪・京都): 「実家など、…」 under the card, as before
  const q = await open(b);
  await q.locator("#wx12WatchOn").scrollIntoViewIfNeeded();
  s = await look(q);
  ok(!!s && JSON.stringify(s.places) === '["えらぶ","東京","大阪","京都"]' && s.hidden === false && s.shown && s.note === CHOOSE && s.next === "note" && !s.words.length, "3. places kept: 「実家など、…」 under it, as before", s);

  // 4. 大阪 chosen and on: 「あした：雷・激しい雨（15時ごろから）」 under it; 「大阪：あしたは雷・激しい雨の予報です」 at 20:00
  // today in これから届く天気のお知らせ
  await q.selectOption("#wx12WatchPlace", "1"); await q.click("#wx12WatchOn"); await wait(q, 900);
  s = await look(q);
  const x = await told(q);
  ok(!!s && s.note === "あした：雷・激しい雨（15時ごろから）" && !s.words.length && x.on === true && x.kept && x.kept.on === true && x.kept.place && x.kept.place.name === "大阪"
    && x.list.includes("きょう 20:00 大阪：あしたは雷・激しい雨の予報です"), "4. 大阪 watched over: 「あした：雷・激しい雨（15時ごろから）」, told at 20:00 today", { note: s && s.note, x });

  // 5. 320 wide, no place kept: the same, no sideways scroll
  const t = await open(b, { wxPlaces: [] }, { viewport: { width: 320, height: 700 } });
  await t.locator("#wx12WatchOn").scrollIntoViewIfNeeded();
  s = await look(t);
  ok(bare(s) && s.side <= 0, "5. 320 wide, no place: nothing under 見守りの場所のお知らせ, これから届く天気のお知らせ 4px under; no sideways scroll", s);

  // 6. no errors; the real notification server never asked
  const pages = [p, q, t];
  ok(pages.every((y) => !y.errs.length && !y.real.length), "6. no page errors, the real notification server never asked", pages.map((y) => ({ errs: y.errs, real: y.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
