// ルーティーン (the user's call, 2026-12-13: 「「2日連続」の文言を表示する機能を削除してほしい」): an item's days in a row,
// 「○日連続」 on the line under it, no more, today or a day before, checked or not; no empty line left. What is like it
// was, 1つずつ進める's 「○日連続中」 and the cheer on a 節目 (「…が7日連続になりました」): taken out too, 2026-12-19. The records as they were. 320 wide
// and dark the same. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-13", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-11-01") }, { id: "r2", name: "読書", order: 1, createdAt: T("2026-11-01") },
  { id: "r3", name: "単語", order: 2, createdAt: T("2026-11-01") }];
const day = (d, done) => ({ id: d, date: d, done, at: Object.fromEntries(done.map((id) => [id, T(d, "07:10")])), updatedAt: T(d, "07:10") });
// ストレッチ 12/7〜12/12 (6 in a row: today's check makes 7), 読書 12/11〜12/12 (2), 単語 none
const DAYS = ["07", "08", "09", "10"].map((n) => day(`2026-12-${n}`, ["r1"])).concat([day("2026-12-11", ["r1", "r2"]), day("2026-12-12", ["r1", "r2"])]);
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate((k) => JSON.parse(localStorage.getItem("tsumikasane:" + k) || "[]"), k);
const rows = (p) => p.evaluate(() => [...document.querySelectorAll("#rtList li[data-rt]")].map((li) => ({ id: li.dataset.rt, text: li.innerText.replace(/\s+/g, ""), all: li.textContent, empty: [...li.querySelectorAll(".rt-sub")].some((s) => !s.innerText.trim()) })));
const none = (rs) => rs.length === 3 && rs.every((r) => !/日連続/.test(r.all) && !r.empty);
const said = (p) => p.evaluate(() => document.querySelector("#status")?.textContent || "");
const row = (p, id) => p.locator(`#rtList li[data-rt="${id}"]`);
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
  // 1. today, nothing checked yet: ストレッチ (6 in a row) and 読書 (2) say no 「○日連続」; no empty line under any
  let rs = await rows(p);
  ok(none(rs), "1. no 「○日連続」 under any item (nor read by VoiceOver), no empty line", rs);
  // 2. ストレッチ checked, its 7th day: still none on the row; the 節目's cheer kept
  await row(p, "r1").locator(".check").first().click(); await wait(p, 500);
  rs = await rows(p);
  const s = await said(p);
  ok(none(rs), "2. checked: no 「7日連続」 on its row", rs);
  ok(!s.includes("連続になりました"), "2. the 節目's cheer at the bottom: taken out (2026-12-19)", s);
  // 3. 1つずつ進める: 読書's 「2日連続中」 taken out too (the user's call, 2026-12-19, 「107、108,109をお願い」)
  await p.locator("#rtFoot button", { hasText: "1つずつ進める" }).click(); await wait(p, 400);
  const step = await p.evaluate(() => ({ open: !!document.getElementById("rt2Step")?.open, name: document.getElementById("rt2StepName")?.innerText.trim(), sub: document.getElementById("rt2StepSub")?.innerText.replace(/\s+/g, "") }));
  ok(step.open && step.name === "読書" && !(step.sub || "").includes("日連続"), "3. 1つずつ進める: 読書's 「2日連続中」 no more", step);
  await p.keyboard.press("Escape"); await wait(p, 300);
  // 4. a day before (12/12): none there either
  await goDay(p, "2026-12-12");
  rs = await rows(p);
  const head = await p.evaluate(() => document.getElementById("rtHead")?.innerText.trim());
  ok(head === "12月12日（土）のルーティーン" && none(rs), "4. 12月12日: no 「○日連続」, no empty line", { head, rs });
  // 5. the records as they were (today's check put in)
  const days = await ls(p, "routineDays");
  const done = (d) => [...(days.find((x) => x.id === d)?.done || [])].sort().join("+");
  ok(["07", "08", "09", "10"].every((n) => done(`2026-12-${n}`) === "r1") && done("2026-12-11") === "r1+r2" && done("2026-12-12") === "r1+r2" && done(today) === "r1", "5. the records as they were", days.map((x) => x.id + ":" + x.done.join("+")));
  // 6. reloaded: the same
  await p.reload(); await wait(p, 900);
  rs = await rows(p);
  ok(none(rs), "6. reloaded: none", rs);
  ok(!p.errs.length && !p.real.length, "7. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 8. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await q.locator('#rtList li[data-rt="r1"] .check').first().click(); await wait(q, 500);
  rs = await rows(q);
  const wide = await q.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  ok(none(rs) && !wide, "8. 320 wide, dark: none, no empty line, no sideways scroll", { rs, wide });
  ok(!q.errs.length && !q.real.length, "8. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
