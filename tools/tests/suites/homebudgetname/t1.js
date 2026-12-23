// つみあげる：お金のタイル (the user's call, 2026-12-07: 「つみあげるページの使えるお金タイルの「今月あと使える」の文言を
// 削除して」, the words alone, and 「つみあげるページのお金タイルのタイトル「使えるお金」を「今月の予算」というタイトルに変更して」):
// its name 今月の予算, 使えるお金 nowhere (the tile's head, the gear's list of tiles, its menu; このタイルについて taken out, 2026-12-07). With a
// month's budget, the number alone, no 「今月あと使える」 under it; over it, the number alone, signed (「今月の予算をこえています」 taken out, 2026-12-23, homeokanenosub), and from a payday,
// 「給料日（12/25）まであと使える」, kept; with no budget, its name and まだ alone. Its name opens 家計簿. 320 wide: the same,
// no sideways scroll. No errors; the real notification server never asked. (Its tile: お金's 今月の予算 since the user's
// call, 2026-12-10, homeokane: 家計簿's, 今月の予算's and バイト's in one, お金 in the gear's list and its menu; looked at
// there, its name the column's, the column opening 家計簿)
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
const { toTile } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const NAME = "今月の予算", OLD = "使えるお金", GONE = "今月あと使える", TILE = '#homeTiles > .tile[data-tile="okane"]', COL = `${TILE} .dt-col[data-col="budget"]`;
const T = (d) => Date.parse(`${d}T12:00:00+09:00`);
const spent = (n) => [{ id: "x1", date: "2026-12-05", kind: "out", category: "食費", amount: n, createdAt: T("2026-12-05") }];
const MONTH = (n) => ({ settings: [{ id: "budget", monthly: 60000 }], expenses: spent(n) });
// a budget from the payday (the 25th: the last 11/25, the next 12/25)
const PAY = { settings: [{ id: "budget", monthly: 60000, start: "pay" }, { id: "jobs", items: [{ id: "j1", name: "バイト先A", wage: 1000, fare: 0, cutoff: 0, payday: 25, color: "blue" }], updatedAt: T("2026-12-01") }],
  expenses: spent(20000) };
