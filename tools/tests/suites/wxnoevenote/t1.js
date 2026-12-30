// 天気 (the user's call, 2026-12-07: 「天気ページの設定の「毎晩決めた時刻に、あしたの天気をお知らせします。「変わる日だけ」は、
// 雨や雪の日、最高気温がきょうより4°以上ちがう日、朝が3°以下に冷えこむ日、30°以上の日です。」の文言を削除して」, the words
// alone): under the weather page, あしたの天気のお知らせ off (お知らせ, 時刻, 変わる日だけ) with nothing under it, the next heading
// (雨のお知らせ) 24px under its card, as after the cards there; the words nowhere (on the page, shown or hidden), on or off.
// Kept, as before (天気 その4 ④): on, 「毎晩 21:00 に、あしたの天気をお知らせします。」 under it, and あしたの天気：… at 21:00
// every evening in これから届く天気のお知らせ; 時刻 20:30: at 20:30; 変わる日だけ: 「…（変わる日だけ）。」, only the evenings
// before the days that change (not tonight's: tomorrow as today); off again: none, nothing under it. 320 wide: the same, no
// sideways scroll. On weather7's forecast; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("../weather7/data");
const { sent } = require("../weather7/sent");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
const GONE = ["毎晩決めた時刻に、あしたの天気をお知らせします", "「変わる日だけ」は、雨や雪の日", "最高気温がきょうより4°以上ちがう日", "朝が3°以下に冷えこむ日", "30°以上の日です"];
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
// under the page: あしたの天気のお知らせ's heading and card (the rows' names), its note (hidden or not, its words), the next
// heading and how far under the card; the words anywhere (the page as shown, and the sheet's words, those hidden too); sideways
// scroll
async function look(p) {
  return p.evaluate((GONE) => {
    const box = document.getElementById("wx4EveBox"), form = document.getElementById("wx4EveOn")?.closest("form"), note = document.getElementById("wx4EveNote");
    const sh = document.getElementById("daySheet"), more = document.getElementById("wxMoreBox");
    const heads = more ? [...more.querySelectorAll("h3.group-head")] : [], i = heads.findIndex((h) => h.textContent === "あしたの天気のお知らせ"), next = i >= 0 ? heads[i + 1] || null : null;
    const said = document.body.innerText + "\n" + (sh?.textContent || "") + "\n" + (more?.textContent || "");
    return { head: box?.firstElementChild?.textContent ?? null, row: form ? form.textContent.replace(/\s+/g, "") : null, hidden: note ? note.hidden : null, shown: !!note && note.getClientRects().length > 0,
      note: note ? note.textContent.replace(/\s+/g, "") : null, next: next ? next.textContent : null, gap: next && form ? Math.round(next.getBoundingClientRect().top - form.getBoundingClientRect().bottom) : null,
      words: GONE.filter((w) => said.includes(w)), side: Math.max(document.documentElement.scrollWidth - innerWidth, sh ? sh.scrollWidth - sh.clientWidth : 0) };
  }, GONE);
}
// off: お知らせ・時刻・変わる日だけ, nothing under them (the note hidden and empty), 雨のお知らせ 24px under the card
const bare = (s) => !!s && s.head === "あしたの天気のお知らせ" && s.row === "お知らせ時刻変わる日だけ" && s.hidden === true && !s.shown && s.note === "" && s.next === "雨のお知らせ" && s.gap >= 22 && s.gap <= 26 && !s.words.length;
// the notifications to come, as sent to the notification server (the list これから届く天気のお知らせ taken out at the user's call,
// 2026-12-19): the evening's (あしたの天気：…), each one's time and words; as kept
const told = async (p) => { const s = await sent(p); return { list: s.list.filter((x) => x.includes("あしたの天気：")),
  ...(await p.evaluate((P) => ({ kept: JSON.parse(localStorage.getItem(P + "wxEvening") || "null"), on: document.getElementById("wx4EveOn")?.checked ?? null, at: document.getElementById("wx4EveAt")?.value ?? null,
  change: document.getElementById("wx4EveChange")?.checked ?? null }), P)) }; };
