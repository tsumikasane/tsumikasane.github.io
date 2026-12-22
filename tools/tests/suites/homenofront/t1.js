// つみあげる (the user's call, 2026-12-15: 「8と9やって」, 8: the tile long-press menu's いちばん前へ taken out, the feature
// with it): every tile held down, no いちばん前へ in its menu and no 「…をいちばん前に動かしました」; このタイルを隠す, タイルの設定,
// やめる and the 「…」のタイル words kept. An order made before kept as it was: after the menu opened and shut, and after a
// reload; the gear's tile list (≡ to reorder) in the same order. 320 dark: the menu within the page, no sideways scroll.
// No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { part } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-15";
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
// a tile held down (right-clicked, as a long press opens the same): the menu's words and buttons, its width, sideways scroll
async function held(p, k) {
  await p.evaluate((k) => document.querySelector(`#homeTiles > .tile[data-tile="${k}"]`).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), k); await wait(p, 400);
  return p.evaluate(() => {
    const m = document.getElementById("h2TileMenu"), r = m?.getBoundingClientRect();
    return { open: !!m?.open, msg: document.getElementById("h2TileMsg")?.textContent ?? null, items: [...document.querySelectorAll("#h2TileGroup button")].map((x) => x.textContent.trim()),
      no: !!document.getElementById("h2TileNo")?.offsetHeight, left: r ? Math.round(r.left) : null, right: r ? Math.round(r.right) : null, side: document.documentElement.scrollWidth - innerWidth };
  });
}
const shut = async (p) => { await p.click("#h2TileNo"); await wait(p, 400); };
const moved = (p) => p.evaluate(() => document.body.innerText.includes("いちばん前に動かしました"));
const order = (p) => p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "home") || {}).order ?? null, P);
// the gear's tile list (≡ dragged to reorder): its tiles in order, the ≡ handles; then shut
async function gear(p) {
  await p.click("#homeSettings"); await wait(p, 700);
  const g = await p.evaluate(() => ({ list: [...document.querySelectorAll("#tileList li[data-key]")].map((li) => li.dataset.key) }));
  await p.keyboard.press("Escape"); await wait(p, 500);
  return g;
}
(async () => {
  const b = await chromium.launch();

  // 1. every tile held down: no いちばん前へ; このタイルを隠す, タイルの設定, やめる, 「…」のタイル kept; no 「いちばん前に動かしました」
  const p = await device(b);
  const vis = await tiles(p);
  ok(vis.length >= 3, "1. つみあげる's tiles", vis);
  for (const k of vis) {
    const m = await held(p, k);
    ok(m.open && !m.items.includes("いちばん前へ") && !m.items.some((x) => x.includes("前へ")), `1. ${k} held down: no いちばん前へ`, m.items);
    ok(m.items.includes("このタイルを隠す") && m.items.includes("タイルの設定") && m.no && /^「.+」のタイル/.test(m.msg || ""), `1. ${k}: このタイルを隠す, タイルの設定, やめる and its words kept`, m);
    await shut(p);
  }
  ok(!(await moved(p)) && J(await tiles(p)) === J(vis), "1. no 「いちばん前に動かしました」; the tiles as they were", await tiles(p));

  // 2. an order made before: the tiles in it; kept after every menu opened and shut
  const REV = [...vis].reverse();
  if (REV[0] === "h4sleep") REV.push(REV.shift()); // (half a row: last, not alone over a whole one, where the next half would come up beside it; 目標 was beside it till 2026-12-22)
  const q = await device(b, { settings: [{ id: "home", order: REV, updatedAt: Date.parse(`${DAY}T09:00:00+09:00`) }] });
  ok(J(await tiles(q)) === J(REV) && J(await order(q)) === J(REV), "2. an order made before: the tiles in it", { now: await tiles(q), order: await order(q) });
  for (const k of REV.slice(1)) { const m = await held(q, k); ok(!m.items.includes("いちばん前へ"), `2. ${k} (not first) held down: no いちばん前へ`, m.items); await shut(q); }
  ok(J(await tiles(q)) === J(REV) && J(await order(q)) === J(REV) && !(await moved(q)), "2. the order kept after the menus opened and shut", { now: await tiles(q), order: await order(q) });

  // 3. kept after a reload; the gear's tile list in the same order (≡ there still reorders them)
  await q.reload(); await wait(q, 1000); await part(q, "todo");
  ok(J(await tiles(q)) === J(REV) && J(await order(q)) === J(REV), "3. the order kept after a reload", await tiles(q));
  const g = await gear(q);
  const inList = g.list.filter((k) => REV.includes(k));
  ok(J(inList) === J(REV), "3. the gear's tile list in the same order", g.list);

  // 4. 320 dark: the menu within the page, no いちばん前へ, no sideways scroll
  const r = await device(b, {}, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const v3 = await tiles(r);
  const m4 = await held(r, v3[1]);
  ok(m4.open && !m4.items.includes("いちばん前へ") && m4.left >= 0 && m4.right <= 320 && m4.side <= 0, "4. 320 dark: the menu within the page, no いちばん前へ", m4);
  await shut(r);

  // 5. no errors; the real notification server never asked
  const all = [p, q, r];
  ok(all.every((x) => !x.errs.length && !x.real.length), "5. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
