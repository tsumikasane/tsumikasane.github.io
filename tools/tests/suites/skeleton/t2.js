// 骨組みの画面 (#845), t2: from the bones to the page. They stay up until the page is drawn, then let it through where it
// stands (its cards don't rise out of nothing as they do when a page is turned to), and are gone; gone too if the script
// fails or the storage doesn't answer; kept as each page is shown and as the app goes away; gone with すべてのデータを削除;
// and none of it under a test program that doesn't ask for it
const { launch, open, serve, page, bones, kept, reporter, MAIN, DAY, T, KEY } = require("./lib");
const r = reporter(), ok = r.ok;
// what moved, from the page's first moment: every animation asked for (of what, how, whether the bones were still there),
// and when the bones went
const WATCH = () => {
  window.__mo = []; window.__gone = null;
  const was = Element.prototype.animate;
  Element.prototype.animate = function (kf, o) { const k = [].concat(kf)[0] || {}; window.__mo.push({ id: this.id, cls: String(this.className.baseVal ?? this.className), how: Object.keys(k).join(), from: k.transform || "", up: !!document.getElementById("skel"), ms: typeof o === "number" ? o : o && o.duration, top: Math.round(this.getBoundingClientRect().top) }); return was.call(this, kf, o); };
  let on = false;
  new MutationObserver(() => { const s = document.getElementById("skel"); if (s) on = true; else if (on && window.__gone === null) window.__gone = { cards: [...document.querySelectorAll(".card")].filter((e) => e.getClientRects().length).length }; }).observe(document, { childList: true, subtree: true });
};
// the app's script late (by so long, or till it is let through), so that the bones are drawn first, as they are on a phone
const LATE = (t) => { const i = t.lastIndexOf(MAIN); return t.slice(0, i) + '\n<script src="late.js"></script>' + t.slice(i); };
const late = (p, ms = 500) => p.route("**/late.js", async (q) => { await new Promise((s) => setTimeout(s, ms)); await q.fulfill({ status: 200, contentType: "text/javascript", body: "" }).catch(() => {}); });
const hold = async (p) => { let go; const gate = new Promise((s) => { go = s; }); await p.route("**/late.js", async (q) => { await gate; await q.fulfill({ status: 200, contentType: "text/javascript", body: "" }).catch(() => {}); }); return go; };
// the page loaded again, looked at as soon as the new one's bones are up (not after so long: a busy machine takes longer)
const again = async (p) => { await p.evaluate(() => { window.__old = true; }); const done = p.reload(); done.catch(() => {}); await p.waitForFunction(() => !window.__old && !!document.getElementById("skel")); await p.waitForTimeout(150); return { done }; };
// the page stood long enough, and its shape kept
const keptOf = (p, key) => p.waitForFunction((k) => !!localStorage.getItem(k), KEY + key, { timeout: 15000 }).catch(() => {});
const HIDE = () => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" }); document.dispatchEvent(new Event("visibilitychange")); delete document.visibilityState; };
const hide = (p) => p.evaluate(HIDE);
// (by the page's own clock: how long the page had been shown, its name in the address, when its shape was first kept)
const STOOD = (k) => {
  const put = Storage.prototype.setItem, name = History.prototype.replaceState; let at = 0;
  History.prototype.replaceState = function (...a) { at = performance.now(); return name.apply(this, a); };
  Storage.prototype.setItem = function (key, v) { if (key === k && window.__stood === undefined) window.__stood = at && Math.round(performance.now() - at); return put.call(this, key, v); };
};
const rises = (m) => m.filter((x) => /translateY\(18px\)/.test(x.from));
(async () => {
  const b = await launch();
  const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ": " + String(e.stack || e).slice(0, 300)); } };
  await Promise.all([
    // ---- up till the page is drawn, then through to it where it stands ----
    part("out of the bones", async () => {
      for (const key of ["home", "calendar"]) {
        const p = await open(b, key, { mo: true });
        await p.addInitScript(WATCH);
        await p.reload(); await keptOf(p, key); // (seen once, its own bones kept)
        await serve(p, LATE); const letIn = await hold(p), { done } = await again(p);
        const B = await bones(p);
        ok(B && !B.def && B.many[0] > 0, `${key}: its own bones up while the script is on its way`, B);
        ok(await p.evaluate(() => !document.querySelector(".tile[data-tile], .cal-day")), `${key}: nothing of the page drawn yet`);
        letIn(); await done; await p.waitForTimeout(1500);
        const m = await p.evaluate(() => window.__mo), fade = m.filter((x) => x.id === "skel"), H = 852;
        ok(fade.length === 1 && fade[0].how === "opacity" && fade[0].ms === 300, `${key}: drawn, the bones fade`, fade);
        ok(!rises(m.filter((x) => x.up && x.top < H)).length, `${key}: its cards stand where their bones were (none comes up from below)`, rises(m).slice(0, 3));
        ok(!m.some((x) => x.up && /(^| )(tile|cal-day)( |$)/.test(x.cls) && x.top < H && x.top > -1 && /transform/.test(x.how) && !/translateY\(18px\)/.test(x.from)), `${key}: nor does its grid come in as a wave`, m.filter((x) => x.up && /(^| )(tile|cal-day)( |$)/.test(x.cls)).slice(0, 3));
        const g = await p.evaluate(() => ({ gone: window.__gone, up: !!document.getElementById("skel") }));
        ok(!g.up && g.gone && g.gone.cards > 0, `${key}: and are gone, the page there`, g);
        // another page turned to: it moves as it always has
        await p.evaluate(() => { window.__mo = []; }); await p.evaluate((k) => document.querySelector(`.menu button[data-tab="${k}"]`).click(), key === "home" ? "calendar" : "home"); await p.waitForTimeout(120);
        ok(rises(await p.evaluate(() => window.__mo)).length > 1, `${key}: another page turned to: its cards rise in as before`);
        ok(p.errs.length === 0, `${key}: no error`, p.errs);
        await p.context().close();
      }
    }),
    // ---- less motion: gone at once; no bones at all where the browser is a test program's and they aren't asked for ----
    part("less motion, a test program", async () => {
      const p = await open(b, "home", { mo: true, reducedMotion: "reduce" });
      await p.addInitScript(WATCH); await p.reload(); await p.waitForTimeout(2300); await serve(p, LATE); await late(p); await p.reload(); await p.waitForTimeout(900);
      let m = await p.evaluate(() => [window.__mo.filter((x) => x.id === "skel").length, !!document.getElementById("skel"), window.__gone]);
      ok(m[0] === 0 && !m[1] && m[2], "less motion: gone at once, no fade", m);
      await p.context().close();
      const q = await open(b, "home", { skel: false, mo: true });
      await q.addInitScript(WATCH); await serve(q, LATE); await late(q); await q.reload(); await q.waitForTimeout(700);
      m = await q.evaluate(() => [window.__mo.filter((x) => x.id === "skel").length, !!document.getElementById("skel"), window.__gone && 1]);
      ok(m[0] === 0 && !m[1] && m[2], "a test program not asking for them: gone at once", m);
      ok(rises(await q.evaluate(() => window.__mo)).length > 1, "and its page rises in as it did");
      for (const k of ["calendar", "todo"]) { await q.evaluate((k) => document.querySelector(`.menu button[data-tab="${k}"]`).click(), k); await q.waitForTimeout(1900); }
      await hide(q);
      ok(Object.keys(await kept(q)).length === 0, "and nothing is kept", Object.keys(await kept(q)));
      await q.context().close();
    }),
    // ---- kept: as a page stands, as the app goes away; the first look of the day beside the last ----
    part("kept", async () => {
      const p = await open(b, "home");
      await p.addInitScript(STOOD, KEY + "home");
      await p.reload(); await keptOf(p, "home");
      const stood = await p.evaluate(() => window.__stood);
      ok(stood > 1000, "not measured while the page may still move", stood);
      const a = (await kept(p)).home;
      ok(a && !a.a && a.d === new Date(DAY + "T12:00:00+09:00").toDateString(), "つみあげる, once it stands", a && [a.d, !!a.a]);
      // another device's 日記 of the day come in: its tile goes to 完了, the page is another
      await p.evaluate(({ DAY, at }) => { const k = "tsumikasane:journal"; localStorage.setItem(k, JSON.stringify([{ id: DAY, date: DAY, text: "例の日記", createdAt: at, updatedAt: at }])); dispatchEvent(new StorageEvent("storage", { key: k })); }, { DAY, at: T(DAY, "09:50") });
      await p.waitForTimeout(500); await hide(p);
      let c = (await kept(p)).home;
      ok(c && JSON.stringify(c.z) !== JSON.stringify(a.z), "a tile done since: measured again as the app goes away");
      ok(c && JSON.stringify(c.a) === JSON.stringify(a.z), "the day's first look kept beside it, for a day after");
      await p.evaluate(() => document.querySelector('.menu button[data-tab="calendar"]').click()); await keptOf(p, "calendar");
      const m1 = (await kept(p)).calendar;
      ok(m1 && !m1.a, "カレンダー shown: kept too", !!m1);
      await p.evaluate(() => { const g = document.getElementById("calNext") || document.querySelector('[aria-label="次の月"], [aria-label="翌月"]'); if (g) g.click(); }); await p.waitForTimeout(700); await hide(p);
      ok(JSON.stringify((await kept(p)).calendar) === JSON.stringify(m1), "looked through to another month: what a launch opens at stays");
      await p.evaluate(`(async () => { document.querySelector('.menu button[data-tab="todo"]').click(); await new Promise((s) => setTimeout(s, 100)); (${HIDE})(); })()`);
      ok(!(await kept(p)).todo, "left while a page was still coming up: not kept, this time");
      ok(p.errs.length === 0, "no error", p.errs);
      await p.context().close();
    }),
    // ---- gone all the same: the script stopped by an error, not read at all, the storage never answering ----
    part("a script that fails", async () => {
      const p = await open(b, "home", { mo: true });
      await p.reload(); await p.waitForTimeout(2300);
      const boot = "  function start() { try { recSkipReady = true; boot(); }";
      ok((await page()).includes(boot), "(the app's start, as this test looks for it)");
      await serve(p, (t) => LATE(t).replace("function boot() {", 'function boot() { throw new Error("made by the test");')); await late(p, 100);
      await p.reload(); await p.waitForTimeout(1300);
      ok(!(await p.evaluate(() => document.getElementById("skel"))), "the start stopped by an error: gone");
      await serve(p, (t) => LATE(t).replace(MAIN, MAIN + " let let;")); await late(p, 100);
      await p.reload(); await p.waitForTimeout(600);
      ok(!(await p.evaluate(() => document.getElementById("skel"))) && p.errs.length > 0, "a script that can't be read: gone");
      await p.addInitScript(() => { IDBFactory.prototype.open = function () { return {}; }; }); // (never answers)
      await serve(p, (t) => t.replace("setTimeout(skAway, 8000)", "setTimeout(skAway, 1500)"));
      const { done } = await again(p); await done; await p.waitForTimeout(3200);
      ok(!(await p.evaluate(() => document.getElementById("skel"))), "the storage never answering: gone after a while (8 seconds)");
      await p.context().close();
    }),
    // ---- すべてのデータを削除: gone with the rest; the page starting again shows none of the pages that were ----
    part("wiped", async () => {
      const p = await open(b, "home");
      await p.reload(); await keptOf(p, "home");
      await p.evaluate(() => document.querySelector('.menu button[data-tab="tsumi"]').click()); await keptOf(p, "tsumi");
      ok(Object.keys(await kept(p)).sort().join() === "home,tsumi", "two pages seen, two kept", Object.keys(await kept(p)));
      await p.evaluate(() => document.getElementById("tsumiSettings").click()); await p.waitForTimeout(500);
      await serve(p, "cut");
      await p.evaluate(() => document.getElementById("wipeBtn").click()); await p.waitForTimeout(150);
      await p.evaluate(() => [...document.querySelectorAll("#wipeAsk button")].find((x) => /削除/.test(x.textContent)).click());
      for (let i = 0; i < 60 && !(await p.evaluate(() => !!document.getElementById("skel")).catch(() => false)); i++) await p.waitForTimeout(150); // (this device's notifications let go of first, given up after 4 seconds)
      await p.waitForTimeout(200);
      const B = await bones(p), K = Object.keys(await kept(p));
      ok(K.length === 0, "すべてのデータを削除: none kept", K);
      ok(B && B.def && B.plain >= 4, "and the page starting again stands in plain bones", B);
      await p.context().close();
    }),
  ]);
  await b.close();
  console.log(r.fails ? `FAIL ${r.fails}` : "ALL OK");
  process.exit(r.fails ? 1 : 0);
})().catch((e) => { console.log("FAIL (stopped) " + e.stack); process.exit(1); });
