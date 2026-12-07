// つみあげる：お金のタイル (the user's call, 2026-12-07: 「つみあげるページの使えるお金タイルの「今月あと使える」の文言を
// 削除して」, the words alone, and 「つみあげるページのお金タイルのタイトル「使えるお金」を「今月の予算」というタイトルに変更して」):
// its name 今月の予算, 使えるお金 nowhere (the tile's head, the gear's list of tiles, its menu, このタイルについて). With a
// month's budget, the number alone, no 「今月あと使える」 under it; over it, 「今月の予算をこえています」, and from a payday,
// 「給料日（12/25）まであと使える」, kept; with no budget, its name and まだ alone. Its name opens 家計簿. 320 wide: the same,
// no sideways scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
const { toTile } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const NAME = "今月の予算", OLD = "使えるお金", GONE = "今月あと使える", TILE = '#homeTiles > .tile[data-tile="h3spend"]';
const ABOUT = "家計簿の予算の残り。今月あといくら使えるか（給料日からの予算なら、次の給料日まで）";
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
// the tile: what is in it (its parts), its name and its head's label, its number and unit, the line under it; the words
// gone and the old name anywhere on the page; sideways scroll
async function money(p) {
  await toTile(p, "h3spend");
  return p.evaluate(({ GONE, OLD, TILE }) => {
    const x = document.querySelector(TILE);
    if (!x) return null;
    const big = x.querySelector(":scope > .big"), page = document.body.innerText;
    return { kids: [...x.children].map((c) => c.classList[0]), name: x.querySelector(".tile-head .lbl")?.textContent ?? null,
      label: x.querySelector(".tile-head")?.getAttribute("aria-label") ?? null,
      big: big ? [...big.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("") : null, unit: big?.querySelector("small")?.textContent ?? null,
      sub: x.querySelector(":scope > .sub")?.textContent ?? null, said: page.includes(GONE) || x.textContent.includes(GONE),
      old: page.includes(OLD) || x.textContent.includes(OLD), side: document.documentElement.scrollWidth - innerWidth };
  }, { GONE, OLD, TILE });
}
const named = (t) => !!t && t.name === NAME && t.label === NAME + "を開く" && !t.old && !t.said && t.side <= 0;
// the gear's つみあげるのタイル: the tile's row, its name; 使えるお金 anywhere in the list
async function listed(p) {
  await p.click("#homeSettings"); await wait(p, 700);
  const r = await p.evaluate((OLD) => ({ name: document.querySelector('#tileList li[data-key="h3spend"] .tname')?.firstChild?.textContent ?? null,
    old: (document.getElementById("tileList")?.textContent || "").includes(OLD) }), OLD);
  await p.locator("#sheetDone").click(); await wait(p, 600);
  return r;
}
// its menu (a long press): the words over it; its このタイルについて, the head and the words
async function menu(p) {
  await toTile(p, "h3spend");
  await p.evaluate((TILE) => document.querySelector(TILE).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), TILE); await wait(p, 400);
  const msg = await p.evaluate(() => document.getElementById("h2TileMsg")?.textContent ?? null);
  await p.locator("#h2TileGroup button", { hasText: "このタイルについて" }).click(); await wait(p, 500);
  const about = await p.evaluate(() => ({ open: !!document.getElementById("h6Guide")?.open, head: document.getElementById("h6GuideHead")?.textContent ?? null,
    words: document.querySelector("#h6Guide .h6-about")?.textContent ?? null }));
  await p.keyboard.press("Escape"); await wait(p, 300);
  return { msg, about };
}

(async () => {
  const b = await chromium.launch();

  // 1. 393 wide, a month's budget of 60,000, 20,000 spent: 今月の予算, 40,000 円 alone (no 「今月あと使える」); 使えるお金 nowhere
  const p = await device(b, MONTH(20000));
  let t = await money(p);
  ok(named(t) && J(t.kids) === J(["tile-head", "big"]) && t.big === "40,000" && t.unit === "円" && t.sub === null,
    "1. 今月の予算: 40,000 円 alone, no 「今月あと使える」 (使えるお金 nowhere)", t);

  // 2. the gear's list of tiles, its menu and このタイルについて: 今月の予算 (the words about it kept)
  const l = await listed(p);
  ok(l.name === NAME && !l.old, "2. the gear's list of tiles: 今月の予算 (no 使えるお金)", l);
  const m = await menu(p);
  ok(m.msg === `「${NAME}」のタイル` && m.about.open && m.about.head === NAME && m.about.words === ABOUT, "2. its menu and このタイルについて: 今月の予算, the words about it kept", m);

  // 3. its name: 家計簿, as before
  await toTile(p, "h3spend");
  await p.click(`${TILE} .tile-head`); await wait(p, 900);
  const on = await p.evaluate(() => document.documentElement.dataset.tab);
  ok(on === "money", "3. its name opens 家計簿", on);

  // 4. 70,000 spent: −10,000 円, 「今月の予算をこえています」 kept
  const q = await device(b, MONTH(70000));
  t = await money(q);
  ok(named(t) && t.big === "−10,000" && t.unit === "円" && t.sub === "今月の予算をこえています", "4. over it: −10,000 円, 今月の予算をこえています (kept)", t);

  // 5. a budget from the payday (the 25th): 40,000 円, 「給料日（12/25）まであと使える」 kept
  const r = await device(b, PAY);
  t = await money(r);
  ok(named(t) && t.big === "40,000" && t.unit === "円" && t.sub === "給料日（12/25）まであと使える", "5. from the payday: 40,000 円, 給料日（12/25）まであと使える (kept)", t);

  // 6. no budget: 今月の予算 and まだ alone
  const s = await device(b);
  t = await money(s);
  ok(named(t) && J(t.kids) === J(["tile-head", "big"]) && t.big === "まだ" && t.unit === null && t.sub === null, "6. no budget: 今月の予算 and まだ alone", t);

  // 7. 320 wide, a month's budget: as at 1, no sideways scroll
  const w = await device(b, MONTH(20000), { viewport: { width: 320, height: 700 } });
  t = await money(w);
  ok(named(t) && J(t.kids) === J(["tile-head", "big"]) && t.big === "40,000" && t.unit === "円" && t.sub === null, "7. 320 wide: 今月の予算, 40,000 円 alone; no sideways scroll", t);

  // 8. no errors; the real notification server never asked
  const all = [p, q, r, s, w];
  ok(all.every((x) => !x.errs.length && !x.real.length), "8. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
