// 目標の色とマンダラートの要素の色の「ピンク」 (the user's call, 2026-12-08: つみかさねの色を選ぶ12色の「ピンク」（となりの「赤」と
// 近い色）…同じように見分けやすい色に変える, tools/REMOVED.md): the same twelve as つみかさね's, so ピンク the labels' pinker one
// (#e00094; it was #e7124d, by 赤's side nearly the same). A goal given the pink before (kept with it) read as the new pink: its
// block in the list tinted with it, its chart, ピンク chosen in its colours; an element given the pink before the same: its cell,
// inside it, 全体's block and its cell in the goal's block, its menu (色を変える（ピンク）, ピンク chosen; picked again, nothing
// changed). The goal's colour on its block as readable as before. Kept: the colours kept as they were (the pink before too),
// another element's colour, every other of the twelve; ピンク picked for another goal kept as the new pink. In the dark the same.
// No errors, the real notification server never asked. (The goals here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-08", T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const PINK = "#e00094", OLD = "#e7124d", BLUE = "#1e6ef4";
// the twelve, in order: all but ピンク as they were
const TWELVE = [["#1e6ef4", "青"], ["#007eae", "水色"], ["#008575", "ミント"], ["#4f7a00", "黄緑"], ["#a16a00", "黄土色"], ["#c55300", "オレンジ"],
  ["#e00094", "ピンク"], ["#d70015", "赤"], ["#b02fc2", "紫"], ["#564ade", "藍"], ["#956d51", "茶"], ["#636366", "グレー"]];
// 資格: its colour the pink before; 単語 the pink before, 長文 blue, 文法 none. 片づけ: no colour
const G1 = { id: "g1", title: "資格の試験に受かる", criterion: "合格", deadline: "2027-03-31", depth: 2, done: false, createdAt: T("2026-11-01"), colour: OLD,
  mandala: [{ t: "単語", co: OLD, c: [{ t: "単語帳1周" }, null, null, null, null, null, null, null] }, { t: "長文", co: BLUE }, { t: "文法" }, null, null, null, null, null] };
