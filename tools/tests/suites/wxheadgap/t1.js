// 天気, its 設定 and あしたの準備 (the user's call, 2026-12-30, 「22,23、24をお願い」): each heading clear of the card under it, 8px,
// as on the other pages, and 24px under what is over it; before, its foot lay 8px over the card. The shade of the day (and the
// place) picked stays inside its card's round corners. 393 and 320 wide: no sideways scroll. No errors; the real
// notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
const D = require("../weather7/data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x).slice(0, 600) : "")); if (!c) fails++; };
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
async function open(b, when, data, hash, o = {}) {
  const p = await phone(b, when, { deviceScaleFactor: 1, ...o });
  p.setDefaultTimeout(8000);
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await p.route("https://api.open-meteo.com/**", (r) => { const u = r.request().url(); return r.fulfill(json(u.includes("past_days=31") ? D.month() : u.includes("models=") ? { daily: { time: [] } } : /latitude=[^&]*(,|%2C)/.test(u) ? D.places(u) : D.forecast())); });
  await p.route("https://archive-api.open-meteo.com/**", (r) => r.fulfill(json(D.archive(r.request().url()))));
  await p.route("https://air-quality-api.open-meteo.com/**", (r) => r.abort());
  await p.route("https://mreversegeocoder.gsi.go.jp/**", (r) => r.fulfill(json({ results: { muniCd: "13101" } })));
  await seed(p, data, hash); await p.waitForTimeout(1000);
  return p;
}
// each heading seen in the sheet: how far under it the next thing is, and how far over it the last (a box's first: that of
// the box over its own)
const look = (p) => p.evaluate(() => {
  const seen = (e) => e && e.getClientRects().length > 0 && e.getBoundingClientRect().height > 0;
  const next = (e) => { let n = e.nextElementSibling; while (n && !seen(n)) n = n.nextElementSibling; return n; };
  const last = (e) => { for (let x = e; x && x.id !== "calPanelBody" && x.id !== "wxMoreBox"; x = x.parentElement) { let q = x.previousElementSibling; while (q && !seen(q)) q = q.previousElementSibling; if (q) return q; } return null; };
  return { side: Math.max(document.documentElement.scrollWidth - innerWidth, document.getElementById("daySheet").scrollWidth - document.getElementById("daySheet").clientWidth),
    heads: [...document.querySelectorAll("#daySheet .group-head")].filter(seen).map((h) => { const r = h.getBoundingClientRect(), n = next(h), q = last(h); return [h.textContent.trim(), n ? Math.round(n.getBoundingClientRect().top - r.bottom) : null, q ? Math.round(r.top - q.getBoundingClientRect().bottom) : null]; }) };
});
const good = (l) => l.heads.every(([, under, over]) => under === 8 && (over === null || over >= 20)) && l.side <= 0;
(async () => {
  const b = await chromium.launch(), all = [];
  for (const width of [393, 320]) {
    const p = await open(b, at("10:00", "2026-11-16"), D.all({}), "tsumi", { viewport: { width, height: 852 } }); all.push(p);
    await p.click('.tile[data-tile="weather"]'); await p.waitForTimeout(1400);
    let l = await look(p);
    ok(["雨", "1週間", "登録した場所のきょう"].every((n) => l.heads.some((h) => h[0] === n)) && good(l), `1. ${width}px 天気: every heading clear of its card, 8px under it`, l);
    // the row picked, first in its card: its corners as round as the card's
    const c = await p.evaluate(() => [...document.querySelectorAll(".wx-days, .wx3-places")].map((u) => { const x = u.querySelector(':scope > li:first-child > button[aria-pressed="true"]'); return x ? [getComputedStyle(u).borderTopLeftRadius, getComputedStyle(x).borderTopLeftRadius, getComputedStyle(x).borderTopRightRadius] : null; }).filter(Boolean));
    ok(c.length >= 1 && c.every(([u, x, y]) => parseFloat(u) > 8 && x === u && y === u), `2. ${width}px the shade of the one picked: inside its card's corners`, c);
    // its 設定, shown under it
    await p.evaluate(() => { document.getElementById("wxMoreBox").hidden = false; }); await p.waitForTimeout(300);
    l = await look(p); const more = l.heads.map((h) => h[0]);
    ok(["外の予定のお知らせ", "見守りの場所のお知らせ", "場所", "ページの出し方"].every((n) => more.includes(n)) && good(l), `3. ${width}px 天気の設定: so too`, l);
    // あしたの準備, of an evening
    const DAY = "2026-12-15", TMR = "2026-12-16", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
    const q = await open(b, at("20:30", DAY), { events: [{ id: "e1", date: TMR, time: "10:00", endTime: "12:00", title: "例の予定A", createdAt: T0 }], todos: [{ id: "t1", text: "例のレポート", done: false, due: TMR, createdAt: T0 }] }, "home", { viewport: { width, height: 852 } }); all.push(q);
    await q.evaluate(() => { const h = [...document.querySelectorAll(".tile-head, .tile button")].find((x) => (x.getAttribute("aria-label") || x.textContent).includes("あしたの準備")); h.click(); }); await q.waitForTimeout(900);
    l = await look(q);
    ok(l.heads.length >= 3 && good(l), `4. ${width}px あしたの準備: so too`, l);
  }
  ok(all.every((p) => !p.errs.length && !p.real.length), "no page errors, the real notification server never asked", all.map((p) => [p.errs, p.real]));
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
