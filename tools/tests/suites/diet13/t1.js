// ダイエット その13 ①〜⑩, through the hook build at 8891 and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8891/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
// ⑥ すきま運動: its 回数 picked on the move's wheel and 記録 pressed (the set figure each had, 20回 and so on, and the row
// pressed to put it in: taken out at the user's call, 2026-12-05, tools/REMOVED.md; typed in, then on a wheel, the same day)
// a count picked on a move's wheel (すきま運動's 回数, on a wheel since the user's call, 2026-12-05: 「すきま運動の運動回数入力は
// ドラムロール式に修正して」; typed in till then): its capsule pressed (unless its wheel is open), the wheel turned by the
// keys from its first row (Home, then 5 rows at a time, then one)
const pickQuick = async (p, name, n) => {
  const pill = `#dt13Quick .dt13-quick-pill[aria-label^="${name}の回数、"]`;
  if ((await p.getAttribute(pill, "aria-expanded")) !== "true") await p.click(pill);
  await p.focus(`#${await p.getAttribute(pill, "aria-controls")} .wheel-col`); await p.keyboard.press("Home");
  for (let k = 0; k < Math.floor((n - 1) / 5); k++) await p.keyboard.press("PageDown");
  for (let k = 0; k < (n - 1) % 5; k++) await p.keyboard.press("ArrowDown");
};
const quick = async (p, name, n) => { await pickQuick(p, name, n); await p.click(`#dt13Quick button[aria-label="${name}を記録する"]`); };
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id);
const W = (p, f, ...a) => p.evaluate(({ f, a }) => window.__dt13[f](...a), { f, a });
const WHEN = new Date("2026-11-15T12:00:00+09:00"), DAY = D.DAY;
const base = () => ({ weights: D.weights(), meals: D.meals(), expenses: D.expenses(), workouts: D.workouts(), bodyDays: D.bodyDays(), settings: D.settings() });
async function part(p, k) { await p.evaluate(({ P, k }) => localStorage.setItem(P + "dietPart", k), { P, k }); await p.reload(); await p.waitForTimeout(1000); }
const N = new Intl.NumberFormat("ja-JP");
// the message's 元に戻す, taken out at the user's call (2026-12-02, tools/REMOVED.md): the message shows, alone
const noUndo = (p) => p.evaluate(() => !!document.querySelector("#status.show, #sheetStatus.show") && ![...document.querySelectorAll("#status button, #sheetStatus button")].some((b) => b.textContent.includes("元に戻す")));
// what's kept, all of it (keep), put back as it was the way another tab of the app saving would (putBack: its storage
// listener takes the records up, the page left as it is): what these steps took back with 元に戻す, for the ones after
const keep = (p) => p.evaluate(() => JSON.stringify(Object.entries(localStorage)));
async function putBack(p, kept) {
  const q = await p.context().newPage();
  await q.goto(new URL("__blank__", p.url()).href); // (the same site, not the app)
  await q.evaluate((kept) => { const was = new Map(JSON.parse(kept)); for (const k of Object.keys(localStorage)) if (!was.has(k)) localStorage.removeItem(k); for (const [k, v] of was) if (localStorage.getItem(k) !== v) localStorage.setItem(k, v); }, kept);
  await q.close(); await p.waitForTimeout(600);
}
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, WHEN, { deviceScaleFactor: 1 });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.goto(process.env.URL0);
  await seed(p, base(), "diet");
  await part(p, "meal");

  // ② 1週間の食事の表: 11/9〜11/15 by 区分; 4 days over 1,800; a day's head goes to it
  let r = await txt(p, "#dt13Table");
  ok(/朝食 400 400 400 400 400 400 400 昼食 800 800 800 800 800 800 1200 夕食 500 500 500 500 500 1000 間食 115 115 115\+ 合計 1815 1700 1815 1700 1815\+ 2200 1600/.test(r), "② the table", r);
  ok((await p.locator("#dt13Table tfoot td.over").count()) === 4, "② over the 目安 marked");
  // the line under it (目安（○ kcal）を超えた日は赤・「+」はカロリーのない食事があるもの・日付を押すと、その日へ): taken out at the
  // user's call (2026-12-05, tools/REMOVED.md), the words alone: the table last
  ok(!/超えた日は赤|カロリーのない食事があるもの|日付を押すと、その日へ/.test(r) && await p.evaluate(() => document.getElementById("dt13Table").lastElementChild?.classList.contains("dt13-t-wrap")), "② the line under it gone", r);
  await p.click('#dt13Table button[aria-label="11/14（土）の食事を見る"]'); await p.waitForTimeout(400);
  ok(/11月14日（土）の食事/.test(await txt(p, "#mealGoalCard")), "② to that day", await txt(p, "#mealGoalCard"));
  await part(p, "meal");
  // ③ たんぱく質のもと
  r = await txt(p, "#dt13ProtSrc");
  ok(/たんぱく質のもと 鶏むね肉のソテー 29 回・100 kcal あたり 7 g 1,015 g（40%） 定食 29 回・100 kcal あたり 3\.1 g 725 g（29%） 納豆ごはん 30 回・100 kcal あたり 3\.8 g 450 g（18%） プロテイン（1杯 30g）高たんぱく 14 回・100 kcal あたり 18\.3 g 294 g（12%） 焼肉定食/.test(r), "③ the most first", r);
  // ① 食費とカロリー
  r = await txt(p, "#dt13Cost");
  ok(/食費とカロリー 11月 値段を入れた食事 14,100 円（15 食） 1食あたり 940 円 100 kcal あたり 114 円 いちばん高かった食事 1,500 円 焼肉定食（11\/15（日）） 先月 4,250 円 先月より \+9,850 円/.test(r), "① this month's", r);

  // ④ 痛み・つかれ: taken out at the user's call (2026-11-22, tools/REMOVED.md); a day's pains (bodyDays pain) stay
  await part(p, "workout");
  ok(!(await p.$("#dt13Pain")), "④ gone");
  const pains = (xs) => xs.filter((x) => x.pain).map((x) => `${x.id}:${x.pain.join("+")}`).sort().join();
  ok(pains(await ls(p, "bodyDays")) === pains(D.bodyDays()), "④ the pains kept as they were", pains(await ls(p, "bodyDays")));

  // ⑤ 伸び悩みの種目: taken out at the user's call (2026-12-17, tools/REMOVED.md): ベンチプレス stopped (it would have been
  // there), no card on 運動, nor its words
  r = await txt(p, "#part-workout");
  ok(!(await p.$("#dt13Stall, .dt13-stall")) && !/伸び悩みの種目|ここ4週の推定1RMが|推定1RM 66\.5 → 66\.5 kg/.test(r) && r.length > 0, "⑤ gone (nor anywhere on 運動)", r.slice(0, 120));
  // ⑦ 曜日のくせ: runs on 火・木; 歩数 least on 日 (歩数がいちばん少ないのは○曜（平均 ○ 歩） and the words under the card:
  // taken out at the user's call, 2026-12-17, tools/REMOVED.md (wowdnolow): the card ends at the 運動's line)
  r = await txt(p, "#dt13Wd");
  ok(/日 0\/8 3,000 歩 月 0\/8 8,000 歩 火 8\/8 8,000 歩 水 0\/8 8,000 歩 木 8\/8 8,000 歩 金 5\/8 8,000 歩 土 0\/8 6,000 歩/.test(r) && /運動しやすいのは火・木曜・少ないのは日・月・水・土曜$/.test(r) && !/歩数がいちばん少ない|棒は、その曜日/.test(r), "⑦ the weekdays", r);
  // the card of すきま運動 ends at its moves: no words under them (the day's line, 「きょうのすきま運動：…」, taken out at the
  // user's call, 2026-12-08, tools/REMOVED.md)
  const quickEnds = (p) => p.evaluate(() => { const c = document.getElementById("dt13Quick"); return !c.querySelector(":scope > p") && c.lastElementChild.classList.contains("dt13-quick-list") && !/すきま運動：/.test(c.innerText); });
  // ⑥ すきま運動, a day of none yet: the buttons alone, nothing under them (its words, 押すと1セットとして記録します。少しの
  // 時間でも、こまめに動くと続きます。, taken out at the user's call, 2026-12-02, tools/REMOVED.md)
  r = await txt(p, "#dt13Quick");
  ok(!/押すと1セットとして記録します|こまめに動くと続きます|すきま運動：/.test(r) && await p.evaluate(() => { const c = document.getElementById("dt13Quick"); return !c.querySelector("p") && c.lastElementChild.classList.contains("dt13-quick-list"); }), "⑥ a day of none: no words under the buttons", r);
  // ⑥ すきま運動: スクワット twice (the message's 元に戻す, which took one back: taken out at the user's call, 2026-12-02; put
  // back as it was kept, for what follows)
  await quick(p, "スクワット", 20); await p.waitForTimeout(300);
  const kept6 = await keep(p);
  await quick(p, "スクワット", 20); await p.waitForTimeout(300);
  ok((await ls(p, "workouts")).filter((w) => w.date === DAY && w.exercise === "スクワット" && w.reps === 20 && w.sets === 1).length === 2 && await quickEnds(p), "⑥ both in (2 × 20); no line under the moves (taken out 2026-12-08)", await txt(p, "#dt13Quick"));
  ok(!(await p.evaluate(() => /を記録しました/.test(document.querySelector("#status.show, #sheetStatus.show")?.textContent || ""))), "⑥ not said (「スクワット 20回を記録しました」 taken out at the user's call, 2026-12-17), so no 元に戻す either");
  await putBack(p, kept6);
  ok((await ls(p, "workouts")).filter((w) => w.date === DAY && w.exercise === "スクワット" && w.reps === 20 && w.sets === 1).length === 1 && await quickEnds(p), "⑥ (put back as it was kept: one)", await txt(p, "#dt13Quick"));
  // ⑥ the moves: プランク 30秒, 膝つき腕立て 15回, 階段 3分 and もも上げ 1分 taken off at the user's call (2026-11-27,
  // tools/REMOVED.md); the 8 more of that day's call after ランジ (膝つき腕立て of them gone): in 回; kept as the others are
  // (筋トレ, 1 セット), and said in the row's order
  const qs = await p.$$eval("#dt13Quick .dt13-quick-list .dt13-quick-pick", (l) => l.map((x) => x.getAttribute("aria-label"))); // (each 記録; its capsule of 回数 beside it, 2026-12-05)
  // (かかと上げ 30回 taken off after them the same day, カーフレイズ being the same move; 合掌プレス 30秒, ナロー腕立て 10回
  // and フロントレイズ 15回 at the user's call, 2026-12-02)
  ok(JSON.stringify(qs) === JSON.stringify(["スクワット", "腕立て伏せ", "クランチ", "ランジ", "バックエクステンション",
    "レッグレイズ", "カーフレイズ", "ヒップリフト"].map((x) => x + "を記録する")), "⑥ the moves, the ones taken off not among them", qs);
  ok(!/プランク|膝つき腕立て|階段|もも上げ|かかと上げ/.test(await txt(p, "#dt13Quick")), "⑥ the 4 taken off: nowhere in the card", await txt(p, "#dt13Quick"));
  ok(!/合掌プレス|ナロー腕立て|フロントレイズ/.test(await txt(p, "#dt13Quick")), "⑥ 合掌プレス, ナロー腕立て and フロントレイズ (2026-12-02): nowhere in the card", await txt(p, "#dt13Quick"));
  await quick(p, "バックエクステンション", 15); await p.waitForTimeout(300);
  await quick(p, "レッグレイズ", 15); await p.waitForTimeout(300);
  const ws2 = (await ls(p, "workouts")).filter((w) => w.date === DAY);
  ok(ws2.some((w) => w.type === "筋トレ" && w.exercise === "バックエクステンション" && !w.per && w.reps === 15 && w.sets === 1) && ws2.some((w) => w.type === "筋トレ" && w.exercise === "レッグレイズ" && !w.per && w.reps === 15 && w.sets === 1), "⑥ the new ones kept as the others", ws2);
  ok(await quickEnds(p), "⑥ with the new ones in: no line under the moves", await txt(p, "#dt13Quick"));
  // ⑥ records the 4 put in before they were taken off (プランク 30秒 as 筋トレ in 秒, 階段 3分 as その他), and of the 3 taken
  // off 2026-12-02 (合掌プレス 30秒 in 秒, ナロー腕立て 10回, フロントレイズ 15回): kept, and in the day's list as any 運動; the
  // すきま運動 card still ending at its moves
  await p.evaluate(({ P, DAY }) => {
    const k = P + "workouts", xs = JSON.parse(localStorage.getItem(k) || "[]"), t = Date.now();
    xs.push({ id: "old-plank", date: DAY, type: "筋トレ", exercise: "プランク", reps: 30, sets: 1, per: "sec", createdAt: t, updatedAt: t },
      { id: "old-stairs", date: DAY, type: "その他", minutes: 3, note: "階段", createdAt: t + 1, updatedAt: t + 1 },
      { id: "old-gassho", date: DAY, type: "筋トレ", exercise: "合掌プレス", reps: 30, sets: 1, per: "sec", createdAt: t + 2, updatedAt: t + 2 },
      { id: "old-narrow", date: DAY, type: "筋トレ", exercise: "ナロー腕立て", reps: 10, sets: 1, createdAt: t + 3, updatedAt: t + 3 },
      { id: "old-front", date: DAY, type: "筋トレ", exercise: "フロントレイズ", reps: 15, sets: 1, createdAt: t + 4, updatedAt: t + 4 });
    localStorage.setItem(k, JSON.stringify(xs));
  }, { P, DAY });
  await part(p, "workout");
  const ws3 = await ls(p, "workouts");
  // (the day's list under the form: taken out at the user's call, 2026-12-10, tools/REMOVED.md; the records kept)
  ok(ws3.some((w) => w.id === "old-plank") && ws3.some((w) => w.id === "old-stairs") && !(await p.$("#workoutList")), "⑥ the records of the 4 kept (no list under the form)", ws3.map((w) => w.id));
  ok(["old-gassho", "old-narrow", "old-front"].every((id) => ws3.some((w) => w.id === id)) && ws3.find((w) => w.id === "old-gassho").per === "sec", "⑥ the records of the 3 (2026-12-02) kept (合掌プレス in 秒)", ws3.map((w) => w.id));
  ok(await quickEnds(p), "⑥ with them: no line under the moves", await txt(p, "#dt13Quick"));

  // ⑧ もし1日 ○ kcal なら taken out at the user's call (2026-11-25, tools/REMOVED.md): no card; the 目安 as it was
  await part(p, "weight");
  ok(!(await p.$("#dt13Sim")) && !(await p.evaluate(() => [...document.querySelectorAll("#part-weight .card")].some((c) => c.innerText.includes("もし1日")))), "⑧ もし1日 ○ kcal なら: gone");
  ok((await setting(p, "kcalGoal"))?.target === 1800, "⑧ the 目安 as it was");
  // ⑨ 睡眠負債: 5 時間
  // (on 睡眠's part since 2026-12-28)
  await part(p, "sleep");
  r = await txt(p, "#dt13Debt");
  ok(/睡眠負債（この7日） 5 時間/.test(r) && /平均 6 時間 17 分・6時間未満 2 日 週末の寝だめでは取り戻しきれません/.test(r) && (await p.locator("#dt13Debt .dt13-debt-bar i.short").count()) === 2, "⑨ the debt", r);
  await part(p, "weight");
  // ⑩ 写真をパラパラ見る: 3 photos, played to the end
  ok(await p.isHidden("#dt13Flip"), "⑩ none yet: hidden");
  for (const [d, c] of [[D.addDays(DAY, -20), "#c33"], [D.addDays(DAY, -10), "#3c3"], [DAY, "#33c"]]) await W(p, "addPhoto", d, c);
  await p.waitForTimeout(600);
  r = await txt(p, "#dt13Flip");
  ok(/写真をパラパラ見る 3 枚 10\/26（月） 70\.0 kg（1 \/ 3）/.test(r), "⑩ the first", r);
  await p.selectOption("#dt13Flip select", "350"); await p.click("#dt13Flip .dt13-flip-play"); await p.waitForTimeout(1400);
  r = await txt(p, "#dt13Flip");
  ok(/11\/15（日） 69\.0 kg（3 \/ 3）/.test(r) && (await p.textContent("#dt13Flip .dt13-flip-play")) === "再生", "⑩ played to the end", r);

  const wide = await p.evaluate(() => document.documentElement.scrollWidth);
  ok(wide <= 393, "no sideways scroll", wide);
  ok(!p.errs.length, "no errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
