// #959 (2026-12-30): a month of the year's calendars opens large, its days pressed there (the user's call: 「19、20、21をお願い」,
// the held proposal 21). The squares of the year were 13px (つみかさねの年: 10px): the day meant was hard to press.
const { chromium } = require("playwright");
const { phone, seed, URL0 } = require("./lib");
const { NOW, data: mk } = require("../press950/seed");
let fails = 0;
const ok = (c, what, got) => { if (!c) { fails++; console.log("FAIL", what, got === undefined ? "" : JSON.stringify(got).slice(0, 400)); } };
const wait = (p, ms = 300) => p.waitForTimeout(ms);
// the month opened large in a box: its days, and whether it is seen whole between the top bar and the tabs
const big = (p, box) => p.evaluate((box) => {
  const m = document.querySelector(box + " .yrm");
  if (!m) return null;
  const r = m.getBoundingClientRect(), ds = [...m.querySelectorAll(".yrm-c:not(.none)")], bs = ds.filter((x) => x.tagName === "BUTTON");
  return { name: m.getAttribute("aria-label"), days: ds.length, first: ds[0].textContent, last: ds[ds.length - 1].textContent, buttons: bs.length, labels: bs.every((x) => x.getAttribute("aria-label")),
    low: Math.min(...ds.map((x) => Math.round(x.getBoundingClientRect().height))), narrow: Math.min(...ds.map((x) => Math.round(x.getBoundingClientRect().width))),
    cols: new Set(ds.map((x) => Math.round(x.getBoundingClientRect().left))).size, at: ds.findIndex((x) => x.classList.contains("today")), col: Math.round((ds[0].getBoundingClientRect().left - m.getBoundingClientRect().left) / (ds[1].getBoundingClientRect().left - ds[0].getBoundingClientRect().left)),
    top: Math.round(r.top), bottom: Math.round(innerHeight - r.bottom), back: m.querySelector(".yrm-back")?.textContent, focus: document.activeElement?.className || "", wide: document.documentElement.scrollWidth > innerWidth };
}, box);
const good = (g, w) => g && g.name === "12月" && g.days === 29 && g.first === "1" && g.last === "29" && g.at === 28 && g.cols === 7 && g.col === 2 && g.low >= 44 && g.narrow >= w && g.top >= 44 && g.back === "1年に戻す" && /yrm-back/.test(g.focus) && !g.wide;
const tab = (p) => p.evaluate(() => document.documentElement.dataset.tab);
(async () => {
  const b = await chromium.launch(), d = mk();
  const p = await phone(b, NOW); p.setDefaultTimeout(8000);

  // 1. 日記: the whole year first, each month a button; 12月 pressed, that month alone; a day pressed, that day
  await seed(p, d, "journal");
  const J = "#jn5HeatCard", dec = '.jn5-mon[data-ym="2026-12"]';
  const y1 = await p.evaluate(() => { const m = [...document.querySelectorAll("#jn5Heat .jn5-mon")]; return { n: m.length, btn: m.every((x) => x.tagName === "BUTTON"), tall: Math.min(...m.map((x) => Math.round(x.getBoundingClientRect().height))), wide: Math.min(...m.map((x) => Math.round(x.getBoundingClientRect().width))), h: Math.round(document.getElementById("jn5HeatCard").getBoundingClientRect().height), said: m[11]?.getAttribute("aria-label"), line: [0, 3, 6, 9].every((i) => new Set(m.slice(i, i + 3).map((x) => Math.round(x.querySelector(".jn5-mon-head").getBoundingClientRect().top))).size === 1), loose: document.querySelectorAll("#jn5Heat .jn5-c:is(button)").length }; });
  ok(y1.n === 12 && y1.btn && y1.tall >= 60 && y1.wide >= 90 && y1.h < 600 && y1.loose === 0 && y1.line && /^12月を開く。日記 \d+ 日$/.test(y1.said || ""), "1a 日記: twelve months in one screen, each month one button, the names of a row in one line", y1);
  if (!y1.btn) { console.log("FAIL " + fails); await b.close(); process.exit(1); } // (the version before: nothing to open)
  await p.locator(`${J} ${dec}`).scrollIntoViewIfNeeded(); await p.tap(`${J} ${dec}`); await wait(p);
  let g = await big(p, J);
  ok(good(g, 40) && g.buttons === 29 && g.labels && g.bottom >= 60, "1b 日記: 12月 opens large: its 29 days so far, 44px tall, under their weekdays, seen whole", g);
  ok(await p.evaluate(() => document.querySelectorAll("#jn5Heat .jn5-mon").length) === 0, "1c 日記: the other months put away");
  const col = await p.evaluate(() => { const c = (x) => getComputedStyle(x).backgroundColor, o = document.createElement("i"); o.className = "jn5-c wrote"; document.body.append(o); const w = c(o); o.remove(); return { n: document.querySelectorAll("#jn5Heat .yrm-c.wrote").length, same: [...document.querySelectorAll("#jn5Heat .yrm-c.wrote")].every((x) => c(x) === w), cur: document.querySelector("#jn5Heat .yrm-c.cur")?.textContent }; });
  ok(col.n > 0 && col.same && col.cur === "29", "1d 日記: the days written in 日記's colour, the day shown ringed", col);
  await p.tap(`${J} button[data-d="2026-12-03"]`); await wait(p, 700);
  const j1 = await p.evaluate(() => ({ day: document.querySelector("#sec-journal .datenav .dp-btn")?.textContent.trim().replaceAll("/", "-"), y: scrollY, cur: document.querySelector("#jn5Heat .yrm-c.cur")?.textContent }));
  ok(j1.day === "2026-12-03" && j1.y < 5 && j1.cur === "3", "1e 日記: 3日 pressed: that day, at the page's top", j1);
  await p.locator(`${J} .yrm-back`).scrollIntoViewIfNeeded(); await p.tap(`${J} .yrm-back`); await wait(p);
  ok(await p.evaluate(() => document.querySelectorAll("#jn5Heat .jn5-mon").length) === 12 && !(await big(p, J)), "1f 日記: 1年に戻す: the twelve months again");
  // left with the page: the year again
  await p.locator(`${J} ${dec}`).scrollIntoViewIfNeeded(); await p.tap(`${J} ${dec}`); await wait(p);
  ok(!!(await big(p, J)), "1g opened once more");
  await p.evaluate(() => document.getElementById("backBtn").click()); await wait(p, 900);
  const away = await tab(p);
  await p.evaluate(() => document.querySelector('button[data-tab="tsumi"]').click()); await wait(p, 900);
  await p.evaluate(() => [...document.querySelectorAll("#sec-tsumi .h3-rec")].find((x) => /^日記/.test(x.getAttribute("aria-label") || x.textContent.trim()))?.click()); await wait(p, 1000);
  ok(away !== "journal" && await tab(p) === "journal" && !(await big(p, J)) && await p.evaluate(() => document.querySelectorAll("#jn5Heat .jn5-mon").length) === 12, "1h 日記: left and come back to: the year again", [away, await tab(p)]);

  // 2. ルーティーン
  const R = "#rt3YearCard", dec2 = '.yr12-mon[data-ym="2026-12"]';
  await seed(p, d, "routine");
  await p.locator(`${R} ${dec2}`).scrollIntoViewIfNeeded(); await p.tap(`${R} ${dec2}`); await wait(p);
  g = await big(p, R);
  ok(good(g, 40) && g.buttons === 29 && g.labels, "2a ルーティーン: 12月 opens large", g);
  await p.tap(`${R} button[data-d="2026-12-04"]`); await wait(p, 700);
  ok((await p.evaluate(() => document.querySelector("#sec-routine .datenav .dp-btn")?.textContent.trim().replaceAll("/", "-"))) === "2026-12-04", "2b ルーティーン: 4日 pressed: that day");
  await p.locator(`${R} .yrm-back`).scrollIntoViewIfNeeded(); await p.tap(`${R} .yrm-back`); await wait(p);
  ok(await p.evaluate(() => document.querySelectorAll("#rt3YearWrap .yr12-mon").length) >= 1 && !(await big(p, R)), "2c ルーティーン: 1年に戻す");

  // 3. 目標: a month opened to read its dates (there is no day to go to)
  const G = "#goalYear365";
  await seed(p, d, "goal");
  await p.locator(`${G} ${dec2}`).scrollIntoViewIfNeeded(); await p.tap(`${G} ${dec2}`); await wait(p);
  g = await big(p, G);
  ok(good(g, 40) && g.buttons === 0, "3a 目標: 12月 opens large, its days not buttons", g);
  await p.tap(`${G} .yrm-back`); await wait(p);
  ok(await p.evaluate(() => document.querySelectorAll("#goalYear365 .yr12-mon").length) === 12, "3b 目標: 1年に戻す");

  // 4. つみかさねの年: 1年の草 pressed on a day of 12月, then between two squares
  await seed(p, d, "tsumi");
  await p.evaluate(() => document.getElementById("tsumiYearBtn").click()); await wait(p, 800);
  ok(await tab(p) === "tsumiyear", "4a つみかさねの年 opens", await tab(p));
  const sq = p.locator('#tyBody .ty-grass [data-day="2026-12-03"]');
  await sq.scrollIntoViewIfNeeded(); const r = await sq.boundingBox();
  await p.touchscreen.tap(r.x + r.width + 1, r.y + r.height + 1); await wait(p);
  g = await big(p, "#tyBody");
  ok(good(g, 40) && g.buttons > 0 && g.labels && g.bottom >= 60, "4b つみかさねの年: 12月 opens large, seen whole", g);
  await p.tap("#tyBody .yrm-back"); await wait(p);
  ok(await p.evaluate(() => !!document.querySelector("#tyBody .ty-grass")) && !(await big(p, "#tyBody")), "4c つみかさねの年: 1年に戻す");
  await sq.scrollIntoViewIfNeeded(); await sq.tap({ force: true }); await wait(p);
  await p.locator('#tyBody button.yrm-c[data-d="2026-12-03"]').tap(); await wait(p, 900);
  ok(await tab(p) === "tsumi", "4d つみかさねの年: a day pressed: its stairs", await tab(p));
  ok(!p.errs.length, "no page errors", p.errs);

  // 5. 320 wide, dark: the same, nothing over the side; the numbers read on every colour
  const q = await phone(b, NOW, { viewport: { width: 320, height: 640 }, colorScheme: "dark" }); q.setDefaultTimeout(8000);
  for (const [hash, box, mon] of [["journal", J, dec], ["routine", R, dec2], ["goal", G, dec2]]) {
    await seed(q, d, hash);
    await q.locator(`${box} ${mon}`).scrollIntoViewIfNeeded(); await q.tap(`${box} ${mon}`); await wait(q);
    g = await big(q, box);
    ok(good(g, 32), `5 ${hash}, 320 wide, dark: 12月 opens large`, g);
    const low = await q.evaluate((box) => { const cv = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
      const px = (c, under) => { cv.fillStyle = under; cv.fillRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return cv.getImageData(0, 0, 1, 1).data; }, L = (d) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(d[0]) + .7152 * f(d[1]) + .0722 * f(d[2]); };
      return Math.min(...[...document.querySelectorAll(box + " .yrm-c:not(.none)")].map((x) => { const s = getComputedStyle(x), card = getComputedStyle(x.closest(".card")).backgroundColor, bg = px(s.backgroundColor, card), a = L(bg), c = L(px(s.color, `rgb(${bg[0]},${bg[1]},${bg[2]})`)); return (Math.max(a, c) + .05) / (Math.min(a, c) + .05); })); }, box);
    ok(low >= 4.5, `5 ${hash}, dark: the numbers read on their colours`, low);
  }
  ok(!q.errs.length, "5 no page errors", q.errs);
  await b.close();
  console.log(fails ? "FAIL " + fails : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
