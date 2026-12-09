// つみあげる's リンク tile, 編集 (the user's call, 2026-12-07: 「つみあげるページのリンクの編集ボタンを押すと「テスト」とURLが
// 被ってるのを修正してほしい」): a link's row, its name and its address side by side, never drawn over each other. A short
// name with a long address: the name whole, the address after it (cut with …), the × at the end; both long: the row's room
// shared (neither 0 wide); a long name with a short address: the address whole, the name cut with …; both short: both
// whole, the × at the end. 393 and 320 wide; no sideways scroll. As before: the links listed, ＋ putting one in (its row as
// these), × taking one away, キャンセル; あの日から's 編集 rows (つみかさね's page) as they were. No errors; the real
// notification server never asked, no site opened
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
// (the tile on つみかさね's page since the user's call, 2026-12-09: 「つみあげるページのメモタイルとリンクタイルをつみかさねページの
// ほうに移して」. Looked for there, つみかさね's page shown, in place of つみあげる's まだ・完了)
const toTile = async (p, k) => {
  if ((await p.evaluate(() => document.documentElement.dataset.tab)) !== "tsumi") { await p.click('.menu button[data-tab="tsumi"]'); await p.waitForTimeout(800); }
  return (await p.$(`#tsTiles > .tile[data-tile="${k}"]`)) ? "tsumi" : null;
};
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const today = "2026-12-07";
const wait = (p, ms) => p.waitForTimeout(ms);
const TILE = '#tsTiles > .tile[data-tile="h5links"]';
const LONG = "https://example.com/word/%E3%81%82%E3%81%84%E3%81%86%E3%81%88%E3%81%8A%E3%81%8B%E3%81%8D-1234567";
const LONGNAME = "とても長い名前のリンクをここに入れてみる"; // 20, the most a name takes
const ITEMS = [
  { id: "a", name: "テスト", url: LONG },
  { id: "b", name: LONGNAME, url: LONG },
  { id: "c", name: LONGNAME, url: "https://example.org/" },
  { id: "d", name: "短い", url: "https://example.org/" },
];
const SINCE = [{ id: "s1", name: "禁煙", date: "2026-11-01" }];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const saved = async (p) => (((await ls(p, "settings")).find((x) => x.id === "h5links") || {}).items || []).map((x) => x.name);
// a tile's 編集 rows: each part's box, and what of its words is drawn (cut at the box when it hides the rest, else all of it)
const rows = (p, tile) => p.evaluate((tile) => [...document.querySelectorAll(`${tile} .h5-edit ul.h5-rows li`)].map((li) => {
  const part = (n) => {
    const r = n.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(n);
    const w = g.getBoundingClientRect(), cs = getComputedStyle(n), cut = cs.overflowX !== "visible", has = w.width > 0;
    return { l: r.left, r: r.right, w: r.width, text: n.textContent, whole: n.scrollWidth <= n.clientWidth + 0.5, dots: cs.textOverflow === "ellipsis",
      drawnL: !has ? r.left : cut ? Math.max(r.left, w.left) : Math.min(r.left, w.left), drawnR: !has ? r.right : cut ? Math.min(r.right, w.right) : Math.max(r.right, w.right) };
  };
  const lr = li.getBoundingClientRect(), ch = [...li.children];
  return { l: lr.left, r: lr.right, k: part(ch[0]), s: part(ch[1]), x: part(ch[2]) };
}), tile);
// apart: the name's words end before the address's start, the address's before the ×; all inside the row
const apart = (w) => w.k.drawnL >= w.l - 0.5 && w.k.drawnR <= w.s.drawnL + 0.5 && w.s.drawnR <= w.x.l + 0.5 && w.x.r <= w.r + 0.5;
const atEnd = (w) => Math.abs(w.x.r - w.r) <= 0.5;
const brief = (l) => l.map((w) => ({ k: [Math.round(w.k.drawnL), Math.round(w.k.drawnR), w.k.whole], s: [Math.round(w.s.drawnL), Math.round(w.s.drawnR), w.s.whole], x: [Math.round(w.x.l), Math.round(w.x.r)], row: [Math.round(w.l), Math.round(w.r)] }));
async function device(b, size) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...(size ? { viewport: size } : {}) });
  p.real = []; p.sites = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  // the links' sites: a page of the test's own, never the real ones (none is to be opened here)
  await p.context().route((u) => /(^|\.)example\.(com|org)$/.test(u.hostname), (r) => { p.sites.push(r.request().url()); return r.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><p>site</p>" }); });
  await seed(p, { settings: [{ id: "h5links", items: ITEMS, updatedAt: T0 }, { id: "h5since", items: SINCE, updatedAt: T0 }] }, "tsumi"); await wait(p, 1000);
  return p;
}
// the four rows as they should be: a (short name, long address), b (both long), c (long name, short address), d (both short)
function four(l, wide, tag) {
  const [a, b, c, d] = l;
  ok(l.length >= 4 && l.every(apart), `${tag}: no name drawn over its address, no address over the ×, all inside the row`, brief(l));
  ok(a && a.k.text === "テスト" && a.k.whole && a.k.w > 0 && !a.s.whole && a.s.dots && a.s.w >= (wide ? 150 : 100) && atEnd(a),
    `${tag}: 「テスト」 (a long address): the name whole, the address after it cut with …, the × at the end`, a && brief([a]));
  ok(b && !b.k.whole && b.k.dots && !b.s.whole && b.s.dots && Math.min(b.k.w, b.s.w) >= 0.4 * (b.k.w + b.s.w) && atEnd(b),
    `${tag}: a long name with a long address: the room shared, both cut with …`, b && { k: b.k.w, s: b.s.w, x: [b.x.l, b.x.r], r: b.r });
  ok(c && c.s.whole && c.s.text === "example.org/" && !c.k.whole && c.k.dots && c.k.w >= (wide ? 150 : 100) && atEnd(c),
    `${tag}: a long name with a short address: the address whole, the name cut with …`, c && brief([c]));
  ok(d && d.k.whole && d.s.whole && d.k.text === "短い" && atEnd(d), `${tag}: both short: both whole, the × at the end`, d && brief([d]));
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 393 wide: the links listed as before; 編集: the four rows, none drawn over another
  ok((await toTile(p, "h5links")) !== null, "the リンク tile on つみかさね's page");
  const listed = await p.$$eval(`${TILE} .h5-links > li a.h5-link`, (l) => l.map((a) => a.textContent));
  ok(J(listed) === J(ITEMS.map((x) => x.name)), "1. the links listed as before, a line each", listed);
  await p.click(`${TILE} .h5-edit-btn`); await wait(p, 400);
  four(await rows(p, TILE), true, "1. 393 wide");
  ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), "1. no sideways scroll");

  // 2. ＋ puts one in (a short name, a long address): its row as 「テスト」's; × takes 「短い」 away; キャンセル shuts the form
  await p.fill("#h5LinkName", "辞書"); await p.fill("#h5LinkUrl", "example.com/word/%E3%81%95%E3%81%97%E3%81%99%E3%81%9B%E3%81%9D-7654321"); await p.click(`${TILE} .h5-add-go`); await wait(p, 500);
  let l = await rows(p, TILE);
  const e = l[4];
  ok(l.length === 5 && e && e.k.text === "辞書" && e.k.whole && !e.s.whole && e.s.dots && apart(e) && atEnd(e), "2. ＋: 辞書 put in, its row as 「テスト」's (the name whole, the address cut with …)", e && brief([e]));
  ok(J(await saved(p)) === J([...ITEMS.map((x) => x.name), "辞書"]), "2. saved", await saved(p));
  await p.click(`${TILE} .h5-del[aria-label="「短い」を消す"]`); await wait(p, 500);
  l = await rows(p, TILE);
  ok(J(l.map((w) => w.k.text)) === J(["テスト", LONGNAME, LONGNAME, "辞書"]) && l.every(apart), "2. ×: 短い taken away, the rest as they were", l.map((w) => w.k.text));
  await p.click(`${TILE} .h5-done`); await wait(p, 600); await toTile(p, "h5links");
  const after = await p.$$eval(`${TILE} .h5-links > li a.h5-link`, (l) => l.map((a) => a.textContent));
  ok(!(await p.$(`${TILE} form.h5-add`)) && J(after) === J(["テスト", LONGNAME, LONGNAME, "辞書"]), "2. キャンセル: the form shut, the links listed", after);

  // 3. あの日から (つみかさね's page), 編集: its rows as they were (the name first, the date just before the ×, the × at the end)
  await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 700);
  await p.click('.tile[data-tile="h5since"] .h5-edit-btn'); await wait(p, 400);
  const since = await rows(p, '.tile[data-tile="h5since"]');
  const s0 = since[0];
  const sinceCls = await p.$eval('.tile[data-tile="h5since"] .h5-edit ul.h5-rows', (u) => u.className);
  ok(since.length === 1 && s0.k.text === "禁煙" && Math.abs(s0.k.l - s0.l) <= 0.5 && Math.abs(s0.s.r + 8 - s0.x.l) <= 1 && atEnd(s0) && !sinceCls.includes("h5-link-rows"),
    "3. あの日から's 編集 rows as they were", { row: since[0] && brief([s0]), cls: sinceCls });
  await p.click('.tile[data-tile="h5since"] .h5-done'); await wait(p, 300);
  await p.click('.menu button[data-tab="home"]'); await wait(p, 700);
  ok(!p.errs.length && !p.real.length && !p.sites.length, "3. no page errors, the real notification server never asked, no site opened", { errs: p.errs, real: p.real, sites: p.sites });

  // 4. 320 wide: the four rows, none drawn over another; no sideways scroll
  const q = await device(b, { width: 320, height: 640 });
  await toTile(q, "h5links");
  await q.click(`${TILE} .h5-edit-btn`); await wait(q, 400);
  four(await rows(q, TILE), false, "4. 320 wide");
  ok(!(await q.evaluate(() => document.documentElement.scrollWidth > innerWidth)), "4. no sideways scroll");
  ok(!q.errs.length && !q.real.length && !q.sites.length, "4. no page errors, the real notification server never asked, no site opened", { errs: q.errs, real: q.real, sites: q.sites });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
