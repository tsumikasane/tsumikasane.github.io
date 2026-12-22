// つみあげる (the user's calls, 2026-12-07, the offers on hold gone through one by one: the 2nd 「する」 and the 3rd 「する。
// 積み木で」): a tile's menu (a long press) with no このタイルについて, the whole of it taken out (its dialog, #h6Guide, and each
// tile's words); the menu's other buttons as before (このタイルを隠す, タイルの設定, やめる) and タイルの設定 opening the gear's
// sheet as before; このタイルについて nowhere on the page. つみあげる's icon 積み木 (Lucide's blocks, filled as the others are:
// four blocks, an L of three and a fourth put on, none over another) in the bar at the foot and the page's own mark, as big as
// the other tabs' icons; つみかさね's (the stairs) as it was. 320 wide: the menu inside the screen, no sideways scroll. No
// errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed, T0 } = require("./lib");
const { toTile, allTiles } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const GONE = "このタイルについて";
// every tile shown (ぜんぶ), a ToDo and a link in them
const DATA = {
  todos: [{ id: "t1", title: "レポートを出す", due: "2026-12-07", createdAt: T0 }],
  settings: [{ id: "home", hidden: [], updatedAt: T0 }, { id: "h5links", items: [{ id: "l1", name: "時刻表", url: "https://example.com/" }], updatedAt: T0 }],
};
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", "2026-12-07"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "home"); await wait(p, 1000);
  return p;
}
// a tile's menu opened (a long press, as the browser tells it): its buttons, where it sits; then closed
async function menu(p, k) {
  if ((await toTile(p, k)) === null) return null;
  await p.evaluate((k) => document.querySelector(`#homeTiles > .tile[data-tile="${k}"]`).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), k);
  await wait(p, 350);
  const m = await p.evaluate(() => {
    const d = document.getElementById("h2TileMenu"), r = d?.getBoundingClientRect();
    return { open: !!d?.open, btns: d ? [...d.querySelectorAll("button")].map((x) => x.textContent) : [], guide: !!document.getElementById("h6Guide"),
      box: r ? { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) } : null, w: innerWidth, h: innerHeight };
  });
  await p.keyboard.press("Escape"); await wait(p, 300);
  return m;
}
const plain = (m) => !!m && m.open && !m.btns.includes(GONE) && ["このタイルを隠す", "タイルの設定", "やめる"].every((x) => m.btns.includes(x)) && !m.guide;
// the words anywhere a reader meets them (the page's text and the buttons' and marks' words; not the app's own code)
const said = (p) => p.evaluate((GONE) => {
  const c = document.body.cloneNode(true);
  c.querySelectorAll("script, style").forEach((x) => x.remove());
  const words = [...c.querySelectorAll("[aria-label], [title]")].map((x) => (x.getAttribute("aria-label") || "") + (x.getAttribute("title") || ""));
  return c.textContent.includes(GONE) || words.some((w) => w.includes(GONE));
}, GONE);
// つみあげる's icon: its symbol's blocks (rect, in the 24 box), whether any two are over each other; the tabs' icons
const icon = (p) => p.evaluate(() => {
  const s = document.getElementById("i-stackup"), rs = s ? [...s.querySelectorAll("rect")].map((r) => ["x", "y", "width", "height"].map((a) => +r.getAttribute(a))) : [];
  const over = rs.some((a, i) => rs.some((b, j) => j > i && a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3]));
  const inBox = rs.every(([x, y, w, h]) => x >= 1 && y >= 1 && x + w <= 23 && y + h <= 23);
  const tab = (k) => { const u = document.querySelector(`#menu button[data-tab="${k}"] use`), r = u?.closest("svg").getBoundingClientRect(); return { href: u?.getAttribute("href") ?? null, w: r ? Math.round(r.width) : 0, h: r ? Math.round(r.height) : 0 }; };
  const mark = document.querySelector("#homeDate .page-mark use");
  return { rects: rs.length, paths: s ? s.querySelectorAll("path").length : -1, over, inBox, view: s?.getAttribute("viewBox") ?? null,
    home: tab("home"), cal: tab("calendar"), tsumi: tab("tsumi"), mark: mark?.getAttribute("href") ?? null,
    stairs: document.querySelectorAll("#i-stairs rect").length };
});

