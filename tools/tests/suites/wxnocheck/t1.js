// 天気 (the user's call, 2026-12-02): 「天気ページの「きのうの答え合わせ／気温は 2° ずれ、雨はあたり（降らなかった） 予報 晴れ
// 21° / 10°・降水確率 0% → 実際 20° / 8°・雨 0 mm／この9日の雨のあたり 9 / 9 日 気温のずれは、平均 1°／天気と空気は
// Open-Meteo の予報です。…答え合わせの「予報」は、前の日に見たものです。」を削除して」: きのうの答え合わせ (天気 その5 ⑩)
// gone, and the page's foot under it. With yesterday's forecast kept as seen the day before (weather5's example, its
// wxGuess): no card, no heading, no words of it, no chip at the top, no 答え合わせ among 表示する項目 or the order; the
// foot gone; what it kept (wxGuess) as it was, nothing put in it afresh (on the page, nor by つみあげる's weather tile).
// With 答え合わせ in the order kept (first) and among those hidden: the rest's order and hiding as before, the settings
// kept as they were. (Open-Meteo named under the page's 場所: those words taken out too at the user's call, 2026-12-07,
// wxnoplacenote; named nowhere under the page now.) No sideways scroll, no errors, nothing asked of the notification server
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("../weather5/data");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const T = (hm, d = D.DAY) => Date.parse(`${d}T${hm}:00+09:00`);
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
const GONE = /答え合わせ|雨のあたり|気温のずれ|予報.{0,40}→ 実際|天気と空気は|前の日に見たものです/;
async function open(b, more = {}) {
  const p = await phone(b, new Date(T("10:00")), { deviceScaleFactor: 1 });
  // the notification server stood in for (nothing is to be asked of it here); the real one never reached
  p.asked = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => { p.asked.push(r.request().url()); return r.fulfill({ status: 404, contentType: "application/json", body: "{}" }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.asked.push(r.request().url()); return r.abort(); });
  await p.route("https://api.open-meteo.com/**", (r) => { const u = r.request().url(); return r.fulfill(json(u.includes("forecast_days=16") ? D.long() : u.includes("models=") || u.includes("past_days=31") ? { daily: { time: [] } } : D.forecast())); });
  await p.route("https://archive-api.open-meteo.com/**", (r) => r.fulfill(json({ daily: { time: [] } })));
  await p.route("https://air-quality-api.open-meteo.com/**", (r) => r.fulfill(json({ hourly: { time: [], pm2_5: [], dust: [] } })));
  await p.route("https://mreversegeocoder.gsi.go.jp/**", (r) => r.fulfill(json({ results: { muniCd: "13101" } })));
  await seed(p, D.all(more), "tsumi"); await p.waitForTimeout(1200); // (天気's tile on つみかさね's page since the user's call, 2026-12-09)
  await p.click('.tile[data-tile="weather"]'); await p.waitForTimeout(1500);
  return p;
}
// the page: its headings, its words, the chips at its top, and its foot
const look = (p) => p.evaluate(() => {
  const body = document.getElementById("calPanelBody"), last = body.lastElementChild;
  return { heads: [...body.querySelectorAll("h3.group-head")].map((h) => h.textContent.trim()), text: body.textContent,
    chips: [...document.querySelectorAll("#wx7Jump .chip-btn")].map((c) => c.dataset.key + ":" + c.textContent),
    els: [...document.querySelectorAll("#wx5Check, .wx5-check, .wx5-score, .wx-foot-note, #wx7-check, #wx7s-check")].map((x) => x.id || x.className),
    last: last ? last.tagName + "." + last.className : null };
});
const kept = (p) => p.evaluate((P) => ({ guess: localStorage.getItem(P + "wxGuess"), settings: JSON.parse(localStorage.getItem(P + "settings") || "[]") }), P);
(async () => {
  const b = await chromium.launch();

  // A. yesterday's forecast kept as seen the day before; no settings of the page's sections
  let p = await open(b);
  const a = await look(p);
  ok(!a.heads.includes("きのうの答え合わせ") && !a.els.length && !GONE.test(a.text), "1. no きのうの答え合わせ (its heading, card, words), no foot under the page", { heads: a.heads, els: a.els, said: (a.text.match(GONE) || [])[0] });
  // (the sections' chips themselves taken out at the user's call, 「113,114,115をお願い」, 2026-12-19: only かんたん表示 there)
  ok(!a.chips.some((c) => c.includes("答え合わせ") || c.startsWith("check:")) && JSON.stringify(a.chips) === JSON.stringify(["simple:かんたん表示"]), "2. the chips at the top: no 答え合わせ (only かんたん表示)", a.chips);
  // (1時間ごと: 気温・風・湿度・雨量 over its hours, its heading and graph taken out at the user's call, 2026-12-22)
  const hours = await p.evaluate(() => ({ seg: !!document.querySelector("#calPanelBody #wx3Seg"), n: document.querySelectorAll("#calPanelBody .wx-hours [role=listitem]").length }));
  ok(a.heads.includes("1週間") && hours.seg && hours.n > 0 && a.heads.includes("雨"), "3. the rest of the page there (1時間ごと, 雨, 1週間)", { heads: a.heads, hours });
  // 表示する項目 and the order under the page: no 答え合わせ
  const lists = await p.evaluate(() => ({ show: document.getElementById("wx7ShowList")?.textContent ?? null, order: document.getElementById("wx11OrderList")?.textContent ?? null,
    more: document.getElementById("wxMoreBox")?.textContent || "" }));
  ok(lists.show !== null && !lists.show.includes("答え合わせ") && lists.show.includes("1週間"), "4. 表示する項目: no 答え合わせ", lists.show);
  ok(lists.order === null || !lists.order.includes("答え合わせ"), "4. the order of the sections: no 答え合わせ", lists.order);
  ok(!!lists.more && !lists.more.includes("Open-Meteo"), "5. Open-Meteo named nowhere under the page (場所's words naming it taken out too, 2026-12-07)");
  // what it kept: as it was, nothing put in afresh (tomorrow's forecast, yesterday's what-came), the page and the tile seen
  const k = await kept(p);
  ok(k.guess === JSON.stringify(D.all().wxGuess), "6. wxGuess as it was (not written)", k.guess);
  await p.locator("#calPanelBody").evaluate((x) => x.lastElementChild?.scrollIntoView());
  await p.screenshot({ path: out + "/wxnocheck-foot.png" });
  ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), "no sideways scroll");
  ok(!p.asked.length && !p.errs.length, "A: no errors, nothing asked of the notification server", { asked: p.asked, errs: p.errs });
  await p.context().close();

  // B. 答え合わせ first in the order kept, and among those hidden (雨 hidden too; 空のイベント before it was taken out at the
  // user's call, 2026-12-10), from before
  const order = { id: "wxOrder", keys: ["check", "week", "rain", "hours"], updatedAt: T("09:00", "2026-11-10") };
  const hide = { id: "wxHide", keys: ["check", "rain"], updatedAt: T("09:00", "2026-11-10") };
  p = await open(b, { settings: [order, hide] });
  const bb = await look(p);
  const first = bb.chips.filter((c) => !/^(simple|more):/.test(c))[0];
  ok(!bb.heads.includes("きのうの答え合わせ") && !bb.els.length && !GONE.test(bb.text), "7. kept in the order and hidden: still none of it", { heads: bb.heads, els: bb.els });
  // (with 雨 hidden too, fewer than 3 sections are left, so no chips at the top: the headings tell the order)
  ok(bb.heads[0] === "1週間" && !bb.heads.includes("雨") && !bb.chips.some((c) => c.startsWith("rain:")) && (!first || first === "week:1週間"), "8. the rest as kept: 1週間 first, 雨 hidden", { heads: bb.heads, chips: bb.chips });
  const kb = await kept(p);
  const was = (id) => JSON.stringify(kb.settings.find((x) => x.id === id) || null);
  ok(was("wxOrder") === JSON.stringify(order) && was("wxHide") === JSON.stringify(hide), "9. the settings kept as they were (答え合わせ in them still)", kb.settings);
  ok(kb.guess === JSON.stringify(D.all().wxGuess), "9. wxGuess as it was", kb.guess);
  ok(!p.asked.length && !p.errs.length, "B: no errors, nothing asked of the notification server", { asked: p.asked, errs: p.errs });
  await p.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
