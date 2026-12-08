// カレンダーとToDoのラベルのピンク (the user's call, 2026-12-08: カレンダーとTodoのラベルの赤とピンクが全然見分けられないから
// ピンクをもっとピンクにしてほしい, tools/REMOVED.md): the pink a pinker one, its hue between red's and purple's (it was
// #e7124d, and #ff375f in the dark and at its brightest, nearly red's). In the calendar's month, a plan of the pink label: its
// bar's edge in the new pink, set clearly apart from a red plan's and from a purple plan's, and its tint too. Picked in the new
// plan's labels: white words on the pink, readable (≥ 4.5), apart from the red picked. In ToDo: the pink label's dot and the
// tint behind its ToDo, apart from red's and purple's; in ToDo's gear, the pink label's dot. In the dark: the brighter pink,
// apart as well; white words on the pink still readable. Kept: every other label colour as it was (light, dark, at its
// brightest; the app's own dark too); the labels still "pink" as kept, the plans and ToDos as they were. No errors, the real
// notification server never asked. (The labels, plans and ToDos here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-08", T0 = Date.parse("2026-12-01T09:00:00+09:00");
// the new pink: on a light screen (dots, edges, tints, and behind white words in both), in the dark, at its brightest
const NEW = { light: [224, 0, 148], dark: [255, 112, 187] };
const WHITE = [255, 255, 255];
// every label colour as it should be: --lc-* (light), --lf-* (behind white words, both), --lv-* (at its brightest), and --lc-*
// in the dark (as --lv-*); all but pink as they were
const LC = { red: "#e9152d", orange: "#c55300", yellow: "#a16a00", green: "#008932", cyan: "#007eae", blue: "#1e6ef4", purple: "#b02fc2", pink: "#e00094", brown: "#956d51", gray: "#6c6c70" };
const LV = { red: "#ff4245", orange: "#ff9230", yellow: "#ffd600", green: "#30d158", cyan: "#3cd3fe", blue: "#0091ff", purple: "#db34f2", pink: "#ff70bb", brown: "#b78a66", gray: "#8e8e93" };
const KEYS = Object.keys(LC);
// three labels each, the calendar's and ToDo's: 赤, ピンク, 紫; a plan of each today, a ToDo of each
const C3 = [["r", "赤", "red"], ["k", "ピンク", "pink"], ["v", "紫", "purple"]];
const DATA = {
  labels: C3.map(([x, n, c], i) => ({ id: "l" + x, name: n, color: c, createdAt: T0 + i })),
  events: C3.map(([x, n], i) => ({ id: "e" + x, date: DAY, time: `${13 + i}:00`, endTime: `${14 + i}:00`, title: `${n}の予定`, labelId: "l" + x, createdAt: T0 + i })),
  todoLabels: C3.map(([x, n, c], i) => ({ id: "t" + x, name: n, color: c, createdAt: T0 + i })),
  todos: C3.map(([x, n], i) => ({ id: "d" + x, text: `${n}のToDo`, done: false, labelId: "t" + x, createdAt: T0 + i })),
};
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
const same = (a, b) => { const x = rgbOf(a), y = rgbOf(b); return x.length === 3 && x.every((v, i) => Math.abs(v - y[i]) < 1.5); };
const rgbText = (c) => `rgb(${c.join(", ")})`;
// the month's bars today, by their words: [edge, tint]
const bars = (p) => p.evaluate(() => { const day = [...document.querySelectorAll(".cal-day")].find((x) => (x.getAttribute("aria-label") || "").startsWith("12月8日"));
  return Object.fromEntries([...(day ? day.querySelectorAll(".bar") : [])].map((x) => { const cs = getComputedStyle(x); return [x.textContent.trim(), [cs.borderLeftColor, cs.backgroundColor]]; })); });
