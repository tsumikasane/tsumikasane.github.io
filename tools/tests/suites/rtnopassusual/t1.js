// ルーティーン (the user's call, 2026-12-19: 「97、98,100をお願い」): three sets of words taken out (words alone):
// 97 「項目をパスする」's sheet: 「○○だけ休む項目を選んでください。パスした項目は、連続が途切れません。」 not over the items;
// 98 達成カレンダー: 「お休み ○ 日」 not under the key; 100 項目ごとの記録: 「ふだん ○:○○ごろ」 not in an item's record.
// Kept: the items to pass and やめる (a pass works and is kept); the 休 days; each item's % and bar and 12週の記録を見る;
// the line 「ふだんは ○:○○ごろに、ぜんぶ終わっています」; 先月のまとめ's 「お休み ○日」 and 「ぜんぶできた日 ○日」.
// After a reload, 320 wide and dark the same; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed, P } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-19", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const add = (d, n) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-11-01") }, { id: "r2", name: "読書", order: 1, createdAt: T("2026-11-01") },
  { id: "r3", name: "単語", order: 2, createdAt: T("2026-11-01") }];
// 11/1〜12/18: all three each day, at 7:00・7:05・7:10; 11/28 and 12/5 お休みの日 (none done); today nothing yet
const REST = ["2026-11-28", "2026-12-05"], HM = { r1: "07:00", r2: "07:05", r3: "07:10" }, DAYS = [];
for (let d = "2026-11-01"; d < today; d = add(d, 1)) {
  if (REST.includes(d)) { DAYS.push({ id: d, date: d, done: [], at: {}, rest: true, updatedAt: T(d, "07:00") }); continue; }
  DAYS.push({ id: d, date: d, done: ["r1", "r2", "r3"], at: Object.fromEntries(Object.entries(HM).map(([id, hm]) => [id, T(d, hm)])), updatedAt: T(d, "07:10") });
}
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { routines: ITEMS, routineDays: DAYS }, "routine"); await wait(p, 900);
  return p;
}
const flat = (s) => (s || "").replace(/\s+/g, " ").trim();
// the page: the calendar's key and its 休 day, each item's record, the line under the list
const look = (p) => p.evaluate(() => {
  const f = (s) => (s || "").replace(/\s+/g, " ").trim(), key = document.getElementById("rtCalKey");
  const cell = (n) => [...document.querySelectorAll("#rtCal .rtc-d")].find((c) => c.querySelector(".dn")?.textContent === n);
  const c5 = cell("5"), c4 = cell("4");
  return {
    mo: document.querySelector("#rtCalNav .rt-cal-mo")?.textContent, key: f(key?.innerText), ps: key ? key.querySelectorAll("p").length : -1,
    sw: [...(key?.querySelectorAll(".excal-step") || [])].map((s) => f(s.textContent)).join(","),
    d5: c5 ? [...c5.classList].filter((k) => /^lv|^rest$/.test(k)).join("+") + ":" + (c5.querySelector(".da")?.textContent || "") : null,
    d4: c4 ? [...c4.classList].filter((k) => /^lv|^rest$/.test(k)).join("+") : null,
    stats: [...document.querySelectorAll("#rtStats > li.rt-stat")].map((li) => ({ text: f(li.innerText), name: f(li.querySelector(".rt-stat-name")?.textContent),
      pct: f(li.querySelector(".rt-stat-pct")?.textContent), bar: li.querySelector(".bar-track i")?.style.width || "", btn: f(li.querySelector(".rt2-grid-btn")?.textContent),
      usual: !!li.querySelector(".rt4-stat") })),
    took: f(document.querySelector("#rtFoot .rt6-took")?.textContent), pass: !!document.querySelector("#rtFoot .link-btn[aria-haspopup='dialog']"),
    wide: document.documentElement.scrollWidth > innerWidth,
  };
});
const statsOk = (l) => l.stats.length === 3 && l.stats.every((s) => !/ふだん/.test(s.text) && !s.usual && /^\d+%$/.test(s.pct) && s.bar && s.btn === "12週の記録を見る")
  && l.stats.map((s) => s.name).join(",") === "ストレッチ,読書,単語";
