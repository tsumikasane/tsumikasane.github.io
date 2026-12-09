// つみあげる：設定のつみあげるのタイル (the user's call, 2026-12-07: 「つみあげるページの設定の「チェックを付けたタイルが、つみ
// あげるに出ます。≡ を上下にドラッグすると、順番を変えられます。隠したタイルのページは、つみかさねタブの記録の一覧からも開けま
// す。」の文言を削除して」, the words alone): the gear's つみあげるのタイル, its list with nothing under it, タイルの出し方 right
// under it (24px, as タイルの見本 under タイルの出し方's card), the words nowhere (in the sheet, nor on the page). Kept, as
// before: a tile's check taken off, the tile not on つみあげる, checked again, back; ≡ dragged down past the next row, the tile
// after it in the list and on つみあげる; a hidden tile's page (勉強) opened from つみかさね's records (its card, then 勉強のページ
// を開く). 320 wide: the same, no sideways scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { part, allTiles } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const GONE = ["チェックを付けたタイルが、つみあげるに出ます。", "≡ を上下にドラッグすると、順番を変えられます。", "隠したタイルのページは、つみかさねタブの記録の一覧からも開けます。"];
// 勉強, the day before (its card on つみかさね; nothing done today, every tile in まだ)
const data = () => ({ study: [{ id: "s1", date: "2026-11-08", minutes: 60, createdAt: Date.parse("2026-11-08T20:00:00+09:00") }] });
async function device(b, o = {}) {
  const p = await phone(b, at("10:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data(), "home"); await wait(p, 1000);
  return p;
}
// the gear's つみあげるのタイル: its heading, its rows, what comes right after its list, the words anywhere (the page as it
// shows, and the sheet's words, those hidden too), how far タイルの出し方's heading is under the list, and タイルの見本's under
// タイルの出し方's card; sideways scroll
async function look(p) {
  return p.evaluate((GONE) => {
    const g = document.getElementById("tilesGroup"), list = document.getElementById("tileList"), sh = document.getElementById("daySheet");
    const h2 = document.querySelector("#h2Set > h3.group-head"), form2 = document.querySelector("#h2Set > form"), h5 = document.querySelector("#h5Set > h3.group-head");
    const said = (document.body.innerText + "\n" + (g?.textContent || "")).replace(/\u00a0/g, " "); // (≡ and を had a no-break space between them)
    const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
    return { head: g?.querySelector(":scope > h3.group-head")?.textContent || null, rows: list ? list.querySelectorAll(":scope > li").length : 0,
      after: list?.nextElementSibling ? list.nextElementSibling.id || list.nextElementSibling.tagName : null, h2: h2?.textContent || null,
      words: GONE.filter((w) => said.includes(w)), gap: gap(list, h2), gap5: gap(form2, h5),
      side: Math.max(document.documentElement.scrollWidth - innerWidth, sh ? sh.scrollWidth - sh.clientWidth : 0) };
  }, GONE);
}
const bare = (s) => !!s && s.head === "つみあげるのタイル" && s.rows > 10 && s.after === "h2Set" && s.h2 === "タイルの出し方" && !s.words.length
  && s.gap >= 20 && s.gap <= 28 && Math.abs(s.gap - s.gap5) <= 1;
const home = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "home") || {}, P);
const gear = async (p) => { await p.click("#homeSettings"); await wait(p, 700); await p.locator("#tileList").scrollIntoViewIfNeeded(); await wait(p, 300); };
const shut = async (p) => { await p.locator("#sheetDone").click(); await wait(p, 600); };
const listKeys = (p) => p.$$eval("#tileList > li", (l) => l.map((x) => x.dataset.key));
const picked = (p, k) => p.evaluate((k) => document.querySelector(`#tileList li[data-key="${k}"] .tile-pick`)?.getAttribute("aria-checked") ?? null, k);
const pick = async (p, k) => { await p.locator(`#tileList li[data-key="${k}"] .tile-pick`).click(); await wait(p, 400); };
const tab = (p) => p.evaluate(() => document.documentElement.dataset.tab);
// まだ's tiles, in the order they show
const todoTiles = async (p) => { await part(p, "todo"); return p.$$eval("#homeTiles > .tile", (l) => l.map((t) => t.dataset.tile)); };

