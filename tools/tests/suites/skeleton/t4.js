// 骨組みの画面 (#845), t4: the photos on their way out of the device's storage: つみかさね's 写真のアルバム (in its settings) as three
// squares where 「写真を読みこんでいます…」 stood, and 食事's photo being made smaller as a square where it will be
const { launch, device, reporter, add } = require("./lib");
const r = reporter(), ok = r.ok;
const near = (a, b, d = 1.5) => Math.abs(a - b) <= d;
// (as long as it takes: a busy machine takes longer)
const until = async (p, f) => { await p.waitForFunction(f, null, { timeout: 12000 }).catch(() => {}); await p.waitForTimeout(200); };
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ": " + String(e.stack || e).slice(0, 300)); } };
// a photo made up, as a file of its bytes (in the page)
const PIC = `async (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#c9a27a"; g.fillRect(0, 0, w, h); return new Promise((f) => HTMLCanvasElement.prototype.toBlob.call(c, f, "image/jpeg", .8)); }`;
(async () => {
  const b = await launch();
  await Promise.all([
    ...[["393", {}], ["320, dark", { viewport: { width: 320, height: 700 }, colorScheme: "dark" }]].map(([n, o]) => part("album " + n, async () => {
      const p = await device(b, "tsumi", { sync: false, ...o });
      const gear = async () => { await p.click("#tsumiSettings"); await p.waitForTimeout(500); };
      const look = () => p.evaluate(() => { const e = document.getElementById("tsumiAlbum"); e.scrollIntoView({ block: "center" }); const q = e.getBoundingClientRect();
        return { bones: e.matches(".sk-box"), h: Math.round(q.height * 10) / 10, sq: [...e.querySelectorAll(":scope > .sk")].map((x) => { const s = x.getBoundingClientRect(); return [Math.round(s.left - q.left), Math.round(s.width * 10) / 10, Math.round(s.height * 10) / 10]; }), pics: [...e.querySelectorAll(":scope > button")].map((x) => { const s = x.getBoundingClientRect(); return [Math.round(s.left - q.left), Math.round(s.width * 10) / 10, Math.round(s.height * 10) / 10]; }), read: [...e.querySelectorAll(".sr-only")].map((x) => x.textContent).join(), text: e.innerText.trim() }; });
      await gear();
      let a = await look();
      ok(!a.bones && a.text === "写真の付いた記録は、まだありません。", `${n}: no photo: said as before, no bones left`, a);
      // two photos of からだ's day, in the app's own store; the page opened again, that store not answering yet
      await p.evaluate(async ({ PIC, day }) => {
        const blob = await eval(PIC)(300, 400);
        const db = await new Promise((f, x) => { const q = indexedDB.open("tsumikasane-photos", 1); q.onupgradeneeded = () => q.result.createObjectStore("photos", { keyPath: "id" }); q.onsuccess = () => f(q.result); q.onerror = () => x(q.error); });
        await new Promise((f, x) => { const t = db.transaction("photos", "readwrite"); for (const i of [1, 2]) t.objectStore("photos").put({ id: "p" + i, date: day, blob, w: 300, h: 400, createdAt: i }); t.oncomplete = f; t.onerror = () => x(t.error); });
        db.close();
      }, { PIC, day: add(-1) });
      await p.addInitScript(() => {
        const was = IDBFactory.prototype.open, late = [];
        window.__letIn = () => { window.__in = true; late.splice(0).forEach((f) => f()); };
        IDBFactory.prototype.open = function (...a) {
          const q = was.apply(this, a); let f = null;
          if (a[0] !== "tsumikasane-photos") return q;
          Object.defineProperty(q, "onsuccess", { set(v) { f = v; }, get() { return f; } });
          q.addEventListener("success", (e) => { const go = () => f && f.call(q, e); if (window.__in) go(); else late.push(go); });
          return q;
        };
      });
      await p.reload(); await p.waitForTimeout(1200); await gear();
      a = await look();
      ok(a.bones && a.sq.length === 3 && a.sq.every((x) => x[1] > 60 && near(x[1], x[2])), `${n}: on their way: three squares`, a);
      ok(a.read === "写真を読みこんでいます…", `${n}: the words read aloud`, a.read);
      await p.evaluate(() => window.__letIn()); await until(p, () => !!document.querySelector("#tsumiAlbum > button img"));
      const c = await look();
      ok(!c.bones && !c.sq.length && c.pics.length === 2, `${n}: here: the photos, no bones left`, c);
      ok(c.pics.length > 1 && c.pics.every((x, i) => a.sq[i] && near(x[0], a.sq[i][0]) && near(x[1], a.sq[i][1]) && near(x[2], a.sq[i][2])) && near(a.h, c.h), `${n}: each where its square was, as large`, [a, c]);
      ok(p.errs.length === 0, `${n}: no error`, p.errs);
      await p.context().close();
    })),
    part("食事's photo", async () => {
      const p = await device(b, "diet", { sync: false });
      await p.evaluate(() => localStorage.setItem("tsumikasane:dietPart", "meal")); await p.reload(); await p.waitForTimeout(1200);
      await p.click('#mealSlots button[data-slot="昼食"]'); await p.waitForTimeout(600);
      const bytes = await p.evaluate(async (PIC) => [...new Uint8Array(await (await eval(PIC)(1600, 1200)).arrayBuffer())], PIC);
      await p.evaluate(() => { const was = HTMLCanvasElement.prototype.toBlob; HTMLCanvasElement.prototype.toBlob = function (cb, ...a) { return was.call(this, (x) => { window.__made = () => cb(x); }, ...a); }; }); // (made smaller, not handed over yet)
      await p.setInputFiles("#dt4PhotoFile", { name: "a.jpg", mimeType: "image/jpeg", buffer: Buffer.from(bytes) }); await until(p, () => typeof window.__made === "function");
      const look = () => p.evaluate(() => { const e = document.querySelector("#dt4PhotoField .dt4-new-thumb"), f = document.getElementById("dt4PhotoField"); if (!e) return { none: f.innerText }; const q = e.getBoundingClientRect(); return { bones: e.matches(".sk-box"), at: [q.left, q.top, q.width, q.height].map((x) => Math.round(x * 10) / 10), img: !!e.querySelector("img"), read: [...f.querySelectorAll(".sr-only")].map((x) => x.textContent).join(), off: /外す/.test(f.innerText) }; });
      const a = await look();
      ok(a.bones && !a.img && a.at[2] > 40 && a.at[2] === a.at[3], "食事's photo being made smaller: a square", a);
      ok(a.read === "写真を読み込んでいます…", "the words read aloud", a.read);
      ok(await p.evaluate(() => typeof window.__made === "function"), "(held there by the test)");
      await p.evaluate(() => window.__made && window.__made()); await until(p, () => !!document.querySelector("#dt4PhotoField .dt4-new-thumb img"));
      const c = await look();
      ok(!c.bones && c.img && c.off && a.at && c.at && c.at.every((x, i) => near(x, a.at[i])), "then the photo there, as large, with 外す", [a, c]);
      ok(p.errs.length === 0, "no error", p.errs);
      await p.context().close();
    }),
  ]);
  await b.close();
  console.log(r.fails ? `FAIL ${r.fails}` : "ALL OK");
  process.exit(r.fails ? 1 : 0);
})().catch((e) => { console.log("FAIL (stopped) " + e.stack); process.exit(1); });
