// カレンダー (the user's call, 2026-11-30): 「出発のお知らせ」 taken out, with 「雨の予報のとき」 and 「出発の前にも」 under it.
// A plan tomorrow 14:00 with 移動時間 30 分 and 支度 20 分, rain in the forecast at 13:00, and the settings as they were
// (出発のお知らせ on, 雨の予報のとき 10 分, 出発の前にも 10 分): none of it in the gear; no そろそろ出発 nor まもなく出発
// among the notices to come, そろそろ支度 (13:10) still; the time to leave not made earlier by the rain (13:30 in the day's
// list and the form); the settings kept as they were; the words that named it gone; no errors.
// With 移動時間 itself taken out at the user's call (2026-12-03, tools/REMOVED.md, calnotravel): no time to leave at all,
// 支度 from its start (13:40), the plan's 30 分 kept but not used. With 支度 itself taken out at the user's call (2026-12-07,
// tools/REMOVED.md, calnofields): no そろそろ支度 among the notices to come, no 支度 in the day's list nor the form, the plan's
// 20 分 kept but not used
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
// what this device sends the notification server (the test's own) with its notifications on: its alarms (listed in the
// gear's これから届く予定のお知らせ till that was taken out at the user's call, 2026-12-10, calnoupcoming); its
// notifications put on for it and off again after
const upload = async (p) => {
  const n = p.put.length;
  await p.evaluate((P) => { localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })); document.dispatchEvent(new Event("visibilitychange")); }, P);
  for (let i = 0; i < 50 && !p.put.slice(n).some((x) => x.path === "/d/dev1"); i++) await p.waitForTimeout(200);
  await p.waitForTimeout(300); await p.evaluate((P) => localStorage.removeItem(P + "push"), P);
  const last = p.put.slice(n).filter((x) => x.path === "/d/dev1").pop();
  return last ? JSON.parse(last.body).alarms || [] : null;
};
const said = (xs) => (xs || []).map((a) => `${a.title} ${a.body || ""}`).join(" / ");
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? "", sel);
const nos = (s) => String(s || "").replace(/\s+/g, "");
const DAY = "2026-11-30", NOW = Date.parse(`${DAY}T09:00:00+09:00`);
const E1 = { id: "e1", title: "面接", date: "2026-12-01", time: "14:00", endTime: "15:00", travel: 30, prep: 20, place: "本社", createdAt: 1 };
const CAL = { id: "calendar", freeFrom: "09:00", freeTo: "22:00", leave: true, rainEarly: 10, soon14: 10, updatedAt: 1 };
function weather() {
  const days = [...Array(7)].map((_, i) => { const d = new Date(DAY + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10); });
  const time = days.flatMap((d) => [...Array(24)].map((_, h) => `${d}T${String(h).padStart(2, "0")}:00`)), n = time.length, fill = (v) => Array(n).fill(v);
  const wet = time.map((t) => t === "2026-12-01T13:00");
  const hourly = { time, precipitation_probability: wet.map((w) => (w ? 80 : 0)), weather_code: wet.map((w) => (w ? 61 : 1)), temperature_2m: fill(12), apparent_temperature: fill(11), relative_humidity_2m: fill(60),
    wind_speed_10m: fill(5), precipitation: wet.map((w) => (w ? 2 : 0)), pressure_msl: fill(1015), cloud_cover: fill(30), wind_direction_10m: fill(180), cloud_cover_low: fill(10), cloud_cover_mid: fill(10), cloud_cover_high: fill(10),
    snowfall: fill(0), shortwave_radiation: fill(100), uv_index: fill(1) };
  const dfill = (v) => Array(7).fill(v);
  const daily = { time: days, weather_code: days.map((d) => (d === "2026-12-01" ? 61 : 1)), temperature_2m_max: dfill(15), temperature_2m_min: dfill(6), precipitation_probability_max: days.map((d) => (d === "2026-12-01" ? 80 : 0)),
    apparent_temperature_max: dfill(14), apparent_temperature_min: dfill(5), sunrise: days.map((d) => d + "T06:35"), sunset: days.map((d) => d + "T16:28"), uv_index_max: dfill(2), wind_speed_10m_max: dfill(10),
    precipitation_sum: days.map((d) => (d === "2026-12-01" ? 2 : 0)), wind_direction_10m_dominant: dfill(180), wind_gusts_10m_max: dfill(20) };
  return { wxPlace: { lat: 35.68, lon: 139.76, name: "東京" }, wxData: { day: DAY, at: NOW, lat: 35.68, lon: 139.76, days: 7, v: 6, daily, hourly } };
}
const openDayOf = async (p, md) => { await p.evaluate((md) => [...document.querySelectorAll(".cal-day")].find((x) => x.getAttribute("aria-label").startsWith(md)).click(), md); await p.waitForTimeout(700); };
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(NOW), { deviceScaleFactor: 1 });
  p.real = []; p.put = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => { const q = r.request(); if (q.method() === "PUT") p.put.push({ path: new URL(q.url()).pathname, body: q.postData() }); return r.fulfill({ status: 404, contentType: "application/json", body: "{}" }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: [E1], settings: [CAL], ...weather() }, "calendar"); await p.waitForTimeout(900);
  // 1. the gear: no 出発のお知らせ; 2. the notices to come: no 出発, no そろそろ支度 (支度 taken out, 2026-12-07; till then 13:40)
  await p.click("#calSettings"); await p.waitForTimeout(900);
  const g = await p.evaluate(() => ({ text: document.body.innerText, els: ["calLeaveOn", "calLeaveForm", "calLeaveFoot", "cal12Rain", "cal12RainFoot", "cal14Soon"].filter((id) => document.getElementById(id)) }));
  ok(!g.els.length && !/出発のお知らせ|雨の予報のとき|出発の前にも|始まる時刻から移動時間を引いた時刻|出発の時刻とお知らせを早め/.test(g.text), "1. the gear: no 出発のお知らせ (お知らせ・雨の予報のとき・出発の前にも, their words)", g.els);
  const xs = await upload(p), up = said(xs);
  ok(!!xs && !/支度/.test(up) && !/出発/.test(up), "2. sent to the notification server (これから届く予定のお知らせ, where it was listed, taken out 2026-12-10): no そろそろ出発 nor まもなく出発 (nor 出発 at all), no そろそろ支度", up.slice(0, 300));
  await p.locator("#calEveForm").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calnoleave.png" });
  await p.click("#sheetDone").catch(() => {}); await p.waitForTimeout(700);
  // 3. no time to leave (移動時間 taken out, 2026-12-03; till then 13:30), nothing made earlier by the rain; no 支度 (2026-12-07)
  await openDayOf(p, "12月1日");
  const row = nos(await txt(p, "#calDayList"));
  ok(!/移動|出発|支度/.test(row) && !row.includes("雨の予報") && row.includes("面接"), "3. the day's list: no 出発 (no rain's minutes), no 支度", row);
  await p.locator("#calDayList .row-btn", { hasText: "面接" }).first().click(); await p.waitForTimeout(700);
  const form = nos(await txt(p, "#daySheet"));
  ok(!(await p.$("#edTravel, #edTravelFoot, #edPrep, #edPrepFoot")) && !/出発|雨の予報|支度/.test(form), "4. the form: no 移動時間 nor 出発, no 支度", form.slice(0, 300));
  // 5. the settings kept as they were
  const cal = (await ls(p, "settings")).find((x) => x.id === "calendar");
  ok(cal && cal.leave === true && cal.rainEarly === 10 && cal.soon14 === 10, "5. the settings kept as they were", cal);
  const e1 = (await ls(p, "events")).find((x) => x.id === "e1");
  ok(e1 && e1.travel === 30 && e1.prep === 20, "5. the plan's 移動時間 30 分 and 支度 20 分 kept", e1);
  // 6. the words that named it
  const src = await p.evaluate(async () => (await fetch(location.pathname)).text());
  ok(!src.includes("通知アラーム・出発・朝と前の晩") && !src.includes("出発、まもなく出発、") && !src.includes("集合の時刻と場所。出発のお知らせが届きます。"), "6. 出発 not named among the notices");
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
