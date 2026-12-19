// 勉強's 置き時計 tile without its date (the user's call, 2026-12-12: 「「12月12日（土）」を削除して」): the tile shows the time
// alone, large; no date line under it and no room left for one; the minute turns on the same tile; pressed, the clock opens
// with the time alone (its date and day of the week: taken out at the user's call too, 2026-12-19, stnoemptyclock); 320 dark, no sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { URL0, P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const at = (s) => new Date(s + "+09:00");
async function open(b, when, o = {}) {
  const p = await phone(b, when, { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { study: [] }, "study"); await p.waitForTimeout(900);
  return p;
}
const look = (p) => p.evaluate(() => {
  const t = document.querySelector('#stTiles > .tile[data-tile="stclock"]');
  if (!t) return null;
  t.__mark = t.__mark || Math.random();
  const big = t.querySelector(".big"), cs = getComputedStyle(t), tb = t.getBoundingClientRect(), bb = big.getBoundingClientRect();
  const last = [...t.children].filter((x) => x.getClientRects().length).pop();
  return { mark: t.__mark, big: big.textContent, word: big.classList.contains("word"), sub: t.querySelectorAll(".sub").length,
    text: t.textContent, lastBig: last === big, gap: Math.round(tb.bottom - bb.bottom - parseFloat(cs.paddingBottom) - parseFloat(cs.borderBottomWidth)),
    fs: parseFloat(getComputedStyle(big).fontSize), sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth };
});
(async () => {
  const b = await chromium.launch();
  let p = await open(b, at("2026-12-12T14:15:59"));
  let a = await look(p);
  // 1. the time alone, large; no date line, no 月日 or 曜日 anywhere on it
  ok(a && a.big === "14:15" && !a.word && a.fs >= 24, "1. the time, large", a);
  ok(a && a.sub === 0 && !/\d+月\d+日|（[日月火水木金土]）/.test(a.text), "1. no date or day of the week on the tile", a && a.text);
  // 2. no room left under the time
  ok(a && a.lastBig && Math.abs(a.gap) <= 1, "2. nothing under the time, no gap", a);
  // 3. the minute turns, the same tile, still no date
  await p.clock.setFixedTime(at("2026-12-12T14:16:01")); await p.waitForTimeout(1600);
  const a2 = await look(p);
  ok(a2.big === "14:16" && a2.mark === a.mark && a2.sub === 0, "3. 14:16 on the same tile, no date", a2);
  // 4. pressed: the clock with the time alone (its date: taken out, 2026-12-19)
  const r = await p.$eval('#stTiles > .tile[data-tile="stclock"]', (t) => { t.scrollIntoView({ block: "center" }); const q = t.getBoundingClientRect(); return { x: q.x + q.width / 2, y: q.y + q.height / 2 }; });
  await p.mouse.click(r.x, r.y); await p.waitForTimeout(500);
  const c = await p.evaluate(() => ({ open: !!document.getElementById("h6Clock")?.open, time: document.getElementById("h6CTime")?.textContent, date: document.getElementById("h6CDate")?.textContent }));
  ok(c.open && c.time === "14:16" && c.date === undefined && !/\d+月\d+日|（[日月火水木金土]）/.test(await p.textContent("#h6Clock")), "4. the clock: the time alone, no date", c);
  ok(p.errs.length === 0 && p.real.length === 0, "5. no errors, the real server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 6. 320 dark
  p = await open(b, at("2026-12-12T09:05:00"), { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  a = await look(p);
  ok(a && a.big === "9:05" && a.sub === 0 && a.lastBig && Math.abs(a.gap) <= 1 && a.sw <= a.cw, "6. 320 dark: the time alone, no sideways scroll", a);
  ok(p.errs.length === 0 && p.real.length === 0, "6. no errors, the real server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
