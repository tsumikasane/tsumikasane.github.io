// 天気 (the user's call, 2026-12-07: 「天気ページの設定の「この時間帯にあたる天気のお知らせは、届きません（ほかのページの
// お知らせは、そのままです）。」の文言を削除して」, the words alone): under the weather page, おやすみ時間 (夜は鳴らさない,
// この時刻から, この時刻まで) with nothing under it, the next heading (行きと帰りの天気) 24px under its card, as after the
// cards there; the words nowhere (on the page, shown or hidden). Kept, as before (天気 その10 ⑩): 夜は鳴らさない on, 22:00
// to 6:00: the weather's own in those hours not to come (外の予定's at 20:00 not sent to the notification server; これから届く天気のお知らせ, where it was listed, taken out 2026-12-19); turned
// off, they come; この時刻まで 19:30: those at 20:00 come again; the calendar's own (a plan at 20:30, told then) still to
// come, sent to the notification server (これから届く予定のお知らせ, where it was listed, taken out 2026-12-10). 320 wide: the same, no sideways scroll. On weather7's forecast; no errors; the real
// notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("../weather7/data");
const { withOuts } = require("../weather7/outs");
const { sent } = require("../weather7/sent");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
// what this device sends the notification server (the test's own) with its notifications on: its alarms (listed in the
// gear's これから届く予定のお知らせ till that was taken out at the user's call, 2026-12-10, calnoupcoming); its
// notifications put on for it and off again after
const upload = async (p) => {
  const n = p.put.length;
  await p.evaluate((P) => { localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })); document.dispatchEvent(new Event("visibilitychange")); }, P);
  for (let i = 0; i < 50 && !p.put.slice(n).some((x) => x.path === "/d/dev1"); i++) await p.waitForTimeout(200);
  await p.waitForTimeout(300); await p.evaluate((P) => localStorage.removeItem(P + "push"), P);
  const last = p.put.slice(n).filter((x) => x.path === "/d/dev1").pop();
  return last ? JSON.parse(last.body).alarms || [] : null;
};
const said = (xs) => (xs || []).map((a) => `${a.title} ${a.body || ""}`).join(" / ");
const wait = (p, ms) => p.waitForTimeout(ms);
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
const GONE = ["この時間帯にあたる天気のお知らせは", "届きません（ほかのページのお知らせは", "ほかのページのお知らせは、そのままです"];
// 外の予定's (11/18 at 20:00; the morning's at 5:30 till 朝の天気のお知らせ was taken out, 2027-01-02), 夜は鳴らさない 19:00 to
// 21:00; a plan on 11/17 at 20:30, told then
const MORE = withOuts({ wxNightQuiet: { on: true, from: "19:00", to: "21:00" } },
  [{ id: "eq", date: "2026-11-17", time: "20:30", title: "夜の打ち合わせ", alarms: [0], createdAt: Date.parse("2026-11-10T09:00:00+09:00") }]);
