// つみかさね's リンク tile on an iPhone (or iPad) home-screen app (the user's call, 2026-12-12: a job site's マイページ logs
// in through Safari but not through the app): there a link is x-safari-https://… (handed to Safari) and nothing more: the
// address is never opened in the app too, whether the app stays in front, is blurred or hidden (the user's call,
// 2026-12-23: it came up in the app beside Safari's). Before iOS 17, which don't know that address: the https:// link in a
// new tab. iPhone's Safari and other browsers: the https:// link in a new tab as before. The
// app's page never moves. No errors; the real notification server never asked. The names and addresses are made up
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-12";
const wait = (p, ms) => p.waitForTimeout(ms);
const TILE = '#tsTiles > .tile[data-tile="h5links"]';
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const LINKS = [{ id: "l1", name: "マイページ", url: "https://example.com/mypage/login" }, { id: "l2", name: "時刻表", url: "https://example.org/time" }];
const links = (p) => p.evaluate((TILE) => [...document.querySelectorAll(`${TILE} a.h5-link`)].map((a) => ({ text: a.textContent, href: a.getAttribute("href"), target: a.getAttribute("target") })), TILE);
async function device(b, ua, app) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...(ua ? { userAgent: ua } : {}) });
  p.real = []; p.sites = [];
  const c = p.context();
  await c.addInitScript((app) => {
    window.__pushServer = "https://push.example.test";
    if (app) Object.defineProperty(Navigator.prototype, "standalone", { get: () => true, configurable: true });
  }, app);
  await c.route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await c.route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await c.route((u) => /(^|\.)example\.(com|org)$/.test(u.hostname), (r) => { p.sites.push(r.request().url()); return r.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><p>site</p>" }); });
  await seed(p, { settings: [{ id: "h5links", items: LINKS, updatedAt: Date.parse("2026-12-11T09:00:00+09:00") }] }, "tsumi"); await wait(p, 1200);
  await p.locator(TILE).scrollIntoViewIfNeeded();
  return p;
}
const opened = (p, ms) => p.context().waitForEvent("page", { timeout: ms }).then((np) => np, () => null);
const clean = (p, n) => ok(!p.errs.length && !p.real.length, `${n} no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
(async () => {
  const b = await chromium.launch();

  // 1. iPhone home-screen app: x-safari-https://…, no new tab
  let p = await device(b, IPHONE, true);
  let l = await links(p);
  ok(l.length === 2 && l.every((x, i) => x.href === "x-safari-" + LINKS[i].url && x.target === null && x.text === LINKS[i].name),
    "1. home-screen app: the links are x-safari-https://…, no target", l);

  // 2. pressed: the address handed to Safari alone. Nothing opened by the app (no window.open, no page, no request to the
  // site) in the 3 seconds after, though the app stays in front; the app's page stays
  const before = p.url();
  await p.evaluate(() => { window.__opens = []; const o = window.open; window.open = (...a) => { window.__opens.push(a[0]); return o.apply(window, a); };
    window.__gone = []; document.addEventListener("click", (ev) => { const a = ev.target.closest?.("a.h5-link"); if (a) window.__gone.push([a.getAttribute("href"), ev.defaultPrevented]); }); });
  let w = opened(p, 3000);
  await p.click(`${TILE} a.h5-link >> text=マイページ`);
  let np = await w;
  const after = () => p.evaluate(() => ({ opens: window.__opens, gone: window.__gone }));
  let a = await after();
  ok(!np && !a.opens.length && !p.sites.length && p.context().pages().length === 1, "2. pressed, the app still in front: nothing opened in the app", { np: np && np.url(), a, sites: p.sites });
  ok(JSON.stringify(a.gone) === JSON.stringify([["x-safari-" + LINKS[0].url, false]]), "2. the press goes on to the x-safari-https:// address", a.gone);
  if (np) await np.close();
  ok(p.url() === before && !!(await p.$(TILE)), "2. the app's page stays where it was", p.url());

  // 3. pressed and the app gone to the back (blur, hidden), then in front again: nothing opened
  w = opened(p, 3000);
  await p.click(`${TILE} a.h5-link >> text=時刻表`);
  await p.evaluate(() => { window.dispatchEvent(new Event("blur")); Object.defineProperty(document, "visibilityState", { get: () => "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  await wait(p, 400);
  await p.evaluate(() => { delete document.visibilityState; document.dispatchEvent(new Event("visibilitychange")); window.dispatchEvent(new Event("focus")); });
  np = await w; a = await after();
  ok(!np && !a.opens.length && !p.sites.length, "3. gone to Safari and back: nothing opened in the app", { np: np && np.url(), a, sites: p.sites });
  if (np) await np.close();
  clean(p, "1-3.");
  await p.context().close();

  // 4. an iPhone before iOS 17 (x-safari-https:// not known there): the https:// link in a new tab
  p = await device(b, IPHONE.replace("OS 18_0", "OS 16_6").replace("Version/18.0", "Version/16.6"), true);
  l = await links(p);
  ok(l.length === 2 && l.every((x, i) => x.href === LINKS[i].url && x.target === "_blank"), "4. home-screen app before iOS 17: https:// links in a new tab", l);
  clean(p, "4.");
  await p.context().close();

  // 5. iPhone's Safari (not the home-screen app): the https:// link in a new tab as before
  p = await device(b, IPHONE, false);
  l = await links(p);
  ok(l.length === 2 && l.every((x, i) => x.href === LINKS[i].url && x.target === "_blank"), "5. iPhone's Safari: https:// links in a new tab as before", l);
  w = opened(p, 4000);
  await p.click(`${TILE} a.h5-link >> text=マイページ`);
  np = await w;
  ok(!!np && np.url() === LINKS[0].url, "5. pressed: the site in a new tab", np && np.url());
  if (np) await np.close();
  clean(p, "5.");
  await p.context().close();

  // 6. another browser (no iPhone): as before
  p = await device(b, null, false);
  l = await links(p);
  ok(l.length === 2 && l.every((x, i) => x.href === LINKS[i].url && x.target === "_blank"), "6. other browsers: https:// links in a new tab as before", l);
  w = opened(p, 4000);
  await p.click(`${TILE} a.h5-link >> text=時刻表`);
  np = await w;
  ok(!!np && np.url() === LINKS[1].url, "6. pressed: the site in a new tab", np && np.url());
  if (np) await np.close();
  clean(p, "6.");
  await p.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
