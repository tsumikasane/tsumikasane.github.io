// つみあげる (the user's call, 2026-12-04: 「つみあげるページのダイエットについて、からだと食事と運動全てが完了したら完了の方に
// 送られるように修正して」): ダイエット's tile goes to 完了 once its からだ (today's 体重), 食事 (recorded today) and 運動
// (today's menu all done) are all done, as its ✓; not by being opened (nor kept as opened), nor by one or two of them, as
// each took it there before. Taken back, back to まだ; opened before (kept by an earlier version) not read. A day without
// a menu (its 運動 完了 by itself): 体重 and 食事 enough. Other tiles as before: 日記 by being opened, きょうの運動's
// tile in ダイエット's 運動 since the user's call, 2026-12-22 (homedietmove): 運動 how many of the menu are done (0 / 4), 休み
// with no menu, not 未完了 or 完了. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const { toTile } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
// a Friday: its menu (the app's own) a run of 4 km and three moves of 3 sets
const DAY = "2026-12-04", Y = "2026-12-03", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const RUN = { id: "w1", date: DAY, type: "ランニング", km: 4, minutes: 26, createdAt: T(DAY, "07:00") };
const MOVE = (id, exercise) => ({ id, date: DAY, type: "筋トレ", exercise, sets: 3, kg: 20, reps: 20, createdAt: T(DAY, "18:00") });
const WEIGHT = { id: DAY, date: DAY, kg: 61.8, createdAt: T(DAY, "07:30") };
// 睡眠: ダイエット's 4th part since 2026-12-28 (the user's call), so done with it too
const SLEEP = { id: DAY, date: DAY, bed: "23:30", wake: "07:00", createdAt: T(DAY, "07:00") };
const MEAL = { id: "m1", date: DAY, slot: "朝食", text: "パンとたまご", createdAt: T(DAY, "08:00") };
const setting = (p, id) => p.evaluate(({ P, id }) => JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id) || null, { P, id });
const add = (p, k, rec) => p.evaluate(({ P, k, rec }) => { const l = JSON.parse(localStorage.getItem(P + k) || "[]"); l.push(rec); localStorage.setItem(P + k, JSON.stringify(l)); }, { P, k, rec });
const drop = (p, k, id) => p.evaluate(({ P, k, id }) => localStorage.setItem(P + k, JSON.stringify(JSON.parse(localStorage.getItem(P + k) || "[]").filter((x) => x.id !== id))), { P, k, id });
// ダイエット's tile: the part it is in (after a reload: the app opened afresh), its three columns, its ✓
const again = async (p) => { await p.reload(); await p.waitForTimeout(900); };
const look = async (p) => ({ part: await toTile(p, "diet"), ...(await p.evaluate(() => {
  const t = document.querySelector('#homeTiles > .tile[data-tile="diet"]');
  return { cols: t ? [...t.querySelectorAll(".dt-col")].map((c) => (c.querySelector(".dt-wo-head") || c).innerText.replace(/\s+/g, " ").trim()) : null, check: !!t?.classList.contains("h2-done") };
})) });
async function open(b, data) {
  const p = await phone(b, new Date(`${DAY}T10:00:00+09:00`), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "home"); await p.waitForTimeout(900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await open(b, { weights: [{ id: Y, date: Y, kg: 62.0, createdAt: T(Y, "07:30") }] });

  // 1. nothing today: まだ
  let s = await look(p);
  ok(s.part === "todo" && !s.check && s.cols?.[3] === "運動 0/ 4", "1. nothing today: まだ, no ✓", s);

  // 2. opened, its head and then its からだ: still まだ, not kept as opened. 日記 opened: 完了 as before (each found in the
  // part it is in before it is pressed)
  await p.click('.tile[data-tile="diet"] .tile-head'); await p.waitForTimeout(700);
  ok((await p.evaluate(() => document.documentElement.dataset.tab)) === "diet", "2. ダイエット's head: its page");
  await p.click('.menu button[data-tab="home"]'); await p.waitForTimeout(2600);
  const head = await toTile(p, "diet");
  await p.locator('.tile[data-tile="diet"] .dt-col').first().click(); await p.waitForTimeout(700);
  await p.click('.menu button[data-tab="home"]'); await p.waitForTimeout(2600);
  await toTile(p, "journal");
  await p.click('.tile[data-tile="journal"] .tile-head'); await p.waitForTimeout(700);
  await p.click('.menu button[data-tab="home"]'); await p.waitForTimeout(2600);
  s = await look(p);
  const hd = await setting(p, "homeDone");
  ok(head === "todo" && s.part === "todo" && !(hd?.keys || []).includes("diet"), "2. ダイエット opened (its head, its からだ): still まだ, not kept as opened", { head, s, hd });
  ok((await toTile(p, "journal")) === "done" && (hd?.keys || []).includes("journal"), "2. 日記 opened: 完了, as before", hd);

  // 3–5. one of them, two, the menu half done: still まだ. No きょうの運動 (in ダイエット's 運動, 2026-12-22)
  await add(p, "weights", WEIGHT); await again(p);
  s = await look(p);
  ok(s.part === "todo" && !s.check && s.cols?.[0] === "からだ 61.8kg", "3. today's 体重 alone: still まだ", s);
  await add(p, "meals", MEAL); await again(p);
  s = await look(p);
  ok(s.part === "todo" && !s.check && s.cols?.[1] === "食事 記録済み", "4. 体重 and 食事: still まだ", s);
  await add(p, "workouts", RUN); await add(p, "workouts", MOVE("w2", "ヒップアダクション")); await add(p, "workouts", MOVE("w3", "チェストプレス")); await again(p);
  s = await look(p);
  ok(s.part === "todo" && !s.check && s.cols?.[3] === "運動 3/ 4", "5. 体重, 食事, the menu half done (運動 3 / 4): still まだ", s);
  ok((await toTile(p, "move")) === null, "5. no きょうの運動's tile, in まだ or 完了");

  // 6. the menu all done, 睡眠 still to come: まだ; 睡眠 too: the four done, in 完了 with its ✓
  await add(p, "workouts", MOVE("w4", "アブドミナルクランチ")); await again(p);
  s = await look(p);
  ok(s.part === "todo" && !s.check && s.cols?.[2] === "睡眠 未記録" && s.cols?.[3] === "運動 4/ 4", "6. からだ・食事・運動 done, 睡眠 not: still まだ", s);
  await add(p, "bodyDays", { ...SLEEP, wake: "" }); await again(p);
  s = await look(p);
  ok(s.part === "todo" && !s.check, "6. 寝た alone: still まだ", s);
  await drop(p, "bodyDays", DAY); await add(p, "bodyDays", SLEEP); await again(p);
  s = await look(p);
  ok(s.part === "done" && s.check && JSON.stringify(s.cols) === JSON.stringify(["からだ 61.8kg", "食事 記録済み", s.cols?.[2], "運動 4/ 4"]) && /^睡眠 7時間30分/.test(s.cols?.[2].replace(/\s+(?=[時分\d])/g, "").replace(/^睡眠/, "睡眠 ")), "6. からだ・食事・運動・睡眠 all done: 完了, its ✓", s);

  // 7. one taken back (the meal): back to まだ, no ✓
  await drop(p, "meals", "m1"); await again(p);
  s = await look(p);
  ok(s.part === "todo" && !s.check && s.cols?.[1] === "食事 未記録", "7. the meal taken back: back to まだ", s);
  ok(!p.errs.length && !p.real.length, "7. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 8. a day without a menu (運動 休み, done by itself), ダイエット opened before (an earlier version kept it): 体重 alone still まだ,
  // 体重 and 食事 完了
  const rest = { km: 0, run: "", theme: "", moves: [] };
  const q = await open(b, { weights: [WEIGHT], bodyDays: [SLEEP], settings: [{ id: "woMenu", days: Array.from({ length: 7 }, () => rest), updatedAt: T(DAY, "06:00") }, { id: "homeDone", day: DAY, keys: ["diet"], updatedAt: T(DAY, "09:00") }] });
  s = await look(q);
  ok(s.part === "todo" && !s.check && s.cols?.[3] === "運動 休み", "8. no menu, 体重 and 睡眠, opened before: still まだ", s);
  await add(q, "meals", MEAL); await again(q);
  s = await look(q);
  ok(s.part === "done" && s.check, "8. no menu: 体重, 睡眠 and 食事, 完了", s);
  ok(!q.errs.length && !q.real.length, "8. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
