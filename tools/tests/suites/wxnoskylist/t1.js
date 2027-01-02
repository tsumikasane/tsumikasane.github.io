// 天気 (the user's call, 2026-12-19: 「113,114,115をお願い」): three things taken out of the weather page (tools/REMOVED.md).
// ① 夕焼け・星空 (ほかのお知らせ's switch, its row in 天気のお知らせの一覧, the notifications themselves): nowhere; on a device
// that had it on (wxSkyAlert, kept as it was), no sunset's or meteor shower's notification sent to the notification server
// (the test's own). Kept: 水分補給, 荒れた天気, 雪, 休みの前の晩, 空気's switches; the list's 14 rows. ② これから届く天気の
// お知らせ（○件） (the list, its 止める, 止めたお知らせ（○件）を、もとにもどす): nowhere; the notifications themselves still
// sent (外の予定), and one stopped before (wxMuted) still stopped. ③ the 目次 at the top of the page (1時間ごと・雨・…・
// お知らせ・場所): gone, かんたん表示 alone left there (pressed: ぜんぶ表示, and back); the sections themselves kept. The same
// after a reload; 320 wide and dark: the same, no sideways scroll. On weather7's forecast; no errors; the real notification
// server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("../weather7/data");
const { withOuts, TAGS } = require("../weather7/outs");
const { sent } = require("../weather7/sent");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
const GONE = ["夕焼け・星空", "これから届く天気のお知らせ", "止めたお知らせ", "もとにもどす"];
const SKY = /夕焼け|流星群|星空/;
// (水分補給, 荒れた天気, 雪, 休みの前の晩 and 空気 next to it till they were taken out with ほかのお知らせ, the user's call, 2026-12-22)
const KEPT = ["wx9OutOn", "wx9UmbOn", "wx12WatchOn", "wx10BackOn", "wx11UmbOn"];
// 夕焼け・星空 on from before; 外の予定's two at 20:00 on 11/18 (朝の天気's till it was taken out, 2027-01-02); the BBQ's stopped
// from the list before (till 11/19)
const MORE = withOuts({ wxSkyAlert: 1, wxMuted: { [TAGS[0]]: Date.parse("2026-11-19T00:00:00+09:00") } });
// the 16 days: 14〜18° / 5〜8°
const long = () => { const time = Array.from({ length: 16 }, (_, i) => new Date(Date.UTC(2026, 10, 16 + i)).toISOString().slice(0, 10)); return { daily: { time, weather_code: time.map(() => 1), temperature_2m_max: time.map((d, i) => 14 + (i % 5)), temperature_2m_min: time.map((d, i) => 5 + (i % 4)), precipitation_probability_max: time.map(() => 10) } }; };
async function open(b, o = {}) {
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
  await seed(p, D.all(MORE), "tsumi"); await wait(p, 1200); // (天気's tile on つみかさね's page since the user's call, 2026-12-09)
  await p.click('.tile[data-tile="weather"]'); await wait(p, 2200);
  return p;
}
// the page: the words anywhere (as shown, and hidden), the other notifications' switches, the list's rows, the 目次's buttons,
// the sections' headings, 止める's buttons; sideways scroll
async function look(p) {
  return p.evaluate(({ GONE, KEPT }) => {
    const sh = document.getElementById("daySheet"), more = document.getElementById("wxMoreBox"), said = document.body.innerText + "\n" + (sh?.textContent || "") + "\n" + (more?.textContent || "");
    const jump = document.getElementById("wx7Jump"), btn = jump ? [...jump.querySelectorAll("button")] : [];
    return { words: GONE.filter((w) => said.includes(w)), sky: !!document.getElementById("wx10SkyOn"), kept: KEPT.filter((id) => document.getElementById(id)),
      rows: [...document.querySelectorAll("#wx14NoteList .wx14-nl")].map((x) => x.textContent), next: ["wx6Next", "wx6NextSum", "wx6NextList", "wx12Unmute"].filter((id) => document.getElementById(id)),
      stops: [...document.querySelectorAll("#daySheet button, #wxMoreBox button")].filter((x) => /止める$|もとにもどす/.test(x.textContent + "|" + (x.getAttribute("aria-label") || ""))).length,
      jump: btn.map((x) => x.dataset.key + ":" + x.textContent), shown: !!jump && jump.getBoundingClientRect().height > 0,
      heads: [...document.querySelectorAll("#calPanelBody h3.group-head")].filter((h) => /^wx7-/.test(h.id)).map((h) => h.id.slice(4)),
      side: Math.max((sh ? sh.scrollWidth - sh.clientWidth : 0), document.documentElement.scrollWidth - innerWidth) };
  }, { GONE, KEPT });
}
const bare = (s) => !!s && !s.words.length && !s.sky && J(s.kept) === J(KEPT) && !s.next.length && !s.stops && J(s.jump) === J(["simple:かんたん表示"]) && s.shown && s.heads.includes("week") && s.heads.length >= 4;
const stored = (p) => p.evaluate((P) => [localStorage.getItem(P + "wxSkyAlert"), localStorage.getItem(P + "wxMuted")], P);
const openList = async (p) => {
  await p.locator("#wx14Notes summary").scrollIntoViewIfNeeded();
  if (!(await p.evaluate(() => document.getElementById("wx14Notes")?.open))) await p.click("#wx14Notes summary");
  await wait(p, 200);
};
(async () => {
  const b = await chromium.launch();

  // 1. 393 wide: 夕焼け・星空 nowhere (switch, words); the other switches kept; no list of those to come, no 止める; the
  // 目次 gone, かんたん表示 alone at the top; the sections kept
  const p = await open(b);
  let s = await look(p);
  ok(bare(s), "1. no 夕焼け・星空, no これから届く天気のお知らせ (nor 止める・もとにもどす), only かんたん表示 at the top; the other switches and the sections kept", s);
  ok(!!s && s.side <= 0, "1. no sideways scroll", s && s.side);

  // 2. 天気のお知らせの一覧: 5 rows (朝の天気 and three more taken out, 2027-01-02; 14 till ほかのお知らせ was taken out, 2026-12-22), none of 夕焼け・星空; 外の予定と雨 and 見守りの場所 there
  await openList(p);
  s = await look(p);
  ok(!!s && s.rows.length === 5 && !s.rows.some((x) => SKY.test(x)) && s.rows.includes("外の予定と雨") && s.rows.includes("見守りの場所"), "2. the list: 5 rows, no 夕焼け・星空", s && s.rows);

  // 3. sent to the notification server: 外の予定 (散歩; BBQ's, stopped before, still not), none of 夕焼け・星空's
  // (wxSkyAlert on from before, kept as it was)
  const a = await sent(p);
  ok(a.count > 0 && a.tags.includes(TAGS[1]) && !a.tags.includes(TAGS[0]) && !a.tags.some((t) => /^wx-(glow|sky):/.test(t)) && !a.list.some((x) => SKY.test(x)),
    "3. sent: 外の予定 (the one stopped before still stopped), none of 夕焼け・星空's", a);
  const st = await stored(p);
  ok(st[0] === "1" && !!st[1] && st[1].includes(TAGS[0]), "3. kept on the device: wxSkyAlert, wxMuted", st);

  // 4. かんたん表示: pressed, ぜんぶ表示 (the page in brief); again, back
  await p.evaluate(() => document.getElementById("daySheet").scrollTo(0, 0)); await wait(p, 200);
  await p.click('#wx7Jump [data-key="simple"]'); await wait(p, 500);
  s = await look(p);
  const simple = await p.evaluate((P) => localStorage.getItem(P + "wxSimple"), P);
  ok(!!s && J(s.jump) === J(["simple:ぜんぶ表示"]) && simple !== null, "4. かんたん表示 pressed: ぜんぶ表示, the page in brief", { jump: s && s.jump, simple });
  await p.click('#wx7Jump [data-key="simple"]'); await wait(p, 500);
  s = await look(p);
  ok(bare(s) && (await p.evaluate((P) => localStorage.getItem(P + "wxSimple"), P)) === null, "4. pressed again: かんたん表示, the whole page", s && s.jump);

  // 5. reloaded: the same
  await p.reload(); await wait(p, 1500);
  await p.click('.tile[data-tile="weather"]'); await wait(p, 2200);
  s = await look(p);
  ok(bare(s), "5. reloaded: the same", s);
  await openList(p);
  s = await look(p);
  ok(!!s && s.rows.length === 5 && !s.rows.some((x) => SKY.test(x)), "5. reloaded: the list's 5 rows", s && s.rows);

  // 6. 320 wide, dark: the same; no sideways scroll
  const r = await open(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  s = await look(r);
  ok(bare(s) && s.side <= 0, "6. 320 wide, dark: the same; no sideways scroll", s);

  ok(!p.errs.length && !r.errs.length, "no page errors", [...p.errs, ...r.errs]);
  ok(!p.real.length && !r.real.length, "the real notification server: never asked", [...p.real, ...r.real]);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + (e && e.stack || e)); process.exit(1); });
