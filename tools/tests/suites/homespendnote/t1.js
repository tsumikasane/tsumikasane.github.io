// つみあげる：使えるお金のタイル (the user's call, 2026-12-07: 「つみあげるページの使えるお金タイルの「家計簿で毎月の予算を
// 決めると、今月あといくら使えるかが出ます」の文言を削除して」, the words alone): with no budget, the tile its name
// (使えるお金) and まだ alone, the words nowhere on the page; its name opens 家計簿, as before. With a budget, 「○円」 and
// 「今月あと使える」; over it, 「−○円」 (「今月の予算をこえています」 under it: taken out at the user's call, 2026-12-23, homeokanenosub). Its このタイルについて taken out (the
// user's call, 2026-12-07, homenoabout). 320 wide: the same, no sideways scroll. No errors;
// the real notification server never asked. (Its name 今月の予算 since, 使えるお金 till then, and with a budget the number
// alone, 「今月あと使える」 under it taken out: the user's call, 2026-12-07, homebudgetname. Its tile: お金's 今月の予算
// since the user's call, 2026-12-10, homeokane: 家計簿's, 今月の予算's and バイト's in one; looked at there, the column
// opening 家計簿, the menu お金's)
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
const { toTile } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const GONE = "使えるかが出ます", TILE = '#homeTiles > .tile[data-tile="okane"]', COL = `${TILE} .dt-col[data-col="budget"]`;
const T = (d) => Date.parse(`${d}T12:00:00+09:00`);
const BUDGET = [{ id: "budget", monthly: 60000 }];
const spent = (n) => [{ id: "x1", date: "2026-12-05", kind: "out", category: "食費", amount: n, createdAt: T("2026-12-05") }];
async function device(b, data = {}, o = {}) {
  const p = await phone(b, at("10:00", "2026-12-07"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "home"); await wait(p, 1000);
  return p;
}
// お金's 今月の予算: what is in it (its parts), its name, its big word or number and its unit, the line under it; the
// words anywhere on the page; sideways scroll
async function spend(p) {
  await toTile(p, "okane");
  return p.evaluate(({ GONE, TILE, COL }) => {
    const x = document.querySelector(TILE), c = document.querySelector(COL);
    if (!x || !c) return null;
    const big = c.querySelector(".dt-val");
    return { kids: [...c.children].map((e) => e.classList[0]), name: c.querySelector(".dt-lbl")?.textContent ?? null,
      big: big ? [...big.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("") : null, unit: big?.querySelector("small")?.textContent ?? null,
      sub: c.querySelector(".dt-sub")?.textContent ?? null,
      said: document.body.innerText.includes(GONE) || x.textContent.includes(GONE), side: document.documentElement.scrollWidth - innerWidth };
  }, { GONE, TILE, COL });
}
const BARE = ["dt-lbl", "dt-val"];
const bare = (t) => !!t && J(t.kids) === J(BARE) && t.name === "今月の予算" && t.big === "まだ" && t.unit === null && t.sub === null && !t.said && t.side <= 0;

(async () => {
  const b = await chromium.launch();

  // 1. 393 wide, no budget: 今月の予算 and まだ alone, no 「…今月あといくら使えるかが出ます」 anywhere; no sideways scroll
  const p = await device(b);
  let t = await spend(p);
  ok(bare(t), "1. no budget: 今月の予算 and まだ alone (no 「家計簿で毎月の予算を決めると、今月あといくら使えるかが出ます」)", t);

  // 2. 今月の予算: 家計簿, as before
  await p.click(COL); await wait(p, 900);
  const on = await p.evaluate(() => [document.documentElement.dataset.tab, document.querySelector('#moneyParts button[aria-pressed="true"]')?.dataset.part ?? null]);
  ok(J(on) === J(["money", "book"]), "2. 今月の予算 opens 家計簿", on);

  // 3. a budget of 60,000 and 20,000 spent this month: 40,000 円 (alone since 2026-12-07, homebudgetname)
  const q = await device(b, { settings: BUDGET, expenses: spent(20000) });
  t = await spend(q);
  ok(!!t && J(t.kids) === J(BARE) && t.name === "今月の予算" && t.big === "40,000" && t.unit === "円" && t.sub === null && !t.said && t.side <= 0,
    "3. a budget: 40,000 円", t);

  // 4. 70,000 spent: −10,000 円, the number alone
  const r = await device(b, { settings: BUDGET, expenses: spent(70000) });
  t = await spend(r);
  ok(!!t && t.big === "−10,000" && t.unit === "円" && t.sub === null && !t.said && t.side <= 0, "4. over it: −10,000 円, the number alone", t);

  // 5. its menu (its このタイルについて: taken out at the user's call, 2026-12-07, homenoabout)
  await p.click('.menu button[data-tab="home"]'); await wait(p, 800);
  await toTile(p, "okane");
  await p.evaluate((TILE) => document.querySelector(TILE).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), TILE); await wait(p, 400);
  const about = await p.evaluate(() => ({ menu: !!document.getElementById("h2TileMenu")?.open, items: [...document.querySelectorAll("#h2TileGroup button")].map((x) => x.textContent), guide: !!document.getElementById("h6Guide") }));
  ok(about.menu && !about.items.includes("このタイルについて") && about.items.includes("タイルの設定") && !about.guide, "5. its menu: no このタイルについて (taken out at the user's call, 2026-12-07)", about);
  await p.keyboard.press("Escape"); await wait(p, 300);

  // 6. 320 wide, no budget: the same, no sideways scroll
  const s = await device(b, {}, { viewport: { width: 320, height: 700 } });
  t = await spend(s);
  ok(bare(t), "6. 320 wide, no budget: 今月の予算 and まだ alone; no sideways scroll", t);

  // 7. no errors; the real notification server never asked
  const all = [p, q, r, s];
  ok(all.every((x) => !x.errs.length && !x.real.length), "7. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
