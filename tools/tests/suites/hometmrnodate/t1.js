// つみあげる (the user's call, 2026-12-21: 「明日の準備の「12月22日(火)」を削除して」): the evening tile あしたの準備 with no day
// under its name (no .sub, no 「12月22日（火）」), its 予定 row right under the name; its 予定 and ToDo rows as before. With
// nothing tomorrow, the same, 予定 なし. Its page (the tile's head) opens as before. 320 dark: the same, no sideways scroll.
// No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const shot = (p, name) => process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
const DAY = "2026-12-21", TMR = "2026-12-22", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const FULL = {
  events: [{ id: "e1", date: TMR, time: "10:00", endTime: "12:00", title: "例の予定A", createdAt: T0 }],
  todos: [{ id: "t1", text: "例のレポート", done: false, due: TMR, createdAt: T0 }],
};
const NONE = { events: [], todos: [] };
async function device(b, d, o = {}) {
  const p = await phone(b, at("20:30", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, d, "home"); await wait(p, 1000);
  return p;
}
// あしたの準備's tile: its name, any .sub, its rows, its whole text, the gap from its head to its rows; sideways scroll
const tile = (p) => p.evaluate(() => {
  const t = document.querySelector('#homeTiles .tile[data-tile="tomorrow"]'), txt = (x) => (x?.textContent || "").replace(/\s+/g, " ").trim();
  const h = t?.querySelector(".tile-head")?.getBoundingClientRect(), l = t?.querySelector(".rv-list")?.getBoundingClientRect();
  return { shown: !!t?.offsetHeight, name: txt(t?.querySelector(".tile-head .lbl")), subs: t ? t.querySelectorAll(".sub").length : -1,
    keys: t ? [...t.querySelectorAll(".rv-k")].map(txt) : [], rows: t ? [...t.querySelectorAll(".rv-list li")].map(txt) : [], text: txt(t),
    gap: h && l ? Math.round(l.top - h.bottom) : null, side: document.documentElement.scrollWidth - innerWidth };
});
const noDay = (s) => s.shown && s.name === "あしたの準備" && s.subs === 0 && !/\d{1,2}月\d{1,2}日/.test(s.text) && !s.text.includes("12月22日") && !/（[日月火水木金土]）/.test(s.text) && s.gap !== null && s.gap >= 0 && s.gap <= 16;
(async () => {
  const b = await chromium.launch();

  // 1. 20:30, a plan and a ToDo tomorrow: no day under the name; 予定 right under it; 予定 and ToDo as before
  const p = await device(b, FULL);
  let s = await tile(p);
  await shot(p, "hometmrnodate-1-phone");
  ok(noDay(s), "1. あしたの準備's tile: no 「12月22日（火）」 (no .sub), its rows right under the name", s);
  ok(s.keys[0] === "予定" && s.keys.includes("ToDo") && s.rows[0].includes("10:00") && s.rows[0].includes("例の予定A") && s.rows.some((r) => r.includes("例のレポート")) && s.side <= 0,
    "1. its 予定 (10:00 例の予定A) and ToDo (例のレポート) rows as before; no sideways scroll", s);

  // 2. its page: opens as before (あしたの準備, the plan there)
  await p.locator('#homeTiles .tile[data-tile="tomorrow"] .tile-head').click(); await wait(p, 900);
  const g = await p.evaluate(() => ({ open: !!document.getElementById("daySheet")?.open, title: document.getElementById("sheetTitle")?.textContent ?? null,
    plans: (document.querySelector("#calPanelBody #tpPlans")?.textContent || "").replace(/\s+/g, " ").trim(), side: document.documentElement.scrollWidth - innerWidth }));
  ok(g.open && g.title === "あしたの準備" && g.plans.includes("例の予定A") && g.side <= 0, "2. あしたの準備's page opens as before", g);

  // 3. nothing tomorrow: still no day; 予定 なし
  const q = await device(b, NONE);
  s = await tile(q);
  ok(noDay(s) && s.keys[0] === "予定" && s.rows[0].includes("なし") && !s.keys.includes("ToDo"), "3. nothing tomorrow: no day; 予定 なし", s);

  // 4. 320 dark: the same, no sideways scroll
  const r = await device(b, FULL, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  s = await tile(r);
  await shot(r, "hometmrnodate-2-320-dark");
  ok(noDay(s) && s.rows[0].includes("例の予定A") && s.side <= 0, "4. 320 dark: no day, rows as before, no sideways scroll", s);

  // 5. no errors; the real notification server never asked
  const all = [p, q, r];
  ok(all.every((x) => !x.errs.length && !x.real.length), "5. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
