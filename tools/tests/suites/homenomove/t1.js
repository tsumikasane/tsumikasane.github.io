// つみあげる (the user's call, 2026-12-13: 「タイル全ての「前へ後ろへ」機能を削除して」): a tile held down, its menu with no 前へ
// nor 後ろへ, whichever tile it is; kept: いちばん前へ (none for the first tile, from the second on), このタイルを隠す,
// タイルの設定 and やめる. An order made before kept, the tiles in it; いちばん前へ on the second tile: it first, the others'
// order as it was, kept. 320 dark: the menu within the page. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { part } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-11-14";
async function device(b, data = {}, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "home"); await wait(p, 1000);
  await part(p, "todo");
  return p;
}
const tiles = (p) => p.$$eval("#homeTiles > .tile", (l) => l.map((t) => t.dataset.tile));
// a tile held down (right-clicked, as a long press opens the same): the menu's buttons, its width, sideways scroll; then やめる
async function held(p, k) {
  await p.evaluate((k) => document.querySelector(`#homeTiles > .tile[data-tile="${k}"]`).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), k); await wait(p, 400);
  return p.evaluate(() => {
    const m = document.getElementById("h2TileMenu"), r = m?.getBoundingClientRect();
    return { open: !!m?.open, msg: document.getElementById("h2TileMsg")?.textContent ?? null, items: [...document.querySelectorAll("#h2TileGroup button")].map((x) => x.textContent),
      no: !!document.getElementById("h2TileNo")?.offsetHeight, left: r ? Math.round(r.left) : null, right: r ? Math.round(r.right) : null, side: document.documentElement.scrollWidth - innerWidth };
  });
}
const shut = async (p) => { await p.click("#h2TileNo"); await wait(p, 400); };
const order = (p) => p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "home") || {}).order ?? null, P);
const MOVES = (items) => items.filter((x) => x === "前へ" || x === "後ろへ");
(async () => {
  const b = await chromium.launch();

  // 1. every tile held down: no 前へ nor 後ろへ; いちばん前へ from the second on; このタイルを隠す, タイルの設定, やめる kept
  const p = await device(b);
  const vis = await tiles(p);
  ok(vis.length >= 3, "1. つみあげる's tiles", vis);
  for (const [i, k] of vis.entries()) {
    const m = await held(p, k);
    ok(m.open && MOVES(m.items).length === 0, `1. ${k} held down: no 前へ, no 後ろへ`, m.items);
    ok(m.items.includes("いちばん前へ") === (i > 0), `1. ${k}: いちばん前へ ${i > 0 ? "there" : "none (the first)"}`, m.items);
    ok(m.items.includes("このタイルを隠す") && m.items.includes("タイルの設定") && m.no, `1. ${k}: このタイルを隠す, タイルの設定 and やめる kept`, m.items);
    await shut(p);
  }

  // 2. an order made before: kept, the tiles in it
  const REV = [...vis].reverse();
  const q = await device(b, { settings: [{ id: "home", order: REV, updatedAt: Date.parse(`${DAY}T09:00:00+09:00`) }] });
  let now = await tiles(q);
  ok(J(now) === J(REV) && J(await order(q)) === J(REV), "2. an order made before: kept, the tiles in it", { now, order: await order(q) });

  // 3. いちばん前へ on the second tile: it first, the others as they were; kept after a reload
  const second = now[1];
  let m = await held(q, second);
  ok(m.open && MOVES(m.items).length === 0 && m.items.includes("いちばん前へ"), "3. the second tile held down: いちばん前へ, no 前へ・後ろへ", m.items);
  await q.locator("#h2TileGroup button", { hasText: "いちばん前へ" }).click(); await wait(q, 600);
  const want = [second, ...REV.filter((x) => x !== second)];
  now = await tiles(q);
  const said = await q.evaluate(() => document.body.innerText.includes("をいちばん前に動かしました"));
  ok(J(now) === J(want) && said, "3. いちばん前へ: that tile first, the others as they were", { now, want, said });
  await q.reload(); await wait(q, 1000); await part(q, "todo");
  ok(J(await tiles(q)) === J(want), "3. kept after a reload", await tiles(q));

  // 4. 320 dark: the menu within the page, no 前へ・後ろへ
  const r = await device(b, {}, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const v3 = await tiles(r);
  m = await held(r, v3[1]);
  ok(m.open && MOVES(m.items).length === 0 && m.left >= 0 && m.right <= 320 && m.side <= 0, "4. 320 dark: the menu within the page, no 前へ・後ろへ", m);
  await shut(r);

  // 5. no errors; the real notification server never asked
  const all = [p, q, r];
  ok(all.every((x) => !x.errs.length && !x.real.length), "5. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
