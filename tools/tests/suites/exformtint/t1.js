// 家計簿's form and 明細, at the user's calls, 2026-12-20:
//  - 「支出を入力する」 a light orange bar (「…のボタンを薄いオレンジ色のボタンに修正して」): a light orange ground, its words
//    orange and readable on it (4.5 to 1 at least, on light and dark), as wide and as tall as before, no shadow; 収入を入力する
//    (its words with 収入) the same; pressed, a record put in as before
//  - 「費目を分ける」 a light green capsule with its ＋ (「…のボタンを薄緑色に修正して」), as wide as its words under the 費目;
//    pressed, a row to split into, its words もう1つ分ける, the same capsule
//  - 明細's 「選ぶ」 a light green capsule (「…のボタンを薄緑色のボタンに修正して」), at the right of 並べ方, level with it;
//    pressed, 選ぶのをやめる and the 明細 to tick, the same capsule; pressed again, 選ぶ
//  - 明細's 探す field: its words in it, 「メモや費目で探す（すべての月）」, taken out (「…の文言を削除して」); the field there,
//    as wide as before, its magnifier as it was, and words typed in still find the 明細
// The light green ones: the same ground and ink as the app's other light green capsules, at least 40px high. 320 wide and
// dark: the same, nothing out sideways. No errors; the real notification server never asked. The records are made up
const { chromium } = require("playwright");
const { phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const shot = (p, sel, name) => process.env.SHOTS ? p.locator(sel).screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
const DAY = "2026-12-20";
const X = (id, date, category, amount, memo) => ({ id, date, kind: "out", category, amount, memo, createdAt: T0 });
const DATA = { expenses: [X("a1", "2026-12-12", "食費", 1500, "パン"), X("a2", "2026-12-03", "日用品", 800, "例のメモ")] };
async function device(b, o = {}) {
  const p = await phone(b, new Date(`${DAY}T07:30:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "money"); await wait(p, 800);
  return p;
}
// 支出を入力する: its ground laid over the card's, the contrast of its words on that, its size against the form's
const go = (p) => p.evaluate(() => {
  const b = document.getElementById("exGo"), f = document.getElementById("exForm"), s = getComputedStyle(b), fs = getComputedStyle(f);
  const rgba = (c) => { const m = c.match(/color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)/); if (m) return [m[1] * 255, m[2] * 255, m[3] * 255, m[4] === undefined ? 1 : +m[4]];
    const n = c.match(/rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)/); return n ? [+n[1], +n[2], +n[3], n[4] === undefined ? 1 : +n[4]] : null; };
  const bg = rgba(s.backgroundColor), card = rgba(fs.backgroundColor), ink = rgba(s.color);
  const over = bg && card ? [0, 1, 2].map((i) => bg[i] * bg[3] + card[i] * (1 - bg[3])) : null;
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const L = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const cr = over && ink ? (Math.max(L(over), L(ink)) + 0.05) / (Math.min(L(over), L(ink)) + 0.05) : 0;
  const q = b.getBoundingClientRect(), t = document.getElementById("exTiles").getBoundingClientRect();
  return { words: b.textContent.trim(), bg: s.backgroundColor, alpha: bg ? bg[3] : null, ink: s.color, shadow: s.boxShadow, cr: Math.round(cr * 100) / 100,
    orange: !!over && over[0] > over[2] + 20, h: Math.round(q.height), w: Math.round(q.width), tilesW: Math.round(t.width),
    side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
});
const goOk = (v, words) => v.words === words && v.alpha !== null && v.alpha < 0.5 && v.orange && v.cr >= 4.5 && v.shadow === "none"
  && v.h >= 48 && Math.abs(v.w - v.tilesW) <= 1 && v.side <= 0;
// a light green capsule: against the app's own (made beside it and taken away), its card's edges, where it stands
const cap = (p, sel) => p.evaluate((sel) => {
  const btn = document.querySelector(sel);
  if (!btn) return { missing: true };
  const c = btn.closest(".card"), ref = document.createElement("button"); ref.className = "btn tint"; ref.textContent = "見本"; c.append(ref);
  const cs = (x) => { const s = getComputedStyle(x); return { bg: s.backgroundColor, ink: s.color }; };
  const r = cs(ref); ref.remove();
  const q = btn.getBoundingClientRect(), k = c.getBoundingClientRect(), t = document.getElementById("exTiles").getBoundingClientRect();
  const sort = document.getElementById("mo3Sort").getBoundingClientRect(), tools = btn.parentElement.getBoundingClientRect(), pad = parseFloat(getComputedStyle(btn.parentElement).paddingRight);
  return { words: btn.textContent.trim(), cls: btn.className, ...cs(btn), ref: r, h: Math.round(q.height), w: Math.round(q.width), cardW: Math.round(k.width),
    plus: !!btn.querySelector("svg.icon"), leftOfTiles: Math.round(q.left - t.left), rightOfTools: Math.round(tools.right - pad - q.right),
    level: Math.round(Math.abs((q.top + q.bottom) / 2 - (sort.top + sort.bottom) / 2)),
    inCard: q.left >= k.left && q.right <= k.right && q.top >= k.top && q.bottom <= k.bottom, side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
}, sel);
const tint = (v, words) => !v.missing && v.words === words && /\bbtn\b/.test(v.cls) && /\btint\b/.test(v.cls) && !/\blink-btn\b/.test(v.cls)
  && v.bg === v.ref.bg && v.ink === v.ref.ink && v.h >= 40 && v.w < v.cardW - 80 && v.inCard && v.side <= 0;
const splitOk = (v, words) => tint(v, words) && v.plus && Math.abs(v.leftOfTiles) <= 1;
const pickOk = (v, words) => tint(v, words) && Math.abs(v.rightOfTools) <= 1 && v.level <= 2;
const clean = (p, m) => ok(!p.errs.length && !p.real.length, `${m}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });

(async () => {
  const b = await chromium.launch();
  // 1. 393 wide, light
  let p = await device(b);
  const g = await go(p);
  ok(goOk(g, "支出を入力する"), "1. 支出を入力する: a light orange ground, its words orange and readable (4.5:1+), as wide as the 費目 and 48px high, no shadow", g);
  const sp = await cap(p, "#mo2Split .mo2-split-add");
  ok(splitOk(sp, "費目を分ける"), "1. 費目を分ける: a light green capsule with its ＋, as wide as its words, under the 費目 at their left", sp);
  const pk = await cap(p, "#mo3Pick");
  ok(pickOk(pk, "選ぶ"), "1. 選ぶ: a light green capsule at the right of 並べ方, level with it", pk);
  await shot(p, "#exForm", "exformtint-form"); await shot(p, ".mo3-tools", "exformtint-pick");

  // 2. pressed: what each did before
  await p.click("#mo2Split .mo2-split-add"); await wait(p, 400);
  const sp2 = await cap(p, "#mo2Split .mo2-split-add");
  ok(await p.locator("#mo2Split .mo2-split-row").count() === 1 && splitOk(sp2, "もう1つ分ける"), "2. 費目を分ける pressed: a row to split into, its words もう1つ分ける, the same capsule", sp2);
  await p.click("#mo2Split .mo2-split-x"); await wait(p, 300);
  ok(await p.locator("#mo2Split .mo2-split-row").count() === 0 && (await cap(p, "#mo2Split .mo2-split-add")).words === "費目を分ける", "2. the row taken away: 費目を分ける again");
  await p.click("#mo3Pick"); await wait(p, 400);
  const pk2 = await cap(p, "#mo3Pick");
  ok(pickOk(pk2, "選ぶのをやめる") && await p.locator("#exList input.mo3-box-in").count() === 2 && await p.isVisible("#mo3Sel"), "2. 選ぶ pressed: 選ぶのをやめる, the 明細 to tick, the same capsule", pk2);
  await p.click("#mo3Pick"); await wait(p, 400);
  ok((await cap(p, "#mo3Pick")).words === "選ぶ" && await p.locator("#exList input.mo3-box-in").count() === 0, "2. pressed again: 選ぶ, nothing to tick");
  const before = await p.locator("#exList li[data-ex]").count();
  await p.fill("#exAmount", "1200"); await p.fill("#exMemo", "例のメモ"); await p.click("#exGo"); await wait(p, 900);
  ok(await p.locator("#exList li[data-ex]").count() === before + 1, "2. 支出を入力する pressed: a record put in, as before", { before, after: await p.locator("#exList li[data-ex]").count() });
  await p.check('input[name="exKind"][value="in"]', { force: true }); await wait(p, 300);
  const gi = await go(p);
  ok(goOk(gi, "収入を入力する"), "2. 収入: 収入を入力する the same light orange bar", gi);
  clean(p, "1-2");
  await p.context().close();

  // 4. 明細's 探す: no words in the field; the field as wide as its card's row, its magnifier; typed in, it still finds
  p = await device(b);
  const f = await p.evaluate(() => { const x = document.getElementById("exFind"), r = x.getBoundingClientRect(), row = x.parentElement.getBoundingClientRect(), s = getComputedStyle(x), ps = getComputedStyle(x.parentElement);
    return { ph: x.getAttribute("placeholder"), label: x.getAttribute("aria-label"), w: Math.round(r.width), row: Math.round(row.width - parseFloat(ps.paddingLeft) - parseFloat(ps.paddingRight)),
      shown: r.height >= 28, look: s.backgroundImage, said: document.body.innerText.includes("メモや費目で探す") }; });
  ok(!f.ph && !f.said && f.label === "明細を探す" && f.shown && Math.abs(f.w - f.row) <= 1, "4. 探す: no 「メモや費目で探す（すべての月）」 in the field or anywhere; the field there, as wide as before", f);
  await p.fill("#exFind", "パン"); await wait(p, 500);
  const found = await p.locator("#exList li[data-ex]").count();
  ok(found === 1 && (await p.locator("#exList li[data-ex]").first().innerText()).includes("パン"), "4. パン typed in: the one 明細 with パン found, as before", { found });
  await p.evaluate(() => document.getElementById("exFind").scrollIntoView({ block: "center" })); await wait(p, 200);
  await shot(p, ".ex-find", "exformtint-find");
  clean(p, "4");
  await p.context().close();

  // 3. 320 wide, dark: the same, its own dark ground and ink, nothing out sideways
  p = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const dg = await go(p), ds = await cap(p, "#mo2Split .mo2-split-add"), dp = await cap(p, "#mo3Pick");
  ok(goOk(dg, "支出を入力する") && dg.ink !== g.ink, "3. 320 wide, dark: 支出を入力する light orange, its own ink, readable (4.5:1+)", dg);
  ok(splitOk(ds, "費目を分ける"), "3. 320 wide, dark: 費目を分ける the same light green capsule", ds);
  ok(pickOk(dp, "選ぶ") && (dp.bg !== pk.bg || dp.ink !== pk.ink), "3. 320 wide, dark: 選ぶ the same light green capsule, its own dark ground or ink", dp);
  await shot(p, "#exForm", "exformtint-dark");
  clean(p, "3");

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