async function device(b, data = {}, o = {}) {
  const p = await phone(b, at("10:00", "2026-12-07"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "home"); await wait(p, 1000);
  return p;
}
// お金's 今月の予算: what is in it (its parts), its name, its number and unit, the line under it; the words gone and the
// old name anywhere on the page; sideways scroll
async function money(p) {
  await toTile(p, "okane");
  return p.evaluate(({ GONE, OLD, TILE, COL }) => {
    const x = document.querySelector(TILE), c = document.querySelector(COL);
    if (!x || !c) return null;
    const big = c.querySelector(".dt-val"), page = document.body.innerText;
    return { kids: [...c.children].map((e) => e.classList[0]), name: c.querySelector(".dt-lbl")?.textContent ?? null,
      big: big ? [...big.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("") : null, unit: big?.querySelector("small")?.textContent ?? null,
      sub: c.querySelector(".dt-sub")?.textContent ?? null, said: page.includes(GONE) || x.textContent.includes(GONE),
      old: page.includes(OLD) || x.textContent.includes(OLD), side: document.documentElement.scrollWidth - innerWidth };
  }, { GONE, OLD, TILE, COL });
}
const named = (t) => !!t && t.name === NAME && !t.old && !t.said && t.side <= 0;
const BARE = ["dt-lbl", "dt-val"];
// the gear's つみあげるのタイル: お金's row, its name; 今月の予算's row (none since 2026-12-10); 使えるお金 anywhere in the list
async function listed(p) {
  await p.click("#homeSettings"); await wait(p, 700);
  const r = await p.evaluate((OLD) => ({ name: document.querySelector('#tileList li[data-key="okane"] .tname')?.firstChild?.textContent ?? null,
    own: !!document.querySelector('#tileList li[data-key="h3spend"]'), old: (document.getElementById("tileList")?.textContent || "").includes(OLD) }), OLD);
  await p.locator("#sheetDone").click(); await wait(p, 600);
  return r;
}
// its menu (a long press): the words over it and its buttons (its このタイルについて: taken out at the user's call,
// 2026-12-07, homenoabout)
async function menu(p) {
  await toTile(p, "okane");
  await p.evaluate((TILE) => document.querySelector(TILE).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), TILE); await wait(p, 400);
  const msg = await p.evaluate(() => document.getElementById("h2TileMsg")?.textContent ?? null);
  const items = await p.evaluate(() => [...document.querySelectorAll("#h2TileGroup button")].map((x) => x.textContent));
  const guide = await p.evaluate(() => !!document.getElementById("h6Guide"));
  await p.keyboard.press("Escape"); await wait(p, 300);
  return { msg, items, guide };
}

(async () => {
  const b = await chromium.launch();

  // 1. 393 wide, a month's budget of 60,000, 20,000 spent: 今月の予算, 40,000 円 alone (no 「今月あと使える」); 使えるお金 nowhere
  const p = await device(b, MONTH(20000));
  let t = await money(p);
  ok(named(t) && J(t.kids) === J(BARE) && t.big === "40,000" && t.unit === "円" && t.sub === null,
    "1. 今月の予算 (お金's): 40,000 円 alone, no 「今月あと使える」 (使えるお金 nowhere)", t);

  // 2. the gear's list of tiles and its menu: 今月の予算 (its このタイルについて: taken out at the user's call, 2026-12-07)
  const l = await listed(p);
  ok(l.name === "お金" && !l.own && !l.old, "2. the gear's list of tiles: お金 (今月の予算's own row gone with its tile; no 使えるお金)", l);
  const m = await menu(p);
  ok(m.msg === "「お金」のタイル" && !m.items.includes("このタイルについて") && m.items.includes("タイルの設定") && !m.guide, "2. its menu: お金's, no このタイルについて (taken out)", m);

  // 3. 今月の予算: 家計簿, as before
  await toTile(p, "okane");
  await p.click(COL); await wait(p, 900);
  const on = await p.evaluate(() => [document.documentElement.dataset.tab, document.querySelector('#moneyParts button[aria-pressed="true"]')?.dataset.part ?? null]);
  ok(J(on) === J(["money", "book"]), "3. 今月の予算 opens 家計簿", on);

  // 4. 70,000 spent: −10,000 円, the number alone (「今月の予算をこえています」 taken out at the user's call, 2026-12-23)
  const q = await device(b, MONTH(70000));
  t = await money(q);
  ok(named(t) && t.big === "−10,000" && t.unit === "円" && t.sub === null, "4. over it: −10,000 円, the number alone", t);

  // 5. a budget from the payday (the 25th): 40,000 円, 「給料日（12/25）まであと使える」 kept
  const r = await device(b, PAY);
  t = await money(r);
  ok(named(t) && t.big === "40,000" && t.unit === "円" && t.sub === "給料日（12/25）まであと使える", "5. from the payday: 40,000 円, 給料日（12/25）まであと使える (kept)", t);

  // 6. no budget: 今月の予算 and まだ alone
  const s = await device(b);
  t = await money(s);
  ok(named(t) && J(t.kids) === J(BARE) && t.big === "まだ" && t.unit === null && t.sub === null, "6. no budget: 今月の予算 and まだ alone", t);

  // 7. 320 wide, a month's budget: as at 1, no sideways scroll
  const w = await device(b, MONTH(20000), { viewport: { width: 320, height: 700 } });
  t = await money(w);
  ok(named(t) && J(t.kids) === J(BARE) && t.big === "40,000" && t.unit === "円" && t.sub === null, "7. 320 wide: 今月の予算, 40,000 円 alone; no sideways scroll", t);

  // 8. no errors; the real notification server never asked
  const all = [p, q, r, s, w];
  ok(all.every((x) => !x.errs.length && !x.real.length), "8. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
