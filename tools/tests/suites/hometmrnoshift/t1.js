// つみあげる (the user's call, 2026-12-15: 「8と9やって」, 9: the evening tile あしたの準備's 「バイト ○:○○〜○:○○」 row taken
// out, the feature with it): tomorrow's shifts (one, or two) not on the tile, no バイト row and no shift times; its 予定 and
// ToDo rows as before. The shifts kept. あしたの準備's page (the tile's head) still has バイト 17:00〜22:00 in あしたのようす.
// 320 dark: the same, no sideways scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-15", TMR = "2026-12-16", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const JOBS = [{ id: "j1", name: "カフェ", wage: 1000, fare: 0, cutoff: 0, payday: 25 }];
const ONE = [{ id: "h1", date: TMR, start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T0 }];
const TWO = [{ id: "h1", date: TMR, start: "09:00", end: "12:00", rest: 0, jobId: "j1", createdAt: T0 }, { id: "h2", date: TMR, start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T0 }];
const data = (shifts) => ({
  events: [{ id: "e1", date: TMR, time: "10:00", endTime: "12:00", title: "例の予定A", createdAt: T0 }],
  todos: [{ id: "t1", text: "例のレポート", done: false, due: TMR, createdAt: T0 }],
  shifts, settings: [{ id: "jobs", items: JOBS, updatedAt: T0 }],
});
async function device(b, d, o = {}) {
  const p = await phone(b, at("20:30", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, d, "home"); await wait(p, 1000);
  return p;
}
// あしたの準備's tile: its rows' names and words, its whole text; the shifts kept; sideways scroll
const tile = (p) => p.evaluate((P) => {
  const t = document.querySelector('.tile[data-tile="tomorrow"]'), txt = (x) => (x?.textContent || "").replace(/\s+/g, " ").trim();
  return { shown: !!t?.offsetHeight, keys: t ? [...t.querySelectorAll(".rv-k")].map(txt) : [], rows: t ? [...t.querySelectorAll(".rv-list li")].map(txt) : [], text: txt(t),
    shifts: (JSON.parse(localStorage.getItem(P + "shifts") || "[]")).map((x) => x.id), side: document.documentElement.scrollWidth - innerWidth };
}, P);
const noShift = (s) => s.shown && !s.keys.includes("バイト") && !s.text.includes("バイト") && !/\d{1,2}:\d{2}〜\d{1,2}:\d{2}/.test(s.text);
const asBefore = (s) => s.keys[0] === "予定" && s.keys.includes("ToDo") && s.rows[0].includes("10:00") && s.rows[0].includes("例の予定A") && s.rows.some((r) => r.includes("例のレポート"));
// あしたの準備's page (the tile's head pressed): あしたのようす's words; sideways scroll
async function page(p) {
  await p.locator('.tile[data-tile="tomorrow"] .tile-head').click(); await wait(p, 900);
  return p.evaluate(() => ({ open: !!document.getElementById("daySheet")?.open, title: document.getElementById("sheetTitle")?.textContent ?? null,
    about: (document.querySelector("#calPanelBody .tp-about")?.textContent || "").replace(/\s+/g, " ").trim(), side: document.documentElement.scrollWidth - innerWidth }));
}
(async () => {
  const b = await chromium.launch();

  // 1. 20:30, a shift tomorrow 17:00〜22:00: the tile with no バイト row, no shift times; 予定 and ToDo as before; the shift kept
  const p = await device(b, data(ONE));
  let s = await tile(p);
  ok(noShift(s), "1. あしたの準備's tile: no バイト row, no 17:00〜22:00", s);
  ok(asBefore(s), "1. its 予定 (10:00 例の予定A) and ToDo (例のレポート) rows as before", s);
  ok(J(s.shifts) === J(["h1"]) && s.side <= 0, "1. the shift kept; no sideways scroll", s);

  // 2. あしたの準備's page: バイト 17:00〜22:00 still in あしたのようす
  const g = await page(p);
  ok(g.open && g.title === "あしたの準備" && g.about.includes("バイト") && g.about.includes("17:00〜22:00") && g.side <= 0, "2. あしたの準備's page: バイト 17:00〜22:00 kept in あしたのようす", g);

  // 3. two shifts tomorrow: still none on the tile; both kept
  const q = await device(b, data(TWO));
  s = await tile(q);
  ok(noShift(s) && asBefore(s), "3. two shifts tomorrow: no バイト row, no shift times; 予定 and ToDo as before", s);
  ok(J(s.shifts) === J(["h1", "h2"]), "3. both shifts kept", s.shifts);

  // 4. 320 dark: the same, no sideways scroll
  const r = await device(b, data(ONE), { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  s = await tile(r);
  ok(noShift(s) && asBefore(s) && s.side <= 0, "4. 320 dark: no バイト row, no sideways scroll", s);

  // 5. no errors; the real notification server never asked
  const all = [p, q, r];
  ok(all.every((x) => !x.errs.length && !x.real.length), "5. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
