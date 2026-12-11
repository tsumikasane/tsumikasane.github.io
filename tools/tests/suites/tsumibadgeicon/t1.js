// つみかさね (the user's call, 2026-12-01): 実績バッジ in the gear drawn with Lucide's icons (the sprite's lc-…) in place of
// their numbers and letters: each badge's circle an icon (and no words); each drawn; the won ones (7日連続, 早起き) gold as
// before, the others grey; their names, days and ways, and what VoiceOver reads, as before. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-01";
const D = (i) => { const d = new Date(Date.parse(`${DAY}T12:00:00+09:00`) - i * 864e5); return d.toISOString().slice(0, 10); };
const T = (d, h, m = 0) => Date.parse(`${d}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00+09:00`);
// seven days on end (11/25〜12/1), one of them before 7 in the morning
const DATA = { meals: Array.from({ length: 7 }, (_, i) => ({ id: "m" + i, date: D(i), slot: "朝食", text: "パン", createdAt: T(D(i), i === 3 ? 6 : 8, i === 3 ? 30 : 0) })) };
const WANT = [["7日連続", "flame"], ["30日連続", "medal"], ["100日連続", "trophy"], ["1日で5種類", "layers"], ["1日で全種類", "rainbow"], ["1日で20こ", "blocks"], ["早起き", "sunrise"], ["夜ふかし", "moon-star"], ["チャレンジ達成", "flag"]];
const look = (p) => p.evaluate(() => [...document.querySelectorAll("#tsumiBadges .ts-badge")].map((b) => {
  const mark = b.querySelector(".mark"), svg = mark?.querySelector("svg.lc"), use = svg?.querySelector("use"), href = use?.getAttribute("href") || "", sym = href ? document.querySelector(href) : null;
  let w = 0; try { w = Math.round(use.getBBox().width); } catch {}
  const cs = mark ? getComputedStyle(mark) : null;
  return { name: b.querySelector(".nm")?.textContent, sub: b.querySelector(".sub")?.textContent, on: b.classList.contains("on"), aria: b.getAttribute("aria-label"),
    href, sym: !!sym && sym.tagName.toLowerCase() === "symbol", drawn: w, words: (mark?.textContent || "").trim(), color: cs?.color, bg: cs?.backgroundImage !== "none" ? "gold" : cs?.backgroundColor,
    stroke: svg ? getComputedStyle(svg).stroke : null, fill: svg ? getComputedStyle(svg).fill : null, hidden: mark?.getAttribute("aria-hidden") };
}));
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 2 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, DATA, "tsumi"); await p.waitForTimeout(1500);
  await p.click("#tsumiSettings"); await p.waitForTimeout(900);
  const head = await p.evaluate(() => document.getElementById("tsumiBadgeHead")?.textContent);
  const bs = await look(p);
  ok(head === "実績バッジ（2 / 9）" && JSON.stringify(bs.map((x) => x.name)) === JSON.stringify(WANT.map((w) => w[0])), "1a. 実績バッジ（2 / 9）, the nine as before", { head, names: bs.map((x) => x.name) });
  ok(bs.every((x, i) => x.href === "#lc-" + WANT[i][1] && x.sym && x.words === ""), "1b. each circle a Lucide icon (lc-…), no number or letter", bs.map((x) => [x.name, x.href, x.sym, x.words]));
  ok(bs.every((x) => x.drawn >= 14 && x.fill === "none" && x.hidden === "true"), "1c. each drawn (a line, no fill), hidden from VoiceOver", bs.map((x) => [x.name, x.drawn, x.fill]));
  const won = bs.filter((x) => x.on).map((x) => x.name);
  ok(JSON.stringify(won) === '["7日連続","早起き"]' && bs.filter((x) => x.on).every((x) => x.bg === "gold" && x.color === "rgb(58, 38, 0)" && x.stroke === x.color) && bs.filter((x) => !x.on).every((x) => x.bg !== "gold" && x.color !== "rgb(58, 38, 0)" && x.stroke === x.color),
    "1d. the won ones gold (the icon dark on it), the others grey", bs.map((x) => [x.name, x.on, x.bg, x.color]));
  const s7 = bs[0], s30 = bs[1];
  // (the days and the ways under the names: taken out at the user's call, 2026-12-11)
  ok(bs.every((x) => x.sub === undefined) && s7.aria === "7日連続：もらいました" && s30.aria === "30日連続：30日つづけて積む", "1e. no words under the names; what VoiceOver reads as before", { s7: [s7.sub, s7.aria], s30: [s30.sub, s30.aria] });
  await p.locator("#tsumiBadges").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.locator("#tsumiBadges").screenshot({ path: out + "/tsumibadgeicon.png" });
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