const barOf = (bs, w) => Object.entries(bs).find(([t]) => t.includes(w))?.[1] || [null, null];
// ToDo's rows by their words: [the label's dot, the row's tint]
const rows = (p) => p.evaluate(() => Object.fromEntries([...document.querySelectorAll("#todoList > li")].map((li) => { const d = li.querySelector(".td-dot");
  return [li.textContent.replace(/\s+/g, " ").trim(), [d ? getComputedStyle(d).backgroundColor : null, getComputedStyle(li).backgroundColor, li.classList.contains("tinted")]]; })));
const rowOf = (rs, w) => Object.entries(rs).find(([t]) => t.includes(w))?.[1] || [null, null, false];
// the label colours as the page has them
const tokens = (p) => p.evaluate((keys) => { const cs = getComputedStyle(document.documentElement), o = {};
  for (const t of ["lc", "lf", "lv"]) o[t] = Object.fromEntries(keys.map((k) => [k, cs.getPropertyValue(`--${t}-${k}`).trim().toLowerCase()])); return o; }, KEYS);
const errs = [], real = [];
async function device(b, hash, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (x) => x.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => { p.real.push(x.request().url()); return x.abort(); });
  await seed(p, DATA, hash); await wait(p, 700);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
// the new plan's labels: one picked, its chip [colour behind, words]
const pick = async (p, id) => { await p.click(`#planLabels label:has(> input[value="${id}"])`); await wait(p, 300);
  return p.evaluate((id) => { const s = document.querySelector(`#planLabels input[value="${id}"] + span`), cs = s && getComputedStyle(s); return cs ? [cs.backgroundColor, cs.color] : [null, null]; }, id); };

