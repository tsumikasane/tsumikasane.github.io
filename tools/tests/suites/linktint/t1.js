// つみかさね's リンク tile (the user's call, 2026-12-14: its links and 編集 「薄緑色のボタンに修正して」; the names in the
// user's words are left out here). Each link a light green capsule (案B, btn tint): as long as its name, to the left, the
// tile's ・ before it, a link a line with room between, the accent's colour on its tint, 40 tall with a 44 reach; pressed,
// its site in a new tab (address, _blank, noopener kept). 編集 the same capsule under them; pressed, the form, and キャンセル
// back. A long name wrapping inside its capsule, inside the tile (320 wide, dark). With none, the ＋ as before; あの日から's
// 編集 as before (words). No sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { URL0, P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-14", Y = Date.parse("2026-12-13T09:00:00+09:00");
const TILE = '#tsTiles > .tile[data-tile="h5links"]';
const LINKS = [
  { id: "k1", name: "大学", url: "https://example.ac.jp/portal" },
  { id: "k2", name: "時刻表", url: "https://example.com/timetable" },
  { id: "k3", name: "図書館の予約とマイページ（学外から）", url: "https://example.org/library" },
];
const SINCE = { id: "h5since", items: [{ id: "s1", name: "例の日", date: "2026-12-01" }], updatedAt: Y };
const wait = (p, ms) => p.waitForTimeout(ms);
const toTsumi = async (p) => {
  if ((await p.evaluate(() => document.documentElement.dataset.tab)) !== "tsumi") { await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 800); }
  await p.locator(TILE).scrollIntoViewIfNeeded().catch(() => {});
};
// the tile: each link and 編集 (classes, colour and tint, size, reach, roundness, where), the ・ before each, the accent
const look = (p) => p.evaluate((TILE) => {
  const t = document.querySelector(TILE);
  if (!t) return null;
  const R = Math.round, tr = t.getBoundingClientRect(), pad = parseFloat(getComputedStyle(t).paddingLeft);
  const probe = document.createElement("span"); probe.style.color = "var(--accent)"; t.append(probe);
  const accent = getComputedStyle(probe).color; probe.remove();
  const box = (b) => {
    if (!b) return null;
    const r = b.getBoundingClientRect(), cs = getComputedStyle(b), af = getComputedStyle(b, "::after");
    return { text: b.textContent, cls: b.className, color: cs.color, bg: cs.backgroundColor, top: R(r.top), bottom: R(r.bottom), left: R(r.left), right: R(r.right),
      w: R(r.width), h: R(r.height), reach: R(r.height - parseFloat(af.top || 0) - parseFloat(af.bottom || 0)), round: parseFloat(cs.borderTopLeftRadius) >= Math.min(r.height / 2, 20) - 1,
      cut: (() => { const g = document.createRange(); g.selectNodeContents(b); const q = g.getBoundingClientRect(); return q.left < r.left - 0.5 || q.right > r.right + 0.5 || q.top < r.top - 0.5 || q.bottom > r.bottom + 0.5; })(), inTile: r.left >= tr.left - 0.5 && r.right <= tr.right + 0.5,
      href: b.getAttribute("href"), target: b.getAttribute("target"), rel: b.getAttribute("rel") };
  };
  const ul = t.querySelector("ul.h5-links");
  const rows = ul ? [...ul.children].map((li) => ({ dot: getComputedStyle(li, "::before").content, liW: R(li.getBoundingClientRect().width), liL: R(li.getBoundingClientRect().left), a: box(li.querySelector("a.h5-link")) })) : [];
  const e = t.querySelector(".h5-edit-btn");
  return { accent, rows, edit: box(e), editPlus: e ? e.classList.contains("h5-plus") && !!e.querySelector('use[href="#i-plus"]') : false,
    contentLeft: R(tr.left + pad), form: !!t.querySelector("form.h5-add"), wide: document.documentElement.scrollWidth > innerWidth };
}, TILE);
// (the tint read as rgba(…, 0.13) or color(srgb … / 0.13): the accent at 13%)
const tinted = (x, g) => !!x && x.color === g.accent && x.bg !== x.color && /[ ,]0\.13\)$/.test(x.bg);
const capsule = (x, g) => tinted(x, g) && /\bbtn\b/.test(x.cls) && /\btint\b/.test(x.cls) && !/chip-btn|link-btn/.test(x.cls) && x.h >= 40 && x.reach >= 44 && x.round && !x.cut && x.inTile;
async function device(b, size, dark) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...(size ? { viewport: size } : {}), ...(dark ? { colorScheme: "dark" } : {}) });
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
  await seed(p, { settings: [{ id: "h5links", items: LINKS, updatedAt: Y }, SINCE] }, "tsumi"); await wait(p, 1200);
  await toTsumi(p);

  // ① the links, each a light green capsule
  let g = await look(p);
  ok(g && g.rows.length === 3 && g.rows.every((r) => capsule(r.a, g)), "① each link a light green capsule (btn tint: the accent on its tint, 40 tall, a 44 reach, round, whole, inside the tile)", g && g.rows.map((r) => r.a));
  ok(g && JSON.stringify(g.rows.map((r) => [r.a.text, r.a.href, r.a.target, r.a.rel])) === JSON.stringify(LINKS.map((x) => [x.name, x.url, "_blank", "noopener noreferrer"])),
    "① in the order put in, each its address, a new tab, noopener", g && g.rows.map((r) => r.a));
  ok(g && g.rows.every((r) => r.dot === '"・"' && r.a.left > r.liL + 8 && Math.abs(r.a.left - g.rows[0].a.left) <= 1) && g.rows[0].a.w < g.rows[0].liW - 60 && g.rows[1].a.w < g.rows[1].liW - 60,
    "② as long as its name, to the left, the ・ before each", g && g.rows.map((r) => [r.dot, r.a.left, r.liL, r.a.w, r.liW]));
  ok(g && g.rows.every((r, i) => i === 0 || r.a.top - g.rows[i - 1].a.bottom >= 4), "② a link a line, room between (their reaches not over each other)", g && g.rows.map((r) => [r.a.top, r.a.bottom]));

  // ③ 編集 the same capsule, under them, at the tile's left
  ok(g && capsule(g.edit, g) && g.edit.text === "編集" && !g.editPlus && g.edit.top >= g.rows[2].a.bottom + 4 && Math.abs(g.edit.left - g.contentLeft) <= 1 && g.edit.bg === g.rows[0].a.bg,
    "③ 編集 the same light green capsule, under the links, at the tile's left", g && { edit: g.edit, left: g.contentLeft });
  ok(g && !g.wide, "③ no sideways scroll");

  // ④ 時刻表 pressed: its site in a new tab
  const [np] = await Promise.all([p.context().waitForEvent("page", { timeout: 5000 }), p.click(`${TILE} a.h5-link >> text=時刻表`)]);
  await np.waitForLoadState().catch(() => {});
  ok(np.url() === LINKS[1].url && p.url().startsWith(URL0), "④ 時刻表 pressed: its site in a new tab, つみかさね still here", { tab: np.url(), here: p.url() });
  await np.close(); await wait(p, 1500);

  // ⑤ 編集 pressed: the form; キャンセル: the capsules again
  await toTsumi(p);
  await p.click(`${TILE} .h5-edit-btn`); await wait(p, 400);
  const inForm = await look(p);
  ok(inForm && inForm.form && !!(await p.$("#h5LinkName")) && !inForm.rows.length, "⑤ 編集 pressed: the form to 足す and 消す", inForm);
  await p.click(`${TILE} .h5-done`); await wait(p, 600);
  await toTsumi(p);
  g = await look(p);
  ok(g && !g.form && g.rows.length === 3 && g.rows.every((r) => capsule(r.a, g)) && capsule(g.edit, g), "⑤ キャンセル: the capsules and 編集 again", g);

  // ⑥ あの日から's 編集 a light green capsule too (the user's call, 2026-12-19, 「132,133,134,135をお願い」; green words till then)
  const since = await p.evaluate(() => { const e = document.querySelector('#tsTiles > .tile[data-tile="h5since"] .h5-edit-btn'); return e ? { text: e.textContent, cls: e.className } : null; });
  ok(since && since.text === "編集" && /\bbtn\b/.test(since.cls) && /\btint\b/.test(since.cls) && !/link-btn|chip-btn/.test(since.cls), "⑥ あの日から's 編集 a light green capsule too", since);
  ok(!p.errs.length && !p.real.length && p.sites.every((u) => u === LINKS[1].url), "no page errors there, the real notification server never asked, no site but the one pressed", { errs: p.errs, real: p.real, sites: p.sites });

  // ⑦ none: the ＋ as before
  const r = await device(b);
  await seed(r, {}, "tsumi"); await wait(r, 1200);
  await toTsumi(r);
  const z = await look(r);
  ok(z && !z.rows.length && z.editPlus && z.edit && /\bchip-btn\b/.test(z.edit.cls) && !/\btint\b/.test(z.edit.cls) && z.edit.h >= 44, "⑦ none: the ＋ as before", z);
  ok(!r.errs.length && !r.real.length, "no page errors there, the real notification server never asked", { errs: r.errs, real: r.real });

  // ⑧ 320 wide, dark: the long name wrapping inside its capsule, inside the tile; no sideways scroll
  const q = await device(b, { width: 320, height: 640 }, true);
  await seed(q, { settings: [{ id: "h5links", items: LINKS, updatedAt: Y }] }, "tsumi"); await wait(q, 1200);
  await toTsumi(q);
  const n = await look(q);
  ok(n && n.rows.length === 3 && n.rows.every((x) => capsule(x.a, n)) && capsule(n.edit, n), "⑧ 320 dark: each a light green capsule, 編集 too", n && n.rows.map((x) => x.a));
  ok(n && n.rows[2].a.h > 44 && n.rows[0].a.h < 44 && n.rows.every((x, i) => i === 0 || x.a.top - n.rows[i - 1].a.bottom >= 4), "⑧ 320 dark: the long name on two lines inside its capsule, the short ones one", n && n.rows.map((x) => [x.a.h, x.a.top, x.a.bottom]));
  ok(n && !n.wide, "⑧ 320 dark: no sideways scroll");
  ok(!q.errs.length && !q.real.length && !q.sites.length, "no page errors there, the real notification server never asked", { errs: q.errs, real: q.real, sites: q.sites });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0); })().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
