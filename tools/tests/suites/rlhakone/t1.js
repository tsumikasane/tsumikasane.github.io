// 運動's ランレベル: 箱根駅伝's course on a map in place of its medal, and on it how far the distance run reaches (the
// user's call, 2026-12-05: 「箱根駅伝のメダルの代わりに箱根駅伝の実際のルートを表示して」「自分が走った距離に応じて…ルートの
// どれくらいを走ったのか地図上で表示する」, the map drawn in the app, 「A」). In the list under its name, no medal nor ribbon;
// the distance run as a place on the course from 大手町: 往路 to 芦ノ湖 (107.5 km), then 復路 back (each 区 on the stretch
// between the same relay points), the whole way at 217.1 km; the part run of the leg blue to a dot, the rest red, the leg
// at the upper left (none at the goal); the dot at the relay points as they are reached; not faded before it is reached.
// Reached: the map in place of the large medal at the page's top (all blue, the dot at 大手町), the course small on
// 運動's card; at ウルトラマラソン the course small at the bar's end. A run past 217.1 km said so, the day it was reached.
// (The map's source under the page: taken out at the user's call, 2026-12-17; rlnosaid.) Drawn in once in view, still with 動きを減らす; dark colours of its own; 320 wide with
// no sideways scroll. Nothing fetched for the map; the runs as they were; no errors; the real notification server never
// asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
// the relay points on the map (x, y in its 380 × 300 box)
const AT = { otemachi: [333.8, 25.9], hiratsuka: [160.4, 209.5], odawara: [80.1, 242.8], ashinoko: [37.9, 270.5] };
const near = (a, b) => !!a && !!b && Math.abs(a[0] - b[0]) <= 0.15 && Math.abs(a[1] - b[1]) <= 0.15;
const day = (i) => new Date(Date.UTC(2026, 10, 1) + i * 864e5).toISOString().slice(0, 10);
// runs adding up to the distance: 10 km each from 11月1日, the rest in the last
const runs = (total) => { const n = Math.ceil(total / 10), out = []; for (let i = 0; i < n; i++) out.push({ id: "w" + i, date: day(i), type: "ランニング", km: i < n - 1 ? 10 : Math.round((total - 10 * (n - 1)) * 1000) / 1000, minutes: 60, createdAt: Date.parse(`${day(i)}T07:00:00+09:00`) + i }); return out; };
// (ランニング's 距離 and 時間 on wheels: put in as a turn of them does)
const runIn = (p, km, min) => p.evaluate(([km, min]) => { for (const [id, v] of [["woDist", km], ["woMin", min]]) { const x = document.getElementById(id); x.value = v; for (const t of ["input", "change"]) x.dispatchEvent(new Event(t, { bubbles: true })); } }, [String(km), String(min)]);
async function open(b, workouts, o = {}) {
  const p = await phone(b, new Date("2026-12-05T18:00:00+09:00"), { deviceScaleFactor: 1, ...o });
  p.real = []; p.away = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { workouts }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await p.waitForTimeout(900);
  return p;
}
// its page, opened from 運動's card; what is asked for from now on, away from this machine (not the push server's)
async function page(p) {
  p.on("request", (r) => { const h = new URL(r.url()).hostname; if (/^https?:/.test(r.url()) && !["localhost", "127.0.0.1", "push.example.test", "tsumikasane-push.tsumikasane-app.workers.dev"].includes(h)) p.away.push(r.url()); });
  await p.click("#runLevelCard"); await p.waitForTimeout(900);
}
// a map: its leg, its label, the dot, where the blue and the red lines begin and end, its colours and size
const mapAt = (p, sel) => p.evaluate((sel) => {
  const m = document.querySelector(sel);
  if (!m) return null;
  const nums = (q) => { const d = m.querySelector(q)?.getAttribute("d"); return d ? d.match(/-?\d+(?:\.\d+)?/g).map(Number) : null; };
  const run = nums(".rl-map-run"), rest = nums(".rl-map-rest"), dot = m.querySelector(".rl-map-now"), r = m.getBoundingClientRect(), cs = (q, k) => (m.querySelector(q) ? getComputedStyle(m.querySelector(q))[k] : null);
  return { leg: m.querySelector(".rl-map-leg")?.textContent ?? null, label: m.getAttribute("aria-label"), role: m.getAttribute("role"), dot: dot && [+dot.getAttribute("cx"), +dot.getAttribute("cy")],
    run: run && [run.slice(0, 2), run.slice(-2)], rest: rest && [rest.slice(0, 2), rest.slice(-2)], land: !!m.querySelector(".rl-map-land[d]"), bound: !!m.querySelector(".rl-map-bound[d]"),
    medal: !!m.closest("li")?.querySelector(".rl-medal, .rl-strap"), opacity: getComputedStyle(m).opacity, w: r.width, h: r.height,
    colors: { land: cs(".rl-map-land", "fill"), run: cs(".rl-map-run", "stroke"), rest: cs(".rl-map-rest", "stroke") } };
}, sel);
const ROW = '#runLevelList li[data-medal="hakone"]';
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
(async () => {
  const b = await chromium.launch();

  // 1. 0 km: the row's map, no medal; 往路 1区, the dot at 大手町, all red; not faded; its name in line with the others';
  // the map's source under the page; nothing fetched for it
  let p = await open(b, []);
  await page(p);
  let m = await mapAt(p, `${ROW} .rl-map`);
  ok(!!m && m.role === "img" && m.land && m.bound && !m.medal, "1. 箱根駅伝's row: a map (the land, the borders), no medal nor ribbon", m);
  ok(m.leg === "往路 1区" && m.label === "箱根駅伝のコース（往路 1区）" && near(m.dot, AT.otemachi) && m.run === null && near(m.rest[0], AT.otemachi) && near(m.rest[1], AT.ashinoko),
    "1. 0 km: 往路 1区, the dot at 大手町, the whole of 往路 red", m);
  const row = await p.evaluate((ROW) => { const r = document.querySelector(ROW), other = document.querySelector('#runLevelList li[data-medal="ultra"] .rl-name'), name = r.querySelector(".rl-name");
    return { ahead: r.classList.contains("ahead"), name: name.firstChild.textContent, dist: r.querySelector(".rl-dist").textContent.replace(/\u00a0/g, " "), left: [name.getBoundingClientRect().left, other.getBoundingClientRect().left],
      medals: document.querySelectorAll("#runLevelList .rl-medal").length, credit: document.querySelector("#sec-runlevel .rl-credit")?.textContent }; }, ROW);
  ok(row.ahead && m.opacity === "1" && row.name === "箱根駅伝" && row.dist === "217.1 km・往路と復路", "1. not reached: its name faded as the others', the map not", { row, opacity: m.opacity });
  ok(Math.abs(row.left[0] - row.left[1]) <= 1 && row.medals === 9, "1. its name in line with the others'; the other nine their medals", row);
  ok(row.credit === undefined, "1. under the page: no 地図：…を加工して作成 (taken out, 2026-12-17)", row.credit);
  ok(m.colors.land === "rgb(232, 232, 230)" && m.colors.rest === "rgb(211, 87, 81)", "1. its colours: the land light grey, the rest red", m.colors);
  ok(!p.away.length && !p.errs.length && !p.real.length, "1. nothing fetched for it, no errors, the real notification server never asked", { away: p.away, errs: p.errs, real: p.real });
  await p.close();

  // 2. 65.8 km: 往路 4区, the dot at 平塚, blue from 大手町 to it, red on to 芦ノ湖; drawn in as it comes into view
  const w65 = runs(65.8);
  p = await open(b, w65);
  await page(p);
  await p.evaluate((ROW) => document.querySelector(ROW).scrollIntoView({ block: "center" }), ROW); await p.waitForTimeout(200);
  const moving = await p.evaluate((ROW) => document.querySelector(`${ROW} .rl-map-run`).getAnimations().length + document.querySelector(`${ROW} .rl-map-now`).getAnimations().length, ROW);
  await p.waitForTimeout(2200);
  m = await mapAt(p, `${ROW} .rl-map`);
  ok(m.leg === "往路 4区" && near(m.dot, AT.hiratsuka) && near(m.run[0], AT.otemachi) && near(m.run[1], AT.hiratsuka) && near(m.rest[0], AT.hiratsuka) && near(m.rest[1], AT.ashinoko),
    "2. 65.8 km: 往路 4区, blue from 大手町 to 平塚 (the dot), red on to 芦ノ湖", m);
  ok(m.colors.run === "rgb(64, 122, 218)" && m.colors.rest === "rgb(211, 87, 81)", "2. the part run blue, the rest red", m.colors);
  const shown = await p.evaluate((ROW) => [getComputedStyle(document.querySelector(`${ROW} .rl-map-run`)).strokeDashoffset, getComputedStyle(document.querySelector(`${ROW} .rl-map-now`)).opacity], ROW);
  ok(moving === 2 && J(shown) === J(["0px", "1"]), "2. drawn in as it came into view (the line, then the dot), then all there", { moving, shown });
  ok(J(await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "workouts") || "[]"), P)) === J(w65), "2. the runs as they were");
  ok(!p.away.length && !p.errs.length && !p.real.length, "2. nothing fetched, no errors, the real notification server never asked", { away: p.away, errs: p.errs, real: p.real });
  await p.close();

  // 3. 復路: 107.5 km at 芦ノ湖 (6区, nothing of it run yet), 128.3 km at 小田原 (7区, blue from 芦ノ湖), 200 km in 10区
  p = await open(b, runs(107.5));
  await page(p);
  m = await mapAt(p, `${ROW} .rl-map`);
  ok(m.leg === "復路 6区" && near(m.dot, AT.ashinoko) && m.run === null && near(m.rest[0], AT.otemachi) && near(m.rest[1], AT.ashinoko), "3. 107.5 km: 復路 6区, the dot at 芦ノ湖, all of 復路 red", m);
  await p.close();
  p = await open(b, runs(128.3));
  await page(p);
  m = await mapAt(p, `${ROW} .rl-map`);
  ok(m.leg === "復路 7区" && m.label === "箱根駅伝のコース（復路 7区）" && near(m.dot, AT.odawara) && near(m.run[0], AT.ashinoko) && near(m.run[1], AT.odawara) && near(m.rest[0], AT.otemachi) && near(m.rest[1], AT.odawara),
    "3. 128.3 km: 復路 7区, blue from 芦ノ湖 to 小田原 (the dot), red from 大手町 to it", m);
  ok(!p.errs.length && !p.real.length, "3. no errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.close();
  // (200 km: 10区, the dot between 鶴見 and 大手町; ウルトラマラソン still, the course small at the bar's end, blue and red)
  p = await open(b, runs(200));
  await page(p);
  m = await mapAt(p, `${ROW} .rl-map`);
  const nx = await p.evaluate(() => { const n = document.querySelector("#runLevelHero .rl-next .rl-badge"); return n && { medal: n.dataset.medal, route: n.classList.contains("rl-route"), size: n.querySelector("svg").getAttribute("width"), straps: n.querySelectorAll(".rl-strap").length, run: !!n.querySelector(".rl-map-run"), rest: !!n.querySelector(".rl-map-rest") }; });
  ok(m.leg === "復路 10区" && near(m.run[0], AT.ashinoko) && near(m.rest[0], AT.otemachi) && near(m.run[1], m.dot) && near(m.rest[1], m.dot) && m.dot[1] < 110, "3. 200 km: 復路 10区, the dot between 鶴見 and 大手町", m);
  ok(!!nx && nx.medal === "hakone" && nx.route && nx.size === "18" && !nx.straps && nx.run && nx.rest, "3. at ウルトラマラソン: the course small at the bar's end (blue and red), no medal", nx);
  ok(!p.errs.length && !p.real.length, "3. no errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.close();

  // 4. a run past 217.1 km: said so; the card's course small in place of the medal; the page's top the map (all blue,
  // the dot at 大手町, no leg), the row いまのレベル, reached today
  p = await open(b, runs(210));
  await p.evaluate(() => { const s = document.getElementById("status"); if (s) s.textContent = ""; });
  await p.selectOption("#woType", "ランニング"); await p.waitForTimeout(200);
  await runIn(p, 8, 48);
  await p.locator("#workoutForm button[type=submit]").click(); await p.waitForTimeout(700);
  const said = await p.evaluate(() => document.getElementById("status")?.textContent || "");
  ok(said.includes("走った距離が箱根駅伝（217.1 km）に届きました"), "4. a run to 218 km: 走った距離が箱根駅伝（217.1 km）に届きました", said);
  const cd = await p.evaluate(() => { const c = document.getElementById("runLevelCard"), bd = c.querySelector(".rl-badge");
    return { name: c.querySelector(".rl-card-title strong")?.textContent, medal: bd?.dataset.medal, route: !!bd?.classList.contains("rl-route"), size: bd?.querySelector("svg")?.getAttribute("width"),
      straps: c.querySelectorAll(".rl-strap").length, run: !!bd?.querySelector(".rl-map-run"), rest: !!bd?.querySelector(".rl-map-rest") }; });
  ok(cd.name === "箱根駅伝" && cd.medal === "hakone" && cd.route && cd.size === "40" && !cd.straps && cd.run && !cd.rest, "4. 運動's card: 箱根駅伝, the course small (all blue), no medal", cd);
  await page(p);
  const hero = await mapAt(p, "#runLevelHero .rl-map");
  ok(!!hero && hero.label === "いまのランレベルは箱根駅伝（217.1 km）" && hero.leg === null && hero.rest === null && near(hero.dot, AT.otemachi) && near(hero.run[0], AT.ashinoko) && near(hero.run[1], AT.otemachi),
    "4. the page's top: the map in place of the large medal, all blue back to 大手町 (the dot), no leg", hero);
  ok(await p.evaluate(() => !document.querySelector("#runLevelHero .rl-stage") && document.getElementById("runLevelHero").firstElementChild.matches(".rl-route-stage")), "4. no large medal: the map first");
  m = await mapAt(p, `${ROW} .rl-map`);
  const now = await p.evaluate((ROW) => { const r = document.querySelector(ROW); return [r.getAttribute("aria-current"), r.querySelector(".rl-now")?.textContent, r.querySelector(".rl-when")?.textContent, r.classList.contains("ahead")]; }, ROW);
  ok(m.label === "箱根駅伝のコース（ゴール）" && m.leg === null && m.rest === null && near(m.dot, AT.otemachi), "4. the row's map too: the whole way", m);
  ok(J(now) === J(["true", "いまのレベル", "12月5日（土）に到達", false]), "4. the row: いまのレベル, 12月5日（土）に到達", now);
  const ws = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "workouts") || "[]"), P);
  ok(ws.length === 22 && ws.filter((w) => w.km === 10).length === 21 && ws.some((w) => w.km === 8 && w.date === "2026-12-05"), "4. the runs: as they were, and the new one", ws.length);
  ok(!p.away.length && !p.errs.length && !p.real.length, "4. nothing fetched, no errors, the real notification server never asked", { away: p.away, errs: p.errs, real: p.real });
  await p.close();

  // 5. 動きを減らす: nothing drawn in, all there at once
  p = await open(b, w65, { reducedMotion: "reduce" });
  await page(p);
  await p.evaluate((ROW) => document.querySelector(ROW).scrollIntoView({ block: "center" }), ROW); await p.waitForTimeout(300);
  const still = await p.evaluate((ROW) => { const l = document.querySelector(`${ROW} .rl-map-run`), d = document.querySelector(`${ROW} .rl-map-now`); return [l.getAnimations().length + d.getAnimations().length, getComputedStyle(l).strokeDashoffset, getComputedStyle(d).opacity]; }, ROW);
  ok(J(still) === J([0, "0px", "1"]), "5. 動きを減らす: nothing moving, the line and the dot there at once", still);
  ok(!p.errs.length && !p.real.length, "5. no errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.close();

  // 6. dark: the map's own colours
  p = await open(b, w65, { colorScheme: "dark" });
  await page(p);
  m = await mapAt(p, `${ROW} .rl-map`);
  ok(J(m.colors) === J({ land: "rgb(44, 44, 46)", run: "rgb(94, 155, 242)", rest: "rgb(255, 105, 97)" }), "6. dark: the land, the blue and the red of its own", m.colors);
  ok(!p.errs.length && !p.real.length, "6. no errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.close();

  // 7. 320 wide: no sideways scroll, the map in the card at its shape
  p = await open(b, w65, { viewport: { width: 320, height: 700 } });
  await page(p);
  m = await mapAt(p, `${ROW} .rl-map`);
  const card = await p.evaluate(() => document.getElementById("runLevelList").getBoundingClientRect().width);
  ok((await side(p)) <= 0 && m.w > 200 && m.w <= card && Math.abs(m.h / m.w - 300 / 380) < 0.01, "7. 320 wide: no sideways scroll, the map in the card at its shape", { side: await side(p), w: m.w, h: m.h, card });
  ok(!p.errs.length && !p.real.length, "7. no errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
