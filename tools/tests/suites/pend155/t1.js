// つみかさね (the user's call, 2026-12-19, 「154,155をお願い」: ピンクの見直し, the pinks left in the pictures made the labels'
// new one, as 目標's and マンダラート's): on a はじめてからの記念日 (the 100th day; till 2026-12-24 a 記念日, taken out then) つみねこ's party hat has its pompom in the new pink (#e00094), the pink
// before (#ff375f) drawn nowhere; on a day not one, no new pink drawn (so the one seen is the hat's). Pressed, its hearts
// in the new pink, the old nowhere. Dark and 320 wide the same. No errors; the real notification server never asked.
// Through the hook build at 8982
process.env.URL0 = process.env.URL0 || "http://localhost:8982/";
const { chromium } = require("playwright");
const { phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-19", T = (h) => Date.parse(`${today}T${String(h).padStart(2, "0")}:00:00+09:00`);
const NEW = [224, 0, 148], OLD = [255, 55, 95];
const wait = (p, ms) => p.waitForTimeout(ms);
const shot = (p, sel, name) => process.env.SHOTS ? p.locator(sel).screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
async function device(b, anniv, o = {}) {
  const p = await phone(b, new Date(`${today}T15:00:00+09:00`), { deviceScaleFactor: 2, ...o });
  p.real = [];
  await p.context().addInitScript(() => {
    window.__pushServer = "https://push.example.test";
    // each fill on the stairs' canvas: its colour, and whether a part (Path2D, as つみねこ's) or a path drawn (the hearts)
    window.__fills = [];
    const P = CanvasRenderingContext2D.prototype, fill = P.fill;
    P.fill = function (...a) {
      try { if (this.canvas && this.canvas.id === "tsumiCanvas") { window.__fills.push([String(this.fillStyle).toLowerCase(), typeof Path2D === "function" && a[0] instanceof Path2D ? 1 : 0]); if (window.__fills.length > 40000) window.__fills.splice(0, 20000); } } catch (e) {}
      return fill.apply(this, a);
    };
  });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  const meals = [7, 12].map((h, i) => ({ id: "m" + i, date: today, slot: i ? "昼食" : "朝食", text: i ? "例のごはん" : "パン", createdAt: T(h) }));
  if (anniv) meals.unshift({ id: "mf", date: "2026-09-11", slot: "朝食", text: "パン", createdAt: Date.parse("2026-09-11T08:00:00+09:00") }); // (12/19 the 100th day from it)
  await seed(p, { meals }, "tsumi"); await wait(p, 1500);
  await p.click("#tsumiToTop").catch(() => {}); await wait(p, 400);
  return p;
}
// the fills so far (then forgotten), and the canvas's pixels near the new pink and the old
const fills = (p) => p.evaluate(() => { const f = window.__fills.slice(); window.__fills.length = 0; return f; });
const pixels = (p) => p.evaluate(([NEW, OLD]) => {
  const c = document.getElementById("tsumiCanvas"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
  // (the old pink by a closer match: a heart half see-through over an orange block can blend to near it, one pixel or so)
  const near = (i, [r, g, b], t) => Math.abs(d[i] - r) + Math.abs(d[i + 1] - g) + Math.abs(d[i + 2] - b) <= t && d[i + 3] > 200;
  let n = 0, o = 0;
  for (let i = 0; i < d.length; i += 4) { if (near(i, NEW, 24)) n++; if (near(i, OLD, 8)) o++; }
  return { n, o };
}, [NEW, OLD]);
const nekoXY = (p) => p.evaluate(() => { const g = window.__p155.geo(), r = document.getElementById("tsumiCanvas").getBoundingClientRect(); return g?.nekoAt ? { x: r.left + (g.nekoAt.x0 + g.nekoAt.x1) / 2, y: r.top + (g.nekoAt.y0 + g.nekoAt.y1) / 2 + 6 } : null; });
const sum = (f) => ({ part: f.filter(([s, k]) => k && s === "#e00094").length, path: f.filter(([s, k]) => !k && s === "#e00094").length, old: f.filter(([s]) => s === "#ff375f").length });
// pressed: the hearts' fills and pixels a while, the most seen (the hearts see-through as they go: the old pink judged by
// what was filled, not by pixels, then)
async function pet(p, xy) {
  await fills(p);
  await p.mouse.click(xy.x, xy.y);
  const seen = { glad: false, path: 0, old: 0, n: 0, o: 0 };
  for (let i = 0; i < 6; i++) {
    await wait(p, 160);
    seen.glad = seen.glad || await p.evaluate(() => !!window.__p155.pet());
    const s = sum(await fills(p)), px = await pixels(p);
    seen.path = Math.max(seen.path, s.path); seen.old = Math.max(seen.old, s.old); seen.n = Math.max(seen.n, px.n); seen.o = Math.max(seen.o, px.o);
  }
  return seen;
}

(async () => {
  const b = await chromium.launch();
  // 1. the 100th day: the hat's pompom in the new pink, the old nowhere
  const p = await device(b, true);
  const xy = await nekoXY(p);
  ok(!!xy, "1. つみねこ on the stairs", xy);
  const s1 = sum(await fills(p)), px1 = await pixels(p);
  ok(s1.part > 0 && s1.old === 0, "1. 記念日: the party hat's pompom drawn in the new pink, the old pink nowhere", s1);
  ok(px1.n > 0 && px1.o === 0, "1. 記念日: new pink on the canvas, none of the old", px1);
  await shot(p, "#tsumiWrap", "pend155-hat");
  // 2. pressed: the hearts in the new pink, the old nowhere
  const s2 = xy ? await pet(p, xy) : {};
  ok(s2.glad && s2.path > 0 && s2.old === 0, "2. pressed: glad, its hearts filled in the new pink, the old pink nowhere", s2);
  ok(s2.n > px1.n, "2. pressed: more new pink on the canvas (the hearts)", { before: px1, after: s2 });
  await p.mouse.click(xy.x, xy.y).catch(() => {}); await wait(p, 260);
  await shot(p, "#tsumiWrap", "pend155-hearts");
  ok(!p.errs.length && !p.real.length, "2. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 3. a day not one: no new pink drawn till pressed (the pink in 1. the hat's); pressed, the hearts the new pink
  const q = await device(b, false);
  const s3 = sum(await fills(q)), px3 = await pixels(q);
  ok(s3.part === 0 && s3.old === 0 && px3.n === 0 && px3.o === 0, "3. no 記念日: no hat, no pink of either drawn", { s3, px3 });
  const xy3 = await nekoXY(q), s3b = xy3 ? await pet(q, xy3) : {};
  ok(s3b.glad && s3b.path > 0 && s3b.n > 0 && s3b.old === 0, "3. pressed: its hearts the new pink, the old nowhere", s3b);
  ok(!q.errs.length && !q.real.length, "3. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await q.context().close();

  // 4. dark, 320 wide: the same
  const r = await device(b, true, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const s4 = sum(await fills(r)), px4 = await pixels(r), xy4 = await nekoXY(r), s4b = xy4 ? await pet(r, xy4) : {};
  ok(s4.part > 0 && s4.old === 0 && px4.n > 0 && px4.o === 0 && s4b.glad && s4b.path > 0 && s4b.old === 0, "4. dark, 320 wide: the pompom and the hearts the new pink, the old nowhere", { s4, px4, s4b });
  await shot(r, "#tsumiWrap", "pend155-dark");
  ok(!r.errs.length && !r.real.length, "4. no errors; the real notification server never asked", { errs: r.errs, real: r.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + (e && e.stack || e)); process.exit(1); });