(async () => {
  const b = await chromium.launch();

  // 1. 393 wide: つみあげるのタイル, its list, nothing under it; タイルの出し方 24px under it, as タイルの見本 under タイルの出し方's card
  const p = await device(b);
  await gear(p);
  let s = await look(p);
  ok(bare(s), "1. つみあげるのタイル: its list, nothing under it (no 「チェックを付けたタイルが、…」); タイルの出し方 24px under it, as タイルの見本", s);
  ok(!!s && s.side <= 0, "1. no sideways scroll", s && s.side);

  // 2. a tile's check taken off (ToDo): unchecked, kept hidden, not on つみあげる; checked again, back
  await pick(p, "todo");
  let h = await home(p), was = await picked(p, "todo");
  await shut(p);
  let tiles = await allTiles(p);
  ok(was === "false" && (h.hidden || []).includes("todo") && !tiles.includes("todo") && tiles.includes("journal"), "2. ToDo's check off: hidden, not on つみあげる", { was, hidden: h.hidden, tiles });
  await gear(p);
  await pick(p, "todo");
  h = await home(p); was = await picked(p, "todo");
  await shut(p);
  tiles = await allTiles(p);
  ok(was === "true" && !(h.hidden || []).includes("todo") && tiles.includes("todo"), "2. checked again: ToDo on つみあげる", { was, hidden: h.hidden, tiles });

  // 3. ≡ dragged down past the next row (ToDo past 日記; 天気 past ToDo till 天気 went to つみかさね's page, 2026-12-09):
  // ToDo after 日記 in the list, kept, and on つみあげる
  const before = await todoTiles(p);
  await gear(p);
  let keys = await listKeys(p);
  const g1 = await p.locator('#tileList li[data-key="todo"] .grip').boundingBox(), g2 = await p.locator('#tileList li[data-key="journal"] .grip').boundingBox();
  await p.mouse.move(g1.x + g1.width / 2, g1.y + g1.height / 2); await p.mouse.down();
  for (let k = 1; k <= 10; k++) { await p.mouse.move(g1.x + g1.width / 2, g1.y + g1.height / 2 + ((g2.y - g1.y) * 1.3 * k) / 10); await wait(p, 30); }
  await p.mouse.up(); await wait(p, 500);
  const keys2 = await listKeys(p);
  h = await home(p);
  await shut(p);
  const after = await todoTiles(p);
  ok(keys.indexOf("todo") + 1 === keys.indexOf("journal") && keys2.indexOf("journal") + 1 === keys2.indexOf("todo") && J(keys2.filter((k) => k !== "todo" && k !== "journal")) === J(keys.filter((k) => k !== "todo" && k !== "journal")),
    "3. ≡ dragged: ToDo after 日記 in the list, the rest as they were", { keys, keys2 });
  ok((h.order || []).indexOf("journal") >= 0 && (h.order || []).indexOf("journal") < (h.order || []).indexOf("todo"), "3. the order kept: 日記, then ToDo", h.order);
  ok(before.indexOf("todo") < before.indexOf("journal") && after.indexOf("journal") >= 0 && after.indexOf("journal") < after.indexOf("todo"), "3. on つみあげる: 日記, then ToDo", { before, after });

  // 4. a hidden tile's page from つみかさね's records: 勉強 hidden, its card on つみかさね, 勉強のページを開く, 勉強's page
  await gear(p);
  await pick(p, "study");
  h = await home(p);
  await shut(p);
  tiles = await allTiles(p);
  await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 900);
  await p.locator('#sumCards .sum-open[data-kind="study"]').click(); await wait(p, 800);
  const list = await tab(p), open = await p.evaluate(() => document.getElementById("recListPage")?.textContent || "");
  await p.click("#recListPage"); await wait(p, 900);
  ok((h.hidden || []).includes("study") && !tiles.includes("study") && list === "reclist" && open === "勉強のページを開く" && (await tab(p)) === "study",
    "4. 勉強 hidden: from つみかさね's 勉強 card, 勉強のページを開く, 勉強's page", { hidden: h.hidden, tiles, list, open });

  // 5. 320 wide: the same, no sideways scroll
  const r = await device(b, { viewport: { width: 320, height: 700 } });
  await gear(r);
  s = await look(r);
  ok(bare(s) && s.side <= 0, "5. 320 wide: つみあげるのタイル's list, nothing under it, タイルの出し方 24px under; no sideways scroll", s);

  // 6. no errors; the real notification server never asked
  const all = [p, r];
  ok(all.every((x) => !x.errs.length && !x.real.length), "6. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
