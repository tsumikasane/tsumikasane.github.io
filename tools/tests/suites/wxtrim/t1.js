// 天気 (the user's calls, 2026-11-30): the words under 行きと帰りの天気 (「通学・通勤の時刻の天気を、…（帰りは反対の方角）。」),
// the words under 外の予定のお知らせ (「予定の名前に「BBQ・花見…」…（アカウントの設定に残ります）。」), 1週間's words and its
// rain in all (「きょうとあしたは晴れ、…」「この1週間の雨の量：…」), 休みの天気, and 天気とラン（この1か月）: none there. Their
// settings (行き・帰り・平日だけ・傘の忘れもの・行く方角; 雨のとき前の晩・足すことば), 1週間's heading and its days kept; the 16
// days not asked for while 休みの前の晩 is off; the words under ほかのお知らせ none (the same day, later), its switches kept; no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("../weather5/data");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date("2026-11-16T10:00:00+09:00"), { deviceScaleFactor: 1 });
  p.calls = [];
  await p.route("https://api.open-meteo.com/**", (r) => { const u = r.request().url(); p.calls.push(u); return r.fulfill(json(u.includes("forecast_days=16") ? D.long() : u.includes("models=") || u.includes("past_days=31") ? { daily: { time: [] } } : D.forecast())); });
  await p.route("https://archive-api.open-meteo.com/**", (r) => r.fulfill(json({ daily: { time: [] } })));
  await p.route("https://air-quality-api.open-meteo.com/**", (r) => r.fulfill(json({ hourly: { time: [], pm2_5: [], dust: [] } })));
  await p.route("https://mreversegeocoder.gsi.go.jp/**", (r) => r.fulfill(json({ results: { muniCd: "13101" } })));
  const runs = [{ id: "w1", date: "2026-11-10", type: "ランニング", km: 5, minutes: 30, createdAt: Date.parse("2026-11-10T07:00:00+09:00") }];
  await seed(p, { ...D.all(), workouts: runs }, "tsumi"); await p.waitForTimeout(1200); // (天気's tile on つみかさね's page since the user's call, 2026-12-09)
  await p.click('.tile[data-tile="weather"]'); await p.waitForTimeout(1600);
  const pg = await p.evaluate(() => { const s = document.getElementById("daySheet"); return { text: s.innerText.replace(/\s+/g, " "), heads: [...s.querySelectorAll("h3.group-head")].map((x) => x.textContent), days: s.querySelectorAll(".wx-days li").length, chips: [...s.querySelectorAll("#wx7Jump button")].map((x) => x.textContent) }; });
  // 1. 1週間: its heading and its days, no words, no rain in all
  ok(pg.heads.includes("1週間") && pg.days >= 5 && !(await p.$("#wx6Story, #wx14WeekRain")) && !pg.text.includes("この1週間の雨の量"), "1. 1週間: the days kept, no words, no rain in all", { heads: pg.heads, days: pg.days });
  // 2. 休みの天気 and 天気とラン: none, nor their chips
  ok(!pg.heads.some((h) => h === "休みの天気" || h.startsWith("天気とラン")) && !(await p.$("#wx11Rest, #wx11RestSay, #wx7Runs")) && !pg.chips.some((c) => c === "休み" || c === "天気とラン"), "2. no 休みの天気, no 天気とラン", pg.chips);
  // 3. 行きと帰りの天気: its settings, no words under it
  const com = await p.evaluate(() => { const x = document.getElementById("wx4ComBox"); return x ? { foot: !!x.querySelector(".group-foot"), text: x.innerText.replace(/\s+/g, " "), rows: ["wx4ComOn", "wx4ComGo", "wx4ComBack", "wx4ComWd", "wx11UmbOn", "wx14Way"].filter((id) => !document.getElementById(id)) } : null; });
  ok(!!com && !com.foot && !/通学・通勤の時刻の天気を|傘の忘れもの」は|行く方角」を決めると/.test(com.text) && !com.rows.length, "3. 行きと帰りの天気: its settings, no words", com);
  // 4. 外の予定のお知らせ: its settings, no words under it
  const outp = await p.evaluate(() => { const x = document.getElementById("wx9Box"); return x ? { foot: !!x.querySelector(".group-foot"), text: x.innerText.replace(/\s+/g, " "), on: !!document.getElementById("wx9OutOn"), words: !!document.getElementById("wx9Words") } : null; });
  ok(!!outp && !outp.foot && !outp.text.includes("BBQ・花見") && outp.on && outp.words, "4. 外の予定のお知らせ: its settings, no words", outp);
  await p.locator("#wx4ComBox").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/wxtrim-com.png" });
  // 6. ほかのお知らせ (the user's call, 2026-11-30, later the same day): its switches, no words under it (「水分補給は、…」「荒れた
  // 天気は、…」「雪は、…」「休みの前の晩は、…」「空気は、…」)
  const notes = await p.evaluate(() => { const x = document.getElementById("wx10NoteBox"); return x ? { foot: !!x.querySelector(".group-foot"), text: x.innerText.replace(/\s+/g, " "), rows: ["wx10DrinkOn", "wx10SkyOn", "wx11StormOn", "wx12SnowOn", "wx13RestOn", "wx13AirOn"].filter((id) => !document.getElementById(id)) } : null; });
  ok(!!notes && !notes.foot && !/水分補給は、|夕焼け・星空は、|荒れた天気は、|雪は、|休みの前の晩は、|空気は、/.test(notes.text) && !notes.rows.length, "6. ほかのお知らせ: its switches, no words", notes);
  await p.locator("#wx10NoteBox").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/wxtrim-notes.png" });
  // 5. the 16 days not asked for (休みの前の晩 off)
  ok(!p.calls.some((u) => u.includes("forecast_days=16")), "5. the 16 days not asked for");
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
