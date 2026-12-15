// つみあげる：お金 (the user's call, 2026-12-13: 「「・次のバイト きょう ○:○○〜○:○○」の文言を表示する機能を削除して」): under
// the three, no 次のバイト with the next shift's day and hours, the shift today, going on, or days ahead. With no year's
// 目安, nothing under the three and no gap; with one, nothing either (「1年の目安まで あと ○ 円」 taken out at the user's
// call, 2026-12-15, homenowallleft). The shifts kept as they were;
// バイト's page's own 次のバイト kept. 320 wide and dark: no sideways scroll. Made-up amounts and hours. No errors; the
// real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed, P } = require("./lib");
const { toTile } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-13", TILE = '#homeTiles > .tile[data-tile="okane"]';
const T = (d, hm = "12:00") => Date.parse(`${d}T${hm}:00+09:00`);
const JOB = { id: "j1", name: "カフェ", wage: 1000, fare: 0, cutoff: 0, payday: 25, color: "blue" };
const SHIFTS = [["a", "2026-12-05"], ["b", "2026-12-13"], ["c", "2026-12-15"]]
  .map(([id, date]) => ({ id, jobId: "j1", date, start: "17:00", end: "22:00", createdAt: T("2026-12-01") }));
const data = (more = {}, shifts = SHIFTS) => ({ settings: [{ id: "jobs", items: [JOB], updatedAt: T("2026-12-01"), ...more }], shifts });
const pages = [];
async function device(b, hm, d, o = {}) {
  const p = await phone(b, at(hm, DAY), { deviceScaleFactor: 1, ...o });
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
    return { text: x.textContent, foot: [...x.querySelectorAll(".mo-foot li")].map((li) => li.textContent), footBox: !!x.querySelector(".mo-foot"),
      under: mc ? Math.round(r.bottom - mc.getBoundingClientRect().bottom - pb) : null, job: x.querySelector('[data-col="job"] .dt-val')?.textContent ?? null,
      side: document.documentElement.scrollWidth - innerWidth };
  }, TILE);
}
const said = (t) => /次のバイト|17:00〜22:00|〜22:00/.test(t.text);

(async () => {
  const b = await chromium.launch();

  // 1. 10:00, a shift today 17:00〜22:00: no 次のバイト, nothing under the three, no gap; バイト's amount there
  const p = await device(b, "10:00", data());
  let t = await okane(p);
  ok(!!t && !said(t) && J(t.foot) === J([]) && !t.footBox && Math.abs(t.under) <= 1 && t.job === "15,000円", "1. a shift today: no 「次のバイト きょう 17:00〜22:00」, nothing under the three, no gap", t);

  // 2. kept: the shifts as they were; バイト's page's own 次のバイト
  const kept = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "shifts") || "null"), P);
  ok(J(kept) === J(SHIFTS), "2a. the shifts kept as they were", kept);
  await toTile(p, "okane"); await p.click(`${TILE} [data-col="job"]`); await wait(p, 1200);
  const nx = await p.evaluate(() => { const e = document.getElementById("bt3Next"); return e && !e.hidden ? e.textContent : null; });
  ok(!!nx && nx.includes("次のバイト") && nx.includes("17:00〜22:00"), "2b. バイト's page: 次のバイト kept", nx);

  // 3. 18:00, the shift going on: no 次のバイト either
  const q = await device(b, "18:00", data());
  t = await okane(q);
  ok(!!t && !said(t) && J(t.foot) === J([]) && !t.footBox, "3. the shift going on: no 次のバイト, nothing under the three", t);

  // 4. the year's 目安, the next shift days ahead: nothing under the three (「1年の目安まで あと ○ 円」 taken out, 2026-12-15)
  const r = await device(b, "10:00", data({ wall: 1030000 }, SHIFTS.filter((x) => x.id !== "b")));
  t = await okane(r);
  ok(!!t && !said(t) && J(t.foot) === J([]) && !t.footBox, "4. 目安: nothing under the three, no 次のバイト 12/15", t);

  // 5. 320 wide, dark: no 次のバイト, no sideways scroll
  const s = await device(b, "10:00", data({ wall: 1030000 }), { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  t = await okane(s);
  ok(!!t && !said(t) && J(t.foot) === J([]) && t.side <= 0, "5. 320 dark: no 次のバイト, no sideways scroll", t);

  // 6. no errors; the real notification server never asked
  const errs = pages.flatMap((z) => z.errs), real = pages.flatMap((z) => z.real);
  ok(!errs.length && !real.length, "6. no errors; the real notification server never asked", { errs, real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0); })().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
