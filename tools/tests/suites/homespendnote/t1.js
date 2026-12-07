// つみあげる：使えるお金のタイル (the user's call, 2026-12-07: 「つみあげるページの使えるお金タイルの「家計簿で毎月の予算を
// 決めると、今月あといくら使えるかが出ます」の文言を削除して」, the words alone): with no budget, the tile its name
// (使えるお金) and まだ alone, the words nowhere on the page; its name opens 家計簿, as before. With a budget, 「○円」 and
// 「今月あと使える」; over it, 「−○円」 and 「今月の予算をこえています」, as before. Its このタイルについて kept, 「家計簿の予算の
// 残り。今月あといくら使えるか（給料日からの予算なら、次の給料日まで）」. 320 wide: the same, no sideways scroll. No errors;
// the real notification server never asked. (Its name 今月の予算 since, 使えるお金 till then, and with a budget the number
// alone, 「今月あと使える」 under it taken out: the user's call, 2026-12-07, homebudgetname)
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
const { toTile } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const GONE = "使えるかが出ます", TILE = '#homeTiles > .tile[data-tile="h3spend"]';
const ABOUT = "家計簿の予算の残り。今月あといくら使えるか（給料日からの予算なら、次の給料日まで）";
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
// the tile: what is in it (its parts), its name, its big word or number and its unit, the line under it; the words
// anywhere on the page; sideways scroll
async function spend(p) {
  await toTile(p, "h3spend");
  return p.evaluate(({ GONE, TILE }) => {
    const x = document.querySelector(TILE);
    if (!x) return null;
    const big = x.querySelector(":scope > .big");
    return { kids: [...x.children].map((c) => c.classList[0]), name: x.querySelector(".tile-head .lbl")?.textContent ?? null,
      big: big ? [...big.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("") : null, unit: big?.querySelector("small")?.textContent ?? null,
      sub: x.querySelector(":scope > .sub")?.textContent ?? null,
      said: document.body.innerText.includes(GONE) || x.textContent.includes(GONE), side: document.documentElement.scrollWidth - innerWidth };
  }, { GONE, TILE });
}
const bare = (t) => !!t && J(t.kids) === J(["tile-head", "big"]) && t.name === "今月の予算" && t.big === "まだ" && t.unit === null && t.sub === null && !t.said && t.side <= 0;

(async () => {
  const b = await chromium.launch();

  // 1. 393 wide, no budget: 今月の予算 and まだ alone, no 「…今月あといくら使えるかが出ます」 anywhere; no sideways scroll
  const p = await device(b);
  let t = await spend(p);
  ok(bare(t), "1. no budget: 今月の予算 and まだ alone (no 「家計簿で毎月の予算を決めると、今月あといくら使えるかが出ます」)", t);

  // 2. its name: 家計簿, as before
  await p.click(`${TILE} .tile-head`); await wait(p, 900);
  const on = await p.evaluate(() => document.documentElement.dataset.tab);
  ok(on === "money", "2. its name opens 家計簿", on);

  // 3. a budget of 60,000 and 20,000 spent this month: 40,000 円 (alone since 2026-12-07, homebudgetname)
  const q = await device(b, { settings: BUDGET, expenses: spent(20000) });
  t = await spend(q);
  ok(!!t && J(t.kids) === J(["tile-head", "big"]) && t.name === "今月の予算" && t.big === "40,000" && t.unit === "円" && t.sub === null && !t.said && t.side <= 0,
    "3. a budget: 40,000 円", t);

  // 4. 70,000 spent: −10,000 円, 今月の予算をこえています, as before
  const r = await device(b, { settings: BUDGET, expenses: spent(70000) });
  t = await spend(r);
  ok(!!t && t.big === "−10,000" && t.unit === "円" && t.sub === "今月の予算をこえています" && !t.said && t.side <= 0, "4. over it: −10,000 円, 今月の予算をこえています (as before)", t);

  // 5. its menu's このタイルについて: 「家計簿の予算の残り。今月あといくら使えるか（…）」 kept
  await p.click('.menu button[data-tab="home"]'); await wait(p, 800);
  await toTile(p, "h3spend");
  await p.evaluate((TILE) => document.querySelector(TILE).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), TILE); await wait(p, 400);
  await p.locator("#h2TileGroup button", { hasText: "このタイルについて" }).click(); await wait(p, 500);
  const about = await p.evaluate(() => ({ open: !!document.getElementById("h6Guide")?.open, head: document.getElementById("h6GuideHead")?.textContent ?? null,
    words: document.querySelector("#h6Guide .h6-about")?.textContent ?? null }));
  ok(about.open && about.head === "今月の予算" && about.words === ABOUT, "5. このタイルについて: 「家計簿の予算の残り。今月あといくら使えるか（…）」 kept", about);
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
