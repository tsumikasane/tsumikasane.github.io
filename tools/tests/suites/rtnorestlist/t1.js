// ルーティーン (the user's calls, 2026-12-12): in the gear, お休みの予定 taken out whole —
// first 「「お休みの予定はありません。旅行やテスト期間などに。決めた日はお休みになり、連続は途切れません。ルーティーンの
// お知らせも届きません。」機能を削除して」 (its list, each span with やめる, and the words under it), then 「「お休みの予定
// はじめ おわり お休みにする」機能を削除して」 (its heading and form). None of it in the gear, nothing empty left where it
// was (週のまとめ, before it, kept); the days set お休み before kept. After a reload, 320 wide and dark the same;
// no errors; the real notification server never asked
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
const WORDS = /お休みの予定|お休みにする|旅行やテスト期間|お休みになり、連続は途切れません|ルーティーンのお知らせも届きません/;
// the gear, open: none of お休みの予定; what follows 週のまとめ (where it was; the words under 週のまとめ while off are gone
// too, 2026-12-12, so the line under it is hidden then and passed over)
const look = (p) => p.evaluate(() => {
  const grp = document.getElementById("rtGroup"), form = document.getElementById("rt3WeekForm");
  const shown = (e) => !!e && !e.closest("[hidden]") && e.getClientRects().length > 0;
  let last = form; while (last?.nextElementSibling?.id === "rt3WeekFoot" && shown(last.nextElementSibling)) last = last.nextElementSibling;
  let after = last?.nextElementSibling; while (after && !shown(after)) after = after.nextElementSibling;
  const fb = last?.getBoundingClientRect(), ab = after?.getBoundingClientRect();
  return { text: grp.innerText, parts: ["rt3RestForm", "rt3RestFrom", "rt3RestTo", "rt3RestList"].filter((id) => document.getElementById(id)),
    heads: [...grp.querySelectorAll("h3.group-head")].map((h) => h.textContent.trim()),
    yame: [...grp.querySelectorAll("button")].filter((x) => /^(やめる|お休みにする)$/.test(x.textContent.trim()) && shown(x)).length,
    form: shown(form),
    after: after ? { tag: after.tagName, cls: after.className, text: after.textContent.trim().slice(0, 16), gap: Math.round(ab.top - fb.bottom), h: Math.round(ab.height), shown: shown(after) } : null,
    empty: [...grp.children].filter((k) => shown(k) && k.getBoundingClientRect().height > 0 && !k.textContent.trim() && !k.querySelector("input,select,button,svg,img,li")).map((k) => k.tagName + "." + k.className),
    wide: document.documentElement.scrollWidth > innerWidth };
});
// none of it; after 週のまとめ, either nothing or something with words of its own at an ordinary distance
const good = (g) => !WORDS.test(g.text) && !g.parts.length && !g.heads.includes("お休みの予定") && !g.yame && g.form && !g.empty.length
  && (!g.after || !g.after.shown || (g.after.h > 0 && g.after.text && g.after.gap >= 0 && g.after.gap <= 40)) && !g.wide;
const gear = async (p) => { await p.click("#rtSettings"); await wait(p, 500); await p.locator("#rt3WeekForm").scrollIntoViewIfNeeded(); await wait(p, 200); return look(p); };
const shut = async (p) => { await p.keyboard.press("Escape"); await wait(p, 400); };

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  const g1 = await gear(p);
  // 1. no お休みの予定: no heading, no はじめ・おわり・お休みにする, no list (no 「お休みの予定はありません。」, no やめる), no words under it
  ok(!g1.parts.length && !g1.heads.includes("お休みの予定") && !g1.yame && !WORDS.test(g1.text), "1. no お休みの予定 in the gear (heading, はじめ・おわり・お休みにする, its list, the words under it)", g1);
  // 2. nothing empty left where it was; 週のまとめ before it kept
  ok(good(g1), "2. nothing empty where it was (週のまとめ kept, no gap)", g1);
  // 3. the days set before stay お休み
  ok((await rests(p)) === "2026-12-20,2026-12-21,2026-12-22", "3. the days set before (12/20〜12/22): still お休み", await rests(p));
  await shut(p);
  // 4. after a reload: the same
  await p.reload(); await wait(p, 900);
  const g4 = await gear(p);
  ok(good(g4) && (await rests(p)) === "2026-12-20,2026-12-21,2026-12-22", "4. after a reload: the same", g4);
  await shut(p);
  ok(!p.errs.length && !p.real.length, "4. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const g5 = await gear(q);
  ok(good(g5) && (await rests(q)) === "2026-12-20,2026-12-21,2026-12-22", "5. 320 wide, dark: the same, no sideways scroll", g5);
  await shut(q);
  ok(!q.errs.length && !q.real.length, "5. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