(async () => {
  const b = await chromium.launch();
  for (const mode of ["light", "dark"]) {
    const o = { colorScheme: mode }, D = mode === "dark", pink = NEW[mode];
    // 1. the calendar's month: the pink plan's edge in the new pink, clearly apart from red's and purple's; its tint too
    let p = await device(b, "calendar", o);
    const bs = await bars(p), [rE, rT] = barOf(bs, "赤の予定"), [kE, kT] = barOf(bs, "ピンクの予定"), [vE, vT] = barOf(bs, "紫の予定");
    const m1 = { edge: kE, red: dE(kE, rE), purple: dE(kE, vE), tintRed: dE(kT, rT), tintPurple: dE(kT, vT) };
    ok(kE && same(kE, rgbText(pink)), `1. ${mode}: the month's pink plan, its edge in the new pink (${rgbText(pink)})`, { bars: bs });
    ok(m1.red >= 12 && m1.purple >= 10, `1. ${mode}: its edge clearly apart from a red plan's (ΔE ≥ 12; was 3.6) and a purple plan's (≥ 10)`, m1);
    ok(m1.tintRed >= (D ? 3 : 2.5) && m1.tintPurple >= (D ? 3 : 2), `1. ${mode}: its tint apart from a red plan's (ΔE ≥ ${D ? 3 : 2.5}; was ${D ? 1.3 : 0.9}) and a purple plan's`, m1);
    // 2. the new plan's labels: the pink picked, white words on the new light pink (≥ 4.5); the red picked, apart from it
    await p.click("#calAdd"); await wait(p, 800);
    const [kB, kW] = await pick(p, "lk"), [rB] = await pick(p, "lr");
    const m2 = { pinkChip: kB, words: kW, contrast: kB && kW ? contrast(kB, kW) : 0, red: rB, apart: dE(kB, rB) };
    ok(kB && same(kB, rgbText(NEW.light)) && same(kW, rgbText(WHITE)) && m2.contrast >= 4.5, `2. ${mode}: ピンク picked for a new plan, white words on the pink, readable (≥ 4.5)`, m2);
    ok(rB && same(rB, rgbText(hexOf(LC.red))) && m2.apart >= 12, `2. ${mode}: 赤 picked: red as it was, clearly apart from the pink (ΔE ≥ 12)`, m2);
    await done(p);

    // 3. ToDo: the pink label's dot in the new pink, the tint behind its ToDo apart from red's and purple's
    p = await device(b, "todo", o);
    const rs = await rows(p), [rD, rR] = rowOf(rs, "赤のToDo"), [kD, kR, kTinted] = rowOf(rs, "ピンクのToDo"), [vD, vR] = rowOf(rs, "紫のToDo");
    const m3 = { dot: kD, red: dE(kD, rD), purple: dE(kD, vD), tintRed: dE(kR, rR), tintPurple: dE(kR, vR) };
    ok(kD && same(kD, rgbText(pink)) && kTinted, `3. ${mode}: ToDo's pink label, its dot in the new pink, its ToDo tinted`, { rows: rs });
    ok(m3.red >= 12 && m3.purple >= 10, `3. ${mode}: the dot clearly apart from red's (ΔE ≥ 12) and purple's (≥ 10)`, m3);
    ok(m3.tintRed >= (D ? 2.5 : 2) && m3.tintPurple >= 2, `3. ${mode}: the tint behind the ToDo apart from red's (ΔE ≥ ${D ? 2.5 : 2}; was ${D ? 0.9 : 0.7}) and purple's (≥ 2)`, m3);
    // 4. ToDo's gear: the pink label's row, its dot in the new pink, its colour ピンク
    await p.click("#todoSettings"); await wait(p, 900);
    const g = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll("#todoLabelList li.label-row")].map((li) => [li.dataset.id, [li.querySelector(".dot") ? getComputedStyle(li.querySelector(".dot")).backgroundColor : null, li.querySelector("select")?.value || null]])));
    ok(g.tk && same(g.tk[0], rgbText(pink)) && g.tk[1] === "pink" && g.tr && g.tr[1] === "red" && dE(g.tk[0], g.tr[0]) >= 12, `4. ${mode}: ToDo's gear, ピンク's dot in the new pink (still ピンク), apart from 赤's`, g);
    // 5. the label colours: pink's the new ones; every other as it was
    const t = await tokens(p), want = { lc: D ? LV : LC, lf: LC, lv: LV };
    ok(J(t) === J(want), `5. ${mode}: the label colours: pink ${D ? LV.pink : LC.pink} (behind white words ${LC.pink}, at its brightest ${LV.pink}); every other as it was`, { got: t, want });
    // the app's own dark (data-theme) as the screen's, and its light as the screen's
    const own = await p.evaluate((th) => { document.documentElement.dataset.theme = th; const v = getComputedStyle(document.documentElement).getPropertyValue("--lc-pink").trim().toLowerCase(); delete document.documentElement.dataset.theme; return v; }, D ? "light" : "dark");
    ok(own === (D ? LC.pink : LV.pink), `5. ${mode}: with the app's own ${D ? "light" : "dark"}, the pink ${D ? LC.pink : LV.pink}`, own);
    // 6. kept: the labels still pink (as kept), the plans and ToDos as they were
    const keep = await p.evaluate((P) => Object.fromEntries(["labels", "todoLabels", "events", "todos"].map((k) => [k, JSON.parse(localStorage.getItem(P + k) || "[]")])), P);
    const pickOf = (xs, f) => xs.map((x) => f.map((k) => x[k]));
    ok(J(pickOf(keep.labels, ["id", "name", "color"])) === J(pickOf(DATA.labels, ["id", "name", "color"])) && J(pickOf(keep.todoLabels, ["id", "name", "color"])) === J(pickOf(DATA.todoLabels, ["id", "name", "color"]))
      && J(pickOf(keep.events, ["id", "date", "title", "labelId"])) === J(pickOf(DATA.events, ["id", "date", "title", "labelId"])) && J(pickOf(keep.todos, ["id", "text", "labelId", "done"])) === J(pickOf(DATA.todos, ["id", "text", "labelId", "done"])),
      `6. ${mode}: the labels kept as they were (ピンク still "pink"), the plans and ToDos too`, keep);
    await done(p);
  }
  // 7. no errors; the real notification server never asked
  ok(!errs.length && !real.length, "7. no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
