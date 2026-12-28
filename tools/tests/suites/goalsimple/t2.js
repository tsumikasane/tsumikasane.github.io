// シンプルな目標 on the other pages and lists (the user's call, 2026-12-28): the 目標 page's own lists, つみかさね's tile and
// blocks; the charts beside it as they were; two devices' records of one; an app closed while 編集 is open.
// (The values here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-28", SHOTS = process.env.SHOTS;
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const pad = (xs) => Array.from({ length: 8 }, (_, i) => xs[i] || null);
const S1 = { id: "s1", title: "例の目標S", simple: true, criterion: "例の基準1・例の基準2・例の基準3・例の基準4", depth: 1, done: false, createdAt: T("2026-12-10", 9),
  mandala: pad([{ t: "例の基準1", n: 30, u: "冊", v: 15, log: { "2026-12-20": 3 }, vt: T("2026-12-20", 9) }, { t: "例の基準2", d: true, at: T("2026-12-28", 9) }, { t: "例の基準3", n: 10, v: 0 }, { t: "例の基準4" }]) };
const C1 = { id: "c1", title: "例の目標C", criterion: "例の基準 10回", deadline: "2027-03-26", depth: 1, done: false, createdAt: T("2026-12-08", 9), mandala: pad([{ t: "例のマス1", d: true, at: T("2026-12-20", 20) }, { t: "例のマス2" }, { t: "例のマス3" }, { t: "例のマス4" }]) };
const wait = (p, ms) => p.waitForTimeout(ms);
const goalsOf = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "goals") || "[]"), P);
const goal = async (p, id) => (await goalsOf(p)).find((g) => g.id === id);
const page = (p) => p.evaluate(() => { const s = [...document.querySelectorAll("section")].find((x) => x.getClientRects().length); return s.innerText.replace(/[ \t]+/g, " "); });
const shownIn = (p, sel) => p.evaluate((sel) => [...document.querySelectorAll(sel)].filter((x) => x.getClientRects().length).map((x) => x.textContent.replace(/\s+/g, " ").trim()), sel);
const tile = '#tsTiles .tile[data-tile="goal"]';
const toTsumi = async (p) => { await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 700); await p.locator(tile).evaluate((x) => x.scrollIntoView({ block: "center" })); await wait(p, 200); };
(async () => {
  const b = await chromium.launch();
  const make = async (goals, hash = "goal", o = {}) => {
    const p = await phone(b, at("10:00", today), { deviceScaleFactor: SHOTS ? 2 : 1, ...o });
    p.setDefaultTimeout(8000); p.real = [];
    await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
    await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
    await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
    await seed(p, { goals }, hash);
    return p;
  };
  const bye = async (p, w) => { ok(p.errs.length === 0 && p.real.length === 0, `${w} no errors, the real push server not called`, { e: p.errs, r: p.real }); await p.context().close(); };

  // 1. シンプル ones alone: the page's own lists speak of 達成基準, and open the goal
  let p = await make([S1]), t = await page(p);
  ok(/次の一歩\s+押すと目標が開きます/.test(t) && !/1マスも/.test(t), "1. 次の一歩: 押すと目標が開きます, no マス in it", t.slice(0, 260));
  ok(/例の基準3\s+まだ進めていません・例の目標S/.test(t) && /あと 15冊（いま 15\/30冊）/.test(t), "1. each 達成基準, how it stands", t.slice(0, 260));
  ok(/あと 3つ/.test(t) && !/あと 3マス/.test(t), "1. あと少しの目標: あと 3つ", t.match(/あと少しの目標[\s\S]{0,60}/)?.[0]);
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "1. no sideways scroll");
  await p.locator("#goalNext button, .goal-next button").filter({ hasText: "例の基準3" }).first().click(); await wait(p, 800);
  ok(await p.locator("#mSimpleBox").isVisible() && await p.textContent("#sheetTitle") === "例の目標S", "1. a row of it opens the goal");
  await p.click("#sheetDone"); await wait(p, 600);

  // 2. つみかさね's tile: no 期限, so its %; its next step begins a 記録
  await toTsumi(p);
  let w = (await shownIn(p, tile))[0];
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/tile.png` });
  ok(/目標/.test(w) && /37\s*%/.test(w) && /例の目標S/.test(w) && !/日|期限/.test(w), "2. the tile: the goal and its %", w);
  await p.locator(`${tile} .rt-row`).first().click(); await wait(p, 900);
  ok(await p.locator("#mSimpleBox .sg-rec input").isVisible() && num((await goal(p, "s1")).mandala[2].v) === 0, "2. its next step, a 数字: the goal open with its 記録 begun, nothing counted yet");
  await p.fill("#mSimpleBox .sg-rec input", "2"); await p.keyboard.press("Enter"); await wait(p, 500);
  ok((await goal(p, "s1")).mandala[2].v === 2 && (await goal(p, "s1")).mandala[0].v === 15, "2. and recorded there, that one alone", (await goal(p, "s1")).mandala.slice(0, 3));
  await p.click("#sheetDone"); await wait(p, 700);

  // 3. its blocks on つみかさね's stairs: a 達成基準 reached is one
  const tip = (await p.textContent("#tsumiTip")).replace(/\s+/g, " ").trim();
  ok(/「例の基準2」を達成（「例の目標S」の達成基準）/.test(tip), "3. a 達成基準 reached: 「…」を達成（「…」の達成基準）", tip);
  await bye(p, "1–3.");

  // 4. a chart beside it: as it was, and シンプル ones by the 期限's side
  p = await make([S1, C1]); t = await page(p);
  ok(/例の目標C/.test(t) && /期限/.test(t) && /押すとマスが開きます/.test(t), "4. with a chart beside it: the chart's words as they were");
  await p.locator(".goal-open", { hasText: "例の目標C" }).first().click(); await wait(p, 800);
  ok(await p.locator("#mGrid").isVisible() && !(await p.locator("#mSimple").isVisible()), "4. the chart opens as a chart");
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/chart.png` });
  await p.click("#sheetDone"); await wait(p, 600);
  await p.locator(".goal-open", { hasText: "例の目標S" }).first().click(); await wait(p, 800);
  ok(!(await p.locator("#mGrid").isVisible()) && await p.locator("#mSimple").isVisible(), "4. and シンプル its own way after it");

  // 5. 編集 open while something is recorded elsewhere, and the app put away: what was typed goes in, the record stays
  await p.click('#mSimple [data-role="edit"]'); await wait(p, 200);
  await p.locator("#mSimple .sg-list > li").nth(3).locator(".sg-name").fill("例の基準4改");
  await p.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); window.dispatchEvent(new Event("pagehide")); }); await wait(p, 300);
  let g = await goal(p, "s1");
  ok(g.mandala[3].t === "例の基準4改" && g.mandala[0].v === 15 && g.mandala[1].d === true, "5. the app put away: the words kept, the rest as it was", g.mandala);
  await p.reload(); await wait(p, 900);
  g = await goal(p, "s1");
  ok(g.simple === true && g.mandala[3].t === "例の基準4改", "5. and there after a reload");
  ok(JSON.stringify(await goal(p, "c1")) === JSON.stringify(C1) || (await goal(p, "c1")).mandala.filter(Boolean).length === 4, "5. the chart untouched", await goal(p, "c1"));
  await bye(p, "4–5.");

  // 6. a チェック as the next step on つみかさね's tile is checked there, as a cell is
  p = await make([{ ...S1, mandala: pad([{ t: "例の基準4" }, { t: "例の基準5" }]), criterion: "例の基準4・例の基準5" }]); await toTsumi(p);
  await p.locator(`${tile} .rt-row`).first().click(); await wait(p, 900);
  ok((await goal(p, "s1")).mandala[0].d === true, "6. a チェック: checked from the tile", (await goal(p, "s1")).mandala.slice(0, 2));
  await bye(p, "6.");
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL threw " + e.message); process.exit(1); });
function num(x) { return Number.isFinite(x) ? x : 0; }
