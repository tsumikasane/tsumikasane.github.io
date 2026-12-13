// カレンダー (the user's call, 2026-12-13: 「「…と重なっています」時間被りがある時に表示されるこの機能を削除して」): in 予定を追加
// and 予定の編集, a time running into another plan says nothing any more: no 「○:○○〜○:○○の「○」と重なっています」 under 開始
// and 終了, its line kept hidden and empty (tools/REMOVED.md). 追加 and 保存 as before, at the times put in; the other plans as
// they were; dark, 320 wide, no sideways scroll; no errors; the real notification server never asked. (The plans here are made
// up; labels 遊び and ゼミ only)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-10";
const LABELS = [{ id: "l1", name: "遊び", color: "orange", createdAt: 1 }, { id: "l2", name: "ゼミ", color: "blue", createdAt: 2 }];
const EVENTS = [
  { id: "e1", title: "例の予定A", date: "2026-12-16", time: "13:00", endTime: "14:00", labelId: "l1", createdAt: 1 },
  { id: "e2", title: "例の予定B", date: "2026-12-16", time: "15:00", endTime: "16:00", labelId: "l2", createdAt: 2 },
];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const setVal = (p, id, v) => p.evaluate(({ id, v }) => { const t = document.getElementById(id); t.value = v; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); }, { id, v });
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
// the form's clash line and anything said of a clash in the sheet
const clash = (p, f) => p.evaluate((f) => {
  const c = document.getElementById(f + "Clash"), sheet = document.getElementById("daySheet");
  return { there: !!c, shown: !!c && c.getClientRects().length > 0, text: c ? c.textContent : null, said: /と重なっています|重なり/.test(sheet.innerText),
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
}, f);
const none = (c) => c.there && !c.shown && c.text === "" && !c.said;
async function device(b, o = {}) {
  const p = await phone(b, at("13:10", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, labels: LABELS, settings: [{ id: "calendar", updatedAt: T0 }] }, "calendar"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  let c;

  // 1. 予定を追加 at 13:30〜14:30 on 12/16, into 例の予定A: nothing said
  await p.click("#calAdd"); await wait(p, 800);
  await p.fill("#planTitle", "例の予定C"); await setVal(p, "planDate", "2026-12-16"); await setVal(p, "planTime", "13:30"); await setVal(p, "planEndTime", "14:30"); await wait(p, 400);
  c = await clash(p, "plan");
  ok(none(c), "1. 予定を追加 into 例の予定A: no 「…と重なっています」, its line hidden and empty", c);
  // 1a. stretched over both plans (13:00〜16:00): still nothing
  await setVal(p, "planTime", "13:00"); await setVal(p, "planEndTime", "16:00"); await wait(p, 400);
  c = await clash(p, "plan");
  ok(none(c), "1a. over 例の予定A and 例の予定B: still nothing", c);
  // 2. 追加: made at the times put in
  await setVal(p, "planTime", "13:30"); await setVal(p, "planEndTime", "14:30"); await wait(p, 300);
  await p.click("#planSave"); await wait(p, 1000);
  const made = (await ls(p, "events")).filter((e) => e.title === "例の予定C");
  ok(made.length === 1 && made[0].date === "2026-12-16" && made[0].time === "13:30" && made[0].endTime === "14:30", "2. 追加 as before: 例の予定C at 13:30〜14:30", made);
  await closeSheet(p);

  // 3. 予定の編集: 例の予定B moved to 13:15, into 例の予定A and 例の予定C: nothing said; 保存 as before
  await p.click('#calGrid .cal-day[aria-label^="12月16日"]'); await wait(p, 800);
  await p.locator("#calDayList .row-btn", { hasText: "例の予定B" }).first().click(); await wait(p, 800);
  c = await clash(p, "ed");
  ok(none(c), "3. 例の予定B opened: nothing said", c);
  await setVal(p, "edTime", "13:15"); await wait(p, 400);
  c = await clash(p, "ed");
  ok(none(c), "3a. moved to 13:15 (into 例の予定A and 例の予定C): no 「…と重なっています」, its line hidden and empty", c);
  await p.click("#sheetSave"); await wait(p, 900);
  const evs = await ls(p, "events"), e2 = evs.find((e) => e.id === "e2");
  ok(e2 && e2.time === "13:15" && e2.date === "2026-12-16" && e2.title === "例の予定B" && e2.labelId === "l2", "3b. 保存 as before: 例の予定B at 13:15", e2);
  await closeSheet(p);

  // 4. the other plans as they were; no errors, the real notification server never asked
  ok(same(evs.find((e) => e.id === "e1"), EVENTS[0]) && evs.length === 3, "4. 例の予定A as it was; 3 plans", evs);
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 5. dark, 320 wide: 予定を追加 into 例の予定A, nothing said; no sideways scroll
  const q = await device(b, { colorScheme: "dark", viewport: { width: 320, height: 700 } });
  await q.click("#calAdd"); await wait(q, 800);
  await q.fill("#planTitle", "例の予定D"); await setVal(q, "planDate", "2026-12-16"); await setVal(q, "planTime", "13:30"); await setVal(q, "planEndTime", "14:30"); await wait(q, 400);
  c = await clash(q, "plan");
  const dark = await q.evaluate(() => getComputedStyle(document.getElementById("daySheet")).backgroundColor);
  ok(none(c) && !c.wide && dark !== "rgb(255, 255, 255)", "5. dark, 320 wide: nothing said; no sideways scroll", { c, dark });
  await closeSheet(q);
  ok(!q.errs.length && !q.real.length, "dark: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
