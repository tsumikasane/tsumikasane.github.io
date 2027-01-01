// つみあげる's offers 10, 11 and 13 (the user's call, 2026-12-03: 「全部やって」 to the offers). ルーティーン's tile with no item
// today: its head alone, nothing in the big place (its 「まだ」 taken out); 日記's, 勉強's and 家計簿's 「まだ」 kept
// (alike, so kept; つみかさね's tile taken out at the user's call, 2026-12-05); with items, 「1 / 2」 and the list as before, its head to ルーティーン's page. タイルの見本's シンプル
// with きょうのタイムライン put in: its words 「天気・ToDo・タイムライン」, pressed, 天気, ToDo and きょうのタイムライン alone
// (those always shown aside), the timeline with today's plan and いま, its head to カレンダー at today; the other 見本 as
// before, ぜんぶ bringing all back. 時間の進み (named 2026年 since 2026-12-07; on つみかさね's page since 2026-12-09) on 12/31: 「99%」 alone, nothing under the
// ring, 「きょうが最後の日」 nowhere on the page. No sideways scroll (393 and 320 wide); no errors; the real notification
// server never asked
// (天気 and きょうのタイムライン on つみかさね's page since the user's call, 2026-12-09: シンプル 「ToDo」, pressed, ToDo alone;
// 予定とToDo 「ToDo・バイト」; the timeline looked at there, its head to カレンダー at today as before. 家計簿's, 予算の残り's and
// バイト's tiles in one, お金, since the user's call, 2026-12-10, homeokane: its three 「まだ」 kept; 予定とToDo 「ToDo・お金」)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { part, toTile, allTiles } = require("../homeparts/parts");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03", Y = Date.parse("2026-12-02T09:00:00+09:00");
const EVENTS = [{ id: "e1", date: today, time: "15:00", endTime: "16:00", title: "研究室", createdAt: Y }];
const ROUTINES = [{ id: "r1", name: "ストレッチ", createdAt: Y }, { id: "r2", name: "水を飲む", createdAt: Y }];
const wait = (p, ms) => p.waitForTimeout(ms);
const flat = (s) => (s ?? "").replace(/[\s  ]+/g, "");
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
const ALWAYS = ["tomorrow", "prep", "missed", "h5yday"];
// a tile: its words, what is in its big place, its list's rows
const tileOf = (p, k) => p.evaluate((k) => {
  const t = document.querySelector(`#homeTiles > .tile[data-tile="${k}"], #tsTiles > .tile[data-tile="${k}"]`); // (つみかさね's, the ones moved there)
  return t ? { text: t.innerText.replace(/[\s  ]+/g, ""), big: t.querySelector(".big")?.innerText.replace(/[\s  ]+/g, "") ?? null,
    rows: [...t.querySelectorAll("li")].map((li) => li.innerText.replace(/[\s  ]+/g, "")), h: Math.round(t.getBoundingClientRect().height) } : null;
}, k);
async function device(b, when, width = 393) {
  const p = await phone(b, when, { deviceScaleFactor: 1, viewport: { width, height: 852 } });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
const shut = async (p) => { await p.click("#sheetCancel").catch(() => {}); await p.keyboard.press("Escape"); await wait(p, 700); };
(async () => {
  const b = await chromium.launch();
  // ---- 1–3. 10:00, no ルーティーン item (a plan today, nothing else)
  const p = await device(b, at("10:00", today));
  await seed(p, { events: EVENTS }, "home"); await wait(p, 1200);
  await toTile(p, "routine");
  let t = await tileOf(p, "routine");
  ok(t && t.text === "ルーティーン" && t.big === null && !t.rows.length, "1. ルーティーン's tile with no item today: its head alone, no 「まだ」", t);
  const kept = {};
  for (const k of ["journal", "study"]) { await toTile(p, k); kept[k] = (await tileOf(p, k))?.big ?? null; }
  await toTile(p, "okane");
  kept.okane = await p.$$eval('#homeTiles > .tile[data-tile="okane"] .dt-col .dt-val', (l) => l.map((x) => x.textContent.trim()).join(","));
  ok(kept.journal === "まだ" && kept.study === "まだ" && kept.okane === "まだ,まだ,まだ", "2. 日記's, 勉強's and お金's (家計簿, 今月の予算, バイト) 「まだ」 kept (つみかさね's tile taken out, 2026-12-05; お金 since 2026-12-10)", kept);
  ok(!(await wide(p)), "3. no sideways scroll");
  await toTile(p, "routine");
  await p.locator('#homeTiles > .tile[data-tile="routine"]').scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/homeoffer-routine.png" });
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });

  // ---- 4–5. 10:00, two items, one done: as before
  const q = await device(b, at("10:00", today));
  await seed(q, { events: EVENTS, routines: ROUTINES, routineDays: [{ id: today, date: today, done: ["r1"], updatedAt: Y }] }, "home"); await wait(q, 1200);
  await toTile(q, "routine");
  t = await tileOf(q, "routine");
  ok(t && t.big === "1/2" && JSON.stringify(t.rows) === JSON.stringify(["ストレッチ", "水を飲む"]), "4. with items: 「1 / 2」 and the list as before", t);
  await q.click('#homeTiles > .tile[data-tile="routine"] .tile-head'); await wait(q, 900);
  ok(await q.evaluate(() => { const s = document.getElementById("sec-routine"); return !!s && s.getClientRects().length > 0; }), "5. its head: ルーティーン's page");
  await q.click('.menu button[data-tab="home"]'); await wait(q, 900);

  // ---- 6–10. the gear's タイルの見本
  await q.click("#homeSettings"); await wait(q, 700);
  const sets = await q.evaluate(() => [...document.querySelectorAll("#h5Set [data-set]")].map((x) => [x.dataset.set, x.querySelector(".h5-set-name")?.firstChild?.textContent ?? "", x.querySelector("small")?.textContent ?? ""]));
  ok(JSON.stringify(sets) === JSON.stringify([["simple", "シンプル", "ToDo"], ["plan", "ToDoとお金", "ToDo・お金"], ["rec", "記録をしっかり", "ToDo・日記・勉強・ダイエット・ルーティーン・お金"], ["all", "ぜんぶ", "すべてのタイルを出す"]]),
    "6. タイルの見本: シンプル 「ToDo」 and ToDoとお金 「ToDo・お金」 (予定とToDo before 2026-12-19), 記録をしっかり 「ToDo・日記・…・お金」 (睡眠 in ダイエット's since 2026-12-29) (天気 and きょうのタイムライン on つみかさね's page since 2026-12-09; お金 since 2026-12-10), the others as before", sets);
  ok(!(await wide(q)), "6. the gear: no sideways scroll");
  await q.locator("#h5Set").scrollIntoViewIfNeeded();
  await q.screenshot({ path: out + "/homeoffer-sets.png" });
  await q.click('#h5Set [data-set="simple"]'); await wait(q, 500);
  const said = await q.evaluate(() => [...document.querySelectorAll("#status.show, #sheetStatus.show")].map((x) => x.textContent).join(""));
  ok(said.includes("タイルを「シンプル」の見本にしました"), "7. シンプル pressed: said as before", said);
  await shut(q);
  const simple = (await allTiles(q)).filter((k) => !ALWAYS.includes(k)).sort();
  ok(JSON.stringify(simple) === JSON.stringify(["todo"]), "8. シンプル: ToDo alone", simple);
  await toTile(q, "h3line");
  const tl = await tileOf(q, "h3line");
  ok(tl && tl.text.includes("15:00研究室16:00まで") && !tl.text.includes("あと5時間"), "9. きょうのタイムライン (on つみかさね's page; 案C since 2026-12-10, tsumilinec): today's plan big, till when (the minutes to it taken out, 2026-12-17)", tl);
  ok(!(await wide(q)), "9. no sideways scroll");
  await q.screenshot({ path: out + "/homeoffer-simple.png" });
  await q.click('#tsTiles > .tile[data-tile="h3line"] .tile-head'); await wait(q, 900);
  const cal = await q.evaluate(() => ({ tab: document.documentElement.dataset.tab, rows: [...document.querySelectorAll("#calDayList .row-btn")].map((x) => x.innerText.replace(/\s+/g, " ").trim()) }));
  ok(cal.tab === "calendar" && cal.rows.some((r) => r.includes("研究室")), "10. きょうのタイムライン's head: カレンダー at today, the plan there", cal);
  await q.click('.menu button[data-tab="home"]'); await wait(q, 900);
  await q.click("#homeSettings"); await wait(q, 700);
  await q.click('#h5Set [data-set="all"]'); await wait(q, 500);
  await shut(q);
  const every = await allTiles(q);
  ok(["todo", "journal", "study", "routine", "okane"].every((k) => every.includes(k)) && !["h3time", "weather", "h3line", "goal"].some((k) => every.includes(k)), "10. ぜんぶ pressed: every tile back (the year's ring, 天気 and きょうのタイムライン on つみかさね's page since 2026-12-09, 目標 since 2026-12-22)", every);
  ok(!q.errs.length && !q.real.length, "no page errors there, the real notification server never asked", { errs: q.errs, real: q.real });

  // ---- 11. 2026-12-31 22:00, the year's last day: 「99%」 alone in the ring (beside it what is left of the year, 2027-01-01,
  // tsumiyearleft: left out of the words looked at here), no 「きょうが最後の日」 (the tile on つみかさね's page since
  // 2026-12-09, tsumiyearring)
  const r = await device(b, at("22:00", "2026-12-31"));
  await seed(r, {}, "tsumi"); await wait(r, 1200);
  const e = await r.evaluate(() => { const t = document.querySelector('#tsTiles > .tile[data-tile="h3time"]');
    return t ? { text: t.innerText.replace(t.querySelector(".h3-left")?.innerText ?? "", "").replace(/[\s  ]+/g, ""), last: [...t.children].filter((x) => x.getClientRects().length > 0).pop()?.className ?? null, under: t.querySelectorAll(".h3-ring-left").length,
      any: document.body.innerText.includes("きょうが最後の日") } : null; });
  ok(e && e.text === "2026年99%" && e.last === "h3-year" && !e.under && !e.any, "11. the year's last day: 「99%」 alone, nothing under the ring, 「きょうが最後の日」 nowhere", e);
  ok(!(await wide(r)) && !r.errs.length && !r.real.length, "no sideways scroll, no page errors there, the real notification server never asked", { errs: r.errs, real: r.real });

  // ---- 12. 320 wide: no sideways scroll on つみあげる nor in the gear
  const s = await device(b, at("10:00", today), 320);
  await seed(s, { events: EVENTS }, "home"); await wait(s, 1200);
  const w1 = await wide(s);
  await s.click("#homeSettings"); await wait(s, 700);
  await s.locator("#h5Set").scrollIntoViewIfNeeded();
  const w2 = await wide(s);
  await s.screenshot({ path: out + "/homeoffer-320.png" });
  ok(!w1 && !w2 && !s.errs.length && !s.real.length, "12. 320 wide: no sideways scroll on つみあげる nor in the gear; no page errors, the real notification server never asked", { w1, w2, errs: s.errs, real: s.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
