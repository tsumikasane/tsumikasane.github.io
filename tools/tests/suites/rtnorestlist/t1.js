// ルーティーン (the user's call, 2026-12-12: 「「お休みの予定はありません。旅行やテスト期間などに。決めた日はお休みになり、
// 連続は途切れません。ルーティーンのお知らせも届きません。」機能を削除して」): in the gear, お休みの予定's list (its spans, each
// with やめる, or 「お休みの予定はありません。」) and the words under it, taken out. Kept: the heading お休みの予定 and its form
// (はじめ・おわり・お休みにする), still making days お休み; the days set before, kept. No gap left after the form.
// After a reload, 320 wide and dark the same; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed, P } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-12", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-12-01") }, { id: "r2", name: "読書", order: 1, createdAt: T("2026-12-01") }];
// 12/10・12/11 done; 12/20〜12/22 set お休み before
const DAYS = ["2026-12-10", "2026-12-11"].map((d) => ({ id: d, date: d, done: ["r1", "r2"], at: { r1: T(d, "07:10"), r2: T(d, "21:30") }, updatedAt: T(d, "21:30") }))
  .concat(["2026-12-20", "2026-12-21", "2026-12-22"].map((d) => ({ id: d, date: d, done: [], at: {}, rest: true, updatedAt: 1 })));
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
const rests = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "routineDays") || "[]").filter((x) => x.rest).map((x) => x.date).sort().join(), P);
const WORDS = /お休みの予定はありません|旅行やテスト期間|お休みになり、連続は途切れません|ルーティーンのお知らせも届きません/;
// the gear, open: お休みの予定's heading, its form, what comes after it
const look = (p) => p.evaluate(() => {
  const grp = document.getElementById("rtGroup"), form = document.getElementById("rt3RestForm");
  const head = [...grp.querySelectorAll("h3.group-head")].find((h) => h.textContent.trim() === "お休みの予定");
  const after = form?.nextElementSibling, fb = form?.getBoundingClientRect(), ab = after?.getBoundingClientRect();
  const shown = (e) => !!e && !e.closest("[hidden]") && e.getClientRects().length > 0;
  return { text: grp.innerText, list: !!document.getElementById("rt3RestList"), yame: [...grp.querySelectorAll("button")].filter((x) => x.textContent.trim() === "やめる" && shown(x)).length,
    head: shown(head), headNext: head?.nextElementSibling === form, form: shown(form),
    fields: [...(form?.querySelectorAll("label.flabel") || [])].map((l) => l.textContent.trim()).join(), btn: form?.querySelector("button[type=submit]")?.textContent.trim(),
    after: after ? { tag: after.tagName, cls: after.className, text: after.textContent.trim().slice(0, 16), gap: Math.round(ab.top - fb.bottom), h: Math.round(ab.height) } : null,
    wide: document.documentElement.scrollWidth > innerWidth };
});
// the form the last of it, or the next group's heading straight after it (no list, no words, no empty place between)
const good = (g) => !WORDS.test(g.text) && !g.list && !g.yame && g.head && g.headNext && g.form && g.fields === "はじめ,おわり" && g.btn === "お休みにする"
  && (!g.after || (g.after.tag === "H3" && /group-head/.test(g.after.cls) && g.after.h > 0 && g.after.gap >= 0 && g.after.gap <= 40)) && !g.wide;
const gear = async (p) => { await p.click("#rtSettings"); await wait(p, 500); await p.locator("#rt3RestForm").scrollIntoViewIfNeeded(); await wait(p, 200); return look(p); };
const shut = async (p) => { await p.keyboard.press("Escape"); await wait(p, 400); };

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  const g1 = await gear(p);
  // 1. no list (no 「お休みの予定はありません。」, no span, no やめる) and none of the words under it
  ok(!g1.list && !g1.yame && !WORDS.test(g1.text), "1. no お休みの予定's list nor 「旅行やテスト期間などに。…届きません。」", g1);
  // 2. kept: the heading and はじめ・おわり・お休みにする; nothing left after the form (no gap)
  ok(good(g1), "2. kept: お休みの予定 with はじめ・おわり・お休みにする; no gap after it", g1);
  // 3. the days set before stay お休み
  ok((await rests(p)) === "2026-12-20,2026-12-21,2026-12-22", "3. the days set before (12/20〜12/22): still お休み", await rests(p));
  // 4. the form still makes days お休み (12/24〜12/25), said, the fields emptied, no list showing up
  await p.fill("#rt3RestFrom", "2026-12-24"); await p.fill("#rt3RestTo", "2026-12-25"); await p.click("#rt3RestForm button[type=submit]"); await wait(p, 400);
  const said = await p.evaluate(() => document.getElementById("sheetStatus")?.innerText || "");
  const g4 = await look(p), f4 = await p.evaluate(() => [document.getElementById("rt3RestFrom").value, document.getElementById("rt3RestTo").value].join());
  ok((await rests(p)) === "2026-12-20,2026-12-21,2026-12-22,2026-12-24,2026-12-25" && /お休みにしました/.test(said) && f4 === "," && good(g4), "4. お休みにする: 12/24〜12/25 お休み, said, the fields emptied; still no list", { r: await rests(p), said, f4, g4 });
  await shut(p);
  // 5. after a reload: the same
  await p.reload(); await wait(p, 900);
  const g5 = await gear(p);
  ok(good(g5) && (await rests(p)) === "2026-12-20,2026-12-21,2026-12-22,2026-12-24,2026-12-25", "5. after a reload: the same", g5);
  await shut(p);
  ok(!p.errs.length && !p.real.length, "5. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 6. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const g6 = await gear(q);
  ok(good(g6) && (await rests(q)) === "2026-12-20,2026-12-21,2026-12-22", "6. 320 wide, dark: the same, no sideways scroll", g6);
  await shut(q);
  ok(!q.errs.length && !q.real.length, "6. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
