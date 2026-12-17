// つみあげる：お金 (the user's call, 2026-12-15, the pending proposals' 3: 「やって」, the words alone): under the three, no
// 「1年の目安まで あと ○ 円」 with the year's 目安 set and not yet reached; nothing under the three then, and no gap. Kept, as
// before: the three (家計簿・今月の予算・バイト's 見込み); the 目安 set as it was; バイト's page's 「○年の給料」 with its 目安. 320 wide and dark: no sideways scroll. Made-up amounts and hours. No errors;
// the real notification server never asked. Past the 目安, 「1年の目安を ○ 円 こえています」: taken out too, at the user's call,
// 2026-12-18 (the pending proposals' 2: 「1、2をお願い」, the words alone): nothing under the three then either, no gap
const { chromium } = require("playwright");
const { at, phone, seed, P } = require("./lib");
const { toTile } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-15", TILE = '#homeTiles > .tile[data-tile="okane"]';
const T = (d, hm = "12:00") => Date.parse(`${d}T${hm}:00+09:00`);
const JOB = { id: "j1", name: "カフェ", wage: 1000, fare: 0, cutoff: 0, payday: 25, color: "blue" };
// October's two (paid 11/25, in the year: 10,000 円) and December's two
const SHIFTS = [["a", "2026-10-05"], ["b", "2026-10-12"], ["c", "2026-12-05"], ["d", "2026-12-12"]]
  .map(([id, date]) => ({ id, jobId: "j1", date, start: "17:00", end: "22:00", createdAt: T("2026-10-01") }));
const data = (wall) => ({ settings: [{ id: "jobs", items: [JOB], wall, updatedAt: T("2026-10-01") }], shifts: SHIFTS });
const pages = [];
async function device(b, d, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, d, "home"); await wait(p, 1000);
  pages.push(p);
  return p;
}
async function okane(p) {
  await toTile(p, "okane");
  return p.evaluate((TILE) => {
    const x = document.querySelector(TILE);
    if (!x) return null;
    const r = x.getBoundingClientRect(), mc = x.querySelector(".mo-cols"), pb = parseFloat(getComputedStyle(x).paddingBottom);
    const val = (k) => x.querySelector(`[data-col="${k}"] .dt-val`)?.textContent ?? null;
    return { text: x.textContent.replace(/\s+/g, " "), foot: [...x.querySelectorAll(".mo-foot li")].map((li) => li.textContent.replace(/\s+/g, " ")),
      warn: [...x.querySelectorAll(".mo-foot li")].map((li) => li.classList.contains("warn")), footBox: !!x.querySelector(".mo-foot"),
      under: mc ? Math.round(r.bottom - mc.getBoundingClientRect().bottom - pb) : null, cols: x.querySelectorAll(".mo-cols [data-col]").length,
      book: val("book"), budget: val("budget"), job: val("job"), side: document.documentElement.scrollWidth - innerWidth };
  }, TILE);
}
const said = (t) => /1年の目安まで|目安まで あと/.test(t.text);
const wallOf = (p) => p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "jobs") || {}).wall ?? null, P);

(async () => {
  const b = await chromium.launch();

  // 1. the year's 目安 set, not reached (10,000 of 1,030,000): no 「1年の目安まで あと ○ 円」, nothing under the three, no gap
  const p = await device(b, data(1030000));
  let t = await okane(p);
  ok(!!t && !said(t) && J(t.foot) === J([]) && !t.footBox && Math.abs(t.under) <= 1, "1. under the 目安: no 「1年の目安まで あと ○ 円」, nothing under the three, no gap", t);

  // 2. kept: the three as they were (家計簿 まだ, 今月の予算 まだ, バイト's 見込み 10,000円 for December)
  ok(!!t && t.cols === 3 && t.book === "まだ" && t.budget === "まだ" && t.job === "10,000円" && t.text.includes("12月分の見込み"), "2. the three kept as they were", t);

  // 3. kept: the 目安 set as it was; バイト's page's 「○年の給料」 with its 目安
  ok((await wallOf(p)) === 1030000, "3a. the year's 目安 kept as it was", await wallOf(p));
  await toTile(p, "okane"); await p.click(`${TILE} [data-col="job"]`); await wait(p, 1200);
  const yr = await p.evaluate(() => { const e = document.getElementById("jobYear"); return e && e.offsetParent !== null ? e.textContent.replace(/\s+/g, " ") : null; });
  ok(!!yr && yr.includes("2026年の給料") && yr.includes("目安"), "3b. バイト's page: 「2026年の給料」 and its 目安 kept", yr);

  // 4. past the 目安 (10,000 of 5,000): no 「1年の目安を 5,000 円 こえています」 (taken out, 2026-12-18), nothing under the three, no gap
  const q = await device(b, data(5000));
  t = await okane(q);
  ok(!!t && !said(t) && !/こえています/.test(t.text) && J(t.foot) === J([]) && !t.footBox && Math.abs(t.under) <= 1 && t.job === "10,000円", "4. past the 目安: no 「1年の目安を 5,000 円 こえています」, nothing under the three, no gap; バイト's 見込み as before", t);

  // 5. 320 wide, dark: under the 目安, nothing under the three, no sideways scroll
  const s = await device(b, data(1030000), { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  t = await okane(s);
  ok(!!t && !said(t) && J(t.foot) === J([]) && Math.abs(t.under) <= 1 && t.side <= 0, "5. 320 dark: nothing under the three, no sideways scroll", t);

  // 6. 320 wide, past the 目安: nothing under the three, nothing out sideways
  const u = await device(b, data(5000), { viewport: { width: 320, height: 700 } });
  t = await okane(u);
  ok(!!t && !/こえています/.test(t.text) && J(t.foot) === J([]) && !t.footBox && t.side <= 0, "6. 320 wide, past the 目安: no line under the three, no sideways scroll", t);

  // 7. no errors; the real notification server never asked
  const errs = pages.flatMap((z) => z.errs), real = pages.flatMap((z) => z.real);
  ok(!errs.length && !real.length, "7. no errors; the real notification server never asked", { errs, real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0); })().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
