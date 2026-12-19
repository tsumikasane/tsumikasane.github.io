// ルーティーン (the user's call, 2026-12-13: 「「ぜんぶできました（2日連続）」の文言を削除して」): under the list, on a day all
// done, 「ぜんぶできました（○日連続）」 is no more, today or a day before, nor read by VoiceOver. What is like it stays: the
// confetti when the last is checked (its word at the bottom, 「…ぜんぶできました（○日連続）」: taken out too at the user's call,
// 2026-12-19, 「107、108,109をお願い」; each item's 「○日連続」: taken out too, 2026-12-13), the count. (「のこり ○ 項目・約○分」
// when an item had its minutes: taken out with かかる時間, 2026-12-13.) The records as they were. 320 wide and dark the same. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-13", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-11-01") }, { id: "r2", name: "読書", order: 1, createdAt: T("2026-11-01") },
  { id: "r3", name: "単語", order: 2, mins: 10, createdAt: T("2026-11-01") }];
const day = (d, done) => ({ id: d, date: d, done, at: Object.fromEntries(done.map((id) => [id, T(d, "07:10")])), updatedAt: T(d, "07:10") });
const DAYS = [day("2026-12-11", ["r1", "r2", "r3"]), day("2026-12-12", ["r1", "r2", "r3"])];
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate((k) => JSON.parse(localStorage.getItem("tsumikasane:" + k) || "[]"), k);
const foot = (p) => p.evaluate(() => { const f = document.getElementById("rtFoot"); return { text: (f?.innerText || "").replace(/\s+/g, " ").trim(), all: f?.textContent || "", line: f?.querySelector(".rt-all")?.innerText.replace(/\s+/g, " ").trim() ?? null }; });
const said = (p) => p.evaluate(() => document.querySelector("#status")?.textContent || "");
const row = (p, id) => p.locator(`#rtList li[data-rt="${id}"]`);
const check = async (p, id) => { await row(p, id).locator(".check").first().click(); await wait(p, 450); };
const GONE = /ぜんぶできました|日連続/;
async function device(b, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { routines: ITEMS, routineDays: DAYS }, "routine"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  // 1. two of three checked: no line under the list (「のこり 1 項目・約10分」 taken out with かかる時間, 2026-12-13)
  await check(p, "r1"); await check(p, "r2");
  let f = await foot(p);
  ok(f.line === null && !/のこり\s*\d|約\s*\d+\s*分/.test(f.all), "1. one left: no 「のこり 1 項目・約10分」 (かかる時間 taken out)", f);
  // 2. the last checked: all done, nothing said under the list (nor read by VoiceOver); the cheer at the bottom and the count kept (each item's 「○日連続」 taken out too)
  await check(p, "r3");
  f = await foot(p);
  const cnt = await p.evaluate(() => document.getElementById("rtCount")?.innerText.replace(/\s+/g, " ").trim());
  ok(f.line === null && !GONE.test(f.all) && !(await p.locator("#rtFoot .rt-all").count()), "2. all done: no 「ぜんぶできました（3日連続）」 under the list, nor in what VoiceOver reads", f);
  const s = await said(p);
  ok(!s.includes("ぜんぶできました") && !/（\d+日連続）/.test(s) && await p.evaluate(() => !!document.querySelector("canvas.confetti")), "2. the confetti kept; its word at the bottom (「きょうのルーティーンをぜんぶできました（3日連続）」): taken out too (2026-12-19)", s);
  const r1 = (await row(p, "r1").innerText()).replace(/\s+/g, "");
  ok(cnt === "3 / 3" && !r1.includes("日連続"), "2. the count 3 / 3 kept; no 「3日連続」 on ストレッチ's row", { cnt, r1 });
  // 3. unchecked: still no line; checked again: none
  await check(p, "r3");
  f = await foot(p);
  ok(f.line === null && !/のこり\s*\d|約\s*\d+\s*分/.test(f.all) && f.text.includes("項目をパスする"), "3. unchecked: no line under the list, the tools kept", f);
  await check(p, "r3");
  f = await foot(p);
  ok(f.line === null && !GONE.test(f.all), "3. checked again: nothing under the list", f);
  // 4. a day before, all done: nothing under the list either
  await goDay(p, "2026-12-12");
  f = await foot(p);
  const head = await p.evaluate(() => document.getElementById("rtHead")?.innerText.trim());
  ok(head === "12月12日（土）のルーティーン" && f.line === null && !GONE.test(f.all), "4. 12月12日 (all done): nothing under the list", { head, f });
  // 5. the records as they were (today's checks put in)
  const days = await ls(p, "routineDays");
  const done = (d) => [...(days.find((x) => x.id === d)?.done || [])].sort().join("+");
  ok(done("2026-12-11") === "r1+r2+r3" && done("2026-12-12") === "r1+r2+r3" && done(today) === "r1+r2+r3", "5. the records as they were", days.map((x) => x.id + ":" + x.done.join("+")));
  // 6. reloaded: the same
  await p.reload(); await wait(p, 900);
  f = await foot(p);
  ok(f.line === null && !GONE.test(f.all) && (await p.evaluate(() => document.getElementById("rtCount")?.innerText.replace(/\s+/g, " ").trim())) === "3 / 3", "6. reloaded: nothing under the list, 3 / 3", f);
  ok(!p.errs.length && !p.real.length, "7. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 8. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await check(q, "r1"); await check(q, "r2"); await check(q, "r3");
  f = await foot(q);
  const wide = await q.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  ok(f.line === null && !GONE.test(f.all) && !wide, "8. 320 wide, dark: nothing under the list, no sideways scroll", { f, wide });
  ok(!q.errs.length && !q.real.length, "8. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
