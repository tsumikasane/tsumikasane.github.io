// つみかさねの色を選ぶ12色の「ピンク」 (the user's call, 2026-12-08: つみかさねの色を選ぶ12色の「ピンク」（となりの「赤」と近い
// 色）…この2つのピンクも、同じように見分けやすい色に変える, tools/REMOVED.md): ピンク the labels' pinker one (#e00094; it was
// #e7124d, by 赤's side nearly the same), 勉強's own colour with it. In つみかさね's gear: 勉強's key in the new pink; its
// twelve colours, ピンク in the new pink and chosen, clearly apart from 赤 beside it (as a colour and as the pastel shown); a
// kind given the pink before (日記, kept with the account) read as the new pink, its key and its twelve (ピンク chosen,
// 「もとの色に戻す」 there), the setting kept as it was; ピンク picked for another kind (食事) kept as the new pink, 日記's left
// as it was. In the dark the same (the pastel from the light colours, as before). Kept: every other of the twelve as it was,
// and every other kind's own colour. No errors, the real notification server never asked. (The records here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-08", T = (h) => Date.parse(`${DAY}T${String(h).padStart(2, "0")}:00:00+09:00`);
const PINK = "#e00094", OLD = "#e7124d";
// the twelve, in order: all but ピンク as they were
const TWELVE = [["#1e6ef4", "青"], ["#007eae", "水色"], ["#008575", "ミント"], ["#4f7a00", "黄緑"], ["#a16a00", "黄土色"], ["#c55300", "オレンジ"],
  ["#e00094", "ピンク"], ["#d70015", "赤"], ["#b02fc2", "紫"], ["#564ade", "藍"], ["#956d51", "茶"], ["#636366", "グレー"]];
