// 天気 (the user's call, 2026-12-07: 「天気ページの設定の「日の出・日の入りと、季節のお知らせ／日の出／日の入り／いつ／週の天気／
// 季節の変わり目／週の天気は、日曜の20時に、…季節ごとに1回だけお知らせします。」機能を削除して」): 日の出・日の入りと、季節の
// お知らせ under the page (its heading, 日の出・日の入り・いつ・週の天気・季節の変わり目, its words) gone with what they did
// (天気 その14 ② sunrise and sunset told, ⑥ the week on Sunday at 20:00, ⑨ the turn of the season, once). On a device that
// had them all on (wxSunAlert, wxWeekAlert, wxSeasonAlert: kept as they were, nothing more written): none of their
// notifications made, listed among those to come, sent to the notification server (the test's own) or handed to the
// account's other devices; not in the list of the weather's notifications. Kept: the day card's 日の出・日の入り and their
// bearing, ページの出し方 (空の色 in it) at the page's foot, 行く方角, the other notifications (朝の天気 sent). 320 wide:
// the same, no sideways scroll. On weather7's forecast, the page as it is; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("../weather7/data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
const SUN = { rise: true, set: true, before: 30 }; // (as 日の出・日の入り kept them: both on, 30分前)
const GONE_IDS = ["wx14Box", "wx14RiseOn", "wx14SetOn", "wx14SunBefore", "wx14WeekOn", "wx14SeasonOn"];
const GONE_WORDS = /日の出・日の入りと、季節のお知らせ|週の天気は、日曜の20時に|衣替えや暖房・冷房を始める時期になったとき|季節ごとに1回だけお知らせします/;
const GONE_TAG = /^wx-(sun|week|season):/, GONE_TITLE = /(まもなく|あと(10分|30分|1時間)で)日の(出|入り)|来週の天気|そろそろ(冬|夏)物を出す時期です|(暖房|冷房)を使いはじめる時期です/;
const gone = (l) => l.filter((a) => GONE_TAG.test(a.tag || "") || GONE_TITLE.test(a.title || ""));
const HEADS = ["朝の天気のお知らせ", "あしたの天気のお知らせ", "雨のお知らせ", "外の予定のお知らせ", "見守りの場所のお知らせ", "おやすみ時間", "行きと帰りの天気", "場所", "表示する項目", "ページの出し方"];
const NOTES = ["朝の天気", "あしたの天気（夜）", "雨の降り出す前", "雨がやむとき", "外の予定と雨", "出かける前に傘", "帰りが雨なら", "傘の忘れもの", "見守りの場所"]; // (水分補給, 荒れた天気, 雪, 休みの前の晩, 空気: taken out with ほかのお知らせ, 2026-12-22)
// the 16 days: 14〜18° / 5〜8°
const long = () => { const time = Array.from({ length: 16 }, (_, i) => new Date(Date.UTC(2026, 10, 16 + i)).toISOString().slice(0, 10)); return { daily: { time, weather_code: time.map(() => 1), temperature_2m_max: time.map((d, i) => 14 + (i % 5)), temperature_2m_min: time.map((d, i) => 5 + (i % 4)), precipitation_probability_max: time.map(() => 10) } }; };
async function open(b, o = {}) {
  const p = await phone(b, new Date(`${D.DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  // the notification server: the test's own (what is sent to it kept); the real one never reached
  p.put = []; p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} });
  await p.context().route("https://push.example.test/**", (r) => { const q = r.request(); if (q.method() === "PUT") p.put.push({ path: new URL(q.url()).pathname, body: q.postData() }); return r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await p.route("https://api.open-meteo.com/**", (r) => {
    const u = r.request().url();
    return r.fulfill(json(u.includes("latitude=43.06,38.27") ? [] : u.includes("latitude=35.68,34.69") ? D.places() : u.includes("latitude=34.69") || u.includes("latitude=35.01") ? D.osaka() : u.includes("past_days=31") ? D.month() : u.includes("forecast_days=16") ? long() : u.includes("models=") ? { daily: { time: [] } } : D.forecast()));
  });
  await p.route("https://archive-api.open-meteo.com/**", (r) => r.fulfill(json(D.archive(r.request().url()))));
  await p.route("https://air-quality-api.open-meteo.com/**", (r) => r.fulfill(json({ hourly: { time: [], pm2_5: [], dust: [] } })));
  await p.route("https://mreversegeocoder.gsi.go.jp/**", (r) => r.fulfill(json({ results: { muniCd: "13101" } })));
  // the three on before, on this device; the morning's notification on
  await seed(p, D.all({ wxSunAlert: SUN, wxWeekAlert: 1, wxSeasonAlert: 1, wxMorning: { on: true, at: "07:00" } }), "tsumi"); await wait(p, 1200); // (天気's tile on つみかさね's page since the user's call, 2026-12-09)
  await p.click('.tile[data-tile="weather"]'); await wait(p, 2200);
  return p;
}
// under the page: what is left of it, its headings, the words (as shown, and hidden), what it ends with; the day card;
// 空の色 and 行く方角; sideways scroll
async function look(p) {
  return p.evaluate(({ GONE_IDS, words }) => {
    const box = document.getElementById("wxMoreBox"), sh = document.getElementById("daySheet"), card = document.querySelector(".wx-daycard"), said = sh.innerText + "\n" + sh.textContent;
    return { there: GONE_IDS.filter((id) => document.getElementById(id)), heads: box ? [...box.querySelectorAll("h3.group-head")].map((h) => h.textContent) : null,
      words: (said.match(new RegExp(words)) || [null])[0], last: box?.lastElementChild?.id ?? null, card: card ? card.innerText.replace(/\s+/g, " ") : "",
      sky: document.getElementById("wx14SkyOn")?.checked ?? null, way: document.getElementById("wx14Way")?.options.length ?? null,
      side: Math.max(sh.scrollWidth - sh.clientWidth, document.documentElement.scrollWidth - innerWidth) };
  }, { GONE_IDS, words: GONE_WORDS.source });
}
const bare = (s) => !!s && !s.there.length && J(s.heads) === J(HEADS) && !s.words && s.last === "wx10Box";
const kept = (s) => !!s && /日の出 6:18/.test(s.card) && /日の入り 16:34/.test(s.card) && /日の出・入りの方角 東南東 \/ 西南西/.test(s.card) && s.sky === true && s.way === 9;
(async () => {
  const b = await chromium.launch();

  // 1. 393 wide: under the page, no 日の出・日の入りと、季節のお知らせ (no heading, switches, いつ, words); the page ends with
  // ページの出し方, as before less it
  const p = await open(b);
  let s = await look(p);
  ok(bare(s), "1. under the page: no 日の出・日の入りと、季節のお知らせ (heading, 日の出・日の入り・いつ・週の天気・季節の変わり目, words); ends with ページの出し方", s && { there: s.there, heads: s.heads, words: s.words, last: s.last });
  ok(!!s && s.side <= 0, "1. no sideways scroll", s && s.side);

  // 2. kept: the day card's 日の出 6:18, 日の入り 16:34 and their bearing; 空の色 (on), 行く方角
  ok(kept(s), "2. kept: the day card's 日の出・日の入り and 日の出・入りの方角; 空の色, 行く方角", s && { card: s.card.slice(0, 400), sky: s.sky, way: s.way });

  // 3. the list of the weather's notifications: 9 rows (夕焼け・星空 taken out at the user's call, 2026-12-19; five more with
  // ほかのお知らせ, 2026-12-22), none of
  // 日の出・日の入り・週の天気・季節の変わり目; 朝の天気 on
  await p.locator("#wx14Notes summary").scrollIntoViewIfNeeded();
  await p.click("#wx14Notes summary"); await wait(p, 200);
  const list = await p.evaluate(() => ({ names: [...document.querySelectorAll("#wx14NoteList .wx14-nl")].map((x) => x.textContent), on: [...document.querySelectorAll("#wx14NoteList li.on .wx14-nl")].map((x) => x.textContent), sum: document.getElementById("wx14NotesSum")?.textContent }));
  ok(J(list.names) === J(NOTES) && J(list.on) === J(["朝の天気"]) && list.sum === "天気のお知らせの一覧（オン 1個）", "3. the list: 9 rows, no 日の出・日の入り・週の天気・季節の変わり目; 朝の天気 on", list);

  // 4. これから届く天気のお知らせ: the list itself taken out at the user's call (「113,114,115をお願い」, 2026-12-19,
  // tools/REMOVED.md); none of theirs among those to come (5: what is sent)
  ok(!(await p.$("#wx6Next")) && !(await p.$("#wx6NextList")), "4. これから届く天気のお知らせ: no list (taken out)");

  // 5. sent to the notification server (this device's notifications on) and handed to the other devices: none of theirs
  await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await p.locator("#wx9OutOn").scrollIntoViewIfNeeded();
  await p.click("#wx9OutOn"); await wait(p, 300); await p.click("#wx9OutOn"); // (外の予定 on and off again: the notifications go; 夕焼け・星空's switch, then 水分補給's, pressed for it till they were taken out, 2026-12-19 and 2026-12-22)
  await wait(p, 3500);
  const last = p.put.filter((x) => x.path === "/d/dev1").pop(), sent = last ? JSON.parse(last.body).alarms || [] : null;
  ok(!!sent && sent.some((a) => (a.tag || "").startsWith("wx-morning:")) && !gone(sent).length, "5. sent to the notification server: 朝の天気 and the rest, none of theirs", sent ? gone(sent) : p.put.map((x) => x.path));
  const handed = await p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "wxAlarms:dev1") || {}).list || null, P);
  ok(!!handed && handed.length > 0 && !gone(handed).length, "5. handed to the account's other devices: none of theirs", handed ? gone(handed) : null);

  // 6. what the device kept: as it was; nothing more written (those of the season told)
  const ls = await p.evaluate((P) => ["wxSunAlert", "wxWeekAlert", "wxSeasonAlert", "wxSeasonSent"].map((k) => localStorage.getItem(P + k)), P);
  ok(J(ls) === J([J(SUN), "1", "1", null]), "6. wxSunAlert, wxWeekAlert, wxSeasonAlert kept as they were; wxSeasonSent not written", ls);

  // 7. 320 wide: the same, no sideways scroll
  const r = await open(b, { viewport: { width: 320, height: 700 } });
  s = await look(r);
  ok(bare(s) && kept(s) && s.side <= 0, "7. 320 wide: none of it under the page; the day card, 空の色, 行く方角 kept; no sideways scroll", s && { there: s.there, words: s.words, last: s.last, side: s.side });

  // 8. no errors; the real notification server never asked
  const all = [p, r];
  ok(all.every((x) => !x.errs.length && !x.real.length), "8. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
