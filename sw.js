// つみかさね service worker: keeps the app usable offline.
// The page itself is fetched fresh whenever there is a connection, so an update shows up the next time the app opens
// (on a line so weak that it doesn't come in a few seconds, the copy kept on the device opens instead: WAIT, WHOLE below)
// (GitHub Pages lets a copy stand for 10 minutes, so the page is asked for with "no-cache": the server is checked every
// time, and answers a cheap 304 when nothing changed); the manifest and icons are served from the cache once loaded.
// Bump CACHE when the icons or the manifest change, so phones drop the old ones.
const CACHE = "tsumikasane-v4"; // v4: the manifest's description as the app is now (v3: the 「日々のマス」 icon)
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png", "./icons/apple-touch-icon.png"];
// how long the app's page is waited for, with a copy on the device: for the server to answer, and for all of it to be here
// (the user's call, 2026-12-30, 「28をお願い」; before, a weak line was waited for to the end, and the copy was for no line at all)
const WAIT = 3000, WHOLE = 6000;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  // this app's own files, and Firebase's parts for sync (their address carries the version, so a kept copy stays right);
  // the sync's own traffic and anything else goes to the network untouched, never answered from the cache
  const url = new URL(req.url);
  if (url.origin !== self.location.origin && url.hostname !== "www.gstatic.com") return;

  // the page: network first, checked with the server past any copy the browser keeps; the last copy when offline, or when
  // the page isn't here in time. One that comes late, or breaks off, is waited for behind the copy shown and kept for the
  // next time the app opens. With no copy yet, it is waited for as long as it takes.
  // (A navigation request can't be copied with new options, so it is asked for again by its address; should that end in
  // a redirect, the plain request is sent instead, as a page may not be answered with a redirected response.)
  // Only the app's own page is kept as the app (another page of the site, such as privacy.html, is just itself: kept as
  // the app, it would open offline in the app's place)
  if (req.mode === "navigate") {
    const app = /\/(index\.html)?$/.test(url.pathname);
    let begun = false, kept = null;
    const net = fetch(req.url, { cache: "no-cache", credentials: "same-origin" })
      .then((res) => (res.redirected ? fetch(req) : res))
      .then(async (res) => {
        begun = true;
        if (!res.ok || !app) return res;
        const copy = res.clone();
        await res.clone().arrayBuffer(); // (all of it here; broken off half-way, it counts as not come)
        kept = caches.open(CACHE).then((cache) => cache.put("./index.html", copy)).catch(() => {});
        return res;
      });
    event.waitUntil(net.then(() => kept, () => {}));
    const late = new Promise((go) => { if (app) setTimeout(() => { if (begun) setTimeout(go, WHOLE - WAIT); else go(); }, WAIT); });
    event.respondWith(Promise.race([net.catch(() => null), late])
      .then((res) => res || caches.match(app ? "./index.html" : req))
      .then((res) => res || net));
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
