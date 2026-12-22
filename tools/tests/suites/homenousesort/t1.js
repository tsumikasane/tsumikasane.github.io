// つみあげる (the user's call, 2026-12-07: 「つみあげるページの設定の「よく使う順 / タイルを、よく使う順に並べる」機能を削除して」,
// the feature itself): in the gear's sheet, no よく使う順, no タイルを、よく使う順に並べる, no 「この端末でよく押すタイル：…」
// nor 「この端末でタイルを押した回数から並べます。…」 under it (タイルの見本 right before 天気); the presses on the tiles
// counted no more; what a device counted before (h6use) and an order made before kept as they are. Kept, as before: the
// tiles' list in that order (its 長押し menu's いちばん前へ taken out at the user's call, 2026-12-15, homenofront: none, the
// order as it was). 320 wide: no sideways scroll. No
// errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { part } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-11-14";
const USES = { journal: 5, todo: 3 }; // (what this device counted before)
const HEADS = ["つみあげるのタイル", "タイルの出し方", "タイルの見本"]; // (天気's places: in 天気's own settings since 2026-12-19)
const GONE = /よく使う順|この端末でよく押すタイル|押した回数/;
async function device(b, data = {}, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "home");
  await p.evaluate(({ P, USES }) => localStorage.setItem(P + "h6use", JSON.stringify(USES)), { P, USES });
  await p.reload(); await wait(p, 1000);
  return p;
}
// the gear's sheet: its groups' heads (shown), its words, what follows その5's (#h5Set), the tiles' list, sideways scroll
async function gear(p) {
  await p.click("#homeSettings"); await wait(p, 700);
  return p.evaluate(() => {
    const s = document.getElementById("daySheet"), after = document.getElementById("h5Set")?.nextElementSibling;
    return { heads: [...s.querySelectorAll("h3.group-head")].filter((h) => h.offsetParent).map((h) => h.textContent.trim()), text: s.innerText,
      els: [...document.querySelectorAll("#h6Set, #h6SortUse, #h6UseNote")].map((x) => x.id), after: after ? after.tagName + ":" + after.textContent.trim() : null,
      list: [...document.querySelectorAll("#tileList li[data-key]")].map((li) => li.dataset.key), side: document.documentElement.scrollWidth - innerWidth };
  });
}
const shut = async (p) => { await p.keyboard.press("Escape"); await wait(p, 500); };
const kept = (p) => p.evaluate((P) => ({ uses: localStorage.getItem(P + "h6use"), order: (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "home") || {}).order ?? null }), P);
// a tile's head pressed (its page opened), and つみあげる again
async function press(p, k) {
  await part(p, "todo");
  const head = p.locator(`#homeTiles > .tile[data-tile="${k}"] .tile-head`);
  if (!(await head.count())) return false;
  await head.click(); await wait(p, 700);
  await p.click('.menu button[data-tab="home"]'); await wait(p, 700);
  return true;
}
(async () => {
  const b = await chromium.launch();

  // 1. the gear's sheet: no よく使う順 and nothing of it; タイルの見本 last; the tiles' list there
  const p = await device(b);
  let g = await gear(p);
  ok(J(g.heads) === J(HEADS) && !GONE.test(g.text) && !g.text.includes("タイルを、よく使う順に並べる") && !g.els.length, "1. the gear's sheet: no よく使う順 (nor タイルを、よく使う順に並べる, nor the counts under it)", { heads: g.heads, els: g.els });
  ok(g.after === null && g.list.length >= 5, "1. nothing after タイルの見本's group; the tiles' list there", { after: g.after, list: g.list.length });
  ok(g.side <= 0, "1. no sideways scroll", g.side);
  const DEF = g.list;
  await shut(p);

  // 2. tiles pressed (日記's and ToDo's heads): counted no more; what was counted before as it was
  const pressed = [await press(p, "journal"), await press(p, "todo")];
  let k = await kept(p);
  ok(pressed.every(Boolean) && k.uses === J(USES), "2. tiles pressed: counted no more, what was counted before left as it is", { pressed, uses: k.uses });

  // 3. an order made before (the tiles' list reversed): kept, the tiles' list in it; tiles pressed, still as it was
  const REV = [...DEF].reverse();
  const q = await device(b, { settings: [{ id: "home", order: REV, updatedAt: Date.parse(`${DAY}T09:00:00+09:00`) }] });
  g = await gear(q);
  ok(J(g.list) === J(REV) && !GONE.test(g.text), "3. an order made before: the tiles' list in it", { list: g.list });
  await shut(q);
  await press(q, "journal");
  k = await kept(q);
  ok(J(k.order) === J(REV) && k.uses === J(USES), "3. tiles pressed: the order and the counts as they were", k);

  // 4. a tile's 長押し menu: no いちばん前へ (taken out at the user's call, 2026-12-15); the tiles as they were (after a reload
  // first: 日記, opened at 3, goes to 完了 at the next draw, the menu's shutting one)
  await q.reload(); await wait(q, 1000);
  await part(q, "todo");
  const vis = await q.$$eval("#homeTiles > .tile", (l) => l.map((t) => t.dataset.tile));
  const third = vis[2];
  await q.evaluate((k) => document.querySelector(`#homeTiles > .tile[data-tile="${k}"]`).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), third); await wait(q, 400);
  const items = await q.$$eval("#h2TileGroup button", (l) => l.map((x) => x.textContent));
  await q.click("#h2TileNo"); await wait(q, 400);
  const vis2 = await q.$$eval("#homeTiles > .tile", (l) => l.map((t) => t.dataset.tile));
  ok(!!third && items.length > 0 && !items.includes("いちばん前へ") && J(vis2) === J(vis), "4. 長押し: no いちばん前へ; the tiles as they were", { items, now: vis2.slice(0, 3) });

  // 5. 320 wide: the gear's sheet as at 1, no sideways scroll
  const r = await device(b, {}, { viewport: { width: 320, height: 700 } });
  g = await gear(r);
  ok(J(g.heads) === J(HEADS) && !GONE.test(g.text) && g.side <= 0, "5. 320 wide: no よく使う順; no sideways scroll", { heads: g.heads, side: g.side });

  // 6. no errors; the real notification server never asked
  const all = [p, q, r];
  ok(all.every((x) => !x.errs.length && !x.real.length), "6. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
