// 全体：使い方 carried on (the user's call, 2026-12-30, 「27をお願い」): the app shut half-way through 使い方 opens again at the stop it
// was on, page and all; before, 使い方 was over. After the setup and from 記録's 設定 both; a part pressed on the 目次 with its
// stops not in use there still; the 目次 gone back to, the 目次. Put away with ためしてみる: the capsule 使い方にもどる again, not the
// tour over the page; its ×, and it is over. ダイエット's part from before it still put back at its end. Through to おわりです,
// スキップ, とじる on the 目次 it opens on: nothing comes after. A stop no longer there: its part's first. A browser driven by a
// program and not asking: none of it. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, J, wait, device, open, again, ls, flag, st, tip, seen } = require("./kit");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + J(x) : "")); if (!c) fails++; };
const DONE = { onb: { done: 1 }, journal: [{ id: "j1", date: "2026-12-19", text: "例の日記A", createdAt: Date.parse("2026-12-19T21:00:00+09:00") }] };
const go = async (p, n = 1) => { for (let i = 0; i < n; i++) { await p.click("#obTourNext"); await wait(p, 260); } };
const toc = async (p) => { await p.evaluate(() => document.getElementById("obOpen").click()); await wait(p, 400); await p.evaluate(() => [...document.querySelectorAll("#obDlg button")].find((x) => x.textContent.includes("使い方だけ見る")).click()); await wait(p, 400); };
const part = async (p, name) => { await p.evaluate((name) => [...document.querySelectorAll("#obTipList button")].find((x) => x.querySelector(".t").textContent.trim() === name).click(), name); await wait(p, 350); };
const at = (t, ch, title, count) => t.open && t.ch === ch && t.title === title && t.count === count;
(async () => {
  const b = await chromium.launch(), all = [];
  // 1. a first launch: the setup through, 使い方 straight on; shut on its 7th stop
  let p = await device(b); all.push(p);
  await open(p, { onb: { step: "done", kinds: [] } }); await wait(p, 300);
  for (let i = 0; i < 3 && !(await st(p)).tour; i++) { await p.click("#obNext"); await wait(p, 500); }
  let t = await tip(p);
  ok(at(t, "つみあげる", "きょうのタイル", "1 / 5"), "1. the setup through: 使い方 at its first stop", t);
  await go(p, 6); t = await tip(p);
  ok(at(t, "カレンダー", "予定を追加", "2 / 5") && t.tab === "calendar", "1. six on: カレンダー's 2nd", t);
  await again(p); t = await tip(p);
  ok(at(t, "カレンダー", "予定を追加", "2 / 5") && t.tab === "calendar" && t.hole && !(await st(p)).open, "1. shut and opened again: there still, its place lit, no setup", { t, f: await flag(p) });
  await go(p); t = await tip(p);
  ok(t.ch === "カレンダー" && t.count === "3 / 5", "1. 次へ: the 3rd", t);
  await p.click("#obTourBack"); await wait(p); await p.click("#obTourBack"); await wait(p); await again(p); t = await tip(p);
  ok(t.ch === "カレンダー" && t.count === "1 / 5", "1. 戻る twice, shut: the 1st", t);
  // 2. the 目次 gone back to from it: the 目次; スキップ: over
  await p.click("#obTourToc"); await wait(p); await again(p); t = await tip(p);
  ok(t.open && t.title === "使い方" && t.list.length === 11, "2. shut on the 目次 gone back to: the 目次", t);
  await part(p, "目標"); await p.click("#obTourEnd"); await wait(p, 500); await again(p); t = await tip(p);
  ok(!t.open && !t.resume && !("tour" in (await flag(p))) && typeof (await flag(p)).done === "number", "2. スキップ: over, nothing comes after", { t, f: await flag(p) });
  await p.context().close();

  // 3. from 記録's 設定, a device in use, ダイエット's part 運動: the 目次 alone leaves nothing; a part begun from it does, with
  // all its stops, the kinds in use being another
  p = await device(b); all.push(p);
  await open(p, { ...DONE, dietPart: undefined, settings: [{ id: "recRemind", on: false, kinds: ["journal"], updatedAt: 1 }] }); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await again(p);
  await toc(p); await again(p); t = await tip(p);
  ok(!t.open && !("tour" in (await flag(p))), "3. shut on the 目次 it opens on: nothing after", { t, f: await flag(p) });
  await toc(p); await part(p, "ダイエット"); await go(p, 3); t = await tip(p);
  ok(at(t, "ダイエット", "食事", "4 / 10"), "3. ダイエット from the 目次, the 4th of 10", t);
  await again(p); t = await tip(p);
  ok(at(t, "ダイエット", "食事", "4 / 10") && t.tab === "diet", "3. shut and opened again: the 4th of 10 still", { t, f: await flag(p) });
  // 4. ためしてみる, shut: the capsule, the page free; back to the stop; put away again, its ×: over, 運動 as before it
  await p.click("#obTourTry"); await wait(p, 400); await again(p); t = await tip(p);
  ok(!t.open && t.resume, "4. put away with ためしてみる, shut: the capsule, no tour over the page", { t, f: await flag(p) });
  await p.click("#obResumeGo"); await wait(p, 500); t = await tip(p);
  ok(at(t, "ダイエット", "食事", "4 / 10") && !t.resume, "4. 使い方にもどる: the same stop", t);
  await p.click("#obTourTry"); await wait(p, 400); await again(p); await p.click("#obResumeX"); await wait(p, 400);
  const was = await p.evaluate((P) => localStorage.getItem(P + "dietPart"), P); await again(p); t = await tip(p);
  ok(!t.open && !t.resume && was === "workout" && !("tour" in (await flag(p))), "4. its ×: over, ダイエット at 運動 as before the tour", { t, was, f: await flag(p) });
  // 5. a stop no longer there: its part's first; the last one, おわりです: over
  await p.evaluate((P) => localStorage.setItem(P + "onb", JSON.stringify({ done: 1, tour: { c: "settings", t: "もうないところ", all: "settings", parts: null, held: false } })), P); await again(p); t = await tip(p);
  ok(at(t, "設定とバックアップ", "バックアップと記録の設定", "1 / 2"), "5. a stop no longer there: its part's first", t);
  await go(p); t = await tip(p); const f = await flag(p); await again(p); const t2 = await tip(p);
  ok(t.title === "おわりです" && !("tour" in f) && !t2.open, "5. shut on おわりです: nothing after", { t, f, t2 });
  // 6. words that are no place at all: the 目次; the records as they were
  await p.evaluate((P) => localStorage.setItem(P + "onb", JSON.stringify({ done: 1, tour: { c: 5 } })), P); await again(p); t = await tip(p);
  ok(t.open && t.title === "使い方" && t.list.length === 11, "6. a mark not understood: the 目次", t);
  await p.click("#obTourEnd"); await wait(p, 400);
  ok(((await ls(p, "journal")) || []).length === 1, "6. the records as they were");
  await p.context().close();

  // 7. a browser driven by a program, not asking: none of it; 320 wide and dark: carried on, no sideways scroll
  p = await device(b, { onboard: false }); all.push(p);
  await open(p, { ...DONE, onb: { done: 1, tour: { c: "calendar", t: "予定を追加" } } }); t = await tip(p);
  ok(!t.open && !t.resume && await seen(p, "#homeTiles"), "7. not asking: no tour", t);
  await p.context().close();
  p = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" }); all.push(p);
  await open(p, DONE); await toc(p); await part(p, "カレンダー"); await go(p); await again(p); t = await tip(p);
  const side = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  ok(at(t, "カレンダー", "予定を追加", "2 / 5") && side <= 0, "7. 320 wide, dark: carried on, no sideways scroll", { t, side });

  ok(all.every((q) => !q.errs.length && !q.real.length), "8. no page errors, the real notification server never asked", all.map((q) => [q.errs, q.real]));
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
