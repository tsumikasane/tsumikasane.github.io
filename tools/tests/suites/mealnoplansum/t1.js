// 食事 (the user's call, 2026-12-05, asked twice: 「食事ページの今日の記録の「予定をぜんぶ食べると きょうは ○ kcal・目安まで
// あと ○ kcal」の文言を削除して」; the figures are the user's own, written ○ here): under きょうの記録's plans (ダイエット
// その7 ③), what they came to if all were eaten, 予定をぜんぶ食べると きょうは ○ kcal・目安まで あと ○ kcal (目安を ○ kcal
// 超えます in red past the 目安), gone. Not said with plans under the 目安, nor past it, nor after one is eaten with 食べた.
// Kept: the plans under each 区分 (予定・○ kcal, 食べた, 削除), ○○に食べる予定 on its 記録画面, the plans kept (settings
// mealPlans), and 「きょうの食事」's ○ / ○ kcal (its あと ○ kcal: taken out at the user's call too, 2026-12-10; mealnoleft has
// it). No sideways scroll; no errors; the real notification server
// never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const DAY = "2026-12-05", T = (hm) => Date.parse(`${DAY}T${hm}:00+09:00`);
const GOAL = { id: "kcalGoal", target: 2000, updatedAt: 1 };
const MEALS = [{ id: "m1", date: DAY, slot: "朝食", text: "トースト", kcal: 300, at: "07:30", createdAt: T("07:30") }];
const PLANS = [{ id: "a", date: DAY, slot: "昼食", text: "おにぎり", kcal: 180 }, { id: "b", date: DAY, slot: "夕食", text: "サラダチキン", kcal: 120 }];
const plans = (p) => p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "mealPlans") || {}).list || [], P);
const meals = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "meals") || "[]"), P);
const card = (p) => p.evaluate(() => document.getElementById("mealSlots").innerText.replace(/\s+/g, " "));
const goalCard = (p) => p.evaluate(() => document.getElementById("mealGoalCard").innerText.replace(/\s+/g, " "));
const rows = (p, box, slot) => p.evaluate(({ box, slot }) => [...document.querySelectorAll(`${box} .meal-plan-list[aria-label="${slot}の予定"] li`)].map((li) =>
  `${li.querySelector(".meal-plan-name").textContent}|${li.querySelector(".meal-plan-sub").textContent.replace(/\u00a0/g, " ")}|${[...li.querySelectorAll("button")].map((b) => b.textContent.trim() || b.getAttribute("aria-label")).join(",")}`), { box, slot });
