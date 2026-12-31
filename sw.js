// つみかさね service worker: keeps the app usable offline.
// As the app opens, the server is asked whether there is a newer version than the copy kept on the device: none, and that
// copy opens there and then; one out, and it is there at once, unless the line is too weak for it (WAIT, WHOLE below). The
// manifest and icons are served from the cache once loaded.
// Bump CACHE when the icons or the manifest change, so phones drop the old ones.
const CACHE = "tsumikasane-v4"; // v4: the manifest's description as the app is now (v3: the 「日々のマス」 icon)
const CORE = ["./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png", "./icons/apple-touch-icon.png"];
// the app's page: taken from LIGHT (index.html without its comments, a third less to take in: tools/lighter.js), kept as PAGE
const LIGHT = "./app.html", PAGE = "./index.html";
// how long the app waits as it opens, with a copy on the device: for the server to say whether there is a newer version,
// and for all of that version to be here (the user's call, 2026-12-31, 「アプリの立ち上げ重くない？調べて修正して」; 3 and 6 seconds
// since 「28をお願い」, 2026-12-30, before which a weak line was waited for to the end)
const WAIT = 700, WHOLE = 2000;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE)
    .then((cache) => Promise.all([cache.addAll(CORE), cache.delete("./"), newest(null).then((page) => { if (!page) throw new Error("no page"); return cache.put(PAGE, page()); })])) // ("./": the page a second time, kept by the versions before; never opened)
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// the server asked for a page, past any copy the browser keeps (GitHub Pages lets one stand for 10 minutes); with the tag
// of the copy on the device it answers a bare 304 when that is the newest, whatever the browser itself still has of it
const ask = (url, tag) => fetch(url, { cache: tag ? "no-store" : "no-cache", credentials: "same-origin", headers: tag ? { "If-None-Match": tag } : {} });
const copyOf = () => caches.match(PAGE).catch(() => undefined), tagOf = (copy) => (copy && copy.headers.get("etag")) || null;
// the newest version of the app's page, all of it here, as a function giving it as often as it is needed; null when the
// copy with this tag is the newest. One that breaks off half-way, or that the server hasn't got, fails. begun: told as the
// server answers
async function newest(tag, begun) {
  let res = await ask(LIGHT, tag);
  if (res.status === 404) res = await ask(PAGE, tag);
  if (begun) begun();
  if (tag && (res.status === 304 || res.headers.get("etag") === tag)) return null;
  if (!res.ok) throw new Error("the server says " + res.status);
  const all = await res.arrayBuffer(), headers = {};
  for (const h of ["content-type", "etag", "last-modified"]) if (res.headers.get(h)) headers[h] = res.headers.get(h);
  return () => new Response(all, { headers }); // (made here, so it has no address of its own: it is the page asked for)
}
const keep = (page) => caches.open(CACHE).then((cache) => cache.put(PAGE, page()));
// the app opened: the copy on the device when it is the newest, when there is no line, or when the newer one isn't here in
// time; one that comes late is kept for the next time. With no copy yet, the page as the server gives it, as long as it
// takes
async function openApp(req, done) {
  const copy = await copyOf();
  if (!copy) {
    const net = ask(req.url, null).then((res) => (res.redirected ? fetch(req) : res));
    net.then((res) => { const its = res.clone(); return res.ok && caches.open(CACHE).then((cache) => cache.put(PAGE, its)); }).catch(() => {}).then(done);
    return net;
  }
  let begun = false;
  const net = newest(tagOf(copy), () => { begun = true; }).catch(() => null);
  net.then((page) => page && keep(page)).catch(() => {}).then(done);
  const late = new Promise((go) => { setTimeout(() => { if (begun) setTimeout(go, WHOLE - WAIT); else go(); }, WAIT); });
  const page = await Promise.race([net, late]);
  return page ? page() : copy;
}
// the app come back to (index.html, its last lines): a newer version is taken in meanwhile, so that it is there at once the
// next time the app opens
self.addEventListener("message", (event) => {
  if (event.data && event.data.kind === "look") event.waitUntil(copyOf().then((copy) => newest(tagOf(copy))).then((page) => page && keep(page)).catch(() => {}));
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  // this app's own files, and Firebase's parts for sync (their address carries the version, so a kept copy stays right);
  // the sync's own traffic and anything else goes to the network untouched, never answered from the cache
  const url = new URL(req.url);
  if (url.origin !== self.location.origin && url.hostname !== "www.gstatic.com") return;

  // Only the app's own page is kept as the app (another page of the site, such as privacy.html, is just itself: kept as
  // the app, it would open offline in the app's place)
  if (req.mode === "navigate") {
    if (/\/((index|app)\.html)?$/.test(url.pathname)) {
      let done;
      event.waitUntil(new Promise((go) => { done = go; })); // (a page that comes late is waited for behind the copy shown)
      event.respondWith(openApp(req, done));
    } else event.respondWith(ask(req.url, null).then((res) => (res.redirected ? fetch(req) : res)).catch(() => caches.match(req).then((hit) => hit || Response.error())));
    // (a navigation request can't be copied with new options, so it is asked for again by its address; should that end in
    // a redirect, the plain request is sent instead, as a page may not be answered with a redirected response)
    return;
  }

  // everything else: cache first, filled as things are used
  event.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(req, copy));
      }
      return res;
    }))
  );
});

// a plan's 通知アラーム, sent at its time by the notification server (push/worker.js): shown as it says (iPhone asks that
// each one shows), and a later one of the same plan's turn in place of the one before. Pressed, it opens the app at the
// plan's day: the app open already is brought up and told which (the test version, at an address of its own, has its
// own worker and windows)
self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch {}
  const tag = typeof d.tag === "string" && d.tag ? d.tag : undefined;
  // 積み忘れのお知らせ: the 1 on the app's icon too (アイコンのしるし), gone once the app sees a block today
  if (tag && tag.startsWith("tsumi-remind:")) { try { self.navigator.setAppBadge?.(1)?.catch?.(() => {}); } catch {} }
  // ToDo's number (the app's ToDo その3 ④): 朝のまとめ and 夜のお知らせ say how many are 期限切れ or due きょう at their tag's end
  const tdN = tag && /^td-(?:morning|evening):[^:]+:n(\d{1,3})$/.exec(tag);
  if (tdN) { try { const n = Number(tdN[1]); (n ? self.navigator.setAppBadge?.(n) : self.navigator.clearAppBadge?.())?.catch?.(() => {}); } catch {} }
  event.waitUntil(self.registration.showNotification(typeof d.title === "string" && d.title ? d.title : "つみかさね", {
    body: typeof d.body === "string" ? d.body : "",
    tag, renotify: !!tag,
    icon: new URL("icons/icon-192.png", self.registration.scope).href,
    data: { url: typeof d.url === "string" && d.url ? d.url : "./" },
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "./", self.registration.scope).href, scope = new URL(self.registration.scope).pathname;
  const own = (c) => new URL(c.url).pathname.startsWith(scope);
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
    const win = wins.find(own);
    if (!win) return self.clients.openWindow(url);
    win.postMessage({ kind: "open", url });
    return win.focus?.();
  }));
});
