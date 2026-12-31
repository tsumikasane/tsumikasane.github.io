// 全体: how the app's page is opened (sw.js). The user's calls: 2026-12-30, 「28をお願い」 (a weak line doesn't keep the app
// shut: the copy on the device opens) and 2026-12-31, 「てかなんかアプリの立ち上げ重くない？調べて修正して」: nothing newer out, the copy
// opens as soon as the server says so, none of the page sent again; the server not answering in 0.7 seconds, or not all of
// the new page here in 2, the copy opens (3 and 6 before) and the new page is there the next time; a newer version is taken
// in too while the app is come back to; and what is taken is app.html, the page without its comments (index.html where the
// server has none). Broken off half-way: the copy. No line: the copy, at once. No copy yet: waited for. Another page of the
// site (privacy.html) is waited for and is itself. The test's own server gives the worker of the version tested, and a small
// page in the app's place (版1, 版2 …; index.html's says 全部) but in the last part
const { chromium } = require("playwright");
const http = require("http");
const { URL0, P } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const small = (n, w = "") => `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><title>版${n}${w}</title></head><body><p>版${n}</p><script>navigator.serviceWorker.register("sw.js");</script>${"<!-- -->".repeat(400)}<i id="end"></i></body></html>`;
(async () => {
  const sw = await (await fetch(new URL("sw.js", URL0))).text(), real = Buffer.from(await (await fetch(URL0)).arrayBuffer());
  // how the page is given: first (ms till the answer), body (ms from the answer to its end), cut (broken off half-way)
  let how = {}, page = Buffer.from(small(1)), full = Buffer.from(small(1, "全部")), tag = '"1"', asked = 0, sent = 0, noLight = false;
  const srv = http.createServer(async (q, r) => {
    const path = new URL(q.url, "http://x").pathname;
    r.on("error", () => {});
    if (path === "/sw.js") { r.writeHead(200, { "content-type": "text/javascript", "cache-control": "no-store" }); return r.end(sw); }
    if (path === "/" || path === "/index.html" || path === "/app.html" || path === "/privacy.html") {
      const { first = 0, body = 0, cut = false } = how, all = path === "/privacy.html" ? Buffer.from("<!DOCTYPE html><title>約束</title><p>約束</p>") : path === "/app.html" ? page : full;
      const mine = path === "/app.html" ? "a" + tag : "i" + tag, etag = `W/"${mine.replace(/"/g, "")}"`; // (each file its own, as GitHub Pages gives them)
      if (path !== "/privacy.html") asked++;
      await wait(first);
      if (path === "/app.html" && noLight) { r.writeHead(404); return r.end("ない"); }
      if (q.headers["if-none-match"] === etag) { r.writeHead(304, { etag }); return r.end(); }
      if (path !== "/privacy.html") sent++;
      r.writeHead(200, { "content-type": "text/html; charset=utf-8", "content-length": all.length, "cache-control": "max-age=600", etag });
      const half = Math.floor(all.length / 2);
      r.write(all.subarray(0, half));
      if (cut) { await wait(200); return r.destroy(); }
      await wait(body);
      return r.end(all.subarray(half));
    }
    try { const f = await fetch(new URL(path.slice(1), URL0)); r.writeHead(f.status, { "content-type": f.headers.get("content-type") || "application/octet-stream" }); r.end(Buffer.from(await f.arrayBuffer())); } catch { r.writeHead(404); r.end(); }
  });
  await new Promise((go) => srv.listen(0, "127.0.0.1", go));
  const URL1 = `http://localhost:${srv.address().port}/`;
  const b = await chromium.launch(), errs = [], real2 = [];
  const device = async () => {
    const c = await b.newContext({ viewport: { width: 393, height: 852 }, timezoneId: "Asia/Tokyo", locale: "ja-JP" });
    await c.route("https://**", (r) => { if (r.request().url().includes("tsumikasane-push")) real2.push(r.request().url()); return r.abort(); });
    const p = await c.newPage(); p.setDefaultTimeout(30000); p.on("pageerror", (e) => errs.push(e.message)); return p;
  };
  // opened: what it is, and how long it took to be there
  const open = async (p, path = "") => { const t = Date.now(); await p.goto("about:blank"); await p.goto(URL1 + path, { waitUntil: "domcontentloaded" }).catch((e) => e); return { title: await p.title(), whole: await p.evaluate(() => !!document.getElementById("end")), ms: Date.now() - t }; };
  const ready = async (p) => { await p.goto(URL1); await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 }); await wait(300); };
  const give = (n, h = {}) => { page = Buffer.from(small(n)); full = Buffer.from(small(n, "全部")); tag = `"${n}"`; how = h; };

  // a request left without an answer is let go of (the test program, listening in, holds back the next one to the same address behind it; a browser by itself doesn't)
  const letGo = async () => { how = {}; srv.closeAllConnections(); await wait(300); };

  // each part on a device of its own, at the same time: the server is one, so they take their turns where it matters
  let p = await device(); await ready(p);
  // 1. a line that works: a new version at once, the light page
  give(2); let r = await open(p);
  ok(r.title === "版2" && r.whole && r.ms < 1500, "1. a line that works: the new version at once, the page without its comments", r);
  give(3, { first: 400, body: 900 }); r = await open(p);
  ok(r.title === "版3" && r.whole && r.ms >= 1200 && r.ms < 2600, "1. 1.3 seconds in all, the answer in 0.4: the new version, waited for", r);
  // nothing newer: the copy as soon as the server says so, the page not sent again
  how = { first: 200, body: 5000 }; let n1 = sent, a1 = asked; r = await open(p);
  ok(r.title === "版3" && r.whole && r.ms < 1200 && sent === n1 && asked === a1 + 1, "1. nothing newer: the copy at once, the server asked, nothing sent again", { r, sent: sent - n1, asked: asked - a1 });
  // 2. no answer for 4 seconds: the copy after 0.7; the new one behind it, there the next time (even with no line)
  give(5, { first: 4000 }); r = await open(p);
  ok(r.title === "版3" && r.whole && r.ms >= 600 && r.ms < 1900, "2. no answer in 0.7 seconds: the copy on the device", r);
  await wait(4500); await p.context().setOffline(true); r = await open(p);
  ok(r.title === "版5" && r.whole && r.ms < 1500, "2. it came behind it: there the next time, with no line, at once", r);
  await p.context().setOffline(false);
  // 3. answering, but not all of it here in 2 seconds: the copy
  give(6, { body: 5000 }); r = await open(p);
  ok(r.title === "版5" && r.whole && r.ms >= 1900 && r.ms < 3400, "3. begun but not all here in 2 seconds: the copy, whole", r);
  await wait(4500); how = { first: 20000 }; r = await open(p);
  ok(r.title === "版6" && r.whole && r.ms < 1900, "3. it came behind it: the copy is that now", r);
  // the app come back to (its message to the worker): a newer version taken in behind, there at once the next time
  await letGo(); await open(p); give(61); await p.evaluate(() => navigator.serviceWorker.controller.postMessage({ kind: "look" })); await wait(700); how = { first: 20000 }; r = await open(p);
  ok(r.title === "版61" && r.whole && r.ms < 1900, "3. come back to while a newer one is out: taken in meanwhile", r);
  await letGo();
  // a server without the light page: index.html
  give(62); noLight = true; r = await open(p); noLight = false;
  ok(r.title === "版62全部" && r.whole, "3. no app.html at the server: index.html", r);
  // 4. broken off half-way: the copy
  give(7, { cut: true }); r = await open(p);
  ok(r.title === "版62全部" && r.whole, "4. broken off half-way: the copy, whole", r);
  // 5. another page of the site: waited for, itself; the app's copy still the app's
  how = { first: 2500 }; r = await open(p, "privacy.html");
  ok(r.title === "約束" && r.ms >= 2300, "5. another page: waited for, itself", r);
  // 6. no copy on the device: waited for as long as it takes
  await p.evaluate(async () => { for (const k of await caches.keys()) await (await caches.open(k)).delete("./index.html"); for (const k of await caches.keys()) await (await caches.open(k)).delete("./"); });
  give(8, { first: 3000 }); const n0 = asked; r = await open(p);
  ok(r.title === "版8全部" && r.whole && r.ms >= 2800 && asked === n0 + 1, "6. no copy yet: waited for, asked once", { r, asked: asked - n0 });
  await wait(500); await p.context().setOffline(true); r = await open(p); await p.context().setOffline(false);
  ok(r.title === "版8全部" && r.whole, "6. and kept, for a time with no line", r);
  await p.context().close();

  // 7. the app itself, with a record: opened on a line that doesn't answer, there in a few seconds, the record on it
  how = {}; page = full = real; tag = '"real"'; p = await device(); await ready(p);
  await p.evaluate((P) => { localStorage.setItem(P + "todos", JSON.stringify([{ id: "t1", text: "例のToDo1", done: false, createdAt: 1 }])); localStorage.setItem(P + "todoPart", "active"); }, P);
  how = { first: 60000 }; const t0 = Date.now(); await p.goto("about:blank"); await p.goto(URL1 + "#todo", { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => document.body.innerText.includes("例のToDo1"), null, { timeout: 15000 }).catch(() => {});
  r = { ms: Date.now() - t0, there: await p.evaluate(() => document.body.innerText.includes("例のToDo1")), title: await p.title() };
  ok(r.there && r.title.startsWith("つみかさね") && r.ms < 9000, "7. the app itself, no answer from the server: open in a few seconds, its records there", r);
  // come back to a minute later: it asks for itself
  await letGo(); const a7 = asked; await p.evaluate(() => { const n = Date.now; Date.now = () => n() + 61000; document.dispatchEvent(new Event("visibilitychange")); document.dispatchEvent(new Event("visibilitychange")); }); await wait(800);
  ok(asked === a7 + 1, "7. come back to a minute later: the worker asks for a newer version, once", asked - a7);
  ok(!errs.length && !real2.length, "8. no page errors, the real notification server never asked", { errs, real2 });
  await b.close(); srv.closeAllConnections?.(); srv.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
