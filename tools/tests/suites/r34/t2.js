// からだ その2: the edges — a page with nothing yet (睡眠 half put in and emptied; 水分 taken out 2026-11-20), あったこと's buttons
// gone (taken out 2026-11-25, 生理 with them), 停滞期 not said, the calendar's months, the 節目 not said twice nor
// for a past day, サイズの目標's line and emptied, the week's notification on and off (⑩ CSV in: taken out at the
// user's call, 2026-12-05, tools/REMOVED.md: none)
process.env.URL0 = process.env.URL0 || "http://localhost:8777/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wt = async (p, d) => (await ls(p, "weights")).find((r) => r.id === d);
const bday = async (p, d) => (await ls(p, "bodyDays")).find((x) => x.id === d);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const status = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus").textContent].join("｜"));
const W = (p, f, ...a) => p.evaluate(({ f, a }) => window.__bd2[f](...a), { f, a });
// (メンテナンスカロリー wanted on the からだ page since 2026-12-05, the user's call: a value put in before each save)
// (からだ's day on wheels since 2026-12-03, the user's call: its date field before; its 前日 and 翌日 taken out at the user's
// call, 2026-12-04, tools/REMOVED.md: the day before and back picked on the wheels too)
const goDay = (p, d) => require("../rtdaywheel/pick").goDay(p, d, "#sec-diet");
const setTime = async (p, sel, v) => { await p.fill(sel, v); await p.dispatchEvent(sel, "change"); await p.waitForTimeout(300); };
const WHEN = new Date("2026-11-11T07:40:00+09:00");
const base = () => ({ weights: D.weights(), bodyDays: D.bodyDays(), settings: D.settings() });
(async () => {
  const b = await chromium.launch();
  const mk = async () => { const p = await phone(b, WHEN, { deviceScaleFactor: 1 }); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); }); return p; };

  // ---- nothing recorded yet: only 睡眠 shows (水分 taken out 2026-11-20)
  const e = await mk();
  await seed(e, {}, "weight"); await e.waitForTimeout(900);
  const vis = await e.evaluate(() => ["bd2Plateau", "bd2Cal", "bd2Daily"].map((id) => { const x = document.getElementById(id); return !x.hidden && x.offsetHeight > 0; }));
  ok(JSON.stringify(vis) === "[false,false,true]" && !(await e.$("#bd2Quick")), "nothing yet: only 睡眠 (① 前回の体重から入れる: taken out 2026-11-26)", vis);
  // (睡眠's words before 3 nights, 「きょうの朝までの夜です。3日以上つけると、7日の平均が出ます。」: taken out at the user's call,
  // 2026-11-27, tools/REMOVED.md; the line hidden till the week's mean shows)
  ok(!(await e.$(".bd2-water-v")) && (await txt(e, ".bd2-sleep-v")) === "—" && (await txt(e, ".bd2-sleep-note")) === "" && await e.isHidden(".bd2-sleep-note")
    && !(await txt(e, "#bd2Daily")).includes("朝までの夜です") && !(await txt(e, "#bd2Daily")).includes("7日の平均が出ます"), "nothing yet: no 水分 (taken out), no sleep, no words under it",
    [await txt(e, ".bd2-sleep-v"), await txt(e, ".bd2-sleep-note")]);
  ok(!(await e.$("#bd2Daily .bd2-less")) && !(await e.$("#bd2Tags")), "nothing yet: no −200; no あったこと (taken out)");
  // ⑦ a cup, then back to none: went with 水分 (taken out 2026-11-20); ⑧ below empties a day the same way
  // ⑧ 寝た only: kept, no length; under an hour: none; over midnight; both emptied: gone
  await setTime(e, "#bd2Bed", "23:30");
  ok((await bday(e, "2026-11-11"))?.bed === "23:30" && (await txt(e, ".bd2-sleep-v")) === "—", "⑧ 寝た only: kept, no length yet");
  await setTime(e, "#bd2Wake", "00:10");
  ok((await txt(e, ".bd2-sleep-v")) === "—", "⑧ under an hour: not counted", await txt(e, ".bd2-sleep-v"));
  await setTime(e, "#bd2Wake", "07:15");
  ok((await txt(e, ".bd2-sleep-v")).replace(/\s/g, "") === "7時間45分" && await e.isHidden(".bd2-sleep-note"), "⑧ over midnight: 7時間45分 (one night: no words under it)", await txt(e, ".bd2-sleep-v"));
  await setTime(e, "#bd2Bed", ""); await setTime(e, "#bd2Wake", "");
  ok(!(await bday(e, "2026-11-11")), "⑧ both emptied: the day's gone", await bday(e, "2026-11-11"));
  // ⑤ no goal: a first weight crosses nothing
  await e.fill("#wtInput", "70.0"); await e.fill("#wtMaint", "2200"); await e.click("#wtSubmit"); await e.waitForTimeout(800);
  ok((await wt(e, "2026-11-11"))?.kg === 70 && !/kg台|半分|届きました/.test(await status(e)), "⑤ a first weight, no goal: nothing said", await status(e));
  ok(await e.isVisible("#bd2Cal") && !(await e.$("#bd2Effects")), "④ one weight: the calendar (② あったことと、次の日の体重: taken out 2026-11-25)");

  // ---- あったこと's buttons taken out at the user's call (2026-11-25, tools/REMOVED.md): none for 女性 either (生理 went with
  // them); a weight in, no tags; the day before as it was
  const p = await mk();
  await seed(p, { ...base(), settings: [...D.settings().filter((x) => x.id !== "body"), { id: "body", height: 160, age: 25, sex: "f", updatedAt: D.T("2026-09-20") }] }, "weight"); await p.waitForTimeout(1000);
  ok(!(await p.$("#bd2Tags")) && !(await p.$(".bd2-tag")) && !(await txt(p, "#wtForm")).includes("生理"), "② no buttons, 女性 too");
  await p.fill("#wtInput", "67.0"); await p.fill("#wtMaint", "2200"); await p.click("#wtSubmit"); await p.waitForTimeout(700);
  ok((await wt(p, "2026-11-11"))?.kg === 67 && !("tags" in (await wt(p, "2026-11-11"))), "a weight in, no tags", await wt(p, "2026-11-11"));
  await goDay(p, "2026-11-10");
  const r10 = await wt(p, "2026-11-10");
  ok(!("tags" in r10) && r10.kg === 67.2, "the day before as it was", r10);
  // ⑦ a past day's 水分: taken out at the user's call (2026-11-20, tools/REMOVED.md); the day before's 1,600 ml stays
  ok(!(await p.$(".bd2-water-v")) && (await bday(p, "2026-11-10"))?.water === 1600, "⑦ gone, the day before's kept", await bday(p, "2026-11-10"));

  // ---- 停滞期 not said: no goal, a goal above, nothing this last week
  const q = await mk();
  for (const [what, data] of [["no goal", { ...base(), settings: D.settings().filter((x) => x.id !== "weight") }],
    ["a goal above", { ...base(), settings: [...D.settings().filter((x) => x.id !== "weight"), { id: "weight", target: 70, updatedAt: D.T("2026-09-20") }] }],
    ["nothing for 8 days", { ...base(), weights: D.weights().filter((r) => r.id <= "2026-11-03") }]]) {
    await seed(q, data, "weight"); await q.waitForTimeout(800);
    ok(!(await q.isVisible("#bd2Plateau")) && (await W(q, "plateau")) === null, `③ not said: ${what}`);
  }

  // ---- the calendar: no month after this one, days to come not pressed, a day without; September; the day's month again
  await seed(q, base(), "weight"); await q.waitForTimeout(900);
  ok(await q.isDisabled('#bd2Cal [aria-label="次の月"]'), "④ no month after this one");
  ok(await q.isDisabled('#bd2Cal .bd2-cal-day[aria-label^="11/12（"]'), "④ a day to come can't be pressed");
  ok((await q.getAttribute('#bd2Cal .bd2-cal-day[aria-label^="11/2（"]', "aria-label")).endsWith("記録なし"), "④ a day without: 記録なし");
  await q.click('#bd2Cal [aria-label="前の月"]'); await q.waitForTimeout(200); await q.click('#bd2Cal [aria-label="前の月"]'); await q.waitForTimeout(200);
  // September: its 7 days, with no line under them (「この月は ○ 日記録・前回より減った日 ○ 日」: taken out at the user's call,
  // 2026-12-05); August, with none: 「この月の記録はまだありません」 as before
  const sep = await q.evaluate(() => ({ ym: document.querySelector("#bd2Cal .bd2-cal-ym")?.textContent, kg: document.querySelectorAll("#bd2Cal .bd2-cal-kg").length,
    subs: document.querySelectorAll("#bd2Cal .sub").length, text: document.getElementById("bd2Cal").innerText }));
  ok(sep.ym === "2026年9月" && sep.kg === 7 && sep.subs === 0 && !sep.text.includes("この月は") && !sep.text.includes("前回より減った日"), "④ September: 7 days, no line under them", sep);
  await q.click('#bd2Cal [aria-label="前の月"]'); await q.waitForTimeout(200);
  ok((await txt(q, "#bd2Cal .bd2-cal-ym")) === "2026年8月" && (await txt(q, "#bd2Cal .sub")) === "この月の記録はまだありません", "④ August, none: この月の記録はまだありません", await txt(q, "#bd2Cal .sub"));
  await goDay(q, "2026-11-10");
  ok((await txt(q, "#bd2Cal .bd2-cal-ym")) === "2026年11月", "④ the day moved from the dates: its month again", await txt(q, "#bd2Cal .bd2-cal-ym"));
  await goDay(q, "2026-11-11");

  // ---- 節目: 66.2 (this year has 66 kg台 already, short of half): nothing; 65.6: half way and 65 kg台; 65.5 written again:
  // not again; a past day: nothing; 61.9: the goal
  await q.fill("#wtInput", "66.2"); await q.fill("#wtMaint", "2200"); await q.click("#wtSubmit"); await q.waitForTimeout(800);
  ok(!/kg台|半分|届きました/.test(await status(q)), "⑤ 66.2: nothing", await status(q));
  await q.fill("#wtInput", "65.6"); await q.fill("#wtMaint", "2200"); await q.click("#wtSubmit"); await q.waitForTimeout(800);
  let s = await status(q);
  ok(s.includes("目標まで半分のところまで来ました（69.4 → 62.0 kg）") && s.includes("65 kg台に入りました（この1年でいちばん軽い）"), "⑤ 65.6: half way, and 65 kg台", s);
  await q.evaluate(() => { document.getElementById("status").textContent = ""; });
  await q.fill("#wtInput", "65.5"); await q.fill("#wtMaint", "2200"); await q.click("#wtSubmit"); await q.waitForTimeout(800);
  ok(!/kg台|半分/.test(await status(q)), "⑤ 65.5, the day again: not said twice", await status(q));
  await goDay(q, "2026-11-02"); await q.waitForTimeout(500);
  await q.fill("#wtInput", "61.0"); await q.fill("#wtMaint", "2200"); await q.click("#wtSubmit"); await q.waitForTimeout(800);
  ok((await wt(q, "2026-11-02"))?.kg === 61 && !/届きました|kg台/.test(await status(q)) && (await W(q, "miles")).reached === false, "⑤ a past day: not said", await status(q));
  await goDay(q, "2026-11-11"); await q.waitForTimeout(500);
  await q.fill("#wtInput", "61.9"); await q.fill("#wtMaint", "2200"); await q.click("#wtSubmit"); await q.waitForTimeout(800);
  ok((await status(q)).includes("目標の 62.0 kg に届きました！") && (await W(q, "miles")).reached === true, "⑤ the goal reached", await status(q));

  // ---- サイズの目標 (ウエスト alone since 2026-12-09, the user's call): 78 kept and 5 not; under the plot, its line; ヒップ
  // has none; emptied: gone
  await q.click("#wtSettings"); await q.waitForTimeout(800);
  await q.fill("#bd2SizeGoal-waist", "78"); await q.dispatchEvent("#bd2SizeGoal-waist", "change"); await q.waitForTimeout(300);
  await q.fill("#bd2SizeGoal-waist", "5"); await q.dispatchEvent("#bd2SizeGoal-waist", "change"); await q.waitForTimeout(300);
  const sg = (await ls(q, "settings")).find((x) => x.id === "sizeGoals");
  ok(sg?.waist === 78 && (await q.inputValue("#bd2SizeGoal-waist")) === "78.0" && (await q.$$("#bd2SizeGoalRows input")).length === 1, "⑥ 78 kept, 5 not (its field back to 78.0); ウエスト's field alone", [sg, await q.inputValue("#bd2SizeGoal-waist")]);
  await q.click("#sheetDone"); await q.waitForTimeout(700);
  const line = () => q.$$eval("#sizeChart line.target", (x) => x.length);
  ok((await txt(q, "#sizeNote")).includes("目標 78.0 cm まで、あと 3.9 cm") && (await line()) === 1, "⑥ under the plot, and its line", [await txt(q, "#sizeNote"), await line()]);
  await q.locator("#sizePick button", { hasText: "ヒップ" }).click(); await q.waitForTimeout(300);
  ok(!(await txt(q, "#sizeNote")).includes("目標") && (await line()) === 0, "⑥ ヒップ: no goal, no line", await txt(q, "#sizeNote"));
  await q.click("#wtSettings"); await q.waitForTimeout(800);
  await q.fill("#bd2SizeGoal-waist", ""); await q.dispatchEvent("#bd2SizeGoal-waist", "change"); await q.waitForTimeout(300);
  ok(!(await ls(q, "settings")).find((x) => x.id === "sizeGoals"), "⑥ emptied: gone");

  // ---- 週のまとめ: off, none; on at 21:30: only the Monday whose week has 2 and more, and the signature carries it; off again
  ok((await W(q, "alarms", WHEN.getTime())).length === 0, "⑨ off: none");
  const sig0 = await W(q, "sig");
  await q.evaluate(() => document.getElementById("bd2WeekOn").scrollIntoView({ block: "center" }));
  ok(await q.isDisabled("#bd2WeekAt"), "⑨ off: its time can't be set");
  await q.click("#bd2WeekOn"); await q.waitForTimeout(300);
  await setTime(q, "#bd2WeekAt", "21:30");
  const al = await W(q, "alarms", WHEN.getTime());
  ok(al.length === 1 && al[0].tag === "bd2-week:2026-11-16" && new Date(al[0].at).toISOString() === "2026-11-16T12:30:00.000Z" && al[0].body.startsWith("11/9〜11/15・記録 3 日"), "⑨ on: 11/16 21:30, the week before's", al);
  ok((await W(q, "sig")) !== sig0, "⑨ on: what's sent changes");
  await q.click("#bd2WeekOn"); await q.waitForTimeout(300);
  ok((await W(q, "alarms", WHEN.getTime())).length === 0 && (await W(q, "sig")) === sig0, "⑨ off again: none, what's sent as before");

  // ⑩ ほかのアプリから取り込む: taken out at the user's call, 2026-12-05 (tools/REMOVED.md): not in the gear, nor its box,
  // 記録のある日も上書きする, 取り込む or its words; 「× を2回押すと、その日の記録を削除します。」 taken out too (the user's
  // call, 2026-12-07), and からだの記録 itself, its head and the list (the user's call, 2026-12-08, tools/REMOVED.md)
  const imp = await q.evaluate(() => { const g = document.getElementById("bodyGroup"); return { own: document.querySelectorAll("#bd2ImportHead, #bd2ImportText, #bd2ImportNote, #bd2ImportOver, #bd2ImportGo").length,
    heads: [...g.querySelectorAll(".group-head")].map((h) => h.textContent.trim()), text: g.textContent.replace(/\s+/g, ""), list: !!document.getElementById("wtList") }; });
  ok(imp.own === 0 && !imp.heads.includes("ほかのアプリから取り込む") && !["ほかのアプリから取り込む", "1日1行で貼り付け", "記録のある日も上書きする", "体組成計のアプリで書き出したCSV", "その日をページで開いて直せます"].some((x) => imp.text.includes(x)),
    "⑩ ほかのアプリから取り込む: none in the gear, nor its words", imp);
  ok(!imp.list && !imp.heads.includes("からだの記録") && !imp.text.includes("×を2回押すと"), "⑩ no からだの記録 (its head and the list taken out, 2026-12-08), nor 「× を2回押すと、…」 (2026-12-07)", { list: imp.list, heads: imp.heads });

  ok([e, p, q].every((x) => !x.errs.length), "no errors on the pages", [...e.errs, ...p.errs, ...q.errs]);
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
