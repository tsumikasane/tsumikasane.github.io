// 天気 (the user's call, 2026-12-07: 「天気ページの設定の「毎朝決めた時刻に、その日の天気をお知らせします。雨の日は、雨の時間と
// 「傘を持っていこう」が出ます。」の文言を削除して」, the words alone): under the weather page, 朝の天気のお知らせ off (お知らせ,
// 時刻, 雨の日だけ, 土日・祝日は別, 土日・祝日, その日の注意も) with nothing under it, the next heading (あしたの天気のお知らせ)
// 24px under its card, as after the cards there; the words nowhere (on the page, shown or hidden), on or off. Kept, as before:
// on, 「毎朝 7:00 に、その日の天気をお知らせします。」 under it, and きょうの天気：… at 7:00 every morning in これから届く天気の
// お知らせ (天気 その1 ⑩); 時刻 6:30: at 6:30; 雨の日だけ: 「…（雨の日だけ）。」, fewer mornings; 土日・祝日は別: 「土日・祝日は 9:00 にお知らせ
// します。」 after it, the weekend's at 9:00; off again: none, nothing under it. (傘を持っていこう in a rainy morning's own words:
// weather4's t1, through its hook build.) 320 wide: the same, no sideways scroll. On weather7's forecast; no errors; the real
// notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("../weather7/data");
const { sent } = require("../weather7/sent");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
const GONE = ["毎朝決めた時刻に、その日の天気をお知らせします", "雨の日は、雨の時間と「傘を持っていこう」が出ます", "雨の時間と「傘を持っていこう」が出ます"];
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
    return r.fulfill(json(u.includes("latitude=43.06,38.27") ? [] : u.includes("latitude=35.68,34.69") ? D.places() : u.includes("latitude=34.69") || u.includes("latitude=35.01") ? D.osaka() : u.includes("past_days=31") ? D.month() : u.includes("forecast_days=16") ? long() : u.includes("models=") ? { daily: { time: [] } } : D.forecast()));
  });
  await p.route("https://archive-api.open-meteo.com/**", (r) => r.fulfill(json(D.archive(r.request().url()))));
  await p.route("https://air-quality-api.open-meteo.com/**", (r) => r.fulfill(json({ hourly: { time: [], pm2_5: [], dust: [] } })));
  await p.route("https://mreversegeocoder.gsi.go.jp/**", (r) => r.fulfill(json({ results: { muniCd: "13101" } })));
  await seed(p, D.all(), "tsumi"); await wait(p, 1200); // (天気's tile on つみかさね's page since the user's call, 2026-12-09)
  await p.click('.tile[data-tile="weather"]'); await wait(p, 2200);
  return p;
}
// under the page: 朝の天気のお知らせ's heading and card (the rows' names), its note (hidden or not, its words), the next heading
// and how far under the card; the words anywhere (the page as shown, and the sheet's words, those hidden too); sideways scroll
async function look(p) {
  return p.evaluate((GONE) => {
    const form = document.getElementById("wxMornOn")?.closest("form"), note = document.getElementById("wxMornNote");
    const sh = document.getElementById("daySheet"), more = document.getElementById("wxMoreBox");
    const heads = more ? [...more.querySelectorAll("h3.group-head")] : [], i = heads.findIndex((h) => h.textContent === "朝の天気のお知らせ"), next = i >= 0 ? heads[i + 1] || null : null;
    const said = document.body.innerText + "\n" + (sh?.textContent || "") + "\n" + (more?.textContent || "");
    return { head: i >= 0 && heads[i].nextElementSibling === form, row: form ? form.textContent.replace(/\s+/g, "") : null, hidden: note ? note.hidden : null, shown: !!note && note.getClientRects().length > 0,
      note: note ? note.textContent.replace(/\s+/g, "") : null, next: next ? next.textContent : null, gap: next && form ? Math.round(next.getBoundingClientRect().top - form.getBoundingClientRect().bottom) : null,
      words: GONE.filter((w) => said.includes(w)), side: Math.max(document.documentElement.scrollWidth - innerWidth, sh ? sh.scrollWidth - sh.clientWidth : 0) };
  }, GONE);
}
// off: お知らせ・時刻・雨の日だけ・土日・祝日は別・土日・祝日・その日の注意も, nothing under them (the note hidden and empty),
// あしたの天気のお知らせ 24px under the card
const bare = (s) => !!s && s.head && s.row === "お知らせ時刻雨の日だけ土日・祝日は別土日・祝日その日の注意も" && s.hidden === true && !s.shown && s.note === "" && s.next === "あしたの天気のお知らせ" && s.gap >= 22 && s.gap <= 26 && !s.words.length;
// the notifications to come, as sent to the notification server (the list これから届く天気のお知らせ taken out at the user's call,
// 2026-12-19): the morning's (きょうの天気：…), each one's time and words; as kept
const told = async (p) => { const s = await sent(p); return { list: s.list.filter((x) => x.includes("きょうの天気：")),
  ...(await p.evaluate((P) => ({ kept: JSON.parse(localStorage.getItem(P + "wxMorning") || "null"), on: document.getElementById("wxMornOn")?.checked ?? null }), P)) }; };
