// 勉強のページの色 (the user's call, 2026-12-08: 勉強のページの色（前のピンクと同じ色）…この2つのピンクも、同じように見分け
// やすい色に変える, tools/REMOVED.md): the labels' pinker pink, told from red, in place of the pink before (#e7124d, #ff375f in
// the dark, #ff8aa9 in the dark at Increase Contrast): #e00094 (behind white words too), #ff70bb in the dark, #ff85c2 in the
// dark at Increase Contrast. On 勉強's page: the page's colour and its mark; ⑤ 勉強カレンダー's four steps from it as before
// (its key too), the days' words readable on each (≥ 4.5: in the dark black on the two darker now, white on the third being
// 3.7:1 with the lighter pink); clearly apart from red. The app's own light and dark the same. Kept: every other page's
// colour; the times studied as they were. No errors, the real notification server never asked. (The times here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-08", T0 = Date.parse("2026-12-01T09:00:00+09:00");
// a day for each of ⑤'s steps: 〜30分, 〜1時間, 〜2時間, 2時間〜
const STUDY = [["2026-12-05", 20], ["2026-12-06", 45], ["2026-12-07", 90], [DAY, 150]].map(([date, minutes], i) => ({ id: "s" + (i + 1), date, minutes, createdAt: T0 + i }));
// 勉強's colour: light (and behind white words in every mode), dark, dark at Increase Contrast
const PINK = { light: "#e00094", dark: "#ff70bb", hc: "#ff85c2" };
const MODES = { light: { colorScheme: "light" }, dark: { colorScheme: "dark" }, hc: { colorScheme: "dark", contrast: "more" } };
const NAME = { light: "light", dark: "dark", hc: "dark at Increase Contrast" };
// every other page's colour, as it was
const KEYS = ["todo", "cal", "journal", "meal", "workout", "weight", "money", "goal", "routine"];
const OTHER = {
  light: ["#1e6ef4", "#b02fc2", "#956d51", "#c55300", "#007eae", "#564ade", "#a16a00", "#008575", "#4f7a00"],
  dark: ["#0091ff", "#db34f2", "#b78a66", "#ff9230", "#3cd3fe", "#6d7cff", "#ffd600", "#00dac3", "#9ad23a"],
  hc: ["#5cb8ff", "#ea8dff", "#dba679", "#ffa056", "#6dd9ff", "#a7aaff", "#fedf43", "#54dfcb", "#b5e46a"],
};
// the days' words on ⑤'s four steps: black on the lighter three, white on the darkest; in the dark white on the two lighter,
// black on the two darker
const WORDS = { light: ["#000000", "#000000", "#000000", "#ffffff"], dark: ["#ffffff", "#ffffff", "#000000", "#000000"] };
WORDS.hc = WORDS.dark;
// colours: "rgb(…)" or "color(srgb r g b)" (a color-mix) to 0-255; how far apart (OKLab, ×100); contrast (WCAG)
const rgbOf = (s) => { const m = String(s).match(/color\(srgb\s+([-\d.e]+)\s+([-\d.e]+)\s+([-\d.e]+)/); return m ? [m[1], m[2], m[3]].map((x) => Number(x) * 255) : (String(s).match(/[\d.]+/g) || []).slice(0, 3).map(Number); };
const hexOf = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lin = (x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
const oklab = (c) => { const [r, g, b] = c.map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
const dE = (a, b) => { const x = oklab(rgbOf(a)), y = oklab(rgbOf(b)); return Math.round(100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) * 100) / 100; };
const rel = (c) => { const [r, g, b] = rgbOf(c).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [rel(a), rel(b)].sort((m, n) => n - m); return Math.round((x + 0.05) / (y + 0.05) * 100) / 100; };
const same = (a, b) => { const x = rgbOf(a), y = rgbOf(b); return x.length === 3 && y.length === 3 && x.every((v, i) => Math.abs(v - y[i]) < 1.5); };
const rgbText = (c) => `rgb(${c.join(", ")})`;
const hexText = (h) => rgbText(hexOf(h));
// color-mix(in srgb, c p%, bg)
const mixOf = (c, p, bg) => rgbText(hexOf(c).map((x, i) => (x * p + rgbOf(bg)[i] * (100 - p)) / 100));
// the page's colours (as a colour), its mark, ⑤'s four days [behind, the day, the time] and its key, every other page's colour
const look = (p) => p.evaluate((keys) => {
  const cs = (e) => getComputedStyle(e), sec = document.getElementById("sec-study");
  const probe = (v, inside = document.body) => { const s = document.createElement("span"); s.style.color = v; inside.append(s); const c = cs(s).color; s.remove(); return c; };
  const day = (lv) => { const d = document.querySelector(`#stCal .stc-d.lv${lv}`); return d ? [cs(d).backgroundColor, cs(d.querySelector(".dn")).color, cs(d.querySelector(".da")).color, d.querySelector(".da").textContent] : null; };
  return { study: probe("var(--c-study)"), fill: probe("var(--f-study)"), labelPink: probe("var(--lc-pink)"), labelFill: probe("var(--lf-pink)"), red: probe("var(--lc-red)"),
    page: probe("var(--sec-c)", sec), mark: cs(sec.querySelector(".page-mark")).color, surface: probe("var(--surface)"),
    cal: !document.getElementById("stCalCard").hidden && document.getElementById("stCalCard").getClientRects().length > 0,
    days: [1, 2, 3, 4].map(day), keys: [1, 2, 3, 4].map((lv) => { const k = document.querySelector(`#stCalKey .stc-sw.lv${lv}`); return k ? cs(k).backgroundColor : null; }),
    others: keys.map((k) => probe(`var(--c-${k})`)) };
}, KEYS);
// ⑤'s days' words in their colours: each as it should be, each readable on its step
const wordsOk = (v, want) => v.days.every((d, i) => d && same(d[1], hexText(want[i])) && same(d[2], hexText(want[i])) && contrast(d[1], d[0]) >= 4.5);
const errs = [], real = [];
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (x) => x.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => { p.real.push(x.request().url()); return x.abort(); });
  await seed(p, { study: STUDY }, "study"); await wait(p, 900);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };

