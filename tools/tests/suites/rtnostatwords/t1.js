// ルーティーン (the user's call, 2026-12-12: 「「最近30日 1 / 1 日・いまの連続 1 日・最長 1 日・これまで 1 日 定着度 10%（1週間前から +10）
// 7日連続まで あと 6 日」この文言を削除して」): the words in 項目ごとの記録, taken out (words alone): none said; no gap.
// Kept: the name, its % and bar, the 節目 reached, 12週の記録を見る (at the right, opening its weeks).
// After a reload, 320 wide and dark the same; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-12", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const add = (d, n) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-11-30") }, { id: "r2", name: "読書", order: 1, createdAt: T("2026-12-11") }];
// ストレッチ: every day 11/30〜12/12 at 7:10 (13 in a row since it was added: 100%, 節目 7日; 「ふだん ○:○○ごろ」 taken out at the user's call, 2026-12-19); 読書: 12/11 alone (the day it was added: 100%, a run of 1, no 節目)
const DAYS = [];
for (let d = "2026-11-30"; d <= today; d = add(d, 1)) { const done = ["r1"].concat(d === "2026-12-11" ? ["r2"] : []); DAYS.push({ id: d, date: d, done, at: Object.fromEntries(done.map((id) => [id, T(d, id === "r1" ? "07:10" : "21:30")])), updatedAt: T(d, "07:10") }); }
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
const WORDS = /最近30日 ?\d|いまの連続|最長 ?\d|これまで ?\d|定着度|1週間前から|連続まで|あと ?\d+ ?日/;
// each item's record: its words, its parts, and how they sit
const look = (p) => p.evaluate(() => [...document.querySelectorAll("#rtStats > li.rt-stat")].map((li) => {
  const cs = getComputedStyle(li), lb = li.getBoundingClientRect(), kids = [...li.children], btn = li.querySelector(".rt2-grid-btn");
  const rs = kids.map((k) => k.getBoundingClientRect()), gaps = rs.slice(1).map((r, i) => Math.round(r.top - rs[i].bottom));
  return { text: li.innerText.replace(/\s+/g, " ").trim(), name: li.querySelector(".rt-stat-name")?.textContent.trim(), pct: li.querySelector(".rt-stat-pct")?.textContent.trim(),
    bar: li.querySelector(".bar-track i")?.style.width, medals: [...li.querySelectorAll(".rt2-medal")].map((m) => m.textContent).join(","),
    usual: li.querySelector(".rt4-stat")?.innerText.trim() ?? null, kids: kids.map((k) => k.className), empty: kids.filter((k, i) => rs[i].height < 1 || !k.textContent.trim() && !k.querySelector("i")).length,
    gaps, btn: btn?.textContent.trim(), right: btn ? Math.round(lb.right - parseFloat(cs.paddingRight) - btn.getBoundingClientRect().right) : null,
    wide: document.documentElement.scrollWidth > innerWidth };
}));
const good = (l) => l.length === 2 && l.every((x) => !WORDS.test(x.text) && !x.empty && Math.abs(x.right) <= 1 && x.btn === "12週の記録を見る" && x.gaps.every((g) => g >= -1 && g <= 7))
  && l[0].name === "ストレッチ" && l[0].pct === "100%" && l[0].bar === "100%" && l[0].medals === "7日" && l[0].usual === null && !/ふだん/.test(l[0].text)
  && l[1].name === "読書" && l[1].pct === "100%" && !l[1].medals && l[1].usual === null && l[1].kids.length === 3;

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  await p.locator("#rtStatsCard").scrollIntoViewIfNeeded(); await wait(p, 300);
  const l1 = await look(p);
  // 1. none of the words: 最近30日・いまの連続・最長・これまで, 定着度（1週間前から）, ○日連続まで あと ○ 日
  ok(l1.length === 2 && l1.every((x) => !WORDS.test(x.text)), "1. no 最近30日・いまの連続・最長・これまで, no 定着度, no ○日連続まで あと ○ 日", l1.map((x) => x.text));
  // 2. kept: the name, % and bar; ストレッチ's 節目 7日 (no ふだん: taken out 2026-12-19); 読書 with neither
  ok(good(l1), "2. kept: names, 100% and the bars, 節目 7日 (no ふだん); no gap, 12週の記録を見る at the right", l1);
  // 3. 12週の記録を見る opens its weeks and closes them
  await p.locator("#rtStats > li").first().locator(".rt2-grid-btn").click(); await wait(p, 300);
  const open = await p.evaluate(() => ({ grid: !!document.querySelector("#rtStats > li .rt2-grid"), btn: document.querySelector("#rtStats > li .rt2-grid-btn")?.textContent.trim() }));
  await p.locator("#rtStats > li").first().locator(".rt2-grid-btn").click(); await wait(p, 300);
  const shut = await p.evaluate(() => ({ grid: !!document.querySelector("#rtStats > li .rt2-grid"), btn: document.querySelector("#rtStats > li .rt2-grid-btn")?.textContent.trim() }));
  ok(open.grid && open.btn === "12週の記録を閉じる" && !shut.grid && shut.btn === "12週の記録を見る", "3. 12週の記録を見る opens and closes", { open, shut });
  // 4. after a reload: the same
  await p.reload(); await wait(p, 900);
  const l4 = await look(p);
  ok(good(l4), "4. after a reload: the same", l4);
  ok(!p.errs.length && !p.real.length, "4. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await q.locator("#rtStatsCard").scrollIntoViewIfNeeded(); await wait(q, 300);
  const l5 = await look(q);
  ok(good(l5) && l5.every((x) => !x.wide), "5. 320 wide, dark: the same, no sideways scroll", l5);
  ok(!q.errs.length && !q.real.length, "5. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
