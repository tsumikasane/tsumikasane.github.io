// つみあげる：お金 (the user's call, 2026-12-10: 「あんAでお願い」, #460's 案A): 家計簿's, 今月の予算's and バイト's tiles in
// one, お金, a whole row, the three side by side: 家計簿 (this month's 収入 less 支出, signed), 今月の予算 (what can still
// be spent), バイト (this month's pay as it stands; 「M月分の見込み」 under it, and 「…予算をこえています」 under 今月の予算: taken out at the user's calls, 2026-12-23, homeokanenosub); under them the year's 目安 alone (「次のバイト」
// with the day and hours of the next shift: taken out at the user's call, 2026-12-13, so nothing with no 目安). A column opens 家計簿 at its part (家計簿 and 今月の予算: 家計簿; バイト: バイト), its name at the
// part last shown. With nothing, まだ in the three and nothing under them (「バイト先を決めると、給料の見込みが出ます」 taken out
// at the user's call, 2026-12-10: no gap left under the three). The three old tiles gone; a
// saved order puts お金 where the first of them was; hidden only if all three were; one of them opened today, お金 in 完了;
// a record in 家計簿 today, in 完了. Its size not to be changed. 375 wide and six figures: each amount and its 円 on one
// line, the three the same size. 320 wide: one column, no sideways scroll. The amounts made up. No errors; the real
// notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
const { toTile, allTiles } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-10", TILE = '#homeTiles > .tile[data-tile="okane"]', OLD = ["money", "job", "h3spend"];
const T = (d, hm = "12:00") => Date.parse(`${d}T${hm}:00+09:00`);
const JOB = { id: "j1", name: "カフェ", wage: 1030, fare: 0, cutoff: 0, payday: 25, color: "blue" };
const SHIFTS = ["2026-12-01", "2026-12-03", "2026-12-05", "2026-12-08", "2026-12-14", "2026-12-16", "2026-12-18", "2026-12-21", "2026-12-23", "2026-12-26"]
  .map((d, i) => ({ id: "s" + i, jobId: "j1", date: d, start: "17:00", end: "21:00", createdAt: T("2026-12-01") }));