(async () => {
  const b = await chromium.launch();

  // 1. 393 wide: every tile shown, each one's menu with no このタイルについて; the other buttons as before; no #h6Guide made
  const p = await device(b);
  const keys = await allTiles(p), menus = {};
  for (const k of keys) menus[k] = await menu(p, k);
  const bad = Object.entries(menus).filter(([, m]) => !plain(m));
  // (きょうの運動, "move", among them till it went into ダイエット's tile, 2026-12-22: homedietmove)
  ok(keys.length >= 7 && !keys.includes("move") && !bad.length, `1. every tile's menu (${keys.length} tiles): no このタイルについて, このタイルを隠す・タイルの設定・やめる as before`, { keys, bad });
  // (the year's ring, h3time, among them till it went to つみかさね's page, 2026-12-09: tsumiyearring; 天気, メモ and リンク,
  // each with its own words then, and きょうのタイムライン, too, 2026-12-09: tsumimoved. Its tiles there have no menu)
  ok(keys.includes("todo") && !["weather", "h4memo", "h5links", "h3line", "h3time"].some((k) => keys.includes(k)), "1. among them ToDo (天気, メモ and リンク, each with its own words then, on つみかさね's page since 2026-12-09)", keys);

  // 2. このタイルについて nowhere on the page (the gear's sheet open too)
  ok(!(await said(p)), "2. このタイルについて nowhere on the page");

  // 3. the menu's タイルの設定: the gear's sheet, its list of tiles, as before; nowhere in it このタイルについて
  await toTile(p, "todo");
  await p.evaluate(() => document.querySelector('#homeTiles > .tile[data-tile="todo"]').dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }))); await wait(p, 350);
  await p.locator("#h2TileGroup button", { hasText: "タイルの設定" }).click(); await wait(p, 800);
  const sheet = await p.evaluate(() => ({ open: !!document.getElementById("daySheet")?.open, list: !!document.getElementById("tileList"), menu: !!document.getElementById("h2TileMenu")?.open }));
  ok(sheet.open && sheet.list && !sheet.menu, "3. タイルの設定: the gear's sheet with its list of tiles (as before)", sheet);
  ok(!(await said(p)), "3. このタイルについて nowhere in the gear's sheet either");
  await p.locator("#sheetDone").click(); await wait(p, 600);

  // 4. つみあげる's icon 積み木: four blocks, no path left (the layers gone), none over another, inside its box
  let i = await icon(p);
  ok(i.rects === 4 && i.paths === 0 && !i.over && i.inBox && i.view === "0 0 24 24", "4. つみあげる's icon: 4 blocks (積み木), none over another, inside its box", i);
  // in the bar at the foot and the page's own mark, the same; as big as the calendar's; つみかさね's stairs as before
  ok(i.home.href === "#i-stackup" && i.mark === "#i-stackup" && i.home.w > 0 && i.home.w === i.cal.w && i.home.h === i.cal.h, "4. the bar's つみあげる and the page's mark: 積み木, as big as カレンダー's", i);
  ok(i.tsumi.href === "#i-stairs" && i.stairs === 6, "4. つみかさね's icon the stairs, as before", i.tsumi);

  // 5. 320 wide: a tile's menu inside the screen, no このタイルについて; no sideways scroll; the icon the same
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  const m = await menu(q, "todo");
  const side = await q.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  ok(plain(m) && m.box.l >= 0 && m.box.r <= m.w && m.box.t >= 0 && m.box.b <= m.h && side <= 0, "5. 320 wide: the menu inside the screen, no このタイルについて; no sideways scroll", { m, side });
  i = await icon(q);
  ok(i.rects === 4 && i.home.href === "#i-stackup" && i.home.w > 0 && i.home.w === i.cal.w, "5. 320 wide: 積み木 in the bar, as big as カレンダー's", i);

  // 6. no errors; the real notification server never asked
  ok([p, q].every((x) => !x.errs.length && !x.real.length), "6. no page errors, the real notification server never asked", [p, q].map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
