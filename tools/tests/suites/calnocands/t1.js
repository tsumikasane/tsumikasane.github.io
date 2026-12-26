// カレンダー (the user's call, 2026-12-26: 「「上の日時が1つめの候補です。ほかの候補の日も、決まるまでカレンダーに点線で出ます。…」
// 機能を削除して」, tools/REMOVED.md): 仮の予定's 候補の日 taken out. 仮の予定 on, in 予定を追加 and 予定の編集: no 「上の日時が
// 1つめの候補です。…」, no day or times to put in, no 候補の日を追加; the switch stays, カウントダウン right under it, as far
// apart. 追加 and 保存 with it on: a 仮 plan, dashed on its own day only, with no other day in it. One with other days put in
// before: dashed on its own day only, 「仮」 in the day's list (「仮・候補 ○日」 till then), no 仮の予定：候補から決める, この日に
// 決める nor 候補日を文字で送る in it, 文字で送る with no ほかの候補; changed and saved, its other days kept in it as they were;
// 仮の予定 off and saved: decided, no longer dashed. The other plans as they were; dark, 320 wide, no sideways scroll; no
// errors; the real notification server never asked. (The plans here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-16";
const EVENTS = [
  { id: "e1", title: "例の予定A", date: "2026-12-18", time: "13:00", endTime: "14:00", ten: true, cands: [{ date: "2026-12-21", time: "10:00", endTime: "11:00" }, { date: "2026-12-22" }], createdAt: 1 },
  { id: "e2", title: "例の予定B", date: "2026-12-24", time: "15:00", endTime: "16:00", createdAt: 2 },
  { id: "e3", title: "例の予定C", date: "2026-12-25", createdAt: 3 },
];
const GONE = /候補|点線|この日に決める/;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const ev = async (p, id) => (await ls(p, "events")).find((e) => e.id === id);
const setVal = (p, id, v) => p.evaluate(({ id, v }) => { const t = document.getElementById(id); t.value = v; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); }, { id, v });
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
const openDay = async (p, md) => { await p.click(`#calGrid .cal-day[aria-label^="${md}"]`); await wait(p, 800); };
const openPlan = async (p, md, title) => { await openDay(p, md); await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await wait(p, 800); };
// the days a plan is dashed on in the month, by their numbers
const dashed = (p) => p.evaluate(() => [...document.querySelectorAll("#calGrid .cal-day")].filter((c) => c.querySelector(".bar.ten")).map((c) => c.getAttribute("aria-label").split("（")[0]));
// a form with 仮の予定 as it shows: its words, the day and time fields to be seen in it, 仮の予定's and カウントダウン's rows and
// the room between them, what is gone, a sideways scroll
const look = (p, f, form) => p.evaluate(({ f, form }) => {
  const box = document.getElementById(form), shown = (x) => !!x && x.getClientRects().length > 0, s = document.getElementById("daySheet");
  const rect = (id) => document.getElementById(id).closest(".ffield").getBoundingClientRect();
  const row = (id) => { const a = rect(id), l = document.querySelector(`label[for="${id}"]`).getBoundingClientRect(); return { top: Math.min(a.top, l.top), bottom: Math.max(a.bottom, l.bottom) }; };
  const ten = row(f + "Ten"), count = row(f + "Count");
  return { on: document.getElementById(f + "Ten").checked, text: s.innerText, fields: [...box.querySelectorAll('input[type="date"], input[type="time"]')].filter(shown).map((x) => x.id || x.className),
    under: Math.round(count.top - ten.bottom),
    gone: document.querySelectorAll(`#${f}Cands, #${f}CandList, .cal-cands, .cand-lead, .cand-list, .cal-decide, .cal18-cand-share, [data-k^="decide-"], [data-k="cand-share"]`).length,
    wide: document.documentElement.scrollWidth > innerWidth || s.scrollWidth > s.clientWidth };
}, { f, form });
// (room: the one between them with 仮の予定 off)
const clean = (x, room) => x.on && !GONE.test(x.text) && !x.fields.length && x.gone === 0 && x.under > 0 && x.under === room && !x.wide;
const brief = (x) => ({ ...x, text: (x.text.match(/.{0,12}(候補|点線|この日に決める).{0,12}/) || [""])[0] });
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS }, "calendar"); await wait(p, 900);
  return p;
}
async function run(b, name, o) {
  const p = await device(b, o), is = (c, m, x) => ok(c, `${name} ${m}`, x);

  // 1–2. 予定を追加: 仮の予定 on
  await p.click("#calAdd"); await wait(p, 800);
  await p.fill("#planTitle", "例の予定D"); await setVal(p, "planDate", "2026-12-28"); await setVal(p, "planTime", "10:00"); await setVal(p, "planEndTime", "11:00"); await wait(p, 300);
  const room = (await look(p, "plan", "planForm")).under;
  await p.click("#planTen"); await wait(p, 700);
  let x = await look(p, "plan", "planForm");
  is(clean(x, room), "1. 予定を追加, 仮の予定 on: no 候補の日, カウントダウン right under it, as far apart as with it off; no sideways scroll", { ...brief(x), room });
  if (process.env.SHOTS) { await p.locator("#planCount").scrollIntoViewIfNeeded(); await wait(p, 300); await p.screenshot({ path: `${process.env.SHOTS}/add-${name}.png` }); }
  await p.click("#planSave"); await wait(p, 1000);
  const made = (await ls(p, "events")).filter((e) => e.title === "例の予定D");
  is(made.length === 1 && made[0].ten === true && !("cands" in made[0]) && made[0].date === "2026-12-28" && made[0].time === "10:00", "2. 追加: a 仮 plan with no other day in it", made);
  await closeSheet(p);

  // 3–4. dashed on their own days only; the one with other days put in before: 「仮」 in its day's list, nothing on the others
  const ds = await dashed(p);
  is(same(ds, ["12月18日", "12月28日"]), "3. dashed on their own days only (12/21 and 12/22, 例の予定A's other days: nothing)", ds);
  await openDay(p, "12月21日");
  let t = await p.evaluate(() => document.getElementById("calDayList").innerText);
  is(!t.includes("例の予定A"), "4. 12/21's list: no 例の予定A", t);
  await closeSheet(p);
  await openDay(p, "12月18日");
  t = await p.evaluate(() => [...document.querySelectorAll("#calDayList li[data-ev] .sub")].map((s) => s.textContent.trim()));
  is(same(t, ["仮"]), "4a. 12/18's list: 「仮」 under it (「仮・候補 3日」 till then)", t);

  // 5. 文字で送る, from the long press: no ほかの候補
  await p.evaluate(() => { window.__shared = []; navigator.share = (d) => { window.__shared.push(d); return Promise.resolve(); }; });
  await p.locator("#calDayList li[data-ev]", { hasText: "例の予定A" }).first().dispatchEvent("contextmenu"); await wait(p, 400);
  await p.click('#cal16Menu [data-k="m-share"]'); await wait(p, 500);
  t = await p.evaluate(() => window.__shared[0]?.text || "");
  is(t === "例の予定A\n12月18日（金） 13:00〜14:00\n（仮）", "5. 文字で送る: （仮） with no ほかの候補", t);
  await wait(p, 600); await closeSheet(p);

  // 6–7. opened: nothing to pick from; a change saved: its other days kept in it
  await openPlan(p, "12月18日", "例の予定A");
  x = await look(p, "ed", "evEdit");
  is(clean(x, room), "6. 例の予定A opened: 仮の予定 on; no 候補の日, no 候補から決める, no 候補日を文字で送る", brief(x));
  if (process.env.SHOTS) { await p.locator("#edDelete").scrollIntoViewIfNeeded(); await wait(p, 300); await p.screenshot({ path: `${process.env.SHOTS}/edit-${name}.png` }); }
  await p.fill("#edTitle", "例の予定A2"); await p.click("#sheetSave"); await wait(p, 900);
  let e = await ev(p, "e1");
  is(e.title === "例の予定A2" && e.ten === true && same(e.cands, EVENTS[0].cands) && e.date === "2026-12-18" && e.time === "13:00", "7. its name changed and saved: 仮 still, its other days kept in it as they were", e);
  await closeSheet(p);

  // 8. 仮の予定 off, 保存: decided
  await openPlan(p, "12月18日", "例の予定A2");
  await p.click("#edTen"); await wait(p, 300); await p.click("#sheetSave"); await wait(p, 900);
  e = await ev(p, "e1");
  await closeSheet(p);
  is(!e.ten && !e.cands && e.date === "2026-12-18" && e.time === "13:00" && e.endTime === "14:00" && same(await dashed(p), ["12月28日"]), "8. 仮の予定 off, 保存: decided on its day, dashed no longer", { e, d: await dashed(p) });

  // 9. 予定の編集: 仮の予定 put on
  await openPlan(p, "12月24日", "例の予定B");
  await p.click("#edTen"); await wait(p, 700);
  x = await look(p, "ed", "evEdit");
  is(clean(x, room), "9. 予定の編集, 仮の予定 put on: no 候補の日, カウントダウン right under it", brief(x));
  await p.click("#sheetSave"); await wait(p, 900);
  e = await ev(p, "e2");
  await closeSheet(p);
  is(e.ten === true && !("cands" in e) && same(await dashed(p), ["12月24日", "12月28日"]), "9a. 保存: 仮, dashed on 12/24 only", e);

  is(same(await ev(p, "e3"), EVENTS[2]), "10. 例の予定C as it was", await ev(p, "e3"));
  is(!p.errs.length && !p.real.length, "11. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
}
(async () => {
  const b = await chromium.launch();
  const big = process.env.SHOTS ? { deviceScaleFactor: 2 } : {};
  await run(b, "393", big);
  await run(b, "320-dark", { ...big, colorScheme: "dark", viewport: { width: 320, height: 700 } });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
