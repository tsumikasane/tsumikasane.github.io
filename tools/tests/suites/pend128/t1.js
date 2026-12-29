// 128–131 (the user's call, 2026-12-19, 「128,129,130,131をお願い」):
// 128: つみあげる's gear has no 天気 (its heading, 現在地で天気を出す／現在地にしなおす, 天気の場所を消す); 天気's page's 場所 has
//      現在地にする and, with a place, 天気の場所を消す under it in the same card, which forgets the place
// 129: きょうの記録's notes for ToDo (きょうやるToDo till 2026-12-22, 目標 with them till then, the user's call) and
//      ルーティーン done: 完了 (ぜんぶ終えました, 進めました, ぜんぶできました before); 記録しました as before
// 130: タイルの見本: ToDoとお金 「ToDo・お金」 (予定とToDo before); 記録をしっかり 「ToDo・日記・勉強・ダイエット・
//      ルーティーン・お金・睡眠」
// 131: あの日から's form: 完了 (おわる before), which shuts it as before
// No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const { toTile } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const day = "2026-11-23", T = Date.parse(`${day}T08:00:00+09:00`);
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
function forecast() {
  const hours = [], prob = [];
  for (const d of ["2026-11-23", "2026-11-24"]) for (let h = 0; h < 24; h++) { hours.push(`${d}T${String(h).padStart(2, "0")}:00`); prob.push(5); }
  return { daily: { time: ["2026-11-23", "2026-11-24"], weather_code: [1, 1], temperature_2m_max: [16, 17], temperature_2m_min: [8, 9], precipitation_probability_max: [10, 10] }, hourly: { time: hours, precipitation_probability: prob } };
}
const SETS = [["simple", "シンプル", "ToDo"], ["plan", "ToDoとお金", "ToDo・お金"], ["rec", "記録をしっかり", "ToDo・日記・勉強・ダイエット・ルーティーン・お金"], ["all", "ぜんぶ", "すべてのタイルを出す"]];
const toTs = async (p) => { if (await p.evaluate(() => document.documentElement.dataset.tab !== "tsumi")) { await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 500); } };
const rows = async (p) => (await toTs(p), p.evaluate(() => [...document.querySelectorAll('[data-tile="h3recs"] .h3-checks li')].map((li) => ({ k: li.dataset.k, ok: li.classList.contains("ok"), note: li.querySelector(".h3-check-note")?.textContent || null }))));
const placeCard = (p) => p.evaluate(() => {
  const here = document.getElementById("wxHere2"), card = here?.closest("ul");
  return { rows: card ? [...card.querySelectorAll("li")].filter((li) => !li.hidden).map((li) => li.textContent.trim()) : null, forgetIn: !!card?.querySelector("#wxForget") };
});
const place = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "wxPlace") || "null"), P);
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${day}T13:00:00+09:00`), { deviceScaleFactor: 1, geolocation: { latitude: 35.68, longitude: 139.77 }, permissions: ["geolocation"] });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await p.context().route("https://api.open-meteo.com/**", (r) => r.fulfill(json(forecast())));
  await p.context().route("https://archive-api.open-meteo.com/**", (r) => r.fulfill(json({ daily: { time: [] } })));
  await p.context().route("https://air-quality-api.open-meteo.com/**", (r) => r.fulfill(json({ hourly: { time: [], pm2_5: [], dust: [] } })));
  await p.context().route("https://mreversegeocoder.gsi.go.jp/**", (r) => r.fulfill(json({ results: { muniCd: "13101" } })));

  // 128 / 130. つみあげる's gear: no 天気; タイルの見本 as now
  await seed(p, { wxPlace: { lat: 35.68, lon: 139.77, at: T } }, "home"); await wait(p, 1000);
  await p.click("#homeSettings"); await wait(p, 700);
  const gear = await p.evaluate(() => {
    const g = document.getElementById("tilesGroup");
    return { shown: !!g && !g.hidden, heads: g ? [...g.querySelectorAll("h3.group-head")].map((h) => h.textContent) : null,
      wx: ["wxHere", "wxForget", "wxForgetRow"].filter((id) => g?.querySelector("#" + id)), words: ["現在地で天気を出す", "現在地にしなおす", "天気の場所を消す"].filter((w) => (g?.textContent || "").includes(w)),
      sets: [...document.querySelectorAll("#h5Set [data-set]")].map((x) => [x.dataset.set, x.querySelector(".h5-set-name")?.firstChild?.textContent ?? "", x.querySelector("small")?.textContent ?? ""]) };
  });
  ok(gear.shown && !gear.heads.includes("天気") && !gear.wx.length && !gear.words.length, "128. the gear: no 天気 (heading, 現在地で天気を出す／現在地にしなおす, 天気の場所を消す)", gear);
  ok(JSON.stringify(gear.sets) === JSON.stringify(SETS), "130. タイルの見本: ToDoとお金 「ToDo・お金」; 記録をしっかり 「ToDo・日記・勉強・ダイエット・ルーティーン・お金」 (睡眠 till 2026-12-29)", gear.sets);
  await p.click("#sheetDone"); await wait(p, 600);

  // 128. 天気's page's 場所: 現在地にする, 天気の場所を消す under it, one card; pressed: forgotten, 現在地にする alone
  await toTile(p, "weather");
  await p.click('#tsTiles > .tile[data-tile="weather"] .tile-head'); await wait(p, 1200);
  await p.locator("#wxHere2").scrollIntoViewIfNeeded();
  let c = await placeCard(p);
  ok(JSON.stringify(c.rows) === '["現在地にする","天気の場所を消す"]' && c.forgetIn, "128. 天気's page, 場所: 現在地にする, 天気の場所を消す under it, in one card", c);
  await p.locator("#wxForget").click(); await wait(p, 600);
  c = await placeCard(p);
  const gone = await place(p);
  ok(!gone && JSON.stringify(c.rows) === '["現在地にする"]', "128. 天気の場所を消す: the place forgotten; 現在地にする alone", { gone, c });
  await p.click("#sheetDone"); await wait(p, 600);
  const tileAsk = await p.evaluate(() => !!document.querySelector('#tsTiles > .tile[data-tile="weather"] .wx-ask'));
  ok(tileAsk, "128. the tile: 天気を出す again");

  // 129. きょうの記録: ToDo (finished today), ルーティーン (all done): 完了; 日記: 記録しました; no 目標, though moved on today
  const R = (id, name) => ({ id, name, createdAt: T - 30 * 864e5 });
  await seed(p, {
    settings: [{ id: "recRemind", on: true, kinds: ["journal", "routine"], times: ["21:00"], updatedAt: 1 }],
    journal: [{ id: day, date: day, text: "例の日記", createdAt: T }],
    routines: [R("r1", "ストレッチ"), R("r2", "読書")], routineDays: [{ id: day, date: day, done: ["r1", "r2"], at: { r1: T, r2: T }, updatedAt: T }],
    todos: ["例のToDoA", "例のToDoB"].map((text, i) => ({ id: "t" + i, text, today: day, createdAt: T + i, done: true, doneAt: T + 3600e3 })),
    goals: [{ id: "g1", title: "例の目標", depth: 1, mandala: [{ t: "英語", d: true, at: T - 864e5 }, { t: "数学", d: true, at: T + 3600e3 }], createdAt: T - 30 * 864e5 }],
  }, "home"); await wait(p, 800);
  const r = await rows(p);
  const note = (k) => r.find((x) => x.k === k)?.note;
  ok(note("todo") === "完了" && note("routine") === "完了" && !r.some((x) => x.k === "goal"), "129. きょうの記録: ToDo, ルーティーン done: 完了; no 目標", r);
  ok(note("journal") === "記録しました" && !r.some((x) => ["ぜんぶ終えました", "進めました", "ぜんぶできました"].includes(x.note)), "129. 日記: 記録しました as before; no ぜんぶ終えました／進めました／ぜんぶできました", r);

  // 131. あの日から: its form's 完了 (おわる before), shutting it
  const TILE = '#tsTiles > .tile[data-tile="h5since"]';
  await toTs(p); await p.click(`${TILE} .h5-edit-btn`); await wait(p, 400);
  const since = await p.evaluate((TILE) => ({ done: document.querySelector(TILE + " .h5-done")?.textContent ?? null, form: !!document.querySelector(TILE + " form"), text: document.querySelector(TILE)?.innerText ?? "" }), TILE);
  ok(since.done === "完了" && since.form && !since.text.includes("おわる"), "131. あの日から's form: 完了 (no おわる)", since);
  await p.click(`${TILE} .h5-done`); await wait(p, 500);
  ok(!(await p.$(TILE + " form")), "131. 完了: the form shut, as おわる did");

  ok(!p.errs.length && !p.real.length, "no page errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? "FAIL " + fails : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error("FAIL", e); process.exit(1); });
