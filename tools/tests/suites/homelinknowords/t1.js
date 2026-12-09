// つみあげる's リンク tile (the user's call, 2026-12-06: 「つみあげるページのリンクタイルの「大学のページや時刻表など、よく開く
// サイトを並べておけます」という文言を削除して」, asked twice): with no link, no words under its title (not on the page at
// all), the ＋ alone; the ＋ as before (the form opened, a link put in and shown as before); all taken away, still no words.
// (このタイルについて: taken out at the user's call, 2026-12-07, homenoabout). At 320 wide the ＋ inside the tile, no words,
// no sideways scroll. No errors; the real notification server never asked, no site opened
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
// (the tile on つみかさね's page since the user's call, 2026-12-09: 「つみあげるページのメモタイルとリンクタイルをつみかさねページの
// ほうに移して」. Looked for there, つみかさね's page shown, in place of つみあげる's まだ・完了)
const toTile = async (p, k) => {
  if ((await p.evaluate(() => document.documentElement.dataset.tab)) !== "tsumi") { await p.click('.menu button[data-tab="tsumi"]'); await p.waitForTimeout(800); }
  return (await p.$(`#tsTiles > .tile[data-tile="${k}"]`)) ? "tsumi" : null;
};
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-06";
const WORDS = ["大学のページや時刻表など", "よく開くサイトを並べておけます"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const TILE = '#tsTiles > .tile[data-tile="h5links"]';
const look = (p) => p.evaluate(({ TILE, WORDS }) => {
  const t = document.querySelector(TILE);
  if (!t) return null;
  const b = t.querySelector(".h5-edit-btn"), r = b?.getBoundingClientRect(), tr = t.getBoundingClientRect();
  return { head: t.querySelector(".tile-head")?.textContent.trim() ?? null, sub: t.querySelector(".sub")?.textContent ?? null,
    words: WORDS.filter((w) => t.textContent.includes(w) || document.body.innerText.includes(w)),
    plus: b && b.classList.contains("h5-plus") ? { label: b.getAttribute("aria-label"), icon: !!b.querySelector('use[href="#i-plus"]'), w: Math.round(r.width), h: Math.round(r.height),
      inTile: r.left >= tr.left - 0.5 && r.right <= tr.right + 0.5 } : null,
    edit: b?.textContent ?? null, links: [...t.querySelectorAll(".h5-links > li a.h5-link")].map((a) => a.textContent), form: !!t.querySelector("form.h5-add"),
    wide: document.documentElement.scrollWidth > innerWidth };
}, { TILE, WORDS });
const noneOk = (t) => !!t && t.head === "リンク" && t.sub === null && !t.words.length && !t.form && !t.links.length && !!t.plus
  && t.plus.label === "リンクを足す" && t.plus.icon && t.plus.w >= 44 && t.plus.h >= 44 && t.plus.inTile && !t.wide;
const saved = async (p) => (((await ls(p, "settings")).find((x) => x.id === "h5links") || {}).items || []).map((x) => [x.name, x.url]);
async function device(b, size) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...(size ? { viewport: size } : {}) });
  p.real = []; p.sites = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  // the links' sites: a page of the test's own, never the real ones (none is to be opened here)
  await p.context().route((u) => /(^|\.)example\.(com|org|ac\.jp)$/.test(u.hostname), (r) => { p.sites.push(r.request().url()); return r.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><p>site</p>" }); });
  await seed(p, {}, "tsumi"); await wait(p, 1200);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. none: the title and the ＋ alone, no words (on the tile or anywhere on the page)
  ok((await toTile(p, "h5links")) !== null, "the リンク tile on つみかさね's page");
  let t = await look(p);
  ok(noneOk(t), "1. none: 「リンク」 and the ＋ alone, no 「大学のページや時刻表など、よく開くサイトを並べておけます」", t);

  // 2. the ＋ as before: the form, a link put in, shown as before (編集 under it), no words
  await p.click(`${TILE} .h5-edit-btn`); await wait(p, 400);
  ok((await look(p)).form && (await p.evaluate(() => document.activeElement?.id || "")) === "h5LinkName", "2. ＋ pressed: the form, the name to type in");
  await p.fill("#h5LinkName", "大学"); await p.fill("#h5LinkUrl", "example.ac.jp/portal"); await p.click(`${TILE} .h5-add-go`); await wait(p, 500);
  await p.click(`${TILE} .h5-done`); await wait(p, 600); await toTile(p, "h5links");
  t = await look(p);
  ok(t && JSON.stringify(t.links) === '["大学"]' && t.edit === "編集" && !t.plus && t.sub === null && !t.words.length, "2. 大学 put in: the list and 編集 as before, no words", t);
  ok(JSON.stringify(await saved(p)) === JSON.stringify([["大学", "https://example.ac.jp/portal"]]), "2. saved as before", await saved(p));

  // 3. all taken away: none again, still no words, the ＋ there
  await p.click(`${TILE} .h5-edit-btn`); await wait(p, 400);
  await p.click(`${TILE} .h5-del[aria-label="「大学」を消す"]`); await wait(p, 500);
  await p.click(`${TILE} .h5-done`); await wait(p, 600); await toTile(p, "h5links");
  t = await look(p);
  ok(noneOk(t) && JSON.stringify(await saved(p)) === "[]", "3. all taken away: the ＋ alone again, no words, none saved", t);

  // 4. its menu (its このタイルについて: taken out at the user's call, 2026-12-07, homenoabout)
  await p.evaluate((TILE) => document.querySelector(TILE).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), TILE); await wait(p, 400);
  const about = await p.evaluate(() => ({ menu: !!document.getElementById("h2TileMenu")?.open, items: [...document.querySelectorAll("#h2TileGroup button")].map((x) => x.textContent), guide: !!document.getElementById("h6Guide") }));
  ok(!about.menu && !about.guide, "4. no menu on つみかさね\'s page (as its other tiles there); no このタイルについて (taken out at the user\'s call, 2026-12-07)", about);
  await p.keyboard.press("Escape"); await wait(p, 400);
  ok(!p.errs.length && !p.real.length && !p.sites.length, "4. no page errors, the real notification server never asked, no site opened", { errs: p.errs, real: p.real, sites: p.sites });

  // 5. 320 wide: the ＋ inside the tile, no words, no sideways scroll
  const q = await device(b, { width: 320, height: 640 });
  await toTile(q, "h5links");
  t = await look(q);
  ok(noneOk(t), "5. 320 wide: the ＋ alone inside the tile, no words, no sideways scroll", t);
  ok(!q.errs.length && !q.real.length && !q.sites.length, "5. no page errors, the real notification server never asked, no site opened", { errs: q.errs, real: q.real, sites: q.sites });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
