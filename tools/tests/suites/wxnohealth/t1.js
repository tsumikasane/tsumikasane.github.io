// 天気 (the user's call, 2026-12-02): 「天気ページの「体調のお知らせ／気圧が下がる前／少しでも／熱中症・凍結／時刻／気圧が6時間で
// 4 hPa 以上…決めた時刻にお知らせします。」を削除して」: 体調のお知らせ under the page (its switches, its time, its words) gone
// with what it did (天気 その5 ② before the air pressure falls, ③ a day of heat or of frozen roads). On a device that had
// both on (wxPressAlert, wxHealthAlert, kept as they were): none of the pressure's, the heat's or the frozen roads'
// notifications made, listed among those to come, sent to the notification server (the test's own) or handed to the
// account's other devices; not in the list of the weather's notifications; the sections under the page in the order they
// were, less it. その日の注意 in the morning's notification (the frozen roads, 暑さ指数) kept (水分補給 too till it was
// taken out with ほかのお知らせ at the user's call, 2026-12-22: none told since, though on before). On weather5's
// hook build (8807: __wx5) and its forecast (a fall of 6 hPa today from 17時, -1° on 11/19, 暑さ指数 31 on 11/20); no errors
process.env.URL0 = process.env.URL0 || "http://localhost:8807/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("../weather5/data");
const { withOuts } = require("../weather7/outs");
// weather5's forecast, with rain on 11/19 (none in it), for 外の予定's notification to be told
const wet = () => {
  const f = D.forecast(), i = f.daily.time.indexOf("2026-11-19");
  f.daily.weather_code[i] = 61; f.daily.precipitation_probability_max[i] = 80;
  f.hourly.time.forEach((t, k) => { if (t >= "2026-11-19T10" && t < "2026-11-19T17") { f.hourly.weather_code[k] = 61; f.hourly.precipitation_probability[k] = 80; } });
  return f;
};
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const T = (hm, d = D.DAY) => Date.parse(`${d}T${hm}:00+09:00`);
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
const PRESS = { on: true, small: true }, HEALTH = { on: true, at: "07:00" }; // (as 体調のお知らせ kept them, both on)
const GONE_TAG = /^wx-(press|heat|ice):/, GONE_TITLE = /気圧が(大きく)?下がりそうです|熱中症に気をつけて|路面の凍結に気をつけて/;
const GONE_WORDS = /体調のお知らせ|気圧が下がる前|熱中症・凍結|下がる3時間ほど前にお知らせします|暑さ指数が28以上の日と/;
const gone = (l) => l.filter((a) => GONE_TAG.test(a.tag || "") || GONE_TITLE.test(a.title || ""));
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date("2026-11-16T10:00:00+09:00"), { deviceScaleFactor: 1 });
  // the notification server: the test's own (what is sent to it kept); the real one never reached
  const put = [], real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} });
  await p.context().route("https://push.example.test/**", (r) => { const q = r.request(); if (q.method() === "PUT") put.push({ path: new URL(q.url()).pathname, body: q.postData() }); return r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { real.push(r.request().url()); return r.abort(); });
  await p.route("https://api.open-meteo.com/**", (r) => { const u = r.request().url(); return r.fulfill(json(u.includes("forecast_days=16") ? D.long() : u.includes("models=") || u.includes("past_days=31") ? { daily: { time: [] } } : wet())); });
  await p.route("https://archive-api.open-meteo.com/**", (r) => r.fulfill(json({ daily: { time: [] } })));
  await p.route("https://air-quality-api.open-meteo.com/**", (r) => r.fulfill(json({ hourly: { time: [], pm2_5: [], dust: [] } })));
  await p.route("https://mreversegeocoder.gsi.go.jp/**", (r) => r.fulfill(json({ results: { muniCd: "13101" } })));
  // both on before, on this device; 外の予定's notification (the morning's till 2027-01-02); 水分補給 on before too
  await seed(p, D.all(withOuts({ wxPressAlert: PRESS, wxHealthAlert: HEALTH, wxDrink: 1 })), "tsumi"); // (天気's tile on つみかさね's page since the user's call, 2026-12-09)
  await p.waitForTimeout(1200);
  await p.click('.tile[data-tile="weather"]'); await p.waitForTimeout(1500);

  // 1. under the page: no 体調のお知らせ, no 気圧が下がる前・少しでも・熱中症・凍結・時刻, no words of it
  const there = await p.evaluate(() => ["wx5Box", "wx5PressOn", "wx5PressSmall", "wx5HealthOn", "wx5HealthAt"].filter((id) => document.getElementById(id)));
  const heads = await p.$$eval("#daySheet h3.group-head", (l) => l.map((x) => x.textContent));
  const sheet = await p.evaluate(() => document.getElementById("daySheet").innerText);
  ok(!there.length && !heads.includes("体調のお知らせ") && !GONE_WORDS.test(sheet), "1. 体調のお知らせ: gone (its heading, switches, time and words)", { there, words: (sheet.match(GONE_WORDS) || [])[0] });
  // 2. the sections under the page as they were, less it: 外の予定のお知らせ (after 雨のお知らせ till 2027-01-02) and the rest
  const order = await p.evaluate(() => [...document.getElementById("wxNotesTop").parentElement.children].map((c) => c.id).filter((id) => /^wx\w*Box$/.test(id)));
  const want = ["wx9Box", "wx12WatchBox", "wx6Box", "wx10CalmBox", "wx4ComBox"];
  ok(JSON.stringify(order.slice(0, want.length)) === JSON.stringify(want), "2. the order under the page: 外の予定のお知らせ, 見守りの場所 (ほかのお知らせ between them till 2026-12-22), (これから届く's place, empty and hidden since 2026-12-19), おやすみ時間, 行きと帰り", order);
  await p.locator("#wx9Box").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/wxnohealth.png" });

  // 3. the notifications: none of the pressure's, the heat's, the frozen roads'
  const al = await p.evaluate((n) => window.__wx5.alarms(n), T("10:00"));
  ok(al.length > 0 && !gone(al).length, "3. none of 気圧・熱中症・凍結's made", gone(al));
  // 4. 水分補給 (11/20, 暑さ指数 31): taken out with ほかのお知らせ at the user's call (2026-12-22), none told though on before
  const drink = al.filter((a) => a.tag.startsWith("wx-drink:"));
  ok(!drink.length && !(await p.$("#wx10DrinkOn")), "4. 水分補給: none told, no switch (taken out 2026-12-22)", drink.map((a) => a.tag));
  // (5. その日の注意 in the morning's notification: taken out at the user's call, 2027-01-02, tools/REMOVED.md)
  // 6. the push's signature: neither
  const parts = await p.evaluate(() => window.__wx5.parts());
  ok(!parts.some((x) => x[0] === "wxPress" || x[0] === "wxHealth"), "6. not in the push's signature", parts.map((x) => x[0]));
  // 7. これから届く天気のお知らせ: the list itself taken out at the user's call (「113,114,115をお願い」, 2026-12-19,
  // tools/REMOVED.md); none of them among those to come (3, and 9: what is sent)
  ok(!(await p.$("#wx6Next")) && !(await p.$("#wx6NextList")), "7. これから届く天気のお知らせ: no list (taken out)");
  // 8. the list of the weather's notifications (その14 ⑦): neither row; 外の予定と雨 and 見守りの場所 there
  await p.locator("#wx14Notes summary").scrollIntoViewIfNeeded();
  await p.click("#wx14Notes summary"); await p.waitForTimeout(200);
  const names = await p.$$eval("#wx14NoteList .wx14-nl", (l) => l.map((x) => x.textContent));
  ok(!names.includes("気圧が下がる前") && !names.includes("熱中症・凍結") && names.includes("外の予定と雨") && names.includes("見守りの場所"), "8. the list: no 気圧が下がる前, no 熱中症・凍結", names);

  // 9. sent to the notification server (this device's notifications on) and handed to the other devices: none of them
  await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await p.locator("#wx9OutOn").scrollIntoViewIfNeeded();
  await p.click("#wx9OutOn"); await p.waitForTimeout(300); await p.click("#wx9OutOn"); // (外の予定 on and off again: the notifications go; 水分補給's switch, pressed for it till then, taken out 2026-12-22)
  await p.waitForTimeout(3500);
  const last = put.filter((x) => x.path === "/d/dev1").pop(), sent = last ? JSON.parse(last.body).alarms || [] : null;
  ok(!!sent && sent.some((a) => (a.tag || "").startsWith("wx-outplan:")) && !gone(sent).length, "9. sent to the notification server: 外の予定 and the rest, none of them", sent ? gone(sent) : put.map((x) => x.path));
  const handed = await p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "wxAlarms:dev1") || {}).list || null, P);
  ok(!!handed && handed.length > 0 && !gone(handed).length, "10. handed to the account's other devices: none of them", handed ? gone(handed) : null);

  // 11. what the device kept: as it was
  const kept = await p.evaluate((P) => [localStorage.getItem(P + "wxPressAlert"), localStorage.getItem(P + "wxHealthAlert")], P);
  ok(kept[0] === JSON.stringify(PRESS) && kept[1] === JSON.stringify(HEALTH), "11. wxPressAlert and wxHealthAlert kept as they were", kept);
  ok(!real.length, "the real notification server: never asked", real);
  ok(await p.evaluate(() => document.getElementById("daySheet").scrollWidth <= document.getElementById("daySheet").clientWidth + 1), "no sideways scroll");
  ok(!p.errs.length, "no errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
