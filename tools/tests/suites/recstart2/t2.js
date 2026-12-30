// 始める日の朝のお知らせ (the user's call, 2026-12-30, 「29、30、31をお願い」, 案30): at 7:00 on the day set, きょうから始まります with
// the names of the records begun on it, one notice for a day; pressed, the page of the one, or きょうの記録 for two or more.
// None without a day set, none once it has gone by (the day after, or later than 7:00 on it), none when it is begun now;
// moved, it moves, and the server is told. A goal's own (9:00) as it was. (Values made up; on the hooked copy at 8983)
process.env.URL0 = process.env.URL0 || "http://localhost:8983/";
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "ok   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x).slice(0, 900) : "")); if (!c) fails++; };
const DAY = "2026-12-28", ON = "2027-01-01", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const span = (k, on = ON) => ({ id: "recStart:" + k, spans: [{ from: DAY, on }], updatedAt: T(DAY, "08:00") });
const real = [];
async function open(b, settings, { day = DAY, hm = "10:00", more = {} } = {}) {
  const p = await phone(b, at(hm, day), { deviceScaleFactor: 1 });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { real.push(r.request().url()); r.abort(); });
  await seed(p, { settings, ...more }, "home");
  return p;
}
const morn = async (p) => (await p.evaluate(() => window.__rs.alarms())).filter((a) => String(a[3]).startsWith("rec-start:")).map(([t, title, body, tag]) => [t, title, body, tag]);
(async () => {
  const b = await chromium.launch();
  let p = await open(b, []);
  ok(!(await morn(p)).length, "1. no day set: none");
  const sig = await p.evaluate(() => window.__rs.sig());
  await p.evaluate((d) => window.__rs.put("routine", d), ON);
  let l = await morn(p);
  ok(l.length === 1 && l[0][0] === T(ON, "07:00") && l[0][1] === "きょうから始まります" && l[0][2] === "ルーティーン", "2. ルーティーン from 1月1日: one, that morning at 7:00, with its name", l);
  ok(await p.evaluate(() => window.__rs.sig()) !== sig, "2. the notification server told");
  await p.evaluate((d) => window.__rs.put("routine", d), "2027-01-03"); l = await morn(p);
  ok(l.length === 1 && l[0][0] === T("2027-01-03", "07:00"), "3. moved to 1月3日: on that morning alone", l);
  await p.evaluate(() => window.__rs.put("routine", null)); l = await morn(p);
  ok(!l.length, "3. begun now: none", l);
  // every kind, two days: one notice a day, each name in it
  p = await open(b, [...["journal", "weight", "sleep", "meal", "workout"].map((k) => span(k)), ...["study", "routine", "money", "job", "todo"].map((k) => span(k, "2027-01-02"))]);
  l = await morn(p);
  ok(l.length === 2 && l[0][0] === T(ON, "07:00") && l[0][2] === "日記・からだ・睡眠・食事・運動" && l[1][0] === T("2027-01-02", "07:00") && l[1][2] === "勉強・ルーティーン・家計簿・バイト・ToDo" && l[0][3] !== l[1][3], "4. all ten on two days: one a day, the names in it", l);
  // the day itself: before 7:00 still to come, after it none; put off again on the day, not on it
  p = await open(b, [span("routine")], { day: ON, hm: "05:00" }); l = await morn(p);
  ok(l.length === 1 && l[0][0] === T(ON, "07:00"), "5. at 5:00 on the day: still to come", l);
  await p.evaluate(() => window.__rs.put("routine", "2027-01-05")); l = await morn(p);
  ok(l.length === 1 && l[0][0] === T("2027-01-05", "07:00"), "5. put off again then: on the new day alone", l);
  p = await open(b, [span("routine")], { day: ON, hm: "07:30" }); ok(!(await morn(p)).length, "6. at 7:30 on the day: none more");
  p = await open(b, [span("routine")], { day: "2027-01-02" }); ok(!(await morn(p)).length, "6. the day after: none");
  p = await open(b, [span("routine", "2027-06-01")]); ok(!(await morn(p)).length, "6. months ahead: not sent yet (sent as it comes near)");
  // where it leads
  p = await open(b, [span("job"), span("meal", "2027-01-02"), span("study", "2027-01-03"), span("todo", "2027-01-03")]);
  const urls = await p.evaluate(() => window.__rs.urls());
  ok(JSON.stringify(urls) === '["./#job","./#meal","./#tsumi:recs"]', "7. pressed: バイト, 食事, and for two きょうの記録", urls);
  ok(!real.length, "8. the real server never asked", real);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message.slice(0, 400)); process.exit(1); });