// what the sum said: its words (both kinds), its line, and what follows the list of 区分 in きょうの記録
const sumGone = (p) => p.evaluate(() => {
  const box = document.getElementById("mealSlots"), t = box.innerText;
  return !/予定をぜんぶ食べると|目安まで あと|kcal 超えます/.test(t) && !box.querySelector(".meal-plan-sum") && [...box.children].filter((x) => !x.classList.contains("rec-skip-foot")).pop()?.classList.contains("meal-slot-list");
});
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
async function open(b, settings, o = {}) {
  const p = await phone(b, at("12:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { meals: MEALS, settings }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "meal"), P); await p.reload(); await p.waitForTimeout(1200);
  return p;
}
(async () => {
  const b = await chromium.launch();
  // 1. plans under the 目安 (300 eaten, 300 planned, of 2,000): the plans under 昼食 and 夕食 (予定・○ kcal, 食べた, 削除);
  // nothing said of what they come to, nothing under the list
  let p = await open(b, [GOAL, { id: "mealPlans", list: PLANS, updatedAt: 1 }]);
  let r = [await rows(p, "#mealSlots", "昼食"), await rows(p, "#mealSlots", "夕食")];
  ok(J(r) === J([["おにぎり|予定・180 kcal|食べた,「おにぎり」を削除"], ["サラダチキン|予定・120 kcal|食べた,「サラダチキン」を削除"]]), "1. the plans under 昼食 and 夕食, 食べた and 削除", r);
  ok(await sumGone(p), "1. under the 目安: 予定をぜんぶ食べると … 目安まで あと … not said, nothing under the list", await card(p));
  // 「きょうの食事」: its ○ / ○ kcal kept (its あと ○ kcal: taken out, 2026-12-10)
  ok(/300 \/ 2,000 kcal/.test(await goalCard(p)) && !/あと [\d,]+ kcal/.test(await goalCard(p)), "1. 「きょうの食事」: 300 / 2,000 kcal kept, no あと … kcal (taken out, 2026-12-10)", await goalCard(p));

  // 2. 食べた (昼食's おにぎり): put in, the plan off; still nothing said; the other plan kept as it was
  await p.click('#mealSlots .meal-plan-list[aria-label="昼食の予定"] .meal-plan-eat'); await p.waitForTimeout(700);
  ok((await meals(p)).some((m) => m.date === DAY && m.slot === "昼食" && m.text === "おにぎり" && m.kcal === 180), "2. 食べた: おにぎり put in 昼食", (await meals(p)).map((m) => [m.slot, m.text]));
  ok(J(await plans(p)) === J([PLANS[1]]), "2. the plan off, the other kept as it was", await plans(p));
  ok(await sumGone(p), "2. after 食べた: still nothing said", await card(p));
  ok(/480 \/ 2,000 kcal/.test(await goalCard(p)) && !/あと [\d,]+ kcal/.test(await goalCard(p)), "2. 「きょうの食事」: 480 / 2,000 kcal, no あと … kcal", await goalCard(p));

  // 3. 夕食's 記録画面: 夕食に食べる予定, its plan (食べた, 削除) as before; nothing of what they come to there either
  await p.click('#mealSlots button[data-slot="夕食"]'); await p.waitForTimeout(600);
  const rec = await p.evaluate(() => { const b = document.getElementById("mealRecPlan"); return { head: b.hidden ? null : b.querySelector(".mr-sec-head")?.textContent, text: document.getElementById("mealRec").innerText.replace(/\s+/g, " ") }; });
  rec.rows = await rows(p, "#mealRecPlan", "夕食");
  ok(rec.head === "夕食に食べる予定" && J(rec.rows) === J(["サラダチキン|予定・120 kcal|食べた,「サラダチキン」を削除"]) && !/予定をぜんぶ食べると|目安まで あと/.test(rec.text), "3. 夕食's screen: 夕食に食べる予定, its plan, nothing of the sum", rec);
  await p.click("#mealRecClose"); await p.waitForTimeout(500);
  ok(!p.errs.length && !p.real.length && (await side(p)) <= 0, "3. no errors, the real notification server never asked, no sideways scroll", { errs: p.errs, real: p.real });
  await p.context().close();

  // 4. plans past the 目安 (300 eaten, 300 + 1,800 planned, of 2,000: 目安を ○ kcal 超えます in red till then), 320 wide:
  // nothing said, nothing in red under the list; the plans shown; no sideways scroll
  p = await open(b, [GOAL, { id: "mealPlans", list: [...PLANS, { id: "c", date: DAY, slot: "間食", text: "ケーキ", kcal: 1800 }], updatedAt: 1 }], { viewport: { width: 320, height: 700 } });
  r = await rows(p, "#mealSlots", "間食");
  ok(J(r) === J(["ケーキ|予定・1,800 kcal|食べた,「ケーキ」を削除"]), "4. past the 目安: the plans shown (間食's too)", r);
  ok(await sumGone(p) && !(await p.$("#mealSlots .warn")), "4. past the 目安: 目安を … kcal 超えます not said, nothing in red", await card(p));
  ok(J(await plans(p)) === J([...PLANS, { id: "c", date: DAY, slot: "間食", text: "ケーキ", kcal: 1800 }]), "4. the plans kept as they were", await plans(p));
  ok((await side(p)) <= 0 && !p.errs.length && !p.real.length, "4. 320 wide: no sideways scroll; no errors; the real notification server never asked", { side: await side(p), errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
