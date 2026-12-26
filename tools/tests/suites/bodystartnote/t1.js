// からだ (the user's call, 2026-12-05: 「ダイエットのからだページの設定の「からだの「はじめてから」は、この日から数えます。空に
// すると、最初に体重を記録した日からになります。」という文言を削除して」): with はじめた日 set, its words gone from the
// gear's はじめた日 and their line hidden; the day held (on wheels since 2026-12-08, the capsule saying it), はじめてから
// counting from it, as before. The day changed as before (a wheel turned). (はずす, which took it away: taken out at the
// user's call, 2026-12-17, tools/REMOVED.md.) With none set, no words under it either (「決めるまでは、最初に体重を記録した日
// （○月○日（○））から数えます。」 taken out at the user's call, 2026-12-08);
// with no weight, 「からだの「はじめてから」を数えはじめる日です。」 taken out at the user's call too (2026-12-10): no words under
// it then either, the line hidden. The day kept in 設定 (dietStart) as it was. No errors;
// the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-04", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const START = { id: "dietStart", date: "2026-11-01", updatedAt: T("2026-11-01", "09:00") };
const WEIGHTS = ["2026-10-20", "2026-11-01", "2026-11-20", DAY].map((d, i) => ({ id: d, date: d, kg: [64, 63.6, 62.8, 62.2][i], createdAt: T(d, "07:30") }));
const GONE = ["この日から数えます", "空にすると、最初に体重を記録した日からになります", "決めるまでは", "最初に体重を記録した日（"];
const w = (s) => (s ?? "").replace(/\s+/g, "");
const setting = (p, id) => p.evaluate(({ P, id }) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id) || null), { P, id });
// 設定's はじめた日: its head, the day held (the hidden field) and the capsule saying it, the words under it (null when
// hidden), all the sheet's words
const group = (p) => p.evaluate(() => {
  const f = document.getElementById("dt4Start"), foot = document.getElementById("dt4StartFoot"), form = document.getElementById("dt4StartForm");
  return { head: form.previousElementSibling?.textContent.trim(), label: form.querySelector("label")?.textContent.trim(), value: f.value, pill: document.getElementById("dt4StartPill").textContent,
    foot: foot.hidden || !foot.offsetParent ? null : foot.innerText.replace(/\s+/g, ""), footText: foot.textContent, sheet: document.getElementById("daySheet").innerText.replace(/\s+/g, "") };
});
// はじめてから on the からだ page: the days and the words under it
const since = (p) => p.evaluate(() => { const b = document.getElementById("dt4Since"); return b && !b.hidden ? b.innerText.replace(/\s+/g, "") : null; });
async function device(b, data) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);
  return p;
}
async function gear(p) { await p.click("#wtSettings"); await wait(p, 900); await p.locator("#dt4StartPill").scrollIntoViewIfNeeded(); }
// a wheel turned to an option, as a flick that comes to rest there
async function turn(p, id) {
  await p.evaluate((id) => { const it = document.getElementById(id), col = it.parentElement; col.scrollTop = it.offsetTop - col.firstElementChild.offsetTop; }, id);
  await wait(p, 450);
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b, { weights: WEIGHTS, settings: [START] });

  // 1. はじめてから on the からだ page, as before: from 11月1日（日）, 34日目
  let s = await since(p);
  ok(s && s.startsWith("はじめてから34日目") && s.includes("11月1日（日）から数えています。") && s.includes("始めた日を変える"), "1. はじめてから: from 11月1日（日）, 34日目, as before", s);

  // 2. the gear's はじめた日: the day held, the capsule saying 2026/11/01; no words under it, the line hidden
  await gear(p);
  let g = await group(p);
  ok(g.head === "はじめた日" && g.label === "ダイエットを始めた日" && g.value === "2026-11-01" && g.pill === "2026/11/01", "2. 設定's はじめた日: 2026-11-01 held, the capsule saying 2026/11/01", g);
  ok(g.foot === null && g.footText === "" && !GONE.some((x) => g.sheet.includes(x)), "2. no 「からだの「はじめてから」は、この日から数えます。空にすると、…」, its line hidden", { foot: g.foot, footText: g.footText });

  // 3. the day changed (2026-11-10, its wheel turned): kept; still no words under it; はじめてから from it
  await p.click("#dt4StartPill"); await wait(p, 600); await turn(p, "dt4StartD-2026-11-10");
  g = await group(p);
  ok((await setting(p, "dietStart"))?.date === "2026-11-10" && g.foot === null && !GONE.some((x) => g.sheet.includes(x)), "3. changed to 2026-11-10: kept, still no words under it", { g: g.foot, set: await setting(p, "dietStart") });
  await p.click("#sheetDone"); await wait(p, 700);
  s = await since(p);
  ok(s && s.startsWith("はじめてから25日目") && s.includes("11月10日（火）から数えています。"), "3. はじめてから: from 11月10日（火）, 25日目", s);

  // 4. none set (はずす, which took it away, taken out 2026-12-17): 未設定; no words under it either (「決めるまでは、最初に
  // 体重を記録した日（10月20日（火））から数えます。」 taken out 2026-12-08), the line hidden
  const n = await device(b, { weights: WEIGHTS });
  await gear(n);
  g = await group(n);
  ok(!(await setting(n, "dietStart")) && g.value === "" && g.pill === "未設定" && g.foot === null && g.footText === "" && !GONE.some((x) => g.sheet.includes(x)), "4. none set: 未設定, no 「決めるまでは、最初に体重を記録した日（…）から数えます。」, its line hidden", { g, set: await setting(n, "dietStart") });
  await n.click("#sheetDone"); await wait(n, 700);
  s = await since(n);
  ok(s && s.startsWith("はじめてから46日目") && s.includes("10月20日（火）から数えています。") && s.includes("始めた日を決める"), "4. はじめてから: from the first weight's day (10月20日（火）)", s);
  ok(![p, n].some((x) => x.errs.length || x.real.length), "4. no page errors, the real notification server never asked", [p, n].map((x) => ({ errs: x.errs, real: x.real })));

  // 5. はじめた日 set and only opened: kept as it was
  const q = await device(b, { weights: WEIGHTS, settings: [START] });
  await gear(q);
  g = await group(q);
  ok(JSON.stringify(await setting(q, "dietStart")) === JSON.stringify(START) && g.foot === null, "5. the day kept in 設定 (dietStart) as it was, no words under it", await setting(q, "dietStart"));

  // 6. no weight, no day: 「からだの「はじめてから」を数えはじめる日です。」 taken out at the user's call (2026-12-10,
  // tools/REMOVED.md): nowhere, its line hidden; はじめた日 still there, 未設定
  const r = await device(b, {});
  await gear(r);
  g = await group(r);
  ok(g.value === "" && g.foot === null && g.footText === "" && !g.sheet.includes("を数えはじめる日です") && g.head === "はじめた日" && g.pill === "未設定", "6. no weight, no day: no 「からだの「はじめてから」を数えはじめる日です。」, its line hidden", g.foot);
  ok(!q.errs.length && !q.real.length && !r.errs.length && !r.real.length, "6. no page errors, the real notification server never asked", { q: q.errs, r: r.errs });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
