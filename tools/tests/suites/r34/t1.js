// からだ その2 ①〜⑩, through the hook build at 8777 (the insides) and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8777/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wt = async (p, d) => (await ls(p, "weights")).find((r) => r.id === d);
const status = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus").textContent].join("｜"));
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const W = (p, f, ...a) => p.evaluate(({ f, a }) => window.__bd2[f](...a), { f, a });
// (メンテナンスカロリー wanted on the からだ page since 2026-12-05, the user's call: a value put in before each save)
const goDay = (p, d) => require("../rtdaywheel/pick").goDay(p, d, "#sec-diet"); // (からだ's day on wheels since 2026-12-03, the user's call: its date field before)
const WHEN = new Date("2026-11-11T07:40:00+09:00");
const base = () => ({ weights: D.weights(), bodyDays: D.bodyDays(), settings: D.settings() });
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, WHEN, { deviceScaleFactor: 1 });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await seed(p, base(), "weight"); await p.waitForTimeout(1200);

  // ① 前回の体重から入れる (前回 ○ kg（きのう） and −0.2・−0.1・同じ・+0.1・+0.2 under the weight): taken out at the user's call
  // (2026-11-26, tools/REMOVED.md). With 11/10's weight and none today: nothing of it, nothing put in; the weight is typed
  const last = (await ls(p, "weights")).filter((r) => r.id < "2026-11-11").sort((a, b) => a.id.localeCompare(b.id)).pop();
  const form = await txt(p, "#wtForm"), btns = await p.$$eval("#wtForm button", (bs) => bs.map((b) => b.textContent.trim()));
  ok(!!last && !(await p.$("#bd2Quick")) && !(await p.$(".bd2-quick-btns")) && !/前回 [\d.]+ kg/.test(form) && !btns.some((t) => ["−0.2", "−0.1", "同じ", "+0.1", "+0.2"].includes(t)), "① 前回 and its buttons: gone", [form, btns]);
  ok((await p.inputValue("#wtInput")) === "", "① nothing put in for the day", await p.inputValue("#wtInput"));
  await p.fill("#wtInput", last.kg.toFixed(1));

  // ② あったこと's buttons taken out at the user's call (2026-11-25, tools/REMOVED.md): none under the weight; a day's tags
  // kept as it is written again (11/6's 飲み会); ⑤ nothing crossed today
  ok(!(await p.$("#bd2Tags")) && !(await p.$("#bd2TagLabel")) && !(await p.$(".bd2-tag")) && !(await txt(p, "#wtForm")).includes("あったこと"), "② the buttons: gone");
  await p.fill("#wtMaint", "2200"); await p.click("#wtSubmit"); await p.waitForTimeout(700);
  let r = await wt(p, "2026-11-11");
  ok(r?.kg === last.kg && !("tags" in r), "the day's weight in, no tags", r);
  const was6 = await wt(p, "2026-11-06");
  await goDay(p, "2026-11-06"); await p.waitForTimeout(500);
  await p.fill("#wtInput", was6.kg.toFixed(1)); await p.fill("#wtMaint", "2200"); await p.click("#wtSubmit"); await p.waitForTimeout(700);
  ok(JSON.stringify((await wt(p, "2026-11-06")).tags) === '["drink"]' && (await wt(p, "2026-11-06")).updatedAt > was6.updatedAt, "② kept as the day is written again", await wt(p, "2026-11-06"));
  await goDay(p, "2026-11-11"); await p.waitForTimeout(500);
  // あったことと、次の日の体重 (each tag's next day): taken out at the user's call (2026-11-25, tools/REMOVED.md); the tags kept
  ok(!(await p.$("#bd2Effects")) && !(await p.$(".bd2-eff")) && !(await p.evaluate(() => document.body.innerText)).includes("あったことと"), "② あったことと、次の日の体重: gone (睡眠・食べたもの・運動と次の日の体重 are their own)");

  // ③ 停滞期: two weeks flat after losing, with a goal below
  const pl = await W(p, "plateau");
  ok(!!pl && Math.abs(pl.mid - pl.now) < 0.3 && pl.before - pl.mid >= 0.5, "③ found", pl);
  ok((await txt(p, "#bd2Plateau")).startsWith("停滞期かもしれません"), "③ said, with what helps", await txt(p, "#bd2Plateau"));

  // ④ 体重カレンダー: November, each day's weight, down and up tinted; a day pressed opens it
  const cal = await p.evaluate(() => ({ head: document.querySelector("#bd2Cal .bd2-cal-ym")?.textContent, days: document.querySelectorAll("#bd2Cal .bd2-cal-day:not(.empty)").length, kg: document.querySelectorAll("#bd2Cal .bd2-cal-kg").length, down: document.querySelectorAll("#bd2Cal .bd2-cal-day.down").length, up: document.querySelectorAll("#bd2Cal .bd2-cal-day.up").length }));
  ok(cal.head === "2026年11月" && cal.days === 30 && cal.kg >= 9 && cal.down > 0 && cal.up > 0, "④ the month: days, weights, down and up", cal);
  await p.locator("#bd2Cal button", { hasText: "前の月" }).click().catch(() => p.click('#bd2Cal [aria-label="前の月"]')); await p.waitForTimeout(300);
  ok((await txt(p, "#bd2Cal .bd2-cal-ym")) === "2026年10月", "④ ‹ the month before");
  await p.click('#bd2Cal .bd2-cal-day[aria-label^="10/20"]'); await p.waitForTimeout(500);
  ok((await p.evaluate(() => document.getElementById("wtFormLabel").textContent)).startsWith("10/20"), "④ a day pressed: that day", await p.evaluate(() => document.getElementById("wtFormLabel").textContent));

  // ⑦ 水分: taken out at the user's call (2026-11-20, tools/REMOVED.md); today's 400 ml stays. ⑧ 睡眠: last night 00:30 → 06:30 (6 時間), the
  // week's mean
  await p.evaluate(() => document.querySelector(".datenav button:last-child")?.click());
  await p.goto(process.env.URL0 + "#sleep"); await p.reload(); await p.waitForTimeout(1200); // (睡眠: its own part since 2026-12-28)
  ok(!(await p.$(".bd2-water-v")) && !(await p.$("#bd2WaterGoal")) && !(await p.$("#bd2Daily .bd2-less")) && !(await txt(p, "#bd2Daily")).includes("水分"), "⑦ gone", await txt(p, "#bd2Daily"));
  ok((await ls(p, "bodyDays")).find((x) => x.id === "2026-11-11")?.water === 400, "⑦ the 400 ml put in before stays");
  ok((await txt(p, ".bd2-sleep-v")).replace(/\s/g, "") === "6時間" && (await txt(p, "#bd2Daily .bd2-sec:not(:has(~ .bd2-sec)) .sub")).startsWith("この7日の平均"), "⑧ last night 6 時間, the week's mean", await txt(p, "#bd2Daily .bd2-sec:not(:has(~ .bd2-sec))"));
  await p.fill("#bd2Bed", "23:00"); await p.dispatchEvent("#bd2Bed", "change"); await p.waitForTimeout(400);
  ok((await ls(p, "bodyDays")).find((x) => x.id === "2026-11-11")?.bed === "23:00" && (await txt(p, ".bd2-sleep-v")).replace(/\s/g, "") === "7時間30分", "⑧ a time changed: kept, 7時間30分", await txt(p, ".bd2-sleep-v"));

  // ⑤ 節目: a weight under 67 kg (this year's lowest so far 67.0 and up): 66 kg台
  const q = await phone(b, WHEN, { deviceScaleFactor: 1 });
  q.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) q.errs.push("console: " + m.text().slice(0, 200)); });
  await seed(q, base(), "weight"); await q.waitForTimeout(1000);
  const min = Math.min(...D.weights().map((x) => x.kg));
  await q.fill("#wtInput", (Math.floor(min) - 0.2).toFixed(1)); await q.fill("#wtMaint", "2200"); await q.click("#wtSubmit"); await q.waitForTimeout(800);
  ok((await status(q)).includes(`${Math.floor(min) - 1} kg台に入りました`), "⑤ a new ○○kg台, said with 紙ふぶき", await status(q));

  // ⑥ サイズの目標 from the gear: a line, and how far
  await q.click("#wtSettings"); await q.waitForTimeout(800);
  await q.fill("#bd2SizeGoal-waist", "78"); await q.dispatchEvent("#bd2SizeGoal-waist", "change"); await q.waitForTimeout(400);
  ok((await ls(q, "settings")).find((x) => x.id === "sizeGoals")?.waist === 78, "⑥ kept");
  // ⑨ 週のまとめのお知らせ: taken out at the user's call, 2026-12-18 (tools/REMOVED.md): not in the gear (お知らせ, 月曜の時刻),
  // and no Monday's お知らせ (alarmTimes, every お知らせ to come, has none)
  const wk = await q.evaluate(() => ({ own: document.querySelectorAll("#bd2WeekForm, #bd2WeekOn, #bd2WeekAt, #bd2WeekFoot").length, heads: [...document.querySelectorAll("#bodyGroup .group-head")].map((h) => h.textContent.trim()) }));
  const al = await W(q, "alarms", WHEN.getTime());
  ok(wk.own === 0 && !wk.heads.includes("週のまとめのお知らせ") && !al.some((x) => /^bd2-week/.test(x.tag || "") || /先週の体重/.test(x.title || "")), "⑨ 週のまとめのお知らせ: none in the gear, and no お知らせ", { wk, al: al.map((x) => x.tag) });
  // ⑩ ほかのアプリから取り込む: taken out at the user's call, 2026-12-05 (tools/REMOVED.md): not in the gear, nor its box,
  // 記録のある日も上書きする, 取り込む or its words; 「× を2回押すと、その日の記録を削除します。」 taken out too (the user's
  // call, 2026-12-07), and からだの記録 itself, its head and the list (the user's call, 2026-12-08, tools/REMOVED.md)
  const imp = await q.evaluate(() => { const g = document.getElementById("bodyGroup"); return { own: document.querySelectorAll("#bd2ImportHead, #bd2ImportText, #bd2ImportNote, #bd2ImportOver, #bd2ImportGo").length,
    heads: [...g.querySelectorAll(".group-head")].map((h) => h.textContent.trim()), text: g.textContent.replace(/\s+/g, ""), list: !!document.getElementById("wtList") }; });
  ok(imp.own === 0 && !imp.heads.includes("ほかのアプリから取り込む") && !["ほかのアプリから取り込む", "1日1行で貼り付け", "記録のある日も上書きする", "体組成計のアプリで書き出したCSV", "その日をページで開いて直せます"].some((x) => imp.text.includes(x)),
    "⑩ ほかのアプリから取り込む: none in the gear, nor its words", imp);
  ok(!imp.list && !imp.heads.includes("からだの記録") && !imp.text.includes("×を2回押すと"), "⑩ no からだの記録 (its head and the list taken out, 2026-12-08), nor 「× を2回押すと、…」 (2026-12-07)", { list: imp.list, heads: imp.heads });
  ok(p.errs.length === 0 && q.errs.length === 0, "no errors on the page", [...p.errs, ...q.errs]);
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