// a block each of 勉強, 日記 and 食事; 日記 given the pink before in the gear
const DATA = {
  study: [{ id: "s1", date: DAY, minutes: 30, createdAt: T(8) }],
  journal: [{ id: DAY, date: DAY, text: "日記の本文", createdAt: T(9) }],
  meals: [{ id: "m1", date: DAY, slot: "朝食", text: "パン", createdAt: T(7) }],
  settings: [{ id: "tsumiColours", kinds: { journal: OLD }, updatedAt: T(6) }],
};
// colours: "rgb(…)" or "color(srgb r g b)" (a color-mix) to 0-255; how far apart (OKLab, ×100)
const rgbOf = (s) => { const m = String(s).match(/color\(srgb\s+([-\d.e]+)\s+([-\d.e]+)\s+([-\d.e]+)/); return m ? [m[1], m[2], m[3]].map((x) => Number(x) * 255) : (String(s).match(/[\d.]+/g) || []).slice(0, 3).map(Number); };
const hexOf = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lin = (x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
const oklab = (c) => { const [r, g, b] = c.map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
const dE = (a, b) => { const x = oklab(rgbOf(a)), y = oklab(rgbOf(b)); return Math.round(100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) * 100) / 100; };
const same = (a, b) => { const x = rgbOf(a), y = rgbOf(b); return x.length === 3 && y.length === 3 && x.every((v, i) => Math.abs(v - y[i]) < 1.5); };
const rgbText = (c) => `rgb(${c.join(", ")})`;
// the pastel shown: color-mix(in srgb, c 32%, #ffffff)
const pastel = (h) => rgbText(hexOf(h).map((x) => (x * 32 + 255 * 68) / 100));
// the kinds in the gear: their key [its colour, the pastel shown]
const keys = (p) => p.evaluate(() => Object.fromEntries([...document.querySelectorAll("#tsumiKinds .tsumi-sw")].map((b) => { const s = b.querySelector(".sw");
  return [b.dataset.sw, [s.style.getPropertyValue("--k").trim().toLowerCase(), getComputedStyle(s).backgroundColor]]; })));
// a kind's twelve, open under its row: [name, colour, chosen, the pastel shown]; 「もとの色に戻す」 there or not
const twelve = (p) => p.evaluate(() => { const li = document.querySelector("#tsumiKinds .tsumi-palette");
  return li ? { pal: [...li.querySelectorAll(".pal-c")].map((b) => [b.getAttribute("aria-label"), b.style.getPropertyValue("--k").trim().toLowerCase(), b.getAttribute("aria-pressed"), getComputedStyle(b).backgroundColor]),
    back: [...li.querySelectorAll("button.link-btn")].some((b) => b.textContent === "もとの色に戻す") } : null; });
const openTwelve = async (p, kind) => { await p.click(`#tsumiKinds .tsumi-sw[data-sw="${kind}"]`); await wait(p, 400); return twelve(p); };
const kept = (p) => p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "tsumiColours") || {}).kinds || null, P);
const status = (p) => p.evaluate(() => [...document.querySelectorAll("#status, #sheetStatus")].map((x) => x.textContent).join(" "));
const errs = [], real = [];
async function device(b, o = {}) {
  const p = await phone(b, at("12:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (x) => x.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => { p.real.push(x.request().url()); return x.abort(); });
  await seed(p, DATA, "tsumi"); await wait(p, 1500);
  await p.click("#tsumiSettings"); await wait(p, 900);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
// the twelve as they should be: each as it was but ピンク, the new pink; ピンク alone chosen; each shown as its pastel
const twelveOk = (t) => t && t.pal.length === 12 && t.pal.every(([n, k, on, bg], i) => n === TWELVE[i][1] && k === TWELVE[i][0] && on === String(n === "ピンク") && same(bg, pastel(TWELVE[i][0])));

(async () => {
  const b = await chromium.launch();
  for (const mode of ["light", "dark"]) {
    const p = await device(b, { colorScheme: mode });
    // 1. the keys: 勉強's the new pink; 日記's, given the pink before, read as the new pink; 食事's its own as it was
    let k = await keys(p);
    ok(k.study?.[0] === PINK && same(k.study[1], pastel(PINK)) && k.journal?.[0] === PINK && same(k.journal[1], pastel(PINK)) && k.meal?.[0] === "#c55300" && same(k.meal[1], pastel("#c55300")),
      `1. ${mode}: 勉強's key in the new pink (${PINK}); 日記's, given the pink before, read as it; 食事's its own as it was`, k);
    // 2. 勉強's twelve: every one as it was but ピンク, the new pink, and chosen; no 「もとの色に戻す」 (its own colour)
    let t = await openTwelve(p, "study");
    ok(twelveOk(t) && !t.back, `2. ${mode}: 勉強's twelve: ピンク the new pink, chosen; every other as it was; no 「もとの色に戻す」`, t);
    // 3. ピンク clearly apart from 赤 beside it: as a colour (ΔE ≥ 12; it was 6.1) and as the pastel shown (≥ 5; it was 2.6)
    const pk = t?.pal.find((x) => x[0] === "ピンク"), rd = t?.pal.find((x) => x[0] === "赤");
    const apart = pk && rd ? { colour: dE(rgbText(hexOf(pk[1])), rgbText(hexOf(rd[1]))), shown: dE(pk[3], rd[3]) } : null;
    ok(apart && apart.colour >= 12 && apart.shown >= 5, `3. ${mode}: ピンク clearly apart from 赤 beside it (ΔE ≥ 12, the pastel ≥ 5)`, apart);
    await p.click('#tsumiKinds .tsumi-sw[data-sw="study"]'); await wait(p, 300);
    // 4. 日記's twelve (the pink before kept): ピンク chosen, 「もとの色に戻す」 there; the setting kept as it was
    t = await openTwelve(p, "journal");
    ok(twelveOk(t) && t.back, `4. ${mode}: 日記's twelve: ピンク chosen (the pink before read as it), 「もとの色に戻す」 there`, t);
    ok(J(await kept(p)) === J({ journal: OLD }), `4. ${mode}: 日記's colour kept with the account as it was`, await kept(p));
    await p.click('#tsumiKinds .tsumi-sw[data-sw="journal"]'); await wait(p, 300);
    // 5. ピンク picked for 食事: kept as the new pink, its key in it; 日記's left as it was
    t = await openTwelve(p, "meal");
    await p.click('#tsumiKinds .tsumi-palette .pal-c[aria-label="ピンク"]'); await wait(p, 700);
    k = await keys(p);
    const s = await status(p);
    ok(J(await kept(p)) === J({ journal: OLD, meal: PINK }) && k.meal?.[0] === PINK && same(k.meal[1], pastel(PINK)) && s.includes("食事の色を変えました"),
      `5. ${mode}: ピンク picked for 食事: kept as the new pink, its key in it (said); 日記's as it was`, { kept: await kept(p), keys: k, said: s });
    await done(p);
  }
  // 6. no errors; the real notification server never asked
  ok(!errs.length && !real.length, "6. no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
