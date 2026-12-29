// 始める日 (the user's call, 2026-12-28), what goes by it out of sight: no お知らせ of a kind on the days before it (毎日の記録・
// ルーティーン's five・寝る時刻・運動・サイズと体型写真) and all of them from the day on, the notification server told when it is set or
// changed; 毎日の記録's missing kinds; ダイエット's day done without the parts still to begin; ルーティーン's run of days not broken
// by the days it waited; 睡眠 on ダイエット's tile (its own till 2026-12-29). None set: all as before. (The values here are made up; on the hooked copy at 8983)
process.env.URL0 = process.env.URL0 || "http://localhost:8983/";
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "ok   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x).slice(0, 900) : "")); if (!c) fails++; };
const J = JSON.stringify, DAY = "2026-12-28", ON = "2027-01-01", T = (d, hm = "08:00") => Date.parse(`${d}T${hm}:00+09:00`);
const span = (k, on = ON, from = DAY) => ({ id: "recStart:" + k, spans: [{ from, on }], updatedAt: T(from) });
const REM = [{ id: "recRemind", on: true, kinds: ["journal", "meal"], times: ["21:00"], updatedAt: 1 }, { id: "rtRemind", on: true, at: "20:00", updatedAt: 1 }, { id: "rtWeekSum", on: true, at: "19:00", updatedAt: 1 }, { id: "rtStreakGuard", on: true, at: "21:30", updatedAt: 1 },
  { id: "bd3Bed", on: true, at: "23:00", updatedAt: 1 }, { id: "woRemind", on: true, at: "18:00", days: [0, 1, 2, 3, 4, 5, 6], updatedAt: 1 }, { id: "sizeRemind", on: true, day: 28, at: "12:00", updatedAt: 1 }];
