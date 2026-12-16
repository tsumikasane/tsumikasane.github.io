// カレンダー (the user's call, 2026-12-16: 「34をやって」, the pending 修正案 34, tools/REMOVED.md): 新しい予定の長さ in the
// gear (how long a new plan is at first, 30分〜3時間) taken out. A new plan is an hour long at first, though a length was
// set before (len17, kept in the settings, unused): from ＋ and from an empty hour pressed in 週, and saved so. Kept: 新しい
// 予定と表示 with 月のマスに時刻 and 週・日に時限の帯, switched on and kept as before; the other plans as they were; dark, 320
// wide, no sideways scroll; no errors; the real notification server never asked. (The labels and plans here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-16";
const LABELS = [{ id: "l1", name: "遊び", color: "orange", createdAt: 1 }, { id: "l2", name: "ゼミ", color: "blue", createdAt: 2 }];
const EVENTS = [
  { id: "e1", title: "例の予定A", date: today, time: "09:00", endTime: "10:00", labelId: "l2", createdAt: 1 },
  { id: "e2", title: "例の予定B", date: "2026-12-17", time: "18:00", endTime: "20:00", labelId: "l1", createdAt: 2 },
];
const CAL = { id: "calendar", len17: 90, updatedAt: T0 };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const cal = async (p) => (await ls(p, "settings")).find((x) => x.id === "calendar") || {};
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
const gearView = (p) => p.evaluate(() => {
  const s = document.getElementById("daySheet"), f = document.getElementById("cal17Form");
  return { text: s.innerText, len: !!document.getElementById("cal17Len"), bar: !!document.getElementById("cal17BarTime"), bands: !!document.getElementById("cal17Bands"),
    head: [...s.querySelectorAll("h3.group-head")].some((h) => h.textContent === "新しい予定と表示" && h.nextElementSibling === f),
    rows: f ? [...f.querySelectorAll(".flabel")].map((x) => x.textContent) : [],
    wide: Math.max(document.documentElement.scrollWidth - innerWidth, s.scrollWidth - s.clientWidth) };
});
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, labels: LABELS, settings: [CAL] }, "calendar"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  let p = await device(b);
  // 1–3. the gear
  await p.click("#calSettings"); await wait(p, 900);
  let g = await gearView(p);
  ok(!g.len && !/新しい予定の長さ/.test(g.text), "1. no 新しい予定の長さ in the gear (taken out)", { len: g.len });
  ok(g.head && g.bar && g.bands && JSON.stringify(g.rows) === '["月のマスに時刻","週・日に時限の帯"]', "2. 新しい予定と表示 kept, with 月のマスに時刻 and 週・日に時限の帯", g.rows);
  await p.check("#cal17BarTime"); await wait(p, 500);
  let c = await cal(p);
  ok(c.barTime17 === true && c.len17 === 90, "3. 月のマスに時刻 switched on and kept; the length set before kept, unused", c);
  await closeSheet(p);

  // 4–5. ＋: a new plan of an hour (not 1時間30分), saved so
  await p.click("#calAdd"); await wait(p, 800);
  const t = [await p.inputValue("#planTime"), await p.inputValue("#planEndTime")];
  ok(t[0] === "11:00" && t[1] === "12:00", "4. ＋: a new plan from 11:00 to 12:00, an hour", t);
  await p.fill("#planTitle", "例の予定C"); await p.click("#planSave"); await wait(p, 900);
  const n = (await ls(p, "events")).find((e) => e.title === "例の予定C");
  ok(n && n.date === today && n.time === "11:00" && n.endTime === "12:00", "5. saved, 11:00〜12:00", n);
  await closeSheet(p);

  // 6. 週: an empty hour pressed on 12/17, 14:00: a new plan to 15:00
  await p.click('#calViews [data-view="week"]'); await wait(p, 900);
  const hit = await p.evaluate(() => {
    const col = document.querySelector('#tgBody .tg-col[data-day="2026-12-17"]');
    if (!col) return false;
    col.scrollIntoView({ block: "center" });
    const r = col.getBoundingClientRect(), y = r.top + (r.height * 14.5) / 24;
    col.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: r.left + r.width / 2, clientY: y }));
    return true;
  });
  await wait(p, 900);
  const w = hit && [await p.inputValue("#planDate"), await p.inputValue("#planTime"), await p.inputValue("#planEndTime")];
  ok(hit && JSON.stringify(w) === '["2026-12-17","14:00","15:00"]', "6. 週, an empty hour pressed: a new plan on 12/17 from 14:00 to 15:00, an hour", w);
  await closeSheet(p);

  // 7. the other plans as they were; no errors
  const evs = await ls(p, "events");
  const keep = (e) => JSON.stringify([e.id, e.title, e.date, e.time, e.endTime, e.labelId || ""]);
  ok(EVENTS.every((e) => keep(evs.find((x) => x.id === e.id) || {}) === keep(e)) && evs.length === 3, "7. the other plans as they were", evs.map(keep));
  ok(!p.errs.length && !p.real.length, "8. no page errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 9. dark, 320 wide: the gear without it; no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  await q.click("#calSettings"); await wait(q, 900);
  await q.locator("#cal17Form").scrollIntoViewIfNeeded();
  g = await gearView(q);
  ok(!g.len && !/新しい予定の長さ/.test(g.text) && g.bar && g.bands && g.wide <= 0, "9. dark, 320 wide: 新しい予定と表示 without the length; no sideways scroll", { len: g.len, wide: g.wide });
  await closeSheet(q);
  ok(!q.errs.length && !q.real.length, "9a. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await q.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
