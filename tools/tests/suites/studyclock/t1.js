// 勉強's 置き時計 (the user's call, 2026-12-05: 「つみあげるページのその他の「置き時計」について、勉強ページにタイルとして
// 移してほしい」, sent twice, done once): a tile on 勉強's page, under the day's records and above the cards, a whole row: its
// name with the clock's icon, the time (the date with its day of the week under it: taken out, 2026-12-12). Pressed (anywhere on it), the clock as it
// was (the time large, the screen kept on; 閉じる lets it go; its date under the time: taken out at the user's call,
// 2026-12-19, stnoemptyclock). Kept to the minute as it turns (the tile there, its words alone written anew), and past
// midnight too. つみあげる: no その他 under the date (its one item was
// 置き時計), that line not shown, no 置き時計 there. The 勉強 recorded as it was; no sideways scroll at 320; no errors; the
// real notification server never asked
const { chromium } = require("playwright");
const { URL0, P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const at = (s) => new Date(s + "+09:00");
const STUDY = [{ id: "s1", date: "2026-12-05", minutes: 45, note: "単語", createdAt: at("2026-12-05T10:00:00").getTime() }];
async function open(b, when, hash, o = {}) {
  const p = await phone(b, when, { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => {
    window.__pushServer = "https://push.example.test";
    // (the screen kept on: what is asked of it)
    window.__wake = [];
    Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request: async (t) => { window.__wake.push("on:" + t); return { release: async () => { window.__wake.push("off"); } }; } } });
  });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { study: STUDY }, hash); await p.waitForTimeout(900);
  return p;
}
// the tile, and where it is among the page's parts shown
const look = (p) => p.evaluate(() => {
  const t = document.querySelector('#stTiles > .tile[data-tile="stclock"]'), sec = document.getElementById("sec-study");
  const parts = [...sec.children].filter((x) => !x.hidden && x.getClientRects().length).map((x) => x.id || x.className);
  if (!t) return { parts };
  t.__mark = t.__mark || Math.random();
  return { n: document.querySelectorAll("#stTiles > .tile").length, mark: t.__mark, wide: t.classList.contains("wide"),
    name: t.querySelector(".tile-head .lbl")?.textContent, icon: t.querySelector(".tile-head use")?.getAttribute("href"), label: t.querySelector(".tile-head")?.getAttribute("aria-label"),
    big: t.querySelector(".big")?.textContent, word: t.querySelector(".big")?.classList.contains("word"), sub: t.querySelector(".sub")?.textContent,
    w: Math.round(t.getBoundingClientRect().width), formW: Math.round(document.getElementById("studyForm").getBoundingClientRect().width), parts };
});
const clock = (p) => p.evaluate(() => ({ open: !!document.getElementById("h6Clock")?.open, time: document.getElementById("h6CTime")?.textContent, date: document.getElementById("h6CDate")?.textContent, wake: window.__wake.join(",") }));
// pressed in its middle (on its time): its whole card opens it
const pressMiddle = async (p) => { const r = await p.$eval('#stTiles > .tile[data-tile="stclock"]', (t) => { const b = t.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }); await p.mouse.click(r.x, r.y); await p.waitForTimeout(500); };
(async () => {
  const b = await chromium.launch();
  // a phone at 14:15:59, 勉強's page
  let p = await open(b, at("2026-12-05T14:15:59"), "study");
  let a = await look(p);
  // 1. the tile: one, a whole row, 置き時計 with the clock's icon, the time (no date under it since 2026-12-12)
  ok(a.n === 1 && a.wide && a.name === "置き時計" && a.icon === "#i-clock" && a.label === "置き時計を開く", "1. 勉強's page: one tile, 置き時計 (the clock's icon), opening it", a);
  ok(a.big === "14:15" && !a.word && a.sub === undefined, "1. the time (as large as a tile's figure); no date under it (taken out, 2026-12-12)", a);
  ok(a.w === a.formW && a.w > 300, "1. a whole row, as wide as the form", [a.w, a.formW]);
  // 2. under the day's records, above the cards
  const i = a.parts.indexOf("stTiles");
  ok(i > 0 && a.parts[i - 1] === "studyTotal" && a.parts.indexOf("studyList") < i && a.parts.indexOf("studyForm") < i && i < a.parts.indexOf("stStats"), "2. under the day's records (この日 45 分), above the cards", a.parts);
  // 3. the minute turns: the same tile, its time anew
  await p.clock.setFixedTime(at("2026-12-05T14:16:01")); await p.waitForTimeout(1600);
  let a2 = await look(p);
  ok(a2.big === "14:16" && a2.sub === undefined && a2.mark === a.mark && a2.n === 1, "3. the minute turned: 14:16, the same tile (its words alone written anew)", a2);
  // 4. pressed (in its middle): the clock, the screen kept on; 閉じる lets it go
  await pressMiddle(p);
  let c = await clock(p);
  ok(c.open && c.time === "14:16" && c.date === undefined && c.wake === "on:screen", "4. pressed: the clock (the time alone, no date), the screen kept on", c);
  await p.click("#h6CClose"); await p.waitForTimeout(400);
  c = await clock(p);
  ok(!c.open && c.wake === "on:screen,off", "4. 閉じる: closed, let go", c);
  // its head, pressed from the keyboard
  await p.focus('#stTiles .tile-head'); await p.keyboard.press("Enter"); await p.waitForTimeout(500);
  ok((await clock(p)).open, "4. its head from the keyboard: the clock");
  await p.click("#h6CClose"); await p.waitForTimeout(400);
  ok(JSON.stringify(await ls(p, "study")) === JSON.stringify(STUDY), "5. the 勉強 recorded as it was");
  // 6. つみあげる: no その他 under the date, its line not shown, no 置き時計
  await p.goto(URL0 + "#home"); await p.reload(); await p.waitForTimeout(1200);
  const h = await p.evaluate(() => { const h4 = document.getElementById("h4Head"), home = document.getElementById("sec-home"); return { tab: document.documentElement.dataset.tab, more: !!document.getElementById("h6MoreBtn"), menu: !!document.getElementById("h6Menu"), line: h4 ? { hidden: h4.hidden, n: h4.children.length, h: Math.round(h4.getBoundingClientRect().height) } : null, clock: home.innerText.includes("置き時計"), heads: [document.getElementById("h4Head"), document.getElementById("h5Head")].map((x) => x?.innerText || "").join("") }; });
  ok(h.tab === "home" && !h.more && !h.menu && !/その他/.test(h.heads), "6. つみあげる: no その他 under the date (置き時計, its one item, moved)", h);
  ok(h.line && h.line.hidden && h.line.n === 0 && h.line.h === 0, "6. the line under the date: not shown", h.line);
  ok(!h.clock, "6. no 置き時計 on つみあげる");
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 7. past midnight: the day anew on the tile and on the clock. The clock left open across midnight (the app, which starts
  // afresh at midnight, waits while it shows): 0:00 on it (no date since 2026-12-19), and on the tile under it (the same tile)
  p = await open(b, at("2026-12-05T23:59:59"), "study");
  a = await look(p);
  ok(a.big === "23:59" && a.sub === undefined, "7. 23:59 (no date on the tile)", a);
  await pressMiddle(p);
  c = await clock(p);
  ok(c.open && c.time === "23:59" && c.date === undefined, "7. the clock opened at 23:59 (no date)", c);
  await p.clock.setFixedTime(at("2026-12-06T00:00:01")); await p.waitForTimeout(2000);
  c = await clock(p);
  ok(c.open && c.time === "0:00" && c.date === undefined, "7. midnight past, the clock still open: 0:00 (no date)", c);
  a2 = await look(p);
  ok(a2.big === "0:00" && a2.sub === undefined && a2.mark === a.mark, "7. the tile under it: 0:00 (no date), the same tile", a2);
  await p.click("#h6CClose"); await p.waitForTimeout(300);
  ok(!p.errs.length && !p.real.length, "no page errors (midnight), the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // and with nothing open: the app starting afresh at midnight (as it does), the tile with the new day
  p = await open(b, at("2026-12-05T23:59:59"), "study");
  const loaded = p.waitForEvent("load", { timeout: 8000 }).catch(() => null);
  await p.clock.setFixedTime(at("2026-12-06T00:00:01")); await loaded; await p.waitForTimeout(1200);
  a2 = await look(p);
  ok(a2.n === 1 && a2.big === "0:00" && a2.sub === undefined, "7. midnight past, nothing open: 0:00 (no date)", a2);
  ok(!p.errs.length && !p.real.length, "no page errors (midnight, afresh), the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 8. 320 wide and dark: the tile on its row, nothing wider than the screen
  p = await open(b, at("2026-12-05T09:05:00"), "study", { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  a = await look(p);
  const wide = await p.evaluate(() => document.documentElement.scrollWidth);
  ok(a.n === 1 && a.big === "9:05" && a.w === a.formW && wide <= 320, "8. 320 wide, dark: the tile on its row, no sideways scroll", { a, wide });
  ok(!p.errs.length && !p.real.length, "no page errors (320), the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