const calOk = (l) => l.mo === "2026年12月" && l.key === "達成" && !l.ps && l.sw === "達成" && l.d5 === "lv0+rest:休" && l.d4 === "lv4";
const ls = (p, k) => p.evaluate(({ k, P }) => JSON.parse(localStorage.getItem(P + k) || "null"), { k, P });
const sheet = (p) => p.evaluate(() => {
  const d = document.getElementById("rt3PassAsk"), f = (s) => (s || "").replace(/\s+/g, " ").trim();
  if (!d) return null;
  const r = d.getBoundingClientRect();
  return { open: d.open, text: f(d.innerText), ps: d.querySelectorAll("p").length, items: [...d.querySelectorAll("#rt3PassGroup .ask-btn")].map((x) => f(x.textContent)),
    keep: f(d.querySelector(".ask-keep")?.textContent), label: d.getAttribute("aria-label"), labelledby: d.getAttribute("aria-labelledby"),
    fits: r.left >= -1 && r.right <= innerWidth + 1 };
});

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 項目をパスする: its sheet, no words over the items; the three items and やめる kept
  const l0 = await look(p);
  ok(l0.pass, "1. 項目をパスする is there (three still to do today)", l0.pass);
  await p.locator("#rtFoot .link-btn[aria-haspopup='dialog']").click(); await wait(p, 400);
  const s1 = await sheet(p);
  ok(s1 && s1.open && !/休む項目|選んでください|連続が途切れません/.test(s1.text) && !s1.ps, "1. the sheet: no 「○○だけ休む項目を選んでください。パスした項目は、連続が途切れません。」", s1);
  ok(s1 && s1.items.join(",") === "ストレッチ,読書,単語" && s1.keep === "やめる" && s1.label === "項目をパスする" && !s1.labelledby, "1. kept: the items to pass, やめる; its name 項目をパスする", s1);
  // やめる closes it, nothing passed
  await p.locator("#rt3PassAsk .ask-keep").click(); await wait(p, 300);
  ok(!(await sheet(p)).open && !((await ls(p, "routineDays")).find((x) => x.id === today)), "1. やめる: closed, nothing passed");

  // 2. a pass: 読書 passed today, its words as before, kept
  await p.locator("#rtFoot .link-btn[aria-haspopup='dialog']").click(); await wait(p, 400);
  await p.locator("#rt3PassGroup .ask-btn", { hasText: "読書" }).click(); await wait(p, 500);
  const msg = flat(await p.locator("#status").textContent());
  const rec = (await ls(p, "routineDays")).find((x) => x.id === today);
  ok(!(await sheet(p)).open && /読書.*パスにしました。連続は途切れません/.test(msg) && rec && JSON.stringify(rec.skip) === '["r2"]' && !rec.done.length, "2. 読書 passed: the sheet closed, 「…パスにしました。連続は途切れません」, kept", { msg, rec });

  // 3. 達成カレンダー: the key 達成 alone, no 「お休み ○ 日」; 12/5 still 休, the days 達成 kept
  await p.locator("#rtCalCard").scrollIntoViewIfNeeded(); await wait(p, 300);
  const l3 = await look(p);
  ok(calOk(l3) && !/お休み/.test(l3.key), "3. 12月: the key 達成 alone (no お休み ○ 日); 5日 休, 4日 達成 kept", l3);
  await p.locator('#rtCalNav button[aria-label="前の月"]').click(); await wait(p, 400);
  const nov = await p.evaluate(() => ({ mo: document.querySelector("#rtCalNav .rt-cal-mo")?.textContent, key: document.getElementById("rtCalKey").innerText.replace(/\s+/g, " ").trim(),
    d28: document.querySelector("#rtCal .rtc-d.rest .da")?.textContent || "" }));
  ok(nov.mo === "2026年11月" && nov.key === "達成" && nov.d28 === "休", "3. 11月: the same (key 達成 alone, 28日 休)", nov);
  await p.locator('#rtCalNav button[aria-label="次の月"]').click(); await wait(p, 400);

  // 4. 項目ごとの記録: no 「ふだん ○:○○ごろ」; names, % and bars, 12週の記録を見る kept
  await p.locator("#rtStatsCard").scrollIntoViewIfNeeded(); await wait(p, 300);
  const l4 = await look(p);
  ok(statsOk(l4), "4. 項目ごとの記録: no ふだん ○:○○ごろ; names, % and bars, 12週の記録を見る kept", l4.stats);
  await p.locator("#rtStats > li").first().locator(".rt2-grid-btn").click(); await wait(p, 300);
  const open = await p.evaluate(() => !!document.querySelector("#rtStats > li .rt2-grid"));
  await p.locator("#rtStats > li").first().locator(".rt2-grid-btn").click(); await wait(p, 300);
  ok(open && !(await p.evaluate(() => !!document.querySelector("#rtStats > li .rt2-grid"))), "4. 12週の記録を見る opens and closes");

  // 5. kept: the line under the list, 「ふだんは 7:10ごろに、ぜんぶ終わっています」; 先月のまとめ's お休み and ぜんぶできた日
  ok(l4.took === "ふだんは 7:10ごろに、ぜんぶ終わっています", "5. kept: 「ふだんは 7:10ごろに、ぜんぶ終わっています」", l4.took);
  await p.locator("#rt7RecapRow button").click(); await wait(p, 500);
  const recap = flat(await p.locator("#rt7RecapCard").innerText());
  ok(recap.includes("お休み 1日") && /ぜんぶできた日 \d+日/.test(recap), "5. kept: 先月のまとめ's 「お休み 1日」 and 「ぜんぶできた日 ○日」", recap);

  // 6. after a reload: the same; the pass, the お休みの日 and every day kept
  await p.reload(); await wait(p, 900);
  const l6 = await look(p), all = await ls(p, "routineDays");
  ok(calOk(l6) && statsOk(l6) && l6.took === "ふだんは 7:10ごろに、ぜんぶ終わっています", "6. after a reload: the same", l6);
  ok(all.length === DAYS.length + 1 && JSON.stringify(all.find((x) => x.id === today)?.skip) === '["r2"]' && REST.every((d) => all.find((x) => x.id === d)?.rest === true), "6. kept: the pass, the お休みの日, every day", all.length);
  ok(!p.errs.length && !p.real.length, "6. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 7. 320 wide, dark: the same, the sheet in the screen, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await q.locator("#rtFoot .link-btn[aria-haspopup='dialog']").click(); await wait(q, 400);
  const s7 = await sheet(q);
  ok(s7 && s7.open && !/休む項目|連続が途切れません/.test(s7.text) && s7.items.length === 3 && s7.keep === "やめる" && s7.fits, "7. 320 wide, dark: the sheet the same, in the screen", s7);
  await q.locator("#rt3PassAsk .ask-keep").click(); await wait(q, 300);
  await q.locator("#rtCalCard").scrollIntoViewIfNeeded(); await wait(q, 300);
  const l7 = await look(q);
  ok(calOk(l7) && statsOk(l7) && !l7.wide, "7. 320 wide, dark: the key and the records the same, no sideways scroll", l7);
  ok(!q.errs.length && !q.real.length, "7. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