(async () => {
  const b = await chromium.launch();

  // 1. 393 wide, off (as at first): あしたの天気のお知らせ (お知らせ, 時刻, 変わる日だけ), nothing under its card: 雨のお知らせ next,
  // 24px under it; the words nowhere; none of the evening's to come
  const p = await open(b);
  await p.locator("#wx4EveOn").scrollIntoViewIfNeeded();
  let s = await look(p);
  ok(bare(s), "1. off: あしたの天気のお知らせ: お知らせ・時刻・変わる日だけ, nothing under them (no 「毎晩決めた時刻に、…」「「変わる日だけ」は、…30°以上の日です。」); 雨のお知らせ 24px under", s);
  ok(!!s && s.side <= 0, "1. no sideways scroll", s && s.side);
  let x = await told(p);
  ok(x.on === false && !x.list.length, "1. off: none of the evening's to come", x);

  // 2. on: 「毎晩 21:00 に、あしたの天気をお知らせします。」 under it (the words still nowhere); あしたの天気：… at 21:00 every
  // evening, tonight's among them
  await p.click("#wx4EveOn"); await wait(p, 600);
  s = await look(p);
  x = await told(p);
  const every = x.list.length;
  ok(!!s && s.hidden === false && s.shown && s.note.startsWith("毎晩21:00に、あしたの天気をお知らせします。") && !s.words.length, "2. on: 「毎晩 21:00 に、あしたの天気をお知らせします。」 under it, as before; the words nowhere", s);
  ok(x.on === true && x.kept && x.kept.on === true && every >= 5 && x.list.every((a) => / 21:00 あしたの天気：/.test(a)) && x.list.some((a) => a.startsWith("きょう 21:00 あしたの天気：")), "2. on: あしたの天気 at 21:00 every evening, tonight's among them", x);

  // 3. 時刻 20:30: 「毎晩 20:30 に、…」, at 20:30
  await p.fill("#wx4EveAt", "20:30"); await wait(p, 600);
  s = await look(p);
  x = await told(p);
  ok(!!s && s.note.startsWith("毎晩20:30に、あしたの天気をお知らせします。") && x.kept && x.kept.at === "20:30" && x.list.length === every && x.list.every((a) => / 20:30 あしたの天気：/.test(a)), "3. 時刻 20:30: 「毎晩 20:30 に、…」, every evening at 20:30", { note: s && s.note, x });

  // 4. 変わる日だけ: 「…（変わる日だけ）。」; only the evenings before the days that change: tonight's not (tomorrow as today)
  await p.click("#wx4EveChange"); await wait(p, 600);
  s = await look(p);
  x = await told(p);
  ok(!!s && s.note.startsWith("毎晩20:30に、あしたの天気をお知らせします（変わる日だけ）。") && !s.words.length && x.change === true && x.kept && x.kept.change === true
    && x.list.length > 0 && x.list.length < every && !x.list.some((a) => a.startsWith("きょう ")), "4. 変わる日だけ: 「…（変わる日だけ）。」, fewer evenings, tonight's not", { note: s && s.note, x, every });

  // 5. off again: none to come; nothing under the card, the words nowhere
  await p.click("#wx4EveOn"); await wait(p, 600);
  s = await look(p);
  x = await told(p);
  ok(bare(s) && x.on === false && x.kept && x.kept.on === false && !x.list.length, "5. off again: none of the evening's, nothing under the card, the words nowhere", { s, x });

  // 6. 320 wide: the same, no sideways scroll
  const t = await open(b, { viewport: { width: 320, height: 700 } });
  await t.locator("#wx4EveOn").scrollIntoViewIfNeeded();
  s = await look(t);
  ok(bare(s) && s.side <= 0, "6. 320 wide: あしたの天気のお知らせ with nothing under it, 雨のお知らせ 24px under; no sideways scroll", s);

  // 7. no errors; the real notification server never asked
  const pages = [p, t];
  ok(pages.every((y) => !y.errs.length && !y.real.length), "7. no page errors, the real notification server never asked", pages.map((y) => ({ errs: y.errs, real: y.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