const ex = (id, date, kind, category, amount) => ({ id, date, kind, category, amount, createdAt: T(date) });
// made up: +12,800 (34,300 in, 21,500 out), 18,500 of 40,000 left, 41,200 for 10 shifts of 4 hours at 1,030
const MADE = {
  settings: [{ id: "budget", monthly: 40000 }, { id: "jobs", items: [JOB], updatedAt: T("2026-12-01") }],
  expenses: [ex("x1", "2026-12-01", "in", "仕送り", 30000), ex("x2", "2026-12-06", "in", "その他", 4300),
    ex("x3", "2026-12-02", "out", "食費", 12400), ex("x4", "2026-12-04", "out", "日用品", 3100), ex("x5", "2026-12-07", "out", "交際費", 6000)],
  shifts: SHIFTS,
};
// six figures: +127,600 (180,000 in, 52,400 out), −12,400 over a budget to 給料日, 96,000 at 2,400; the year's 目安
const BIG = {
  settings: [{ id: "budget", monthly: 40000, start: "pay" }, { id: "jobs", items: [{ ...JOB, wage: 2400 }], wall: 1030000, updatedAt: T("2026-12-01") }],
  expenses: [ex("x1", "2026-12-01", "in", "給料", 180000), ex("x3", "2026-12-02", "out", "食費", 52400)],
  shifts: SHIFTS,
};
const withSet = (data, ...more) => ({ ...data, settings: [...(data.settings || []), ...more] });
const pages = [];
async function device(b, data = {}, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "home"); await wait(p, 1000);
  pages.push(p);
  return p;
}
// the tile: its name, the part it is in, its columns (key, name, amount, unit, the line under it, the amount's size, its
// lines, where it is), the lines at its foot; whether it takes the row; anything sticking out of it; sideways scroll
async function okane(p) {
  const part = await toTile(p, "okane");
  const t = await p.evaluate((TILE) => {
    const x = document.querySelector(TILE);
    if (!x) return null;
    const r = x.getBoundingClientRect(), row = document.getElementById("homeTiles").getBoundingClientRect();
    const own = (e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("");
    const cols = [...x.querySelectorAll(".mo-cols > .dt-col")].map((c) => {
      const v = c.querySelector(".dt-val"), s = getComputedStyle(v), q = c.getBoundingClientRect();
      return { col: c.dataset.col, name: c.querySelector(".dt-lbl").textContent, big: own(v), unit: v.querySelector("small")?.textContent ?? null,
        sub: c.querySelector(".dt-sub")?.textContent ?? null, size: Math.round(parseFloat(s.fontSize) * 10) / 10,
        lines: Math.round(v.getBoundingClientRect().height / parseFloat(s.lineHeight)), left: Math.round(q.left), top: Math.round(q.top) };
    });
    const out = [...x.querySelectorAll("*")].filter((e) => { const q = e.getBoundingClientRect(); return q.width && (q.right > r.right + 0.5 || q.left < r.left - 0.5); }).length;
    const mc = x.querySelector(".mo-cols"), pb = parseFloat(getComputedStyle(x).paddingBottom);
    return { name: x.querySelector(".tile-head .lbl")?.textContent ?? null, cols, foot: [...x.querySelectorAll(".mo-foot li")].map((li) => li.textContent),
      footBox: !!x.querySelector(".mo-foot"), under: mc ? Math.round(r.bottom - mc.getBoundingClientRect().bottom - pb) : null,
      said: /バイト先を決めると|給料の見込みが出ます/.test(x.textContent),
      whole: r.width >= row.width - 1, out, side: document.documentElement.scrollWidth - innerWidth };
  }, TILE);
  return t && { ...t, part };
}
const of = (t, k) => (t ? t.cols.map((c) => c[k]) : null);
const tidy = (t) => !!t && t.cols.every((c) => c.lines === 1) && new Set(of(t, "size")).size === 1 && !t.out && t.side <= 0;
const where = (p) => p.evaluate(() => ({ tab: document.documentElement.dataset.tab, part: document.querySelector('#moneyParts button[aria-pressed="true"]')?.dataset.part ?? null }));
// (a tile pressed stays where it is a moment, 2 s, then goes to 完了)
const home = async (p) => { await p.click('.menu button[data-tab="home"]'); await wait(p, 2600); };
async function press(p, sel) { await toTile(p, "okane"); await p.click(`${TILE} ${sel}`); await wait(p, 900); return where(p); }

(async () => {
  const b = await chromium.launch();

  // 1. 393 wide, made-up amounts: お金, a whole row, 家計簿・今月の予算・バイト side by side, in まだ
  const p = await device(b, MADE);
  let t = await okane(p);
  ok(!!t && t.name === "お金" && J(of(t, "col")) === J(["book", "budget", "job"]) && J(of(t, "name")) === J(["家計簿", "今月の予算", "バイト"])
    && new Set(of(t, "top")).size === 1 && t.whole && t.part === "todo", "1. お金: a whole row, 家計簿・今月の予算・バイト side by side (in まだ)", t);
  ok(!!t && J(of(t, "big")) === J(["+12,800", "18,500", "41,200"]) && J(of(t, "unit")) === J(["円", "円", "円"]) && J(of(t, "sub")) === J([null, null, null]),
    "2. +12,800 円 / 18,500 円 / 41,200 円, no words under them", t);
  ok(!!t && J(t.foot) === J([]) && !t.footBox && Math.abs(t.under) <= 1 && tidy(t), "3. nothing under them (no 「次のバイト 12/14（月） 17:00〜21:00」), no gap; each amount on one line, the same size; nothing sticks out", t);
  const keys = await allTiles(p);
  ok(keys.includes("okane") && !OLD.some((k) => keys.includes(k)), "4. the old 家計簿・今月の予算・バイト tiles gone", keys);

  // 5. バイト opens 家計簿's バイト; お金 is then in 完了 (opened today)
  let w = await press(p, '.dt-col[data-col="job"]');
  ok(w.tab === "money" && w.part === "job", "5. バイト opens 家計簿's バイト", w);
  await home(p);
  t = await okane(p);
  ok(!!t && t.part === "done", "6. pressed: お金 in 完了", t);

  // 7. its name: 家計簿 at the part last shown (バイト)
  w = await press(p, ".tile-head");
  ok(w.tab === "money" && w.part === "job", "7. its name opens 家計簿 at the part last shown (バイト)", w);
  // 8. 今月の予算: 家計簿's 家計簿
  await home(p);
  w = await press(p, '.dt-col[data-col="budget"]');
  ok(w.tab === "money" && w.part === "book", "8. 今月の予算 opens 家計簿's 家計簿", w);
  // 9. 家計簿: 家計簿's 家計簿 (from バイト)
  await home(p);
  await press(p, '.dt-col[data-col="job"]');
  await home(p);
  w = await press(p, '.dt-col[data-col="book"]');
  ok(w.tab === "money" && w.part === "book", "9. 家計簿 opens 家計簿's 家計簿", w);

  // 10. its menu: no 半分の大きさにする・横いっぱいにする (its size not to be changed)
  await home(p);
  await toTile(p, "okane");
  await p.evaluate((TILE) => document.querySelector(TILE).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), TILE); await wait(p, 400);
  const menu = await p.evaluate(() => ({ open: !!document.getElementById("h2TileMenu")?.open, items: [...document.querySelectorAll("#h2TileGroup button")].map((x) => x.textContent) }));
  ok(menu.open && !menu.items.some((x) => /半分の大きさ|横いっぱい/.test(x)), "10. its menu: its size not to be changed", menu);
  await p.keyboard.press("Escape"); await wait(p, 300);

  // 11. a record put in 家計簿 today: in 完了 without being pressed
  const q = await device(b, { ...MADE, expenses: [...MADE.expenses, ex("x6", DAY, "out", "食費", 800)] });
  t = await okane(q);
  ok(!!t && t.part === "done" && J(of(t, "big")) === J(["+12,000", "17,700", "41,200"]), "11. a record in 家計簿 today: お金 in 完了 (+12,000 / 17,700)", t);

  // 12. a saved order: お金 where the first of the three was (study, money, todo, …)
  const ORDER = ["study", "money", "todo", "journal", "routine", "diet", "move", "job", "h3spend", "h4sleep"];
  // (in タイルの設定's list: on the page, tiles a row and half a row are packed, so not in it as they are)
  const r = await device(b, withSet(MADE, { id: "home", order: ORDER, hidden: ["job"], updatedAt: T(DAY, "08:00") }));
  await r.click("#homeSettings"); await wait(r, 700);
  const list = await r.$$eval("#tileList li[data-key]", (l) => l.map((li) => li.dataset.key));
  await r.keyboard.press("Escape"); await wait(r, 500);
  const shown = await allTiles(r), ix = list.indexOf("okane");
  ok(ix > 0 && list[ix - 1] === "study" && list[ix + 1] === "todo" && !OLD.some((k) => list.includes(k) || shown.includes(k)) && shown.includes("okane"),
    "12. a saved order: お金 where 家計簿 was (between 勉強 and ToDo); バイト alone hidden, お金 shown", { list, shown });

  // 13. all three hidden: お金 hidden
  const s = await device(b, withSet(MADE, { id: "home", hidden: OLD, updatedAt: T(DAY, "08:00") }));
  const sk = await allTiles(s);
  ok(!sk.includes("okane") && !OLD.some((k) => sk.includes(k)), "13. all three hidden: お金 hidden", sk);

  // 14. one of the three opened today (今月の予算): お金 in 完了
  const u = await device(b, withSet(MADE, { id: "homeDone", day: DAY, keys: ["h3spend"], updatedAt: T(DAY, "09:00") }));
  t = await okane(u);
  ok(!!t && t.part === "done", "14. 今月の予算 opened today: お金 in 完了", t);

  // 15. nothing: まだ in the three, and nothing under them (「バイト先を決めると、給料の見込みが出ます」 taken out at the
  // user's call, 2026-12-10): no list under them, no gap (the three's foot the tile's, but for its padding)
  const v = await device(b);
  t = await okane(v);
  ok(!!t && J(of(t, "big")) === J(["まだ", "まだ", "まだ"]) && J(of(t, "unit")) === J([null, null, null]) && J(of(t, "sub")) === J([null, null, null])
    && J(t.foot) === J([]) && !t.footBox && !t.said && Math.abs(t.under) <= 1 && tidy(t), "15. nothing: まだ in the three, nothing under them (no 「バイト先を決めると、…」), no gap", t);

  // 16. 375 wide, six figures: each amount and its 円 on one line, the three the same size; over a budget to 給料日; the
  // year's 目安
  const x = await device(b, BIG, { viewport: { width: 375, height: 812 } });
  t = await okane(x);
  ok(!!t && J(of(t, "big")) === J(["+127,600", "−12,400", "96,000"]) && J(of(t, "unit")) === J(["円", "円", "円"]) && tidy(t) && new Set(of(t, "top")).size === 1,
    "16. 375 wide: +127,600 円 / −12,400 円 / 96,000 円, each on one line, the same size", t);
  ok(!!t && J(of(t, "sub")) === J([null, null, null]) && J(t.foot) === J([]),
    "17. over a budget to 給料日: no words under the three; nothing under them (no 次のバイト; 1年の目安まで あと ○ 円 taken out, 2026-12-15)", t);

  // 18. 320 wide: one column, no sideways scroll, nothing sticking out
  const y = await device(b, BIG, { viewport: { width: 320, height: 700 } });
  t = await okane(y);
  ok(!!t && new Set(of(t, "left")).size === 1 && J(of(t, "top")) === J([...of(t, "top")].sort((m, n) => m - n)) && tidy(t), "18. 320 wide: one column; no sideways scroll", t);

  // 19. no errors; the real notification server never asked
  const errs = pages.flatMap((z) => z.errs), real = pages.flatMap((z) => z.real);
  ok(!errs.length && !real.length, "19. no errors; the real notification server never asked", { errs, real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("ERR " + e.message); process.exit(1); });
