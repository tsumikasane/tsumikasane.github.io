// ダイエット その5 ①〜⑩, as a user would see and use them
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const status = (p) => p.evaluate(() => document.getElementById("status")?.textContent || "");
const WHEN = new Date("2026-11-14T08:00:00+09:00");
const base = () => ({ weights: D.weights(), meals: D.meals(), workouts: D.workouts(), bodyDays: D.bodyDays(), settings: D.settings() });
async function part(p, k) { await p.evaluate(({ P, k }) => localStorage.setItem(P + "dietPart", k), { P, k }); await p.reload(); await p.waitForTimeout(900); }
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, WHEN, { deviceScaleFactor: 1, permissions: ["clipboard-read", "clipboard-write"] });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.goto(process.env.URL0 || "http://localhost:8765/"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "meal"), P);
  await seed(p, base(), "diet");
  await part(p, "meal");

  // ① よく食べたもの: by 回数 トースト・ごはん (30 each) first; by カロリー 牛丼 or 定食 first
  let r = await txt(p, "#dt5Rank");
  ok(/よく食べたもの/.test(r) && /1 (トースト|ごはん)/.test(r) && /30 回/.test(r), "① by 回数", r);
  await p.locator("#dt5Rank button", { hasText: "kcal" }).click(); await p.waitForTimeout(200);
  r = await txt(p, "#dt5Rank .dt5-rank-list li");
  ok(/定食/.test(r) && /12,000 kcal/.test(r), "① by カロリー: 定食 15 × 800", r);
  // ② 区分ごとのカロリー: 朝 200 / 昼 725 / 夕 250 / 間食 400÷3 a day
  r = await txt(p, "#dt5Slots");
  ok(/朝食 15%/.test(r) && /昼食 55%/.test(r) && /間食 10%/.test(r), "② the shares", r);
  ok(/間食/.test(r) && /1日 平均 725 kcal/.test(r), "② 昼食 725 a day", r);
  // ③ the day's 食事 as words to copy (「この日の食事を文字でコピー」): taken out at the user's call (2026-12-06, tools/REMOVED.md)
  ok(!(await p.$("#dt5Copy")) && !(await p.evaluate(() => document.getElementById("part-meal").innerText.includes("この日の食事を文字でコピー"))), "③ gone");

  // ④〜⑦ 運動
  await part(p, "workout");
  // ⑤ no goal yet: a link; a goal of 3 days set
  ok(/今週の運動/.test(await txt(p, "#dt5WoGoal")) && /目標を決める/.test(await txt(p, "#dt5WoGoal")), "⑤ without a goal", await txt(p, "#dt5WoGoal"));
  await p.evaluate((P) => { const s = JSON.parse(localStorage.getItem(P + "settings")); s.push({ id: "woDaysGoal", days: 3, updatedAt: Date.now() }); localStorage.setItem(P + "settings", JSON.stringify(s)); }, P);
  await p.reload(); await p.waitForTimeout(900);
  r = await txt(p, "#dt5WoGoal");
  ok(/3 \/ 3 日/.test(r) && /今週の目標に届きました/.test(r) && /2 週続けて達成/.test(r), "⑤ 3 / 3, two weeks before too", r);
  // ④ 推定1RM: its line under 種目 as it was typed (推定1RM ○ kg・目安 …): taken out at the user's call (2026-12-17,
  // tools/REMOVED.md); its card (推定1RM（1回だけ挙げられる重さ）): taken out at the user's call (2026-12-19): none, nor its words
  r = await p.evaluate(() => ({ card: !!document.querySelector("#dt5RmCard, .dt5-rm"), words: /1回だけ挙げられる重さ|1〜12回のセットから計算した目安/.test(document.getElementById("part-workout").innerText) }));
  ok(!r.card && !r.words, "④ no 推定1RM card (taken out 2026-12-19)", r);
  await p.selectOption("#woType", "筋トレ"); await p.fill("#woExercise", "ベンチプレス"); await p.waitForTimeout(200);
  r = await p.evaluate(() => ({ line: !!document.querySelector("#dt5RmLine, .dt5-rm-line"), words: /推定1RM|目安 5回|10回 [\d.]+ kg/.test(document.getElementById("workoutForm").innerText) }));
  ok(!r.line && !r.words, "④ nothing under 種目 (taken out 2026-12-17)", r);
  // ⑥ ランのタイム予想: taken out at the user's call (2026-11-19, tools/REMOVED.md)
  ok(!(await p.$("#dt5Race")), "⑥ gone");
  // ⑦ インターバルタイマー: taken out at the user's call (2026-11-24, tools/REMOVED.md): no card, nor its もくじ's line; the
  // 秒 and 回 chosen before (settings hiit) kept
  await p.evaluate(({ P }) => { const k = P + "settings", l = JSON.parse(localStorage.getItem(k) || "[]").filter((x) => x.id !== "hiit"); l.push({ id: "hiit", work: 30, rest: 15, rounds: 6, updatedAt: 1 }); localStorage.setItem(k, JSON.stringify(l)); }, { P });
  await part(p, "workout");
  // (運動's もくじ: taken out itself at the user's call, 2026-12-05, tools/REMOVED.md; the page's words looked at)
  const wo7 = await txt(p, "#part-workout");
  ok(!(await p.$("#dt5Hiit")) && !(await p.$(".dt5-hi-phase")) && !/インターバル/.test(wo7) && wo7.length > 0 && (await ls(p, "settings")).find((x) => x.id === "hiit")?.rounds === 6, "⑦ インターバルタイマー gone, the 秒 and 回 kept", wo7.slice(0, 120));

  // ⑧〜⑩ からだ
  await part(p, "weight");
  // ⑧ 血圧・脈拍: taken out at the user's call (2026-11-24, tools/REMOVED.md): no card, nor its もくじ's line; what was put in
  // (bodyDays' sys, dia, pulse: the 13th's) kept
  // (its name looked for on the からだ part: からだ's もくじ taken out at the user's call, 2026-12-10, tools/REMOVED.md)
  const toc8 = await p.evaluate(() => document.getElementById("part-weight")?.innerText || ""), bps = (await ls(p, "bodyDays")).filter((x) => x.sys > 0);
  ok(!(await p.$("#dt5Vital")) && !(await p.$("#dt5Sys")) && !/血圧・脈拍/.test(toc8) && toc8.length > 0 && bps.length > 0, "⑧ 血圧・脈拍 gone, what was put in kept", [bps.length, toc8]);
  // ⑨ Mondays heavier
  r = await txt(p, "#dt5Wd");
  ok(/月曜がいちばん重め/.test(r), "⑨ Monday", r);
  // ⑩ against a week, a month, 3 months and a year
  r = await txt(p, "#dt5Ago");
  ok(/1週間前/.test(r) && /1か月前/.test(r) && /3か月前/.test(r) && /1年前/.test(r), "⑩ the rows", r);
  ok(/1年前 −3\.\d kg/.test(r), "⑩ a year: about 3.6 kg down", r);

  // no errors, and nothing wider than the phone
  const wide = await p.evaluate(() => document.documentElement.scrollWidth);
  ok(wide <= 393, "no sideways scroll", wide);
  ok(!p.errs.length, "no errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
