// カレンダー (the user's call, 2026-12-31: 「「仮の予定」をオンにしても他の日にも入れるボタンを表示するよう修正して」): in
// 予定を追加, ＋ ほかの日にも入れる stays there with 仮の予定 on (gone till then). Days picked: the plan on each of them, 仮 on
// all; 元に戻す takes them all back. 仮の予定 turned on and off after days were picked: those days kept. One that isn't 仮:
// none of its days 仮. A run of days: as long on each. 繰り返し set: no button, as before. The other plans as they were; dark,
// 320 wide, no sideways scroll; no errors; the real notification server never asked. (The plans here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const EVENTS = [{ id: "e1", title: "例の予定A", date: "2026-12-14", time: "10:00", endTime: "11:00", createdAt: 1, updatedAt: 1 }];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const wait = (p, ms) => p.waitForTimeout(ms);
const plans = (p, t) => p.evaluate(({ P, t }) => JSON.parse(localStorage.getItem(P + "events") || "[]").filter((e) => e.title === t).sort((a, c) => a.date.localeCompare(c.date)), { P, t });
const setVal = (p, id, v) => p.evaluate(({ id, v }) => { const t = document.getElementById(id); t.value = v; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); }, { id, v });
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 600);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 500); }
  }
};
const many = (p) => p.evaluate(() => {
  const m = document.getElementById("planMany"), b = document.getElementById("planManyBtn"), r = b.getBoundingClientRect(), s = document.getElementById("daySheet"), c = document.getElementById("planCount").getBoundingClientRect();
  const hit = r.width ? document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) : null;
  return { shown: !m.hidden && r.width > 0, words: document.getElementById("planManyWords").textContent, chips: document.querySelectorAll("#planManyChips .cal3-many-chip").length,
    open: b.getAttribute("aria-expanded") === "true", under: r.top >= c.bottom, press: !!hit && b.contains(hit), wide: document.documentElement.scrollWidth > innerWidth || s.scrollWidth > s.clientWidth };
});
const toFoot = async (p) => { await p.evaluate(() => { const s = document.getElementById("daySheet"); s.scrollTop = s.scrollHeight; }); await wait(p, 300); };
const pick = async (p, days) => { for (const d of days) { await p.click(`#planManyPick [data-day="${d}"]`); await wait(p, 150); } };
async function fresh(p, title, date) {
  await p.click("#calAdd"); await wait(p, 700);
  await p.fill("#planTitle", title); await setVal(p, "planDate", date); await wait(p, 200); await toFoot(p);
}
async function device(b, o = {}) {
  const p = await phone(b, at("13:10", "2026-12-10"), { deviceScaleFactor: 1, ...o });
  p.setDefaultTimeout(8000);
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS }, "calendar"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 仮の予定 on: the button there, under カウントダウン, able to be pressed
  await fresh(p, "例の仮A", "2026-12-15");
  await setVal(p, "planTime", "10:00"); await setVal(p, "planEndTime", "11:00");
  await p.click("#planTen"); await wait(p, 500); await toFoot(p);
  let m = await many(p);
  ok((await p.isChecked("#planTen")) && m.shown && m.under && m.press && m.words === "ほかの日にも入れる", "1. 仮の予定 on: ＋ ほかの日にも入れる there, under カウントダウン, in reach", m);
  if (!m.shown) { console.log(`FAIL ${fails}`); await b.close(); process.exit(1); }

  // 2. two days picked, 追加: 仮 on all three, the same times
  await p.click("#planManyBtn"); await wait(p, 700); await pick(p, ["2026-12-17", "2026-12-22"]);
  m = await many(p);
  ok(m.open && m.chips === 2 && m.words === "ほかの日にも入れる（2日）", "2. two days picked: said, a chip each", m);
  await p.click("#planSave"); await wait(p, 900);
  let made = await plans(p, "例の仮A");
  ok(same(made.map((e) => e.date), ["2026-12-15", "2026-12-17", "2026-12-22"]) && made.every((e) => e.ten === true && e.time === "10:00" && e.endTime === "11:00" && !e.repeat) && new Set(made.map((e) => e.id)).size === 3,
    "2a. 追加: on the three days, each 仮, 10:00–11:00", made);
  await closeSheet(p);
  const drawn = await p.evaluate(() => [...document.querySelectorAll(".cal-day")].filter((c) => c.querySelector(".bar.ten")).map((c) => Number(/(\d+)日/.exec(c.getAttribute("aria-label") || "")?.[1])));
  ok(same(drawn, [15, 17, 22]), "2b. in the month: dashed on 15, 17 and 22", drawn);

  // 3. days picked first, 仮の予定 on, off and on again: the days kept; 元に戻す takes all of them back
  await fresh(p, "例の仮B", "2026-12-16");
  await p.click("#planManyBtn"); await wait(p, 700); await pick(p, ["2026-12-18"]);
  const said = [];
  for (let i = 0; i < 3; i++) { await p.click("#planTen"); await wait(p, 250); const y = await many(p); said.push([await p.isChecked("#planTen"), y.shown, y.open, y.chips]); }
  ok(same(said, [[true, true, true, 1], [false, true, true, 1], [true, true, true, 1]]), "3. 仮の予定 on, off, on: the month open and the day picked kept", said);
  await p.click("#planSave"); await wait(p, 700);
  made = await plans(p, "例の仮B");
  ok(same(made.map((e) => [e.date, e.ten]), [["2026-12-16", true], ["2026-12-18", true]]), "3a. 追加: both 仮", made);
  await closeSheet(p);

  // 4. not 仮: none of its days 仮
  await fresh(p, "例の予定B", "2026-12-23");
  m = await many(p);
  ok(!(await p.isChecked("#planTen")) && m.shown && m.chips === 0 && !m.open, "4. 予定を追加 again: 仮の予定 off, nothing picked", m);
  await p.click("#planManyBtn"); await wait(p, 700); await pick(p, ["2026-12-24"]);
  await p.click("#planSave"); await wait(p, 900);
  made = await plans(p, "例の予定B");
  ok(same(made.map((e) => e.date), ["2026-12-23", "2026-12-24"]) && made.every((e) => !("ten" in e)), "4a. 追加: neither 仮", made);
  await closeSheet(p);

  // 5. a run of two days, 仮: as long on the other day
  await fresh(p, "例の仮C", "2026-12-25"); await setVal(p, "planEndDate", "2026-12-26"); await wait(p, 200);
  await p.click("#planTen"); await wait(p, 300);
  await p.click("#planManyBtn"); await wait(p, 700); await pick(p, ["2026-12-28"]);
  await p.click("#planSave"); await wait(p, 900);
  made = await plans(p, "例の仮C");
  ok(same(made.map((e) => [e.date, e.endDate, e.ten]), [["2026-12-25", "2026-12-26", true], ["2026-12-28", "2026-12-29", true]]), "5. two days long: as long on 12/28, both 仮", made);
  await closeSheet(p);

  // 6. 繰り返し set: no button, as before; しない: back
  await fresh(p, "例の仮D", "2026-12-21"); await p.click("#planTen"); await wait(p, 300);
  await setVal(p, "planRepeat", "weekly"); await wait(p, 400);
  const off = (await many(p)).shown;
  await setVal(p, "planRepeat", ""); await wait(p, 400);
  ok(!off && (await many(p)).shown, "6. 繰り返し 毎週: no button; しない: back", off);
  await closeSheet(p);
  ok(!(await plans(p, "例の仮D")).length && same((await plans(p, "例の予定A"))[0], EVENTS[0]), "6a. left without 追加: nothing made; 例の予定A as it was");
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 7. dark, 320 wide
  const q = await device(b, { colorScheme: "dark", viewport: { width: 320, height: 700 } });
  await fresh(q, "例の仮E", "2026-12-15"); await q.click("#planTen"); await wait(q, 400); await toFoot(q);
  m = await many(q);
  ok(m.shown && m.under && m.press && !m.wide, "7. dark, 320 wide, 仮の予定 on: the button there, in reach; no sideways scroll", m);
  ok(!q.errs.length && !q.real.length, "dark: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
