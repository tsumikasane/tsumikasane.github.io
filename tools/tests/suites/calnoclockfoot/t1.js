// カレンダー (the user's call, 2026-12-13: 「「前の日の夜や当日の朝など、決めた時刻に届きます。予定の時刻を変えても、この時刻の
// ままです（3つまで)。」の文言を削除して」): on a plan's 通知 page, under 時刻で決める, those words are gone (tools/REMOVED.md); the
// heading, the day, the time and 追加 as they were, the card the last thing there. Adding as before: up to 3, the 4th said no to
// as before; saved with the plan. 予定の編集's 通知 the same. Dark, 320 wide, no sideways scroll; no errors; the real
// notification server never asked. (The plans here are made up; labels 遊び and ゼミ only)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-10";
const LABELS = [{ id: "l1", name: "遊び", color: "orange", createdAt: 1 }, { id: "l2", name: "ゼミ", color: "blue", createdAt: 2 }];
const EVENTS = [
  { id: "e1", title: "例の予定A", date: "2026-12-16", time: "13:00", endTime: "14:00", labelId: "l1", clock: [{ k: 1, at: "21:00" }], createdAt: 1 },
];
const GONE = /決めた時刻に届きます|この時刻のままです|3つまで\）/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const setVal = (p, id, v) => p.evaluate(({ id, v }) => { const t = document.getElementById(id); t.value = v; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); }, { id, v });
const closeSheet = async (p) => {
  for (let i = 0; i < 5 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
// the 時刻で決める part of the 通知 page as it shows
const look = (p) => p.evaluate((src) => {
  const GONE = new RegExp(src), box = document.getElementById("cal15ClockBox"), sheet = document.getElementById("daySheet");
  const shown = (x) => !!x && x.getClientRects().length > 0;
  const kids = box ? [...box.children].filter(shown).map((k) => k.id || k.className) : null;
  return { shown: shown(box), kids, gone: (sheet.innerText.match(GONE) || [null])[0], foot: !!box?.querySelector(".group-foot"),
    head: document.getElementById("cal15ClockHead")?.textContent || null, row: ["cal15ClockDay", "cal15ClockAt", "cal15ClockAdd"].every((id) => shown(document.getElementById(id))),
    list: [...(box?.querySelectorAll(".cal15-clock-list .text") || [])].map((x) => x.textContent),
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
}, GONE.source);
const fine = (x) => x.shown && !x.gone && !x.foot && x.head === "時刻で決める" && x.row && JSON.stringify(x.kids) === '["cal15ClockHead","card pad cal15-clock-card"]';
async function device(b, o = {}) {
  const p = await phone(b, at("13:10", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, labels: LABELS, settings: [{ id: "calendar", updatedAt: T0 }] }, "calendar"); await wait(p, 900);
  return p;
}
const addClock = async (p, k, t) => { await p.selectOption("#cal15ClockDay", String(k)); await p.fill("#cal15ClockAt", t); await p.click("#cal15ClockAdd"); await wait(p, 300); };
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  let x;

  // 1. 予定を追加 → 通知: 時刻で決める without its words under it
  await p.click("#calAdd"); await wait(p, 800);
  await p.fill("#planTitle", "例の予定B"); await setVal(p, "planDate", "2026-12-17"); await setVal(p, "planTime", "10:00"); await setVal(p, "planEndTime", "11:00"); await wait(p, 300);
  await p.click("#planAlarmBtn"); await wait(p, 600);
  x = await look(p);
  ok(fine(x) && !x.list.length, "1. 予定を追加's 通知: 時刻で決める, the day, the time and 追加; no words under it", x);
  // 2. three added as before; the 4th said no to as before; still no words
  await addClock(p, 1, "21:00"); await addClock(p, 0, "07:00"); await addClock(p, 2, "20:00");
  x = await look(p);
  ok(fine(x) && x.list.length === 3, "2. three added; no words under them", x);
  await addClock(p, 0, "08:00");
  const said = await p.evaluate(() => document.getElementById("sheetStatus").textContent);
  x = await look(p);
  ok(said.includes("3つまで") && x.list.length === 3 && fine(x), "2a. a 4th: said no to as before (only the flash says 3つまで)", { said, x });
  // 3. back and 追加: saved with its 3
  await p.click("#sheetCancel"); await wait(p, 500);
  await p.click("#planSave"); await wait(p, 1000);
  const made = (await ls(p, "events")).find((e) => e.title === "例の予定B");
  ok(made && Array.isArray(made.clock) && made.clock.length === 3 && made.time === "10:00", "3. 追加: saved with its 3 times", made);
  await closeSheet(p);

  // 4. 予定の編集 → 通知: the same; its time there
  await p.click('#calGrid .cal-day[aria-label^="12月16日"]'); await wait(p, 800);
  await p.locator("#calDayList .row-btn", { hasText: "例の予定A" }).first().click(); await wait(p, 800);
  await p.click("#edAlarmBtn"); await wait(p, 600);
  x = await look(p);
  ok(fine(x) && JSON.stringify(x.list) === '["前の日 21:00"]', "4. 予定の編集's 通知: its time listed; no words under it", x);
  await closeSheet(p);
  const e1 = (await ls(p, "events")).find((e) => e.id === "e1");
  ok(JSON.stringify(e1) === JSON.stringify(EVENTS[0]), "4a. 例の予定A as it was", e1);
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 5. dark, 320 wide: the same; no sideways scroll
  const q = await device(b, { colorScheme: "dark", viewport: { width: 320, height: 700 } });
  await q.click("#calAdd"); await wait(q, 800);
  await q.fill("#planTitle", "例の予定C"); await setVal(q, "planTime", "10:00"); await setVal(q, "planEndTime", "11:00"); await wait(q, 300);
  await q.click("#planAlarmBtn"); await wait(q, 600);
  x = await look(q);
  const dark = await q.evaluate(() => getComputedStyle(document.getElementById("daySheet")).backgroundColor);
  ok(fine(x) && !x.wide && dark !== "rgb(255, 255, 255)", "5. dark, 320 wide: no words; no sideways scroll", { x, dark });
  await closeSheet(q);
  ok(!q.errs.length && !q.real.length, "dark: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
