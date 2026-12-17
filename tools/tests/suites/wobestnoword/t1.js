// 運動's 自己ベスト, beaten (the user's call, 2026-12-17, 保留中の修正案の110, tools/REMOVED.md): the words in the note at the
// bottom, 「自己ベスト更新：…」, taken out. Here ＋1 on a menu move (40 kg × 20 回 after 40 kg × 15 回: a best), a run that is the
// longest and takes the distance past ハーフマラソン, a longer one still, and a heavier レッグプレス from the form: in none of
// their notes 自己ベスト更新 (a badge's own note, バッジ「自己ベスト5回」をもらいました, is another thing, kept). Kept: 「○セット目を記録」 for ＋1, 「走った距離が…に届きました」 alone for the level, 紙ふぶき for a best,
// the 自己ベスト list showing each new best; the records put in. 393 light and 320 dark: no errors; the real notification
// server never asked. (All here made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-17";
const T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const st = (id, d, ex, kg, reps, sets) => ({ id, date: d, type: "筋トレ", exercise: ex, kg, reps, sets, createdAt: T(d, "20:00") });
// every move of the menu done once at 40 kg × 15; three runs of 6 km (18 km in all)
const NAMES = ["カーフレイズ", "バックエクステンション", "サイドレイズ", "レッグプレス", "チェストプレス", "レッグカール", "ラットプルダウン", "アームカール", "ヒップアブダクション", "ショルダープレス", "シーテッドレッグプレス", "シーテッドロー", "ロータリートルソー", "ヒップアダクション", "アブドミナルクランチ"];
const WO = [...NAMES.map((n, i) => st(`m${i}`, "2026-12-10", n, 40, 15, 3)),
  ...[["2026-12-10", 40], ["2026-12-12", 36], ["2026-12-14", 38]].map(([d, min], i) => ({ id: `r${i}`, date: d, type: "ランニング", km: 6, minutes: min, createdAt: T(d, "07:00") }))];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const errs = [], real = [];
async function device(b, data, o = {}) {
  const p = await phone(b, at("19:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [], ...data }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1500);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
// the note at the bottom (cleared first, so an old one is not read), the 自己ベスト list, 紙ふぶき
const clear = (p) => p.evaluate(() => { const t = document.getElementById("status"); t.classList.remove("show"); t.textContent = ""; document.querySelectorAll("canvas.confetti").forEach((c) => c.remove()); });
const said = (p) => p.evaluate(() => document.getElementById("status").textContent);
const bests = (p) => p.evaluate(() => [...document.querySelectorAll("#woBestList li")].map((li) => li.innerText.replace(/\s+/g, " ").trim()));
const confetti = (p) => p.locator("canvas.confetti").count();
const runIn = (p, km, min) => p.evaluate(([km, min]) => { for (const [id, v] of [["woDist", km], ["woMin", min]]) { const x = document.getElementById(id); x.value = v; for (const t of ["input", "change"]) x.dispatchEvent(new Event(t, { bubbles: true })); } }, [String(km), String(min)]);
const submit = async (p) => { await p.locator("#workoutForm button[type=submit]").click(); await wait(p, 600); };

async function run(b, tag, o) {
  const p = await device(b, { workouts: WO }, o);
  // 1. ＋1 on シーテッドロー (today's menu): 40 kg × 20 回, a best
  await clear(p);
  await p.locator('#woMenu li:has-text("シーテッドロー") .wo-plus1').click(); await wait(p, 600);
  let s = await said(p), cf = await confetti(p);
  ok(s.startsWith("シーテッドロー 1セット目を記録") && !/自己ベスト更新/.test(s), `${tag}: ＋1: 「シーテッドロー 1セット目を記録」, no 「自己ベスト更新：…」`, s);
  ok(cf >= 1, `${tag}: ＋1: 紙ふぶき for the best, as before`, cf);
  let w = (await ls(p, "workouts")).filter((x) => x.exercise === "シーテッドロー" && x.date === DAY);
  ok(w.length === 1 && w[0].kg === 40 && w[0].reps === 20 && w[0].sets === 1 && w[0].live === true, `${tag}: ＋1: the set put in (40 kg × 20 回)`, w);
  ok((await bests(p)).some((x) => x.startsWith("シーテッドロー") && x.endsWith("40 kg × 20 回")), `${tag}: ＋1: the 自己ベスト list shows it`, await bests(p));
  // 2. a run of 8 km: the longest, and 26 km in all (past ハーフマラソン): the level said alone
  await p.selectOption("#woType", "ランニング"); await wait(p, 200);
  await clear(p); await runIn(p, 8, 48); await submit(p);
  s = await said(p); cf = await confetti(p);
  ok(s.startsWith("走った距離がハーフマラソン（21.0975 km）に届きました") && !/自己ベスト更新/.test(s), `${tag}: 8 km: 「走った距離がハーフマラソン（21.0975 km）に届きました」 alone, no 「自己ベスト更新：…」`, s);
  ok(cf >= 1 && (await bests(p)).some((x) => /^ラン 最長 .*8 km$/.test(x)), `${tag}: 8 km: 紙ふぶき, and 最長 8 km in the list`, { cf, b: await bests(p) });
  // 3. a run of 10 km: the longest again, no level: nothing of a best said
  await clear(p); await runIn(p, 10, 65); await submit(p);
  s = await said(p); cf = await confetti(p);
  ok(!/自己ベスト更新/.test(s), `${tag}: 10 km: no 「自己ベスト更新：…」`, s);
  ok(cf >= 1 && (await bests(p)).some((x) => /^ラン 最長 .*10 km$/.test(x)), `${tag}: 10 km: 紙ふぶき, and 最長 10 km in the list`, { cf, b: await bests(p) });
  // 4. レッグプレス 45 kg × 10 回 × 3 from the form: heavier, a best: nothing of it said
  await p.selectOption("#woType", "筋トレ"); await p.fill("#woExercise", "レッグプレス"); await p.fill("#woWeight", "45"); await p.fill("#woReps", "10"); await p.fill("#woSets", "3");
  await clear(p); await submit(p);
  s = await said(p); cf = await confetti(p);
  ok(!/自己ベスト更新/.test(s), `${tag}: レッグプレス 45 kg: no 「自己ベスト更新：…」`, s);
  ok(cf >= 1 && (await bests(p)).some((x) => x.startsWith("レッグプレス") && x.endsWith("45 kg × 10 回")), `${tag}: レッグプレス 45 kg: 紙ふぶき, and it in the list`, { cf, b: await bests(p) });
  const all = await ls(p, "workouts");
  ok(all.length === WO.length + 4 && all.filter((x) => x.date === DAY && x.type === "ランニング").map((x) => x.km).join() === "8,10", `${tag}: the records put in`, all.filter((x) => x.date === DAY));
  await done(p);
}

(async () => {
  const b = await chromium.launch();
  await run(b, "393");
  await run(b, "320 dark", { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
