// からだ (the user's call, 2026-12-07: 「ダイエットのからだページの設定の「決めたサイズは、サイズのグラフに線で出て、あと何 cm
// かがわかります。」の文言を削除して」, the words only): the gear's からだ has no 「決めたサイズは、…わかります。」, the line with it,
// so right under サイズの目標's fields comes 寝る時刻のお知らせ's head, as close as はじめた日's head is to 目標's fields (no
// room left; 320 wide too). Kept: サイズの目標's head and its field (ウエスト alone since 2026-12-09; 76.0 as set), the goal set and emptied as
// before, and on the からだ page, サイズ's plot with the goal's line and 「目標 ○ cm まで、あと ○ cm」 under it. No sideways
// scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-07", Y1 = "2026-12-05", Y2 = "2026-12-06", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const GOALS = { id: "sizeGoals", waist: 76, updatedAt: T("2026-11-20", "09:00") };
const DATA = { weights: [
  { id: Y1, date: Y1, kg: 62.4, waist: 78, createdAt: T(Y1, "07:30") },
  { id: Y2, date: Y2, kg: 62.2, waist: 77.8, createdAt: T(Y2, "07:30") },
], settings: [GOALS] };
const WORDS = "決めたサイズは、サイズのグラフに線で出て、あと何 cm かがわかります。".replace(/\s+/g, "");
const GOAL_KINDS = ["ウエスト"]; // (サイズの目標: ウエスト alone since 2026-12-09, the user's call)
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const goals = async (p) => (await ls(p, "settings")).find((x) => x.id === "sizeGoals") || null;
// the gear's からだ: サイズの目標's head and fields, what comes next under them and how far, the same for 目標's fields, the
// sheet's words, sideways
const look = (p) => p.evaluate(() => {
  const shown = (n) => !!n && !n.hidden && getComputedStyle(n).display !== "none" && n.offsetHeight > 0;
  const next = (x) => { let n = x.nextElementSibling; while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (x) => { const n = next(x); return n ? Math.round(n.getBoundingClientRect().top - x.getBoundingClientRect().bottom) : null; };
  const g = document.getElementById("bodyGroup"), f = document.getElementById("bd2SizeGoalForm"), t = document.getElementById("wtTargetForm"), n = next(f);
  return { shown: shown(g), head: f.previousElementSibling?.textContent.trim() ?? null,
    goals: [...document.querySelectorAll("#bd2SizeGoalRows label")].map((l) => l.textContent.trim()), waist: document.getElementById("bd2SizeGoal-waist")?.value ?? null,
    next: n ? { cls: n.className, text: n.textContent.trim() } : null, gap: gap(f), tNext: next(t)?.textContent.trim() ?? null, tGap: gap(t),
    sheet: document.getElementById("daySheet").innerText.replace(/\s+/g, ""), side: document.documentElement.scrollWidth - innerWidth };
});
const said = (s) => s.sheet.includes(WORDS) || s.sheet.includes("決めたサイズは");
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);
  return p;
}
async function gear(p) { await p.click("#wtSettings"); await wait(p, 900); await p.locator("#bd2SizeGoalForm").scrollIntoViewIfNeeded(); await wait(p, 200); }
(async () => {
  const b = await chromium.launch();

  // 1. 393 wide, the gear's からだ: サイズの目標's head and ウエスト (76.0) as before; no 「決めたサイズは、…わかります。」;
  // right under its fields 寝る時刻のお知らせ's head, as close as はじめた日's head is to 目標's fields (no room left)
  const p = await device(b);
  await gear(p);
  let s = await look(p);
  ok(s.shown && s.head === "サイズの目標" && J(s.goals) === J(GOAL_KINDS) && s.waist === "76.0", "1. サイズの目標: its head and ウエスト (76.0), as before", { head: s.head, goals: s.goals, waist: s.waist });
  ok(!said(s), "1. no 「決めたサイズは、サイズのグラフに線で出て、あと何 cm かがわかります。」");
  ok(s.next?.cls === "group-head" && s.next.text === "サイズと体型写真のお知らせ" && s.tNext === "はじめた日" && s.gap === s.tGap, "1. right under its fields, サイズと体型写真のお知らせ's head (寝る時刻のお知らせ in 睡眠's settings since 2026-12-28), as close as はじめた日's is to 目標's (no room left)", { next: s.next, gap: s.gap, tNext: s.tNext, tGap: s.tGap });
  ok(s.side <= 0, "1. no sideways scroll", s.side);

  // 2. the goal set (ウエスト 74): kept; emptied: gone, the words not back; set again (76): kept
  await p.fill("#bd2SizeGoal-waist", "74"); await p.dispatchEvent("#bd2SizeGoal-waist", "change"); await wait(p, 400);
  let g = await goals(p);
  ok(g?.waist === 74, "2. ウエスト 74 set: kept", g);
  await p.fill("#bd2SizeGoal-waist", ""); await p.dispatchEvent("#bd2SizeGoal-waist", "change"); await wait(p, 400);
  g = await goals(p); s = await look(p);
  ok(!g && (await p.inputValue("#bd2SizeGoal-waist")) === "" && !said(s), "2. emptied: gone; the words not back", g);
  await p.fill("#bd2SizeGoal-waist", "76"); await p.dispatchEvent("#bd2SizeGoal-waist", "change"); await wait(p, 400);
  ok((await goals(p))?.waist === 76, "2. set again (76): kept", await goals(p));

  // 3. the からだ page: サイズ's plot (ウエスト), its goal's line and 「目標 76.0 cm まで、あと 1.8 cm」 under it, as before
  await p.click("#sheetDone"); await wait(p, 700);
  await p.locator("#sizeChart").scrollIntoViewIfNeeded(); await wait(p, 200);
  const note = await txt(p, "#sizeNote"), line = await p.$$eval("#sizeChart line.target", (x) => x.length);
  ok(note?.includes("目標 76.0 cm まで、あと 1.8 cm") && line === 1, "3. サイズ's plot: the goal's line, 「目標 76.0 cm まで、あと 1.8 cm」 under it, as before", { note, line });

  // 4. 320 wide: the same; no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await gear(q);
  s = await look(q);
  ok(s.shown && s.head === "サイズの目標" && J(s.goals) === J(GOAL_KINDS) && s.waist === "76.0" && !said(s), "4. 320 wide: サイズの目標's head and ウエスト (76.0), no 「決めたサイズは、…」", { head: s.head, goals: s.goals, waist: s.waist, said: said(s) });
  ok(s.next?.cls === "group-head" && s.next.text === "サイズと体型写真のお知らせ" && s.gap === s.tGap && s.side <= 0, "4. 320 wide: サイズと体型写真のお知らせ's head right under, no room left; no sideways scroll", { next: s.next, gap: s.gap, tGap: s.tGap, side: s.side });

  // 5. no errors; the real notification server never asked
  ok(!p.errs.length && !q.errs.length && !p.real.length && !q.real.length, "5. no page errors, the real notification server never asked", { errs: [...p.errs, ...q.errs], real: [...p.real, ...q.real] });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
