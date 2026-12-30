// 全体: the app opened on a weak line (the user's call, 2026-12-30, 「28をお願い」), sw.js: the server not answering for 3
// seconds, or not all of the page here in 6, the copy kept on the device opens; the new page is waited for behind it and is
// there the next time. On a line that works, however, a new version is there at once as before, one that takes 4 seconds in
// all too. Broken off half-way: the copy. No line: the copy, at once. No copy yet: waited for. Another page of the site
// (privacy.html) is waited for and is itself. The app itself, with its records, opens so too. The test's own server gives
// the worker of the version tested, and a small page in the app's place (版1, 版2 …) but in the last part
const { chromium } = require("playwright");
const http = require("http");
const { URL0, P } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const small = (n) => `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><title>版${n}</title></head><body><p>版${n}</p><script>navigator.serviceWorker.register("sw.js");</script>${"<!-- -->".repeat(400)}<i id="end"></i></body></html>`;
(async () => {
  const sw = await (await fetch(new URL("sw.js", URL0))).text(), real = Buffer.from(await (await fetch(URL0)).arrayBuffer());
  // how the page is given: first (ms till the answer), body (ms from the answer to its end), cut (broken off half-way)
  let how = {}, page = Buffer.from(small(1)), asked = 0;
  const srv = http.createServer(async (q, r) => {
    const path = new URL(q.url, "http://x").pathname;
    r.on("error", () => {});
    if (path === "/sw.js") { r.writeHead(200, { "content-type": "text/javascript", "cache-control": "no-store" }); return r.end(sw); }
    if (path === "/" || path === "/index.html" || path === "/privacy.html") {
      const { first = 0, body = 0, cut = false } = how, all = path === "/privacy.html" ? Buffer.from("<!DOCTYPE html><title>約束</title><p>約束</p>") : page;
      if (path !== "/privacy.html") asked++;
      await wait(first);
      r.writeHead(200, { "content-type": "text/html; charset=utf-8", "content-length": all.length, "cache-control": "no-store" });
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
  const give = (n, h = {}) => { page = Buffer.from(small(n)); how = h; };

  // each part on a device of its own, at the same time: the server is one, so they take their turns where it matters
  let p = await device(); await ready(p);
  // 1. a line that works: a new version at once
  give(2); let r = await open(p);
  ok(r.title === "版2" && r.whole && r.ms < 2500, "1. a line that works: the new version at once", r);
  give(3, { first: 1500, body: 1500 }); r = await open(p);
  ok(r.title === "版3" && r.whole && r.ms >= 2800 && r.ms < 5000, "1. 3 seconds in all, the answer in 1.5: the new version, waited for", r);
  give(4, { body: 4200 }); r = await open(p);
  ok(r.title === "版4" && r.whole && r.ms < 6000, "1. the answer at once, all of it in 4.2 seconds: the new version", r);
  // 2. no answer for 7 seconds: the copy after 3; the new one behind it, there the next time (even with no line)
  give(5, { first: 7000 }); r = await open(p);
  ok(r.title === "版4" && r.whole && r.ms >= 2800 && r.ms < 4800, "2. no answer in 3 seconds: the copy on the device", r);
  await wait(5500); await p.context().setOffline(true); r = await open(p);
  ok(r.title === "版5" && r.whole && r.ms < 2000, "2. it came behind it: there the next time, with no line, at once", r);
  await p.context().setOffline(false);
  // 3. answering, but not all of it here in 6 seconds: the copy
  give(6, { body: 9000 }); r = await open(p);
  ok(r.title === "版5" && r.whole && r.ms >= 5500 && r.ms < 8000, "3. begun but not all here in 6 seconds: the copy, whole", r);
  await wait(4500); give(6, { first: 20000 }); r = await open(p);
  ok(r.title === "版6" && r.whole && r.ms < 4800, "3. it came behind it: the copy is that now", r);
  // 4. broken off half-way: the copy
  give(7, { cut: true }); r = await open(p);
  ok(r.title === "版6" && r.whole, "4. broken off half-way: the copy, whole", r);
  // 5. another page of the site: waited for, itself; the app's copy still the app's
  how = { first: 4500 }; r = await open(p, "privacy.html");
  ok(r.title === "約束" && r.ms >= 4300, "5. another page: waited for, itself", r);
  // 6. no copy on the device: waited for as long as it takes
  await p.evaluate(async () => { for (const k of await caches.keys()) await (await caches.open(k)).delete("./index.html"); for (const k of await caches.keys()) await (await caches.open(k)).delete("./"); });
  give(8, { first: 5000 }); const n0 = asked; r = await open(p);
  ok(r.title === "版8" && r.whole && r.ms >= 4800 && asked === n0 + 1, "6. no copy yet: waited for, asked once", { r, asked: asked - n0 });
  await p.context().close();

  // 7. the app itself, with a record: opened on a line that doesn't answer, there in a few seconds, the record on it
  how = {}; page = real; p = await device(); await ready(p);
  await p.evaluate((P) => { localStorage.setItem(P + "todos", JSON.stringify([{ id: "t1", text: "例のToDo1", done: false, createdAt: 1 }])); localStorage.setItem(P + "todoPart", "active"); }, P);
  how = { first: 60000 }; const t0 = Date.now(); await p.goto("about:blank"); await p.goto(URL1 + "#todo", { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => document.body.innerText.includes("例のToDo1"), null, { timeout: 15000 }).catch(() => {});
  r = { ms: Date.now() - t0, there: await p.evaluate(() => document.body.innerText.includes("例のToDo1")), title: await p.title() };
  ok(r.there && r.title.startsWith("つみかさね") && r.ms < 12000, "7. the app itself, no answer from the server: open in a few seconds, its records there", r);
  ok(!errs.length && !real2.length, "8. no page errors, the real notification server never asked", { errs, real2 });
  await b.close(); srv.closeAllConnections?.(); srv.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
