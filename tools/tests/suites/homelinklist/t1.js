// つみあげる's リンク tile (the user's call, 2026-12-03, asked twice): 「つみあげるページのリンクタイルのリンクが今横並びだけど、
// 横に並ばせずに縦に箇条書きに修正して」. Its links a 箇条書き: one to a line, never side by side though there is room (two
// short names), in the order they were put in, the tile's ・ before each; a long name whole (not cut short), inside the
// tile, on a narrow phone too; each tall enough to tap; pressed, its site opening in a new tab (its address, _blank and
// noopener kept); 編集 under them, and 足す, 消す and おわる (キャンセル since 2026-12-06) as before, a 箇条書き again after; with none, no words (theirs
// taken out 2026-12-06, suites/homelinknowords) and 足す (a ＋ button since 2026-12-06, suites/homelinkplus); no sideways scroll; no
// errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
// (the tile on つみかさね's page since the user's call, 2026-12-09: 「つみあげるページのメモタイルとリンクタイルをつみかさねページの
// ほうに移して」. Looked for there, つみかさね's page shown, in place of つみあげる's まだ・完了)
const toTile = async (p, k) => {
  if ((await p.evaluate(() => document.documentElement.dataset.tab)) !== "tsumi") { await p.click('.menu button[data-tab="tsumi"]'); await p.waitForTimeout(800); }
  return (await p.$(`#tsTiles > .tile[data-tile="${k}"]`)) ? "tsumi" : null;
};
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03", Y = Date.parse("2026-12-02T09:00:00+09:00");
const LINKS = [
  { id: "k1", name: "大学", url: "https://example.ac.jp/portal" },
  { id: "k2", name: "時刻表", url: "https://example.com/timetable" },
  { id: "k3", name: "図書館の予約とマイページ（学外から）", url: "https://lib.example.ac.jp/my" },
];
// (「…よく開くサイトをボタンにできます」 till 2026-12-03, the user's call: the links a list, not ボタン)
const NONE_WORDS = "大学のページや時刻表など、よく開くサイトを並べておけます";
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
// the tile: its list and each row (its link, the ・ before it, where it is, how tall its link is, whether its name is cut
// short or out of the tile), the 編集 button, its words with none
const look = (p) => p.evaluate(() => {
  const t = document.querySelector('#tsTiles > .tile[data-tile="h5links"]');
  if (!t) return null;
  const ul = t.querySelector(".h5-links"), tr = t.getBoundingClientRect(), R = Math.round;
  const rows = ul ? [...ul.children].map((li) => {
    const a = li.querySelector("a.h5-link"), r = li.getBoundingClientRect(), ar = a ? a.getBoundingClientRect() : null;
    return { tag: li.tagName.toLowerCase(), name: a ? a.textContent : null, href: a ? a.getAttribute("href") : null, target: a ? a.target : null, rel: a ? a.rel : null,
      dot: li.tagName === "LI" ? getComputedStyle(li, "::before").content : null, top: R(r.top), bottom: R(r.bottom), left: R(r.left), w: R(r.width),
      aH: ar ? R(ar.height) : null, aW: ar ? R(ar.width) : null,
      // (its name's own box inside the link's: a capsule's 44 reach around it, since 2026-12-14, not counted as more to scroll)
      cut: a ? (() => { const g = document.createRange(); g.selectNodeContents(a); const q = g.getBoundingClientRect(); return q.left < ar.left - 0.5 || q.right > ar.right + 0.5 || q.top < ar.top - 0.5 || q.bottom > ar.bottom + 0.5; })() : null,
      inTile: r.left >= tr.left - 0.5 && r.right <= tr.right + 0.5 && (!ar || (ar.left >= tr.left - 0.5 && ar.right <= tr.right + 0.5)) };
  }) : [];
  const edit = t.querySelector(".h5-edit-btn");
  return { list: ul ? ul.tagName.toLowerCase() : null, chips: t.querySelectorAll(".h5-link.chip-btn").length, rows,
    edit: edit ? { text: edit.textContent, label: edit.getAttribute("aria-label"), plus: !!edit.querySelector('use[href="#i-plus"]'), top: R(edit.getBoundingClientRect().top) } : null, sub: t.querySelector(".sub")?.textContent ?? null,
    wide: document.documentElement.scrollWidth > innerWidth };
});
// a 箇条書き: a list of rows, each with its link alone, one under another (none beside another), all at one left edge
const stacked = (g) => g.rows.length > 1 && g.rows.every((r, i) => i === 0 || (r.top >= g.rows[i - 1].bottom - 1 && Math.abs(r.left - g.rows[0].left) <= 1));
const names = (g) => g.rows.map((r) => r.name);
async function device(b, size) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...(size ? { viewport: size } : {}) });
  p.real = []; p.sites = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  // the links' sites: a page of the test's own, never the real ones
  await p.context().route((u) => /(^|\.)example\.(com|org|ac\.jp)$/.test(u.hostname), (r) => { p.sites.push(r.request().url()); return r.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>site</title><p>site</p>" }); });
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  await seed(p, { settings: [{ id: "h5links", items: LINKS, updatedAt: Y }] }, "tsumi"); await wait(p, 1200);

  // 1–7. the tile
  ok((await toTile(p, "h5links")) !== null, "the リンク tile on つみかさね's page");
  let g = await look(p);
  ok(g && g.list === "ul" && !g.chips && g.rows.length === 3 && g.rows.every((r) => r.tag === "li" && r.target === "_blank" && r.rel === "noopener noreferrer")
    && JSON.stringify(names(g)) === JSON.stringify(LINKS.map((x) => x.name)) && JSON.stringify(g.rows.map((r) => r.href)) === JSON.stringify(LINKS.map((x) => x.url)),
    "1. a list of the three links, in the order put in (addresses, a new tab, noopener kept), no chips", g);
  ok(g && stacked(g), "2. one to a line: none beside another (大学 and 時刻表 not side by side), one left edge", g && g.rows.map((r) => [r.name, r.top, r.bottom, r.left]));
  ok(g && g.rows.every((r) => r.dot === '"・"'), "3. the tile's ・ before each", g && g.rows.map((r) => r.dot));
  // (each a light green capsule as long as its name since the user's call, 2026-12-14, suites/linktint; across the row till then)
  ok(g && g.rows.every((r) => r.aH >= 40 && r.aW <= r.w), "4. each link tall enough to tap: 40 at least, inside its row", g && g.rows.map((r) => [r.aH, r.aW, r.w]));
  const long = g && g.rows[2];
  ok(long && long.name === LINKS[2].name && !long.cut && long.inTile, "5. the long name whole, inside the tile", long);
  ok(g && g.edit && g.edit.text === "編集" && g.edit.top >= g.rows[2].bottom - 1, "6. 編集 under the links", g && g.edit);
  ok(g && !g.wide, "7. no sideways scroll");
  await p.locator('.tile[data-tile="h5links"]').scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/homelinklist.png" });

  // 8. 時刻表 pressed: its site in a new tab
  const [np] = await Promise.all([p.context().waitForEvent("page", { timeout: 5000 }), p.click('.tile[data-tile="h5links"] a.h5-link >> text=時刻表')]);
  await np.waitForLoadState().catch(() => {});
  ok(np.url() === LINKS[1].url && p.url().startsWith(require("./lib").URL0), "8. 時刻表 pressed: its site in a new tab, つみかさね still here", { tab: np.url(), here: p.url() });
  await np.close(); await wait(p, 2300);

  // 9–12. 編集: 足す, 消す, キャンセル (おわる till 2026-12-06) as before; a 箇条書き again
  await toTile(p, "h5links");
  await p.click('.tile[data-tile="h5links"] .h5-edit-btn'); await wait(p, 400);
  const rowsIn = () => p.$$eval('.tile[data-tile="h5links"] .h5-edit ul.h5-rows li .h3-k', (l) => l.map((x) => x.textContent));
  ok(JSON.stringify(await rowsIn()) === JSON.stringify(LINKS.map((x) => x.name)) && !!(await p.$("#h5LinkName")) && !!(await p.$("#h5LinkUrl")), "9. 編集: the three to 消す, and the form to 足す", await rowsIn());
  await p.fill("#h5LinkName", "天気"); await p.fill("#h5LinkUrl", "example.org/weather"); await p.click('.tile[data-tile="h5links"] .h5-add-go'); await wait(p, 500);
  await p.click('.tile[data-tile="h5links"] .h5-del[aria-label="「時刻表」を消す"]'); await wait(p, 500);
  ok(JSON.stringify(await rowsIn()) === JSON.stringify(["大学", "図書館の予約とマイページ（学外から）", "天気"]), "10. 天気 put in, 時刻表 taken away", await rowsIn());
  await p.click('.tile[data-tile="h5links"] .h5-done'); await wait(p, 2300);
  await toTile(p, "h5links");
  g = await look(p);
  const kept = ((await ls(p, "settings")).find((x) => x.id === "h5links") || {}).items || [];
  ok(JSON.stringify(kept.map((x) => [x.name, x.url])) === JSON.stringify([["大学", LINKS[0].url], [LINKS[2].name, LINKS[2].url], ["天気", "https://example.org/weather"]]), "11. kept so", kept);
  ok(g && g.list === "ul" && JSON.stringify(names(g)) === JSON.stringify(["大学", "図書館の予約とマイページ（学外から）", "天気"]) && stacked(g) && g.rows.every((r) => r.dot === '"・"' && r.aH >= 40 && r.target === "_blank"),
    "12. キャンセル: a 箇条書き again, one to a line", g && g.rows.map((r) => [r.name, r.top, r.left]));
  ok(!p.errs.length && !p.real.length && p.sites.every((u) => u === LINKS[1].url), "no page errors there, the real notification server never asked, no site but the one pressed", { errs: p.errs, real: p.real, sites: p.sites });

  // ---- 13–15. a narrow phone: one to a line, the long name whole inside the tile, no sideways scroll
  const q = await device(b, { width: 320, height: 640 });
  await seed(q, { settings: [{ id: "h5links", items: LINKS, updatedAt: Y }] }, "tsumi"); await wait(q, 1200);
  await toTile(q, "h5links");
  const n = await look(q);
  ok(n && n.rows.length === 3 && stacked(n), "13. narrow: one to a line", n && n.rows.map((r) => [r.name, r.top, r.left]));
  ok(n && n.rows.every((r) => !r.cut && r.inTile && r.aH >= 40), "14. narrow: each whole inside the tile", n && n.rows);
  ok(n && !n.wide, "15. narrow: no sideways scroll");
  await q.locator('.tile[data-tile="h5links"]').scrollIntoViewIfNeeded();
  await q.screenshot({ path: out + "/homelinklist-narrow.png" });
  ok(!q.errs.length && !q.real.length && !q.sites.length, "no page errors there, the real notification server never asked", { errs: q.errs, real: q.real, sites: q.sites });

  // ---- 16. none: no words (taken out at the user's call, 2026-12-06), and 足す (a ＋ button since the user's call, 2026-12-06)
  const r = await device(b);
  await seed(r, {}, "tsumi"); await wait(r, 1200);
  await toTile(r, "h5links");
  const z = await look(r);
  ok(z && !z.list && !z.rows.length && z.sub === null && z.edit && z.edit.text === "" && z.edit.label === "リンクを足す" && z.edit.plus, "16. none: no words (「大学のページや時刻表など、…」 taken out 2026-12-06), and 足す (＋)", z);
  ok(!r.errs.length && !r.real.length, "no page errors there, the real notification server never asked", { errs: r.errs, real: r.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
