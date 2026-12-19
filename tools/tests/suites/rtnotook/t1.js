// ルーティーン (the user's call, 2026-12-19: 「112をお願い」): the line under the list, かかった時間, no more: on a day all
// done 「○:○○〜○:○○・○分（ふだんより○分長い）」, and today still to do 「ふだんは ○:○○ごろに、ぜんぶ終わっています」. The
// times each was checked kept as before (in storage, and きょうのタイムライン); the confetti kept. A day gone by all done
// shows none either. Reloaded, 320 wide and dark the same. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-19", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-12-01", "09:00") },
  { id: "r2", name: "読書", order: 1, createdAt: T("2026-12-01", "09:00") },
  { id: "r3", name: "単語", order: 2, createdAt: T("2026-12-01", "09:00") }];
// 12/12〜12/18 all three, at 7:00, 7:10, 7:20 (so before, 「ふだんは 7:20ごろに…」 and a span of 20 minutes)
const DAYS = ["12", "13", "14", "15", "16", "17", "18"].map((n) => { const d = `2026-12-${n}`; return { id: d, date: d, done: ["r1", "r2", "r3"], at: { r1: T(d, "07:00"), r2: T(d, "07:10"), r3: T(d, "07:20") }, updatedAt: T(d, "07:20") }; });
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate((k) => JSON.parse(localStorage.getItem("tsumikasane:" + k) || "[]"), k);
const foot = (p) => p.evaluate(() => document.getElementById("rtFoot")?.innerText || "");
const page = (p) => p.evaluate(() => document.getElementById("sec-routine")?.innerText || "");
const GONE = /かかった時間|ぜんぶ終わっています|ふだんより|ふだんと同じくらい|\d{1,2}:\d\d〜\d{1,2}:\d\d/;
const none = async (p) => !(await p.locator(".rt6-took").count()) && !GONE.test(await foot(p)) && !GONE.test(await page(p));
const row = (p, id) => p.locator(`#rtList li[data-rt="${id}"]`);
const check = async (p, id, hm) => { await p.context().clock.setFixedTime(new Date(`${today}T${hm}:00+09:00`)); await row(p, id).locator(".check").first().click(); await wait(p, 450); };
const line = (p) => p.evaluate(() => { const c = document.getElementById("rt5LineCard"); return c && !c.hidden ? [...c.querySelectorAll("li")].map((li) => li.innerText.replace(/\s+/g, "")) : null; });
const confetti = (p) => p.evaluate(() => !!document.querySelector("canvas.confetti"));
async function device(b, o = {}) {
  const p = await phone(b, at("06:55", today), { deviceScaleFactor: 1, ...o });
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
  // 1. today, none checked yet: no 「ふだんは 7:20ごろに、ぜんぶ終わっています」; the tools under the list kept
  const tools = await p.evaluate(() => [...document.querySelectorAll("#rtFoot button")].map((x) => x.textContent.trim()));
  ok(await none(p), "1. still to do: no 「ふだんは ○:○○ごろに、ぜんぶ終わっています」", await foot(p));
  ok(tools.includes("1つずつ進める") && tools.includes("のこりをぜんぶチェック"), "1. the tools under the list kept", tools);
  // 2. two of three checked (7:00, 7:05): still none
  await check(p, "r1", "07:00"); await check(p, "r2", "07:05");
  ok(await none(p), "2. two of three: still no line", await foot(p));
  // 3. the last at 7:30: all done; no 「かかった時間 7:00〜7:30・30分（ふだんより10分長い）」; the confetti kept; the times kept
  await check(p, "r3", "07:30");
  const d3 = (await ls(p, "routineDays")).find((x) => x.id === today) || {};
  ok([...(d3.done || [])].sort().join() === "r1,r2,r3" && await confetti(p), "3. all done, the confetti kept", d3);
  ok(await none(p), "3. all done: no かかった時間", await foot(p));
  ok(d3.at?.r1 === T(today, "07:00") && d3.at?.r2 === T(today, "07:05") && d3.at?.r3 === T(today, "07:30"), "3. the times each was checked kept", d3.at);
  // 4. きょうのタイムライン kept (a like thing, not asked)
  const l4 = await line(p);
  ok(!!l4 && l4.some((x) => x.startsWith("7:00ストレッチやった")) && l4.some((x) => x.startsWith("7:30単語やった")), "4. きょうのタイムライン kept", l4);
  // 5. a day gone by, all done (12/15, 7:00〜7:20): none either
  await goDay(p, "2026-12-15");
  ok(await none(p), "5. 12/15 all done: no かかった時間", await foot(p));
  await goDay(p, today);
  // 6. reloaded: the same; every day kept
  await p.reload(); await wait(p, 900);
  const all = await ls(p, "routineDays");
  ok(await none(p) && all.length === DAYS.length + 1 && DAYS.every((d) => JSON.stringify(all.find((x) => x.id === d.id)?.at) === JSON.stringify(d.at)), "6. reloaded: no line; every day and its times kept", all.length);
  ok(!p.errs.length && !p.real.length, "7. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 8. 320 wide, dark: still to do, then one checked: no line; no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  ok(await none(q), "8. 320 dark: still to do, no 「ふだんは …」", await foot(q));
  await check(q, "r1", "07:00");
  const wide = await q.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  ok(await none(q) && !wide, "8. 320 dark: one checked, no line; no sideways scroll", { foot: await foot(q), wide });
  ok(!q.errs.length && !q.real.length, "8. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
