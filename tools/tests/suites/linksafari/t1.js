// つみかさね's リンク tile on an iPhone (or iPad) home-screen app (the user's call, 2026-12-12: a job site's マイページ logs
// in through Safari but not through the app): there a link is x-safari-https://… (handed to Safari), the address kept in
// data-url; pressed and the app still in front a moment later, the address opened the old way; the app gone to the back
// at once (blur, hidden), not opened. iPhone's Safari and other browsers: the https:// link in a new tab as before. The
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
const links = (p) => p.evaluate((TILE) => [...document.querySelectorAll(`${TILE} a.h5-link`)].map((a) => ({ text: a.textContent, href: a.getAttribute("href"), target: a.getAttribute("target"), url: a.getAttribute("data-url") })), TILE);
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

  // 1. iPhone home-screen app: x-safari-https://…, no new tab, the address in data-url
  let p = await device(b, IPHONE, true);
  let l = await links(p);
  ok(l.length === 2 && l.every((x, i) => x.href === "x-safari-" + LINKS[i].url && x.target === null && x.url === LINKS[i].url && x.text === LINKS[i].name),
    "1. home-screen app: the links are x-safari-https://…, no target, the address in data-url", l);

  // 2. pressed, Safari not taking it (the app still in front): a moment later the address opened the old way; the app stays
  const before = p.url();
  let w = opened(p, 4000);
  await p.click(`${TILE} a.h5-link >> text=マイページ`);
  let np = await w;
  ok(!!np && np.url() === LINKS[0].url, "2. not handed over: the address opened the old way a moment later", np && np.url());
  if (np) await np.close();
  await wait(p, 300);
  ok(p.url() === before && !!(await p.$(TILE)), "2. the app's page stays where it was", p.url());

  // 3. pressed and the app gone to the back at once (blur): nothing more opened
  w = opened(p, 2000);
  await p.click(`${TILE} a.h5-link >> text=時刻表`);
  await p.evaluate(() => window.dispatchEvent(new Event("blur")));
  np = await w;
  ok(!np, "3. the app gone to the back (blur): no page opened", np && np.url());
  if (np) await np.close();

  // 4. pressed and the page hidden at once: nothing more opened
  w = opened(p, 2000);
  await p.click(`${TILE} a.h5-link >> text=時刻表`);
  await p.evaluate(() => { Object.defineProperty(document, "visibilityState", { get: () => "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  np = await w;
  ok(!np, "4. the app hidden: no page opened", np && np.url());
  if (np) await np.close();
  await p.evaluate(() => { delete document.visibilityState; });
  clean(p, "1-4.");
  await p.context().close();

  // 5. iPhone's Safari (not the home-screen app): the https:// link in a new tab as before
  p = await device(b, IPHONE, false);
  l = await links(p);
  ok(l.length === 2 && l.every((x, i) => x.href === LINKS[i].url && x.target === "_blank" && x.url === null), "5. iPhone's Safari: https:// links in a new tab as before", l);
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
  ok(l.length === 2 && l.every((x, i) => x.href === LINKS[i].url && x.target === "_blank" && x.url === null), "6. other browsers: https:// links in a new tab as before", l);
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