(async () => {
  const b = await chromium.launch();
  for (const mode of ["light", "dark", "hc"]) {
    const p = await device(b, MODES[mode]), v = await look(p), pink = hexText(PINK[mode]), m = NAME[mode];
    // 1. 勉強's colour the new pink: the page's own colour, its mark; behind white words the light one; the labels' pink
    ok(same(v.study, pink) && same(v.page, pink) && same(v.mark, pink) && same(v.fill, hexText(PINK.light)) && same(v.fill, v.labelFill) && (mode === "hc" || same(v.study, v.labelPink)),
      `1. ${m}: 勉強's colour the new pink (${PINK[mode]}), the page's and its mark's; behind white words ${PINK.light}, as the labels' pink`, v);
    // 2. clearly apart from red (it was 3.6 in light, 3.7 in the dark)
    ok(dE(v.study, v.red) >= 12, `2. ${m}: clearly apart from red (ΔE ≥ 12)`, { study: v.study, red: v.red, dE: dE(v.study, v.red) });
    // 3. ⑤ 勉強カレンダー: its four steps from the new pink, as before (40, 58, 78 and 100% on the card), its key the same
    const steps = [40, 58, 78, 100].map((x) => mixOf(PINK[mode], x, v.surface));
    ok(v.cal && v.days.every((d, i) => d && same(d[0], steps[i])) && v.keys.every((k, i) => k && same(k, steps[i])), `3. ${m}: ⑤ 勉強カレンダー's four steps from the new pink (its key too)`, { days: v.days, keys: v.keys, steps });
    // 4. the days' words readable on each step (≥ 4.5)
    ok(wordsOk(v, WORDS[mode]), `4. ${m}: the days' words readable on each step (≥ 4.5): ${WORDS[mode].join(", ")}`, { days: v.days, contrast: v.days.map((d) => (d ? contrast(d[1], d[0]) : 0)) });
    // 5. kept: every other page's colour as it was
    ok(v.others.every((c, i) => same(c, hexText(OTHER[mode][i]))), `5. ${m}: every other page's colour as it was`, { got: v.others, want: OTHER[mode] });
    // 6. the app's own dark, on a light screen (and its own light on a dark one): the same as the screen's
    if (mode !== "hc") {
      const th = mode === "light" ? "dark" : "light";
      await p.evaluate((th) => { document.documentElement.dataset.theme = th; }, th);
      const w = await look(p), o = mode === "light" ? "dark" : "light";
      await p.evaluate(() => { delete document.documentElement.dataset.theme; });
      const steps2 = [40, 58, 78, 100].map((x) => mixOf(PINK[o], x, w.surface));
      ok(same(w.study, hexText(PINK[o])) && same(w.mark, hexText(PINK[o])) && w.days.every((d, i) => d && same(d[0], steps2[i])) && wordsOk(w, WORDS[o]),
        `6. ${m}: with the app's own ${th}, the ${th === "dark" ? "dark" : "light"} pink (${PINK[o]}), ⑤ from it, its words readable`, { study: w.study, days: w.days, steps: steps2 });
    }
    // 7. kept: the times studied as they were
    const kept = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "study") || "[]"), P);
    ok(J(kept.map((x) => [x.id, x.date, x.minutes])) === J(STUDY.map((x) => [x.id, x.date, x.minutes])), `7. ${m}: the times studied kept as they were`, kept);
    await done(p);
  }
  // 8. no errors; the real notification server never asked
  ok(!errs.length && !real.length, "8. no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
