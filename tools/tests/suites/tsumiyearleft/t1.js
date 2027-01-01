// つみかさね (the user's call, 2027-01-01, 案A: 「「2027年」のサークルの横に残り何時間何分何秒あるかを表示する機能」): in the year's
// tile, the ring at its start and beside it 残り, the hours left of the year large (8,750時間) and the minutes and seconds under
// them (46分12秒), going down as each second turns. Counted only while つみかさね's page is open and in sight: on another page or
// with the app away it stands still, and is right again at once as the page is back. The new year: the next year's. A leap
// year's 8,784. Read out to the minute, the ring as before. Nothing drawn anew each second (the words' own text changes).
// Dark, 320 wide: beside the ring, whole; no sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const T = (s) => new Date(s + "+09:00");
async function device(b, when, o = {}, hash = "tsumi") {
  const p = await phone(b, T(when), { deviceScaleFactor: 1, ...o });
  p.setDefaultTimeout(8000);
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, {}, hash); await wait(p, 900);
  return p;
}
const clock = async (p, when, ms = 1300) => { await p.context().clock.setFixedTime(T(when)); await wait(p, ms); };
const text = (p) => p.evaluate(() => document.getElementById("h3Left")?.textContent ?? null);
const look = (p) => p.evaluate(() => {
  const t = document.querySelector('#tsTiles > .tile[data-tile="h3time"]'), l = t?.querySelector(".h3-left");
  if (!l) return null;
  const R = (x) => x.getBoundingClientRect(), r = R(t.querySelector(".h3-ring")), h = R(l.querySelector(".h3-left-h")), m = R(l.querySelector(".h3-left-m")), k = R(l.firstElementChild), tr = R(t), b = R(l), cs = (q) => getComputedStyle(l.querySelector(q));
  return { name: t.querySelector(".lbl").textContent, pc: t.querySelector(".h3-ring-c").textContent, text: l.textContent, role: l.getAttribute("role"), said: l.getAttribute("aria-label"), hid: [...l.children].every((x) => x.getAttribute("aria-hidden") === "true"),
    beside: b.left >= r.right + 12 && Math.abs((b.top + b.bottom) / 2 - (r.top + r.bottom) / 2) <= 2, lines: k.bottom <= h.top + 1 && h.bottom <= m.top + 1, start: Math.round(r.left - tr.left),
    inside: Math.max(h.right, m.right) <= tr.right - 12 && b.bottom <= tr.bottom, size: [parseFloat(cs(".h3-left-h b").fontSize), parseFloat(cs(".h3-left-m b").fontSize)], tall: Math.round(tr.height),
    color: cs(".h3-left-h").color, ink: getComputedStyle(t.querySelector(".h3-ring-c b")).color, soft: cs(".h3-left-m").color, bg: getComputedStyle(t).backgroundColor, side: document.documentElement.scrollWidth - innerWidth };
});
(async () => {
  const b = await chromium.launch();

  // 1. 2027-01-01 9:13:48
  const p = await device(b, "2027-01-01T09:13:48");
  let x = await look(p);
  ok(!!x && x.text === "残り8,750時間46分12秒" && x.name === "2027年" && x.pc === "0%", "1. 残り 8,750時間 46分12秒 in 2027年's tile, 0% in its ring", x);
  if (!x) { console.log("FAIL 1"); await b.close(); process.exit(1); }
  ok(x.beside && x.lines && x.inside && x.start <= 20 && x.size[0] > x.size[1] + 8 && x.color === x.ink && x.soft !== x.ink && x.side <= 0, "1a. beside the ring, the ring at the start: 残り, the hours large and as dark as the ring's 0%, the minutes and seconds lighter under them", x);
  ok(x.role === "timer" && x.said === "2027年の残り 8,750時間46分" && x.hid, "1b. read out to the minute, no second of it", x);

  // 2. the seconds go by: counted down, in the same elements
  await p.evaluate(() => { const l = document.getElementById("h3Left"); window.__was = l; window.__news = 0; new MutationObserver((ms) => { window.__news += ms.length; }).observe(document.body, { childList: true, subtree: true }); });
  const seen = [];
  for (const s of ["49", "50", "51"]) { await clock(p, `2027-01-01T09:13:${s}`); seen.push((await text(p)).replace("残り8,750時間", "")); }
  ok(JSON.stringify(seen) === '["46分11秒","46分10秒","46分9秒"]', "2. one second, then another: 11, 10, 9", seen);
  const same = await p.evaluate(() => [document.getElementById("h3Left") === window.__was, window.__news]);
  ok(same[0] && same[1] === 0, "2a. nothing drawn anew for it", same);
  await clock(p, "2027-01-01T09:14:00"); ok((await text(p)) === "残り8,750時間46分0秒", "2b. at the minute: 46分0秒", await text(p));
  await clock(p, "2027-01-01T09:14:00.400"); ok((await text(p)) === "残り8,750時間46分0秒" , "2c. the second under way counted whole", await text(p));
  await clock(p, "2027-01-01T09:14:01"); x = await look(p);
  ok(x.text === "残り8,750時間45分59秒" && x.said === "2027年の残り 8,750時間45分", "2d. then 45分59秒, read out as 45分", x);

  // 3. another page: still; back: right at once
  await p.click('.menu button[data-tab="home"]'); await wait(p, 500);
  await clock(p, "2027-01-01T10:00:00", 2300);
  ok((await text(p)) === "残り8,750時間45分59秒", "3. つみあげる open: not counted", await text(p));
  await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 250);
  ok((await text(p)) === "残り8,750時間0分0秒", "3a. つみかさね again: right at once", await text(p));
  // 4. the app away and back
  await p.evaluate(() => { window.__vis = "hidden"; Object.defineProperty(document, "visibilityState", { configurable: true, get: () => window.__vis }); document.dispatchEvent(new Event("visibilitychange")); });
  await wait(p, 1200); await clock(p, "2027-01-01T10:30:30", 2300);
  const away = await text(p);
  await p.evaluate(() => { window.__vis = "visible"; document.dispatchEvent(new Event("visibilitychange")); }); await wait(p, 250);
  ok(away === "残り8,750時間0分0秒" && (await text(p)) === "残り8,749時間29分30秒", "4. the app away: not counted; back: right at once", [away, await text(p)]);
  await clock(p, "2027-01-01T10:30:31"); ok((await text(p)) === "残り8,749時間29分29秒", "4a. and counted on", await text(p));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. the year's end: 0時間0分1秒, then 2028年 (a leap year) whole
  const q = await device(b, "2027-12-31T23:59:59");
  const last = await look(q);
  await clock(q, "2028-01-01T00:00:00", 4000); x = await look(q); // (the app starts afresh as the day turns)
  ok(last.text === "残り0時間0分1秒" && last.name === "2027年" && last.pc === "99%" && x.text === "残り8,784時間0分0秒" && x.name === "2028年" && x.pc === "0%", "5. the year's last second, then 2028年: 残り 8,784時間 0分0秒", { last, x });
  ok(!q.errs.length && !q.real.length, "no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await q.context().close();

  // 6. dark, 320 wide; 7. large words (text 1.35 times): all of it whole
  const r = await device(b, "2027-01-01T09:13:48", { colorScheme: "dark", viewport: { width: 320, height: 700 } });
  x = await look(r);
  ok(x.beside && x.inside && x.side <= 0 && x.color === x.ink && x.color !== x.bg, "6. dark, 320 wide: beside the ring, whole; no sideways scroll", x);
  await r.addStyleTag({ content: "html { font-size: 23px !important; }" }); await wait(r, 500); x = await look(r);
  ok(x.inside && x.lines && x.side <= 0, "7. large words, 320 wide: whole, under the ring if need be", x);
  ok(!r.errs.length && !r.real.length, "dark: no page errors, the real notification server never asked", { errs: r.errs, real: r.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