(async () => {
  const b = await chromium.launch();

  // 1. 393 wide, off (as at first): 朝の天気のお知らせ (お知らせ, 時刻, 雨の日だけ, 土日・祝日は別, 土日・祝日, その日の注意も), nothing
  // under its card: あしたの天気のお知らせ next, 24px under it; the words nowhere; none of the morning's to come
  const p = await open(b);
  await p.locator("#wxMornOn").scrollIntoViewIfNeeded();
  let s = await look(p);
  ok(bare(s), "1. off: 朝の天気のお知らせ: お知らせ・時刻・雨の日だけ・土日・祝日は別・土日・祝日・その日の注意も, nothing under them (no 「毎朝決めた時刻に、…」「雨の日は、雨の時間と「傘を持っていこう」が出ます。」); あしたの天気のお知らせ 24px under", s);
  ok(!!s && s.side <= 0, "1. no sideways scroll", s && s.side);
  let x = await told(p);
  ok(x.on === false && !x.list.length, "1. off: none of the morning's to come", x);

  // 2. on: 「毎朝 7:00 に、その日の天気をお知らせします。」 under it (the words still nowhere); きょうの天気：… at 7:00 every morning,
  // tomorrow's first
  await p.click("#wxMornOn"); await wait(p, 600);
  s = await look(p);
  x = await told(p);
  const every = x.list.length;
  ok(!!s && s.hidden === false && s.shown && s.note.startsWith("毎朝7:00に、その日の天気をお知らせします。") && !s.words.length, "2. on: 「毎朝 7:00 に、その日の天気をお知らせします。」 under it, as before; the words nowhere", s);
  ok(x.on === true && x.kept && x.kept.on === true && every >= 5 && x.list.every((a) => / 7:00 きょうの天気：/.test(a)) && x.list[0].startsWith("あした 7:00 きょうの天気："), "2. on: きょうの天気 at 7:00 every morning, tomorrow's first", x);

  // 3. 時刻 6:30: 「毎朝 6:30 に、…」, at 6:30
  await p.fill("#wxMornAt", "06:30"); await wait(p, 600);
  s = await look(p);
  x = await told(p);
  ok(!!s && s.note.startsWith("毎朝6:30に、その日の天気をお知らせします。") && x.kept && x.kept.at === "06:30" && x.list.length === every && x.list.every((a) => / 6:30 きょうの天気：/.test(a)), "3. 時刻 6:30: 「毎朝 6:30 に、…」, every morning at 6:30", { note: s && s.note, x });

  // 4. 雨の日だけ: 「…（雨の日だけ）。」; fewer mornings (the rainy days')
  await p.click("#wxMornRain"); await wait(p, 600);
  s = await look(p);
  x = await told(p);
  ok(!!s && s.note.startsWith("毎朝6:30に、その日の天気をお知らせします（雨の日だけ）。") && !s.words.length && x.kept && x.kept.rainOnly === true && x.list.length > 0 && x.list.length < every,
    "4. 雨の日だけ: 「…（雨の日だけ）。」, fewer mornings", { note: s && s.note, x, every });
  await p.click("#wxMornRain"); await wait(p, 600);

  // 5. 土日・祝日は別 (9:00): 「土日・祝日は 9:00 にお知らせします。」 after it; the weekend's at 9:00, the others at 6:30
  await p.click("#wx8WeOn"); await wait(p, 600);
  s = await look(p);
  x = await told(p);
  ok(!!s && s.note.startsWith("毎朝6:30に、その日の天気をお知らせします。") && s.note.includes("土日・祝日は9:00にお知らせします。") && !s.words.length && x.kept && x.kept.weAt === "09:00"
    && x.list.length === every && x.list.some((a) => / 9:00 きょうの天気：/.test(a)) && x.list.some((a) => / 6:30 きょうの天気：/.test(a)), "5. 土日・祝日は別: 「土日・祝日は 9:00 にお知らせします。」, the weekend's at 9:00", { note: s && s.note, x });

  // 6. off again: none to come; nothing under the card, the words nowhere
  await p.click("#wxMornOn"); await wait(p, 600);
  s = await look(p);
  x = await told(p);
  ok(bare(s) && x.on === false && x.kept && x.kept.on === false && !x.list.length, "6. off again: none of the morning's, nothing under the card, the words nowhere", { s, x });

  // 7. 320 wide: the same, no sideways scroll
  const t = await open(b, { viewport: { width: 320, height: 700 } });
  await t.locator("#wxMornOn").scrollIntoViewIfNeeded();
  s = await look(t);
  ok(bare(s) && s.side <= 0, "7. 320 wide: 朝の天気のお知らせ with nothing under it, あしたの天気のお知らせ 24px under; no sideways scroll", s);

  // 8. no errors; the real notification server never asked
  const pages = [p, t];
  ok(pages.every((y) => !y.errs.length && !y.real.length), "8. no page errors, the real notification server never asked", pages.map((y) => ({ errs: y.errs, real: y.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
