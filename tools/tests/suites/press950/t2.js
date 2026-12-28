// #950 (2026-12-29): typing in a sheet on an iPhone, the screen stays still as the keyboard comes up.
// The user's call: 「文字を入力する際にキーボードが出てくる動きで画面が大きくブレないか」. An iPhone brings the field typed in
// to the middle of what the keyboard leaves in sight by moving the whole screen (the sheet with it) when the field is
// lower than that; so the field is put there first, inside the sheet, and the screen has nothing left to move.
// Chromium has no keyboard: the visual viewport is a made-up one the test moves, and an iPhone's UA is given.
// On in the test version only for now (tools/make-test.py turns KB_STEADY on): case 4 holds on both.
const { chromium } = require("playwright");
const { phone, seed, P, URL0 } = require("./lib");
const { NOW, data: mk } = require("./seed");
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
const KB = 336, H = 852, MID = (H - KB) / 2 + 2; // (the made-up keyboard, and the middle of what it leaves in sight)
let fails = 0;
const ok = (c, what, got) => { if (!c) { fails++; console.log("FAIL", what, got === undefined ? "" : JSON.stringify(got).slice(0, 500)); } };
const fake = (on) => {
  if (on !== null) window.__kbSteady = on;
  const vv = new EventTarget(); let h = null, top = 0;
  Object.defineProperties(vv, { height: { get: () => (h == null ? innerHeight : h) }, width: { get: () => innerWidth }, offsetTop: { get: () => top }, offsetLeft: { get: () => 0 }, pageTop: { get: () => scrollY + top }, pageLeft: { get: () => scrollX }, scale: { get: () => 1 } });
  Object.defineProperty(window, "visualViewport", { get: () => vv, configurable: true });
  window.__kb = (px) => { h = px ? innerHeight - px : null; vv.dispatchEvent(new Event("resize")); vv.dispatchEvent(new Event("scroll")); };
};
const look = (p, sel) => p.evaluate((sel) => {
  const f = document.querySelector(sel), d = f.closest("dialog"), r = f.getBoundingClientRect(), dr = d.getBoundingClientRect(), hd = d.querySelector(".sheet-head");
  const box = d.matches(".sheet") ? d : d.querySelector(".mr-body, .ob-body");
  return { mid: Math.round(r.top + r.height / 2), head: hd ? Math.round(hd.getBoundingClientRect().top) : null, top: box ? Math.round(box.scrollTop) : null, far: box ? box.scrollHeight - box.clientHeight : null,
    rooms: document.querySelectorAll(".foot-room").length, active: document.activeElement === f, pageY: Math.round(scrollY), dlg: [Math.round(dr.top), Math.round(dr.bottom)], tr: d.style.translate || "" };
}, sel);
(async () => {
  const b = await chromium.launch();
  const d = mk();
  const mkPage = async (on) => { const p = await phone(b, NOW, { userAgent: UA }); p.setDefaultTimeout(8000); await p.context().addInitScript(fake, on); return p; };
  const open = async (p, hash, key, v) => { if (key) await p.evaluate(([k, v]) => localStorage.setItem(k, v), [P + key, v]); await p.goto(URL0 + "#" + hash); await p.reload(); await p.waitForTimeout(700); };
  const kb = async (p, px, ms) => { await p.evaluate((px) => window.__kb(px), px); await p.waitForTimeout(ms); };
  const foot = async (p, sel) => { await p.evaluate((sel) => document.querySelector(sel).scrollIntoView({ block: "end" }), sel); await p.waitForTimeout(200); };

  const p = await mkPage(true);
  await seed(p, d, "diet");
  // 1. からだの設定: the last field (年齢), at the foot of the screen
  await open(p, "diet", "dietPart", "weight");
  await p.tap("#wtSettings"); await p.waitForTimeout(600);
  await foot(p, "#bodyAge");
  const a = await look(p, "#bodyAge");
  await p.tap("#bodyAge"); await p.waitForTimeout(200);
  const t = await look(p, "#bodyAge");
  ok(a.mid > H - KB, "1 before: the field is where the keyboard will be", a);
  ok(t.active && t.mid <= MID && t.head === a.head && t.pageY === 0 && t.rooms === 1, "1 tapped: the field is in the middle above the keyboard, the sheet's head and the page where they were", t);
  await kb(p, KB, 500);
  const u = await look(p, "#bodyAge");
  ok(u.mid === t.mid && u.head === t.head && u.pageY === 0 && u.top === t.top, "1 keyboard up: nothing moves", [t, u]);
  await kb(p, 0, 800);
  const dn = await look(p, "#bodyAge");
  ok(dn.rooms === 0 && dn.top <= dn.far && dn.mid > t.mid && dn.mid <= a.mid + 2 && dn.head === a.head && dn.pageY === 0, "1 keyboard down: the room is gone, the sheet no further than its own end, the field still in sight", [a, dn]);
  // 1b. the sheet closed with the keyboard up: nothing left behind
  await p.tap("#bodyAge"); await p.waitForTimeout(200); await kb(p, KB, 400);
  await p.tap("#sheetDone"); await p.waitForTimeout(400); await kb(p, 0, 500);
  const left = await p.evaluate(() => ({ open: document.getElementById("daySheet").open, rooms: document.querySelectorAll(".foot-room").length, y: Math.round(scrollY) }));
  ok(left.open === false && left.rooms === 0 && left.y === 0, "1b the sheet closed with the keyboard up leaves no room behind", left);

  // 2. the small box at the foot of the screen (ToDo のリストを作る): lifted as it opens, back down after
  await open(p, "todo");
  await p.tap(".td-tab.add"); await p.waitForTimeout(600);
  const s1 = await look(p, "#tsTextInput");
  ok(s1.active && s1.mid <= MID && s1.dlg[0] >= 0 && s1.pageY === 0, "2 the box opens with its field in the middle above the keyboard", s1);
  await kb(p, KB, 500);
  const s2 = await look(p, "#tsTextInput");
  ok(s2.mid === s1.mid && s2.dlg[0] === s1.dlg[0], "2 keyboard up: the box does not move", [s1, s2]);
  await kb(p, 0, 800);
  const s3 = await look(p, "#tsTextInput");
  ok(s3.dlg[1] === H && s3.tr === "", "2 keyboard down: the box is back at the foot of the screen", s3);
  await p.tap("#tsTextNo"); await p.waitForTimeout(300);

  // 3. 食事の記録 (a dialog as tall as the screen, with its own scrolling part)
  await open(p, "diet", "dietPart", "meal");
  await p.evaluate(() => { const x = [...document.querySelectorAll("button.meal-slot-btn")].find((e) => e.getClientRects().length); x.scrollIntoView({ block: "center" }); });
  await p.locator("button.meal-slot-btn:visible").first().tap(); await p.waitForTimeout(700);
  const m0 = await look(p, "#mealPlanKcal");
  await p.tap("#mealPlanKcal"); await p.waitForTimeout(200);
  const m1 = await look(p, "#mealPlanKcal");
  ok(m0.mid > MID && m1.active && m1.mid <= MID && m1.dlg[0] === m0.dlg[0] && m1.dlg[1] === m0.dlg[1] && m1.pageY === m0.pageY, "3 食事の記録: the field is in the middle above the keyboard, the dialog where it was", [m0, m1]);
  await kb(p, KB, 500);
  const m2 = await look(p, "#mealPlanKcal");
  ok(m2.mid === m1.mid && m2.dlg[0] === m1.dlg[0], "3 keyboard up: nothing moves", [m1, m2]);
  await kb(p, 0, 800);
  const m3 = await look(p, "#mealPlanKcal");
  ok(m3.rooms === 0 && m3.top <= m3.far, "3 keyboard down: the room is gone", m3);
  ok(!p.errs.length, "no page errors", p.errs);

  // 4. the switch: one line in the page, and without the test's own switch the field moves only where that line says so
  const src = await p.evaluate(() => fetch(location.origin + location.pathname).then((r) => r.text()));
  const sw = src.match(/^  const KB_STEADY = (true|false);$/gm) || [];
  ok(sw.length === 1, "4 the page has the one switch line", sw);
  const on = sw.length === 1 && /true/.test(sw[0]);
  const q = await mkPage(null);
  await seed(q, d, "diet");
  await open(q, "diet", "dietPart", "weight");
  await q.tap("#wtSettings"); await q.waitForTimeout(600);
  await foot(q, "#bodyAge");
  await q.tap("#bodyAge"); await q.waitForTimeout(300);
  const g = await look(q, "#bodyAge");
  ok(g.active && (g.mid <= MID) === on && (g.rooms === 1) === on, "4 without the test's switch, the field is moved only when the page's switch is on (" + on + ")", g);
  ok(!q.errs.length, "no page errors (4)", q.errs);
  await b.close();
  console.log(fails ? "FAIL " + fails : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
