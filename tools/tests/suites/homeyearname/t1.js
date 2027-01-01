// つみあげる：時間の進みのタイルの名前 (the user's call, 2026-12-07: 「つみあげるページの時間の進みタイルの名前を「2026年」みたいに
// その時の年を名前にしてほしい」): its name the year it is, 「2026年」, not 時間の進み; the year its ring is read out by, the
// ring with its per cent alone in it as before. The gear's つみあげるのタイル and its menu (「2026年」のタイル) by
// that name too (its このタイルについて taken out, 2026-12-07). On 2027-01-01 at 0:00, 「2027年」. 時間の進み nowhere. 320 wide: its name whole, no
// sideways scroll. No errors; the real notification server never asked. On つみかさね's page since 2026-12-09 (the user's call,
// tools/tests/suites/tsumiyearring): looked at there by that name; no longer in the gear's つみあげるのタイル, nor with a menu
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const OLD = "時間の進み";
async function device(b, when, o = {}) {
  const p = await phone(b, when, { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, {}, "tsumi"); await wait(p, 1000);
  return p;
}
// the tile: its name and whether it shows whole, the words under its head (the ring's), the year the ring is read out by
// and its per cent; 時間の進み anywhere on the page; sideways scroll
// (what is left of the year beside the ring since 2027-01-01, tsumiyearleft: left out of the words looked at here)
async function look(p) {
  return p.evaluate((OLD) => {
    const t = document.querySelector('#tsTiles > .tile[data-tile="h3time"]');
    if (!t) return null;
    const l = t.querySelector(".tile-head .lbl"), r = t.querySelector(".h3-ring");
    return { name: l?.textContent ?? null, whole: l ? l.scrollWidth <= l.clientWidth + 1 : null,
      rest: [...t.children].filter((x) => !x.classList.contains("tile-head")).map((x) => x.innerText).join("").replace(t.querySelector(".h3-left")?.innerText ?? "", "").replace(/\s+/g, ""),
      ring: r?.getAttribute("aria-label") ?? null, now: r?.getAttribute("aria-valuenow") ?? null,
      old: document.body.innerText.includes(OLD), side: document.documentElement.scrollWidth - innerWidth };
  }, OLD);
}
// the gear's つみあげるのタイル (from つみあげる, then back to つみかさね): the tile's row, its name (none since it went to
// つみかさね's page, 2026-12-09); the rows there; 時間の進み anywhere in the list
async function listed(p) {
  await p.click('.menu button[data-tab="home"]'); await wait(p, 800);
  await p.click("#homeSettings"); await wait(p, 700);
  const r = await p.evaluate((OLD) => ({ name: document.querySelector('#tileList li[data-key="h3time"] .tname')?.firstChild?.textContent ?? null,
    rows: document.querySelectorAll("#tileList li").length, old: (document.getElementById("tileList")?.textContent || "").includes(OLD) }), OLD);
  await p.locator("#sheetDone").click(); await wait(p, 600);
  await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 800);
  return r;
}
// a long press on it (つみあげる's tiles alone have a menu, 「2026年」のタイル its words: none on つみかさね's page; its
// このタイルについて taken out at the user's call, 2026-12-07, homenoabout)
async function menu(p) {
  await p.evaluate(() => document.querySelector('#tsTiles > .tile[data-tile="h3time"]').dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }))); await wait(p, 400);
  const open = await p.evaluate(() => !!document.getElementById("h2TileMenu")?.open);
  const said = await p.evaluate(() => document.body.innerText.includes("このタイルについて") || document.body.innerText.includes("「2026年」のタイル"));
  const guide = await p.evaluate(() => !!document.getElementById("h6Guide"));
  await p.keyboard.press("Escape"); await wait(p, 300);
  return { open, said, guide };
}

(async () => {
  const b = await chromium.launch();

  // 1. 2026-12-07 10:00, 393 wide: 「2026年」 its name, whole; the ring read out by 2026年, 「93%」 alone in it; 時間の進み nowhere
  const p = await device(b, at("10:00", "2026-12-07"));
  let t = await look(p);
  ok(!!t && t.name === "2026年" && t.whole && t.ring === "2026年" && t.now === "93" && t.rest === "93%" && !t.old && t.side <= 0,
    "1. its name 2026年 (the ring's year), 93% alone in the ring; 時間の進み nowhere; no sideways scroll", t);

  // 2. the gear's つみあげるのタイル: no row of it now (on つみかさね's page, 2026-12-09), the others there; no 時間の進み
  const l = await listed(p);
  ok(l.name === null && l.rows > 0 && !l.old, "2. the gear's つみあげるのタイル: no 2026年 row (on つみかさね's page now), no 時間の進み", l);

  // 3. a long press on it: no menu here (「2026年」のタイル was つみあげる's), no このタイルについて
  const m = await menu(p);
  ok(!m.open && !m.said && !m.guide, "3. a long press on it on つみかさね's page: no menu, no このタイルについて", m);

  // 4. 2027-01-01 0:00: 「2027年」, the ring read out by 2027年, 0%; not in the gear's list (on つみかさね's page)
  const q = await device(b, at("00:00", "2027-01-01"));
  t = await look(q);
  const l2 = await listed(q);
  ok(!!t && t.name === "2027年" && t.ring === "2027年" && t.now === "0" && t.rest === "0%" && !t.old && l2.name === null && !l2.old,
    "4. the year's first moment: 2027年, its ring 0%; not in the gear's list", { t, l2 });

  // 5. 320 wide: 2026年 whole, no sideways scroll
  const r = await device(b, at("10:00", "2026-12-07"), { viewport: { width: 320, height: 700 } });
  t = await look(r);
  ok(!!t && t.name === "2026年" && t.whole && t.rest === "93%" && t.side <= 0, "5. 320 wide: 2026年 whole; no sideways scroll", t);

  // 6. no errors; the real notification server never asked
  const all = [p, q, r];
  ok(all.every((x) => !x.errs.length && !x.real.length), "6. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
