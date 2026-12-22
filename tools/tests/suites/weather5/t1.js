// 天気 その5 ①〜⑩, through the hook build at 8807 and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8807/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("./data");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const flat = (s) => (s ?? "").replace(/[\s  ]+/g, "");
const txt = (p, sel) => p.evaluate((sel) => [...document.querySelectorAll(sel)].map((x) => x.textContent).join("｜"), sel).then(flat);
const W = (p, f, ...a) => p.evaluate(({ f, a }) => window.__wx5[f](...a), { f, a });
const T = (hm, d = D.DAY) => Date.parse(`${d}T${hm}:00+09:00`);
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
async function open(b, when, more = {}, o = {}) {
  const p = await phone(b, new Date(when), { deviceScaleFactor: 1, ...o });
  p.calls = [];
  await p.route("https://api.open-meteo.com/**", (r) => { const u = r.request().url(); p.calls.push(u); return r.fulfill(json(u.includes("forecast_days=16") ? D.long() : u.includes("models=") || u.includes("past_days=31") ? { daily: { time: [] } } : D.forecast())); });
  await p.route("https://archive-api.open-meteo.com/**", (r) => r.fulfill(json({ daily: { time: [] } })));
  await p.route("https://air-quality-api.open-meteo.com/**", (r) => r.fulfill(json({ hourly: { time: [], pm2_5: [], dust: [] } })));
  await p.route("https://mreversegeocoder.gsi.go.jp/**", (r) => r.fulfill(json({ results: { muniCd: "13101" } })));
  await seed(p, D.all(more), "tsumi"); await p.waitForTimeout(1200); // (天気's tile on つみかさね's page since the user's call, 2026-12-09)
  await p.click('.tile[data-tile="weather"]'); await p.waitForTimeout(1500);
  return p;
}
(async () => {
  const b = await chromium.launch();
  let p = await open(b, "2026-11-16T10:00:00+09:00");

  // ⑤ now against yesterday's same hour
  ok((await txt(p, ".wx-dl > div:first-child")) === "いまの気温14°きのうより−3°", "⑤ いまの気温, against yesterday", await txt(p, ".wx-dl > div:first-child"));
  await p.click('.wx4-hb[data-t="2026-11-16T15:00"]'); await p.waitForTimeout(300);
  ok((await txt(p, "#wx4HourBox")).endsWith("きのうの同じ時刻19°"), "⑤ an hour pressed: the same hour yesterday", await txt(p, "#wx4HourBox"));
  await p.click('.wx4-hb[data-t="2026-11-16T15:00"]'); await p.waitForTimeout(200);
  // ⑧ the moon's rise and set (夜の空) and ⑨ the sky's events (空のイベント): taken out at the user's call (2026-12-10,
  // tools/REMOVED.md): no lines, no headings
  ok(!(await p.$(".wx5-moon, .wx5-ev, #wx5Events")) && !(await p.$$eval("#calPanelBody h3.group-head", (l) => l.some((x) => x.textContent === "夜の空" || x.textContent === "空のイベント"))),
    "⑧⑨ gone: no 月の出・月の入り, no 空のイベント");
  // ① the days 8 to 16 ahead: taken out at the user's call (2026-11-25, tools/REMOVED.md). 休みの天気 (その11 ⑥), whose
  // 3連休 runs past the week to 11/23: taken out at the user's call (2026-11-30); 休みの前の晩, the last to ask for the 16 days:
  // taken out too (2026-12-22): none told, nor the 16 days asked for, though on before (below)
  ok(!(await p.$("#wx5Long")) && !(await p.$("#wx14Long")) && !(await p.$$eval("#calPanelBody > h3.group-head", (l) => l.some((x) => x.textContent.startsWith("2週間")))), "① 2週間（8日目から） gone");
  ok(!(await p.$("#wx11Rest, #wx11RestSay")) && !(await p.$$eval("h3.group-head", (l) => l.some((x) => x.textContent === "休みの天気"))) && !p.calls.some((u) => u.includes("forecast_days=16")), "休みの天気 gone (taken out 2026-11-30); the 16 days not asked for");
  {
    const q = await open(b, "2026-11-16T10:00:00+09:00", { wxRestAlert: 1 });
    const rest = (await q.evaluate((n) => window.__wx5.alarms(n), Date.parse("2026-11-16T10:00:00+09:00"))).find((a) => /連休|お休み/.test(a.title || ""));
    ok(!q.calls.some((u) => u.includes("forecast_days=16")) && !rest && (await q.evaluate((P) => localStorage.getItem(P + "wxRestAlert"), P)) === "1", "休みの前の晩 on before (kept): none told, the 16 days not asked for", rest);
    await q.context().close();
  }
  // ⑩ yesterday's forecast against what came (きのうの答え合わせ): taken out at the user's call (2026-12-02,
  // tools/REMOVED.md): no card, no chip, no foot under the page (「天気と空気は Open-Meteo の予報です。…」); what it kept
  // (wxGuess) left as it was: tomorrow's not put in, yesterday's what-came not filled in
  const page = await txt(p, "#calPanelBody");
  ok(!(await p.$("#wx5Check, .wx5-check, .wx5-score, .wx-foot-note, #wx7-check")) && !/答え合わせ|雨のあたり|気温のずれ|天気と空気は/.test(page), "⑩ きのうの答え合わせ gone, and the foot under the page", page.slice(-200));
  const g = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "wxGuess")), P);
  ok(JSON.stringify(g) === JSON.stringify(D.all().wxGuess), "⑩ what it kept (wxGuess) as it was", g);
  // ⑥ the day read aloud: taken out at the user's call (2026-11-24, tools/REMOVED.md): no button by the place (画像で送る still there)
  ok(!(await p.$("#wx5Speak")) && !!(await p.$(".wx-place-line")), "⑥ no reading aloud (taken out)");
  await p.screenshot({ path: out + "/wx5-top.png" });

  // ② before the air pressure falls, ③ heat and frozen roads (体調のお知らせ under the page): taken out at the user's call
  // (2026-12-02, tools/REMOVED.md): no switches; on a device that had them on (wxPressAlert, wxHealthAlert, kept), none
  // made, none in the push's signature (wxnohealth has the rest)
  ok(!(await p.$("#wx5Box, #wx5PressOn, #wx5PressSmall, #wx5HealthOn, #wx5HealthAt")), "②③ 体調のお知らせ: gone");
  {
    const q = await open(b, "2026-11-16T10:00:00+09:00", { wxPressAlert: { on: true, small: true }, wxHealthAlert: { on: true, at: "07:00" } });
    const al = (await W(q, "alarms", T("10:00"))).filter((a) => /^wx-(press|heat|ice):/.test(a.tag)), parts = await W(q, "parts");
    ok(!al.length && !parts.some((x) => x[0] === "wxPress" || x[0] === "wxHealth"), "②③ on before: none made, none in the push's signature", { al, parts: parts.map((x) => x[0]) });
    await q.context().close();
  }
  await p.locator("#wx3RainBox").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/wx5-more.png" });
  ok(!p.errs.length, "no page errors", p.errs);
  await p.close();

  // dark, and no sideways scroll
  p = await open(b, "2026-11-16T10:00:00+09:00");
  await p.emulateMedia({ colorScheme: "dark" }); await p.waitForTimeout(300);
  await p.locator(".wx-days").scrollIntoViewIfNeeded(); // (空のイベント, scrolled to before, taken out 2026-12-10)
  await p.screenshot({ path: out + "/wx5-dark.png" });
  ok(await p.evaluate(() => document.getElementById("daySheet").scrollWidth <= document.getElementById("daySheet").clientWidth + 1), "no sideways scroll");
  ok(!p.errs.length, "no page errors (dark)", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
