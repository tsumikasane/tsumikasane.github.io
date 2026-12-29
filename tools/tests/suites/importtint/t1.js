// つみかさね：記録が1つもないときの「同期する・読み込む」のカード (the user's call, 2026-12-19: 「「ファイルから読み込む」の
// ボタンを薄緑色のボタンに修正して」): its ファイルから読み込む a light green capsule as 案B (.btn.tint, the filled green one
// till then), the same ground and ink as the app's other light green capsules; pressed, the file picker as before. 同期で
// ログインする over it the same capsule too (the user's call, 2026-12-29: 「10と12をお願い。…」; the filled green one till then). 320 wide and dark: the same, inside the card, no sideways scroll.
// 同期 the tests' own fake (sync1/fake.js), never Firebase; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
const FAKE = require("../sync1/fake");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const shot = (p, sel, name) => process.env.SHOTS ? p.locator(sel).screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", "2026-12-19"), o);
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().addInitScript(FAKE);
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await p.context().route(/firebase|googleapis|gstatic/, (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, {}, "tsumi"); await wait(p, 1000);
  return p;
}
// the card's two buttons: shown, their words, classes, ground and ink, height; a light green capsule of the app's own
// (.btn.tint, made beside them and taken away) to hold them to; the card's edges; sideways scroll
const look = (p) => p.evaluate(() => {
  const card = document.getElementById("emptyHint"), imp = document.getElementById("emptyImport"), sync = document.getElementById("emptySync");
  const ref = document.createElement("button"); ref.className = "btn tint"; ref.textContent = "見本"; imp.parentElement.append(ref);
  const cs = (x) => { const s = getComputedStyle(x); return { bg: s.backgroundColor, ink: s.color }; };
  const r = cs(ref); ref.remove();
  const box = (x) => { const q = x.getBoundingClientRect(); return { l: Math.round(q.left), r: Math.round(q.right), h: Math.round(q.height) }; };
  return { shown: !!card && !card.hidden && card.offsetParent !== null,
    imp: { shown: !imp.hidden && imp.offsetParent !== null, words: imp.textContent.trim(), cls: imp.className, ...cs(imp), ...box(imp) },
    sync: { shown: !sync.hidden && sync.offsetParent !== null, words: sync.textContent.trim(), cls: sync.className, ...cs(sync), ...box(sync) },
    ref: r, card: box(card), side: document.documentElement.scrollWidth - innerWidth };
});
const light = (v) => v.shown && v.imp.shown && v.imp.words === "ファイルから読み込む" && /\bbtn\b/.test(v.imp.cls) && /\btint\b/.test(v.imp.cls)
  && v.imp.bg === v.ref.bg && v.imp.ink === v.ref.ink && v.imp.h >= 40;
const syncLight = (v) => v.sync.shown && v.sync.words === "同期でログインする" && v.sync.cls === "btn tint" && v.sync.bg === v.ref.bg && v.sync.ink === v.ref.ink && v.sync.h === v.imp.h && v.sync.l >= v.card.l && v.sync.r <= v.card.r;

(async () => {
  const b = await chromium.launch();

  // 1. 393 wide, no records: ファイルから読み込む a light green capsule, as the app's other ones; 同期でログインする the same
  const p = await device(b);
  const v = await look(p);
  ok(light(v), "1. ファイルから読み込む: a light green capsule (.btn.tint), the same ground and ink as the others", v.imp);
  ok(syncLight(v), "1. 同期でログインする: the same light green capsule, as high", v.sync);
  ok(v.imp.l >= v.card.l && v.imp.r <= v.card.r && v.side <= 0, "1. inside the card, no sideways scroll", { imp: v.imp, card: v.card, side: v.side });
  await shot(p, "#emptyHint", "importtint");

  // 2. pressed: the file picker, from 記録's settings, as before
  const [fc] = await Promise.all([p.waitForEvent("filechooser", { timeout: 5000 }).catch(() => null), p.click("#emptyImport")]);
  await wait(p, 600);
  const tab = await p.evaluate(() => document.documentElement.dataset.tab);
  ok(!!fc && tab === "tsumi", "2. ファイルから読み込む pressed: the file picker, as before", { picker: !!fc, tab });

  // 3. 320 wide, dark: the same, inside the card, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const w = await look(q);
  ok(light(w) && syncLight(w) && w.imp.l >= w.card.l && w.imp.r <= w.card.r && w.side <= 0,
    "3. 320 wide, dark: the same light green capsules, inside the card, no sideways scroll", w);
  ok(w.imp.bg !== v.imp.bg || w.imp.ink !== v.imp.ink, "3. dark: its own ground or ink, as the app's other light green capsules", { light: v.imp, dark: w.imp });
  await shot(q, "#emptyHint", "importtint-dark");

  // 4. no errors; neither Firebase nor the real notification server asked
  const all = [p, q];
  ok(all.every((x) => !x.errs.length && !x.real.length), "4. no page errors, neither Firebase nor the real notification server asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
