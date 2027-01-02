// 天気's 設定 (the gear's sheet) without 朝の天気のお知らせ, あしたの天気のお知らせ and 雨のお知らせ (the user's calls, 2027-01-02,
// tools/REMOVED.md): run(the headings to look for, the devices). A device that had them all on: their headings, rows and
// switches nowhere, none of theirs sent to the notification server (the test's own) nor in the 一覧; what was set kept.
// 外の予定のお知らせ first now, under the 一覧, the rest in their order, every heading clear of its card; 外の予定's own sent
// as before. On weather7's forecast
const { chromium } = require("playwright");
const { P, phone, seed } = require("../r17/lib");
const D = require("../weather7/data");
const { sent } = require("../weather7/sent");
const { withOuts, TAGS } = require("../weather7/outs");
const ROWS = { "朝の天気のお知らせ": ["雨の日だけ", "土日・祝日は別", "土日・祝日", "その日の注意も"], "あしたの天気のお知らせ": ["変わる日だけ"], "雨のお知らせ": ["降り出す前", "いつ", "やむとき"] };
const TAG = { "朝の天気のお知らせ": "wx-morning:", "あしたの天気のお知らせ": "wx-evening:", "雨のお知らせ": "wx-rain" };
const IN_LIST = { "朝の天気のお知らせ": ["朝の天気"], "あしたの天気のお知らせ": ["あしたの天気（夜）"], "雨のお知らせ": ["雨の降り出す前", "雨がやむとき"] };
const ON = { wxMorning: { on: true, at: "07:00", rainOnly: false, weAt: "09:00", extra: true }, wxEvening: { on: true, at: "21:00", change: false }, wxRainAlert: { on: true, before: 60, end: true } };
const HEADS = ["外の予定のお知らせ", "見守りの場所のお知らせ", "おやすみ時間", "行きと帰りの天気", "場所", "表示する項目", "ページの出し方"];
const J = JSON.stringify, wait = (p, ms) => p.waitForTimeout(ms);
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + J(x).slice(0, 700) : "")); if (!c) fails++; };
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: J(body) });
async function open(b, o) {
  const p = await phone(b, new Date(`${D.DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.setDefaultTimeout(8000); p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await p.route("https://api.open-meteo.com/**", (r) => { const u = r.request().url(); return r.fulfill(json(u.includes("latitude=43.06,38.27") ? [] : u.includes("latitude=35.68,34.69") ? D.places() : u.includes("latitude=34.69") || u.includes("latitude=35.01") ? D.osaka() : u.includes("past_days=31") ? D.month() : u.includes("forecast_days=16") || u.includes("models=") ? { daily: { time: [] } } : D.forecast())); });
  await p.route("https://archive-api.open-meteo.com/**", (r) => r.fulfill(json(D.archive(r.request().url()))));
  await p.route("https://air-quality-api.open-meteo.com/**", (r) => r.fulfill(json({ hourly: { time: [], pm2_5: [], dust: [] } })));
  await p.route("https://mreversegeocoder.gsi.go.jp/**", (r) => r.fulfill(json({ results: { muniCd: "13101" } })));
  await seed(p, D.all(withOuts(ON)), "tsumi"); await wait(p, 1200);
  await p.click('.tile[data-tile="weather"]'); await wait(p, 2200);
  return p;
}
const look = (p) => p.evaluate(() => {
  const box = document.getElementById("wxMoreBox"), sh = document.getElementById("daySheet"), seen = (e) => e.getClientRects().length > 0 && e.getBoundingClientRect().height > 0;
  const hs = [...box.querySelectorAll("h3.group-head")].filter(seen), all = [...box.querySelectorAll("*")].filter((e) => seen(e) && !e.contains(hs[0]));
  // (over each heading: the nearest foot of a card, list or row of words above it)
  const over = hs.map((h) => { const t = h.getBoundingClientRect().top, f = all.filter((e) => /^(FORM|UL|DETAILS|P)$/.test(e.tagName)).map((e) => e.getBoundingClientRect().bottom).filter((y) => y <= t + 1); return f.length ? Math.round(t - Math.max(...f)) : null; });
  const under = hs.map((h) => { const r = h.getBoundingClientRect(); let n = h.nextElementSibling; while (n && !seen(n)) n = n.nextElementSibling; return n ? Math.round(n.getBoundingClientRect().top - r.bottom) : null; });
  return { heads: hs.map((h) => h.textContent.trim()), labels: [...box.querySelectorAll(".flabel")].map((x) => x.textContent.trim()), over, under, sum: document.getElementById("wx14NotesSum")?.textContent, rows: [...document.querySelectorAll("#wx14NoteList .wx14-nl")].map((x) => x.textContent),
    ids: ["wxMornOn", "wxMornAt", "wxMornRain", "wxMornNote", "wx8WeOn", "wx8WeAt", "wx9MornExtra", "wx4EveOn", "wx4EveAt", "wx4EveChange", "wx4EveBox", "wx3RainOn", "wx3RainBefore", "wx4RainEnd", "wx3RainBox"].filter((id) => document.getElementById(id)),
    side: Math.max(document.documentElement.scrollWidth - innerWidth, sh.scrollWidth - sh.clientWidth) };
});
async function one(b, which, tag, o) {
  const p = await open(b, o);
  const s = await look(p), rows = which.flatMap((w) => ROWS[w]), list = which.flatMap((w) => IN_LIST[w]);
  ok(!which.some((w) => s.heads.includes(w)) && !rows.some((r) => s.labels.includes(r)) && !s.ids.length, `${tag} 1. ${which.join("・")}: no heading, no row, no switch`, { heads: s.heads, labels: s.labels, ids: s.ids });
  ok(J(s.heads) === J(HEADS) && s.over.every((g) => g === null || g >= 20) && s.under.every((g) => g === 8) && s.side <= 0, `${tag} 2. 外の予定のお知らせ first, the rest in their order, each heading clear of its card; no sideways scroll`, s);
  ok(!list.some((r) => s.rows.includes(r)) && s.rows.length === 5 && s.sum === "天気のお知らせの一覧（オン 1個）", `${tag} 3. 一覧: none of theirs, 外の予定と雨 on`, [s.sum, s.rows]);
  if (process.env.SHOT) { await p.locator("#wx14Notes").evaluate((e) => e.scrollIntoView({ block: "start" })); await wait(p, 300); await p.screenshot({ path: `${process.env.SHOT}-${tag.slice(0, 3)}.png` }); }
  const a = await sent(p);
  ok(J(a.tags.filter((t) => t.startsWith("wx-outplan:"))) === J(TAGS) && !a.tags.some((t) => which.some((w) => t.startsWith(TAG[w]))), `${tag} 4. sent: 外の予定's as before, none of theirs though on before`, a.tags);
  const kept = await p.evaluate((P) => ["wxMorning", "wxEvening", "wxRainAlert"].map((k) => JSON.parse(localStorage.getItem(P + k) || "null")), P);
  ok(J(kept) === J([ON.wxMorning, ON.wxEvening, ON.wxRainAlert]), `${tag} 5. what was set, kept on the device`, kept);
  await p.click("#wx9OutOn"); await wait(p, 400);
  ok((await look(p)).sum === "天気のお知らせの一覧（オン 0個）", `${tag} 6. 外の予定's switch: off as before`);
  ok(!p.errs.length && !p.real.length, `${tag} no errors, the real server never asked`, [p.errs, p.real]);
  await p.context().close();
}
async function run(which, devices) {
  const b = await chromium.launch();
  await Promise.all(devices.map(([t, o]) => one(b, which, t, o).catch((e) => ok(false, `${t} stopped: ` + e.message.split("\n")[0]))));
  await b.close();
  console.log(fails ? "FAIL " + fails : "ALL OK");
  process.exit(fails ? 1 : 0);
}
module.exports = { run };