const G2 = { id: "g2", title: "部屋を片づける", criterion: "棚を空ける", deadline: "2027-01-31", depth: 2, done: false, createdAt: T("2026-11-20"),
  mandala: [{ t: "机" }, { t: "棚" }, null, null, null, null, null, null] };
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
const WHITE = "rgb(255, 255, 255)";
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const goal = async (p, id) => (await ls(p, "goals")).find((g) => g.id === id);
const menu = (p) => p.evaluate(() => (document.getElementById("mMenu").hidden ? [] : [...document.querySelectorAll("#mMenu button[role=menuitem]")].map((x) => x.textContent)));
const status = (p) => p.evaluate(() => [...document.querySelectorAll("#status, #sheetStatus")].map((x) => x.textContent).join(" "));
const hold = (p, sel, ms = 700) => p.evaluate(async ({ sel, ms }) => {
  const t = document.querySelector(sel), r = t.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const o = { pointerType: "touch", isPrimary: true, pointerId: 3, clientX: x, clientY: y, button: 0, bubbles: true, cancelable: true };
  t.dispatchEvent(new PointerEvent("pointerdown", o)); await new Promise((f) => setTimeout(f, ms)); t.dispatchEvent(new PointerEvent("pointerup", o));
  t.dispatchEvent(new MouseEvent("click", { clientX: x, clientY: y, bubbles: true, cancelable: true, detail: 1 }));
}, { sel, ms });
// a goal's block in the list: tinted or not, its colour, its background, the goal's colour (as words in it), the card's own
const card = (p, title) => p.evaluate((title) => {
  const g = [...document.querySelectorAll("#goalList .goal, .goal")].find((x) => x.querySelector(".goal-open .title")?.textContent.includes(title));
  if (!g) return null;
  const probe = (v) => { const s = document.createElement("span"); s.style.color = v; g.append(s); const c = getComputedStyle(s).color; s.remove(); return c; };
  return { tinted: g.classList.contains("tinted"), k: g.style.getPropertyValue("--goal-c").trim().toLowerCase(), bg: getComputedStyle(g).backgroundColor, ink: probe("var(--c-goal)"), surface: probe("var(--surface)") };
}, title);
// the chart: its view (tinted, inside an element, its colour), the three cells written [tinted, colour], the goal's colours
const tint = "(e) => (e ? [e.classList.contains('el-c'), e.style.getPropertyValue('--goal-c').trim().toLowerCase()] : null)";
const chart = (p) => p.evaluate((tint) => {
  const t = eval(tint), v = document.getElementById("mandalaView");
  return { view: { tinted: v.classList.contains("tinted"), elView: v.classList.contains("el-view"), k: v.style.getPropertyValue("--goal-c").trim().toLowerCase() },
    cells: [0, 1, 2].map((k) => t(document.querySelector(`.m-cell[data-k="${k}"]`))),
    colours: [...document.querySelectorAll("#mColours .pal-c")].map((b) => [b.getAttribute("aria-label"), b.style.getPropertyValue("--k").trim().toLowerCase(), b.getAttribute("aria-pressed")]) };
}, tint);
// the twelve as they should be: each as it was but ピンク, the new pink; ピンク alone chosen (or none)
const palOk = (pal, chosen = "ピンク") => pal.length === 12 && pal.every(([n, k, on], i) => n === TWELVE[i][1] && k === TWELVE[i][0] && on === String(n === chosen));
const errs = [], real = [];
async function device(b, o = {}) {
  const p = await phone(b, at("12:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (x) => x.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => { p.real.push(x.request().url()); return x.abort(); });
  await seed(p, { goals: [G1, G2] }, "goal"); await wait(p, 900);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };

(async () => {
  const b = await chromium.launch();
  for (const mode of ["light", "dark"]) {
    const p = await device(b, { colorScheme: mode });
    // 1. the list: 資格's block (the pink before) tinted with the new pink; 片づけ's not tinted
    const c1 = await card(p, G1.title), c2 = await card(p, G2.title);
    ok(c1?.tinted && c1.k === PINK && same(c1.bg, mixOf(PINK, 13, c1.surface)) && c2 && !c2.tinted, `1. ${mode}: 資格's block, given the pink before, tinted with the new pink (${PINK}); 片づけ's not`, { c1, c2 });
    // 2. the goal's colour as words on its block: as readable as the pink before there (in the dark ≥ 4.5)
    if (c1) {
      const ink = (c) => (mode === "light" ? hexText(c) : mixOf(c, 70, WHITE)), read = { now: contrast(c1.ink, c1.bg), was: contrast(ink(OLD), mixOf(OLD, 13, c1.surface)) };
      ok(same(c1.ink, ink(PINK)) && read.now >= read.was - 0.15 && (mode === "light" || read.now >= 4.5), `2. ${mode}: the goal's colour on its block as readable as the pink before${mode === "dark" ? " (≥ 4.5)" : ""}`, { ink: c1.ink, bg: c1.bg, ...read });
    }
    // 3. 資格's chart: in the new pink; 単語's cell (the pink before) in it, 長文's blue as it was, 文法 none
    await p.locator(".goal-open", { hasText: G1.title }).first().click(); await wait(p, 900);
    let v = await chart(p);
    ok(v.view.tinted && v.view.k === PINK && J(v.cells) === J([[true, PINK], [true, BLUE], [false, ""]]), `3. ${mode}: 資格's chart in the new pink; 単語's cell (the pink before) in it, 長文's blue as it was, 文法 none`, v);
    // 4. its colours: the twelve, ピンク the new pink and chosen; every other as it was
    ok(palOk(v.colours), `4. ${mode}: 資格's colours: ピンク the new pink, chosen; every other as it was`, v.colours);
    // 5. ピンク clearly apart from 赤 beside it (ΔE ≥ 12; it was 6.1)
    const pk = v.colours.find((x) => x[0] === "ピンク"), rd = v.colours.find((x) => x[0] === "赤"), apart = pk && rd ? dE(hexText(pk[1]), hexText(rd[1])) : 0;
    ok(apart >= 12, `5. ${mode}: ピンク clearly apart from 赤 beside it (ΔE ≥ 12)`, apart);
    // 6. 単語 held: its menu says 色を変える（ピンク）; its twelve, ピンク chosen, 色をはずす there; ピンク picked again: nothing changed
    await hold(p, '.m-cell[data-k="0"]'); await wait(p, 300);
    const m = await menu(p);
    ok(m.includes("色を変える（ピンク）"), `6. ${mode}: 単語 held: 色を変える（ピンク） (the pink before read as it)`, m);
    await p.locator("#mMenu button", { hasText: "色を変える" }).click(); await wait(p, 300);
    const el12 = await p.evaluate(() => ({ pal: [...document.querySelectorAll("#mMenu .pal-c")].map((b) => [b.getAttribute("aria-label"), b.style.getPropertyValue("--k").trim().toLowerCase(), b.getAttribute("aria-pressed")]),
      off: [...document.querySelectorAll("#mMenu button")].some((b) => b.textContent === "色をはずす") }));
    ok(palOk(el12.pal) && el12.off, `6. ${mode}: 単語's twelve: ピンク the new pink, chosen; every other as it was; 色をはずす there`, el12);
    await p.locator('#mMenu .pal-c[aria-label="ピンク"]').click(); await wait(p, 500);
    let g = await goal(p, "g1");
    ok(g?.colour === OLD && g.mandala[0].co === OLD && g.mandala[1].co === BLUE && !("co" in g.mandala[2]), `6. ${mode}: ピンク picked again for 単語: nothing changed, the colours kept as they were`, g);
    // 7. inside 単語: the chart in the new pink
    await p.click('.m-cell[data-k="0"] [data-role="open"]'); await wait(p, 600);
    v = await chart(p);
    ok(v.view.elView && v.view.k === PINK, `7. ${mode}: inside 単語: the chart in the new pink`, v.view);
    await p.click("#sheetCancel"); await wait(p, 600);
    // 8. 全体: 単語's block and its cell in the goal's block in the new pink; 長文's blue; 文法's none
    await p.click('button[data-view="whole"]'); await wait(p, 600);
    const wh = await p.evaluate((tint) => { const t = eval(tint), bl = [...document.querySelectorAll("#mGrid .m-block")];
      return { blocks: [0, 1, 2].map((i) => t(bl[i])), mid: [0, 1, 2].map((i) => t(bl[4]?.children[i])) }; }, tint);
    const want = [[true, PINK], [true, BLUE], [false, ""]];
    ok(J(wh.blocks) === J(want) && J(wh.mid) === J(want), `8. ${mode}: 全体: 単語's block and its cell in the goal's block in the new pink; 長文's blue; 文法's none`, wh);
    await p.click('button[data-view="cells"]'); await wait(p, 400);
    await p.click("#sheetDone"); await wait(p, 600);
    // 9. ピンク picked for 片づけ: kept as the new pink (said), its block tinted with it; 資格's kept as it was
    await p.locator(".goal-open", { hasText: G2.title }).first().click(); await wait(p, 900);
    await p.locator('#mColours .pal-c[aria-label="ピンク"]').click(); await wait(p, 600);
    const said = await status(p);
    v = await chart(p);
    g = await goal(p, "g2");
    ok(g?.colour === PINK && said.includes("目標の色を変えました") && v.view.tinted && v.view.k === PINK && palOk(v.colours), `9. ${mode}: ピンク picked for 片づけ: kept as the new pink (said), its chart in it, ピンク chosen`, { colour: g?.colour, said, view: v.view, colours: v.colours });
    await p.click("#sheetDone"); await wait(p, 600);
    const c3 = await card(p, G2.title);
    ok(c3?.tinted && c3.k === PINK && (await goal(p, "g1"))?.colour === OLD, `9. ${mode}: 片づけ's block tinted with the new pink; 資格's colour kept as it was`, { c3, g1: (await goal(p, "g1"))?.colour });
    await done(p);
  }
  // 10. no errors; the real notification server never asked
  ok(!errs.length && !real.length, "10. no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