// the 16 days: 14〜18° / 5〜8°
const long = () => { const time = Array.from({ length: 16 }, (_, i) => new Date(Date.UTC(2026, 10, 16 + i)).toISOString().slice(0, 10)); return { daily: { time, weather_code: time.map(() => 1), temperature_2m_max: time.map((d, i) => 14 + (i % 5)), temperature_2m_min: time.map((d, i) => 5 + (i % 4)), precipitation_probability_max: time.map(() => 10) } }; };
async function open(b, o = {}, hash = "tsumi") { // (天気's tile on つみかさね's page since the user's call, 2026-12-09)
  const p = await phone(b, new Date(`${D.DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  p.put = []; await p.context().route("https://push.example.test/**", (r) => { const q = r.request(); if (q.method() === "PUT") p.put.push({ path: new URL(q.url()).pathname, body: q.postData() }); return r.fulfill({ status: 404, contentType: "application/json", body: "{}" }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await p.route("https://api.open-meteo.com/**", (r) => {
    const u = r.request().url();
    return r.fulfill(json(u.includes("latitude=43.06,38.27") ? [] : u.includes("latitude=35.68,34.69") ? D.places() : u.includes("latitude=34.69") || u.includes("latitude=35.01") ? D.osaka() : u.includes("past_days=31") ? D.month() : u.includes("forecast_days=16") ? long() : u.includes("models=") ? { daily: { time: [] } } : D.forecast()));
  });
  await p.route("https://archive-api.open-meteo.com/**", (r) => r.fulfill(json(D.archive(r.request().url()))));
  await p.route("https://air-quality-api.open-meteo.com/**", (r) => r.fulfill(json({ hourly: { time: [], pm2_5: [], dust: [] } })));
  await p.route("https://mreversegeocoder.gsi.go.jp/**", (r) => r.fulfill(json({ results: { muniCd: "13101" } })));
  await seed(p, D.all(MORE), hash); await wait(p, 1200);
  if (hash === "tsumi") { await p.click('.tile[data-tile="weather"]'); await wait(p, 2200); }
  return p;
}
// under the page: おやすみ時間's heading and card, what is under the card in its box, the next heading and how far under the
// card; the words anywhere (the page as shown, and the sheet's words, those hidden too); sideways scroll
async function look(p) {
  return p.evaluate((GONE) => {
    const box = document.getElementById("wx10CalmBox"), form = document.getElementById("wx10CalmOn")?.closest("form"), sh = document.getElementById("daySheet"), more = document.getElementById("wxMoreBox");
    const heads = more ? [...more.querySelectorAll("h3.group-head")] : [], i = heads.findIndex((h) => h.textContent === "おやすみ時間"), next = i >= 0 ? heads[i + 1] || null : null;
    const said = document.body.innerText + "\n" + (sh?.textContent || "") + "\n" + (more?.textContent || "");
    return { head: box?.firstElementChild?.textContent ?? null, row: form ? form.textContent.replace(/\s+/g, "") : null, last: !!box && !!form && box.lastElementChild === form,
      notes: box ? box.querySelectorAll("p").length : null, next: next ? next.textContent : null, gap: next && form ? Math.round(next.getBoundingClientRect().top - form.getBoundingClientRect().bottom) : null,
      words: GONE.filter((w) => said.includes(w)), side: Math.max(document.documentElement.scrollWidth - innerWidth, sh ? sh.scrollWidth - sh.clientWidth : 0) };
  }, GONE);
}
const bare = (s) => !!s && s.head === "おやすみ時間" && s.row === "夜は鳴らさないこの時刻からこの時刻まで" && s.last && s.notes === 0 && s.next === "行きと帰りの天気" && s.gap >= 22 && s.gap <= 26 && !s.words.length;
// the weather's notifications to come, as sent to the notification server (the list これから届く天気のお知らせ taken out at the
// user's call, 2026-12-19): how many, each one's time and words (the first 12); 夜は鳴らさない as kept
const told = async (p) => { const s = await sent(p); return { count: s.count, list: s.list.map((a) => { const m = /^(\S+ \d+:\d+) (.*)$/.exec(a); return { t: m ? m[1] : "", n: m ? m[2] : a }; }),
  ...(await p.evaluate((P) => ({ calm: JSON.parse(localStorage.getItem(P + "wxNightQuiet") || "null"), on: document.getElementById("wx10CalmOn")?.checked ?? null }), P)) }; };
const outs = (x) => x.list.filter((a) => /^あしたの「.*」は雨の予報です$/.test(a.n) && a.t.endsWith(" 20:00"));
const night = (x, from, to) => x.list.filter((a) => { const m = /(\d+):(\d+)$/.exec(a.t), v = m ? +m[1] * 60 + +m[2] : -1; return v >= 0 && (from > to ? v >= from || v < to : v >= from && v < to); });
(async () => {
  const b = await chromium.launch();

  // 1. 393 wide: おやすみ時間 (夜は鳴らさない, この時刻から, この時刻まで), nothing under its card: 行きと帰りの天気 next, 24px under
  // it; the words nowhere
  const p = await open(b);
  await p.locator("#wx10CalmOn").scrollIntoViewIfNeeded();
  let s = await look(p);
  ok(bare(s), "1. おやすみ時間: 夜は鳴らさない・この時刻から・この時刻まで, nothing under them (no 「この時間帯にあたる天気のお知らせは、届きません（…）。」); 行きと帰りの天気 24px under", s);
  ok(!!s && s.side <= 0, "1. no sideways scroll", s && s.side);

  // 2. 夜は鳴らさない on, 19:00 to 21:00: none of the weather's own in those hours to come, 外の予定's at 20:00 among them
  let x = await told(p);
  ok(x.on === true && !outs(x).length && !night(x, 19 * 60, 21 * 60).length, "2. on (19:00〜21:00): no weather notification between 19:00 and 21:00 to come (外の予定's at 20:00 not listed)", x);

  // 3. turned off: 外の予定's at 20:00 come
  await p.click("#wx10CalmOn"); await wait(p, 500);
  x = await told(p);
  const all = outs(x).length;
  ok(x.on === false && x.calm && x.calm.on === false && all === 2, "3. 夜は鳴らさない off: 外の予定's at 20:00 to come", x);

  // 4. on again: gone again; この時刻まで 19:30: those at 20:00 come again, kept so
  await p.click("#wx10CalmOn"); await wait(p, 500);
  x = await told(p);
  ok(x.on === true && !outs(x).length, "4. on again: 外の予定's at 20:00 not to come", x);
  await p.fill("#wx10CalmTo", "19:30"); await wait(p, 500);
  x = await told(p);
  ok(outs(x).length === all && !night(x, 19 * 60, 19 * 60 + 30).length && x.calm && x.calm.on === true && x.calm.from === "19:00" && x.calm.to === "19:30", "4. この時刻まで 19:30: 外の予定's at 20:00 come again, none between 19:00 and 19:30", x);
  s = await look(p);
  ok(bare(s), "4. after: おやすみ時間 with nothing under it, the words nowhere", s);

  // 5. the calendar's own still to come with 夜は鳴らさない on (19:00 to 21:00): the plan on 11/17, told at 20:30
  const c = await open(b, {}, "calendar");
  await c.click("#calSettings"); await wait(c, 800);
  const xs = await upload(c), up = await c.evaluate((P) => ({ calm: JSON.parse(localStorage.getItem(P + "wxNightQuiet") || "null") }), P);
  ok(up.calm && up.calm.on === true && !!xs && xs.some((a) => a.title === "夜の打ち合わせ" && a.at === Date.parse("2026-11-17T20:30:00+09:00")), "5. the calendar's own as before: 夜の打ち合わせ at 20:30 sent to the notification server (これから届く予定のお知らせ, where it was listed, taken out 2026-12-10)", { calm: up.calm, sent: said(xs).slice(0, 300) });

  // 6. 320 wide: the same, no sideways scroll
  const t = await open(b, { viewport: { width: 320, height: 700 } });
  await t.locator("#wx10CalmOn").scrollIntoViewIfNeeded();
  s = await look(t);
  ok(bare(s) && s.side <= 0, "6. 320 wide: おやすみ時間 with nothing under it, 行きと帰りの天気 24px under; no sideways scroll", s);

  // 7. no errors; the real notification server never asked
  const pages = [p, c, t];
  ok(pages.every((y) => !y.errs.length && !y.real.length), "7. no page errors, the real notification server never asked", pages.map((y) => ({ errs: y.errs, real: y.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