const RT = [{ id: "r1", name: "例の習慣", order: 0, createdAt: T("2026-12-01"), by: "07:30", byOn: true }];
const done = (...l) => l.map((d) => ({ id: d, date: d, done: ["r1"], at: { r1: T(d) } }));
const RAN = done("2026-12-25", "2026-12-26", "2026-12-27");
const jst = (t) => new Date(t + 9 * 3600e3).toISOString().slice(0, 10);
async function open(b, data, day = DAY) {
  const p = await phone(b, at("10:00", day), { deviceScaleFactor: 1 }); p.real = 0;
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real++; r.abort(); });
  await seed(p, data, "home");
  return p;
}
// each kind of お知らせ: the days it comes on
const daysOf = async (p) => { const o = {}; for (const [t, title, , tag] of await p.evaluate(() => window.__rs.alarms())) (o[tag.split(":")[0] || title] ||= []).push(jst(t)); return o; };
(async () => {
  const b = await chromium.launch();
  const plain = await open(b, { settings: REM, routines: RT, routineDays: RAN });
  const was = await daysOf(plain), sig0 = await plain.evaluate(() => window.__rs.sig());
  const first = Object.fromEntries(Object.entries(was).map(([k, l]) => [k, l[0]]));
  ok(Object.values(was).flat().filter((d) => d < ON).length >= 15 && Object.keys(was).length >= 6, "1. none set: every one of them comes before 1月1日 too", first);
  ok((await plain.evaluate(() => window.__rs.miss("2026-12-29"))).length === 2, "1. none set: both kinds missing on a day without");

  // each told to wait: none of its own before the day, all from it
  const all = await open(b, { settings: [...REM, ...["journal", "meal", "workout", "routine", "sleep", "weight"].map((k) => span(k))], routines: RT, routineDays: RAN });
  const now = await daysOf(all);
  const early = Object.entries(now).map(([k, l]) => [k, l.filter((d) => d < ON)]).filter(([, l]) => l.length);
  ok(!early.length, "2. all of them to begin on 1月1日: none before it", early);
  for (const [k, l] of Object.entries(was)) {
    const from = l.filter((d) => d >= ON), got = now[k] || [];
    ok(from.every((d) => got.includes(d)) || (/remind/.test(k) && from.every((d) => (now["tsumi-remind"] || []).concat(now["rec-remind"] || []).includes(d))), `2. ${k}: from the day on as before`, { from: from.slice(0, 5), got: got.slice(0, 5) });
  }
  const sig1 = await all.evaluate(() => window.__rs.sig());
  await all.evaluate(() => window.__rs.put("journal", "2027-01-03")); await all.waitForTimeout(500);
  ok((await all.evaluate(() => window.__rs.sig())) !== sig1, "2. the notification server told when the day is changed");
  const sig = async (d) => { await plain.evaluate((d) => window.__rs.put("sleep", d), d); await plain.waitForTimeout(400); return plain.evaluate(() => window.__rs.sig()); };
  ok((await sig(ON)) !== sig0 && (await sig(null)) === sig0, "2. told when one is set; begun now, as it was before");
  ok(J(await all.evaluate(() => [window.__rs.miss("2026-12-29"), window.__rs.miss("2027-01-02"), window.__rs.miss("2027-01-03"), window.__rs.miss("2026-12-20")])) === J([[], ["meal"], ["journal", "meal"], ["journal", "meal"]]), "2. missing: from its own day, and the days before it was set as they were", await all.evaluate(() => [window.__rs.miss("2026-12-29"), window.__rs.miss("2027-01-02")]));
  ok(/1\/1から/.test(await all.evaluate(() => window.__rs.sleep())), "2. 睡眠 on ダイエット's tile: 1/1から", await all.evaluate(() => window.__rs.sleep()));

  // one of two: the other asked alone
  const one = await open(b, { settings: [...REM, span("journal")], routines: RT });
  const said = (await one.evaluate(() => window.__rs.alarms())).filter((a) => a[1] === "記録のお知らせ").map(([t, , body]) => [jst(t), body]);
  ok(said.filter(([d]) => d < ON).length === 4 && said.filter(([d]) => d < ON).every(([, x]) => /食事/.test(x) && !/日記/.test(x)) && said.filter(([d]) => d >= ON).every(([, x]) => /日記/.test(x) && /食事/.test(x)), "3. 日記 to begin on 1月1日: 食事 alone till then, both from it", said.slice(0, 6));

  // ダイエット's day: the parts begun alone
  const meal = [{ id: "m1", date: DAY, kind: "lunch", text: "例のごはん", createdAt: T(DAY) }];
  const diet = await open(b, { settings: [span("weight"), span("workout"), span("sleep")], meals: meal });
  ok((await diet.evaluate((d) => window.__rs.diet(d), DAY)) === true, "4. ダイエット: からだ, 運動 and 睡眠 to begin, 食事 recorded: done");
  const none = await open(b, { settings: [span("weight"), span("workout"), span("meal"), span("sleep")], meals: meal });
  ok((await none.evaluate((d) => window.__rs.diet(d), DAY)) === false, "4. ダイエット: all four to begin: not done");
  const part = await open(b, { settings: [span("workout")], meals: meal });
  ok((await part.evaluate((d) => window.__rs.diet(d), DAY)) === false, "4. ダイエット: からだ begun and not recorded: not done");

  // ルーティーン's run over the days it waited
  const run = await open(b, { settings: [span("routine")], routines: RT, routineDays: [...RAN, ...done(ON)] }, ON);
  ok((await run.evaluate((d) => window.__rs.streak("r1", d), ON)) === 4 && (await run.evaluate((d) => window.__rs.all(d), ON)) === 4, "5. ルーティーン: 3 days, 4 it waited, then the day: 4 in a row", await run.evaluate((d) => [window.__rs.streak("r1", d), window.__rs.all(d)], ON));
  const cut = await open(b, { settings: [], routines: RT, routineDays: [...RAN, ...done(ON)] }, ON);
  ok((await cut.evaluate((d) => window.__rs.streak("r1", d), ON)) === 1, "5. none set: broken by them, as before");

  const ps = [plain, all, one, diet, none, part, run, cut];
  ok(ps.every((p) => !p.errs.length && !p.real), "6. no errors; the real notification server never asked", ps.map((p) => [p.errs, p.real]));
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})();
