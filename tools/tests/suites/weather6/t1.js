// 天気 その6 ①〜⑩, through the hook build at 8808 and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8808/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("./data");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const flat = (s) => (s ?? "").replace(/[\s  ]+/g, "");
const txt = (p, sel) => p.evaluate((sel) => [...document.querySelectorAll(sel)].map((x) => x.textContent).join("｜"), sel).then(flat);
const W = (p, f, ...a) => p.evaluate(({ f, a }) => window.__wx6[f](...a), { f, a });
const T = (hm, d = D.DAY) => Date.parse(`${d}T${hm}:00+09:00`);
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
async function open(b, when, more = {}, o = {}) {
  const p = await phone(b, new Date(when), { deviceScaleFactor: 1, ...o });
  p.calls = [];
  await p.route("https://api.open-meteo.com/**", (r) => {
    const u = r.request().url(); p.calls.push(u);
    return r.fulfill(json(u.includes("latitude=35.68,34.69") ? D.places() : u.includes("latitude=34.69") ? D.osaka() : u.includes("past_days=31") ? D.month() : u.includes("forecast_days=16") || u.includes("models=") ? { daily: { time: [] } } : D.forecast()));
  });
  await p.route("https://archive-api.open-meteo.com/**", (r) => r.fulfill(json({ daily: { time: [] } })));
  await p.route("https://air-quality-api.open-meteo.com/**", (r) => r.fulfill(json({ hourly: { time: [], pm2_5: [], dust: [] } })));
  await p.route("https://mreversegeocoder.gsi.go.jp/**", (r) => r.fulfill(json({ results: { muniCd: "13101" } })));
  await seed(p, D.all(more), "tsumi"); await p.waitForTimeout(1200); // (天気's tile on つみかさね's page since the user's call, 2026-12-09)
  await p.click('.tile[data-tile="weather"]'); await p.waitForTimeout(1800);
  return p;
}
const pick = async (p, n) => { await p.click(`.wx-days li:nth-child(${n}) button`); await p.waitForTimeout(400); };
(async () => {
  const b = await chromium.launch();
  let p = await open(b, "2026-11-16T10:00:00+09:00");
  ok(p.calls.some((u) => u.includes("hourly=") && u.includes("cape,visibility,wind_gusts_10m")), "④⑤⑥ the forecast asks for CAPE, visibility and gusts", p.calls[0]);

  // ① the week as words, ⑦ the month's coldest and warmest coming: taken out at the user's call (2026-11-30, tools/REMOVED.md);
  // 1週間's heading and its days' list kept
  ok(!(await p.$("#wx6Story")) && (await p.$$eval("h3.group-head", (l) => l.some((x) => x.textContent === "1週間"))) && (await p.$$eval(".wx-days li", (l) => l.length)) >= 5, "①⑦ the week's story gone (taken out); 1週間's days kept");
  // ② what to wear by the time of day: taken out with 服装のめやす at the user's call (2026-11-27, tools/REMOVED.md)
  ok(!(await p.$("#wx6Times, .wx6-times")) && !(await txt(p, "#calPanelBody")).includes("服装のめやす"), "② 時間帯ごとの服装 gone (with 服装のめやす)");
  // ④ unstable, ⑥ strong wind
  ok((await txt(p, "#wx6Out .wx6-unstable")) === "大気の状態が不安定になりそうです（13時〜17時ごろ）急な強い雨や雷に気をつけて。空が暗くなってきたら、建物の中へ", "④ the air unstable", await txt(p, "#wx6Out .wx6-unstable"));
  ok((await txt(p, "#wx6Out .wx6-wind")) === "風が強い時間：15時〜18時ごろ最大9m/s、突風16m/s。自転車や傘に気をつけて", "⑥ the hours of strong wind", await txt(p, "#wx6Out .wx6-wind"));
  ok(!(await p.$("#wx6Out .wx6-fog")) && !(await p.$("#wx6Out .wx6-frost")), "⑤ no fog nor frost today");
  // ⑧ 大阪's week, without moving to it
  ok(p.calls.some((u) => u.includes("latitude=34.69&longitude=135.5") && u.includes("forecast_days=7")), "⑧ 大阪's week asked for");
  const os = await p.$$eval("#wx6Other li", (l) => l.map((x) => x.getAttribute("aria-label")));
  ok(os.length === 7 && os[0] === "大阪、11月16日（月）、晴れ、最高18度、最低9度、降水確率10%" && (await txt(p, "#wx6OtherNote")) === "東京より、最高気温は平均3°高めです。雨や雪の予報の日は1日。" && (await W(p, "place")).name === "東京",
    "⑧ its 7 days, against 東京 (still in use)", [os[0], await txt(p, "#wx6OtherNote")]);
  await p.screenshot({ path: out + "/wx6-top.png" });

  // ⑤ tomorrow's fog, 11/19's frost
  await pick(p, 2);
  ok((await txt(p, "#wx6Out .wx6-fog")) === "霧で見通しが悪くなりそうです（5時〜8時ごろ）いちばん悪いときで400mほど。車や自転車はライトをつけて、ゆっくり", "⑤ fog at dawn tomorrow", await txt(p, "#wx6Out"));
  ok(!(await p.$("#wx6Times")) && !(await txt(p, "#calPanelBody")).includes("服装のめやす"), "② nor on another day");
  await pick(p, 4);
  ok((await txt(p, "#wx6Out .wx6-frost")) === "霜がおりそうです（朝の最低-1°、晴れて風が弱い）車の窓の霜や、植物に気をつけて", "⑤ 11/19's frost", await txt(p, "#wx6Out"));
  await pick(p, 1);

  // ⑨ the notifications coming, ⑩ paused. ⑨'s list, これから届く天気のお知らせ（○件）: taken out at the user's call
  // (「113,114,115をお願い」, 2026-12-19, tools/REMOVED.md): not there; the notifications themselves as before: 6 of them, by when
  await p.locator("#wxMornOn").scrollIntoViewIfNeeded();
  await p.click("#wxMornOn"); await p.waitForTimeout(400);
  ok(!(await p.$("#wx6Next")) && !(await p.$("#wx6NextSum")) && !(await p.$("#wx6NextList")) && !(await txt(p, "#wxMoreBox")).includes("これから届く"), "⑨ これから届く天気のお知らせ: gone", await txt(p, "#wxMoreBox"));
  const day = (k) => new Date(Date.parse(`${D.DAY}T00:00:00Z`) + k * 864e5).toISOString().slice(0, 10);
  const nexts = (await W(p, "alarms", T("10:00"))).sort((a, b) => a.at - b.at);
  ok(nexts.length === 6, "⑨ the count: 6", nexts.length);
  ok(nexts.length > 1 && nexts[0].at === T("07:00", day(1)) && flat(nexts[0].title) === "きょうの天気：晴れ16°/6°" && nexts[1].at === T("07:00", day(2)) && flat(nexts[1].title) === "きょうの天気：くもり14°/5°",
    "⑨ the next, by when: tomorrow's at 7:00 (晴れ 16°/6°), then 11/18's (くもり 14°/5°)", nexts.slice(0, 2).map((a) => [new Date(a.at).toISOString(), a.title]));
  // ⑩ お知らせを休む: taken out (the user's call, 2026-11-22, tools/REMOVED.md): no day to pick; a pause kept from
  // before (wxQuiet) is left as it is and pauses nothing
  ok(!(await p.$("#wx6QuietUntil")) && !(await p.$("#wx6QuietOff")) && !(await p.$("#wx6QuietNote")) && !(await txt(p, "#wx6Box")).includes("休む"), "⑩ お知らせを休む: gone", await txt(p, "#wx6Box"));
  await p.evaluate((P) => localStorage.setItem(P + "wxQuiet", JSON.stringify({ until: "2026-11-18" })), P);
  let al = await W(p, "alarms", T("10:00"));
  ok(al.length === 6 && !(await W(p, "parts")).some((x) => x[0] === "wxQuiet") && (await p.evaluate((P) => localStorage.getItem(P + "wxQuiet"), P)) !== null, "⑩ a pause kept from before: all 6 still told, and it is left alone", al.map((a) => a.tag));
  await p.locator("#wx3RainBox").scrollIntoViewIfNeeded(); // (#wx6Box kept empty and hidden, 2026-12-19)
  await p.screenshot({ path: out + "/wx6-more.png" });
  ok(!p.errs.length, "no page errors", p.errs);
  await p.close();

  // dark, and no sideways scroll
  p = await open(b, "2026-11-16T10:00:00+09:00");
  await p.emulateMedia({ colorScheme: "dark" }); await p.waitForTimeout(300);
  await p.locator("#wx6Out").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/wx6-dark.png" });
  ok(await p.evaluate(() => document.getElementById("daySheet").scrollWidth <= document.getElementById("daySheet").clientWidth + 1), "no sideways scroll");
  ok(!p.errs.length, "no page errors (dark)", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
