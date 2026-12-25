// からだ ①〜⑩
const { chromium } = require("playwright");
const { URL0, P, at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-10";
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim(), sel);
const T = (d, h = 7) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const between = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);
const slopeOf = (pts) => { const n = pts.length, mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n; let a = 0, b = 0; for (const [x, y] of pts) { a += (x - mx) * (y - my); b += (x - mx) ** 2; } return a / b; };
const WD = ["日", "月", "火", "水", "木", "金", "土"];
const short = (d) => { const x = new Date(d + "T12:00:00Z"); return `${x.getUTCMonth() + 1}/${x.getUTCDate()}（${WD[x.getUTCDay()]}）`; };
// the message's 元に戻す, taken out at the user's call (2026-12-02, tools/REMOVED.md): the message shows, alone
const noUndo = (p) => p.evaluate(() => !!document.querySelector("#status.show, #sheetStatus.show") && ![...document.querySelectorAll("#status button, #sheetStatus button")].some((b) => b.textContent.includes("元に戻す")));
// 40 days going down about 0.05 kg a day, every third day missed; 体脂肪率 from 30 days back, ウエスト and 二の腕 weekly
const weights = [];
for (let i = 40; i >= 0; i--) {
  if (i % 3 === 1) continue;
  const d = addDays(today, -i), kg = Math.round((66 - (40 - i) * 0.05 + (((i * 7) % 5) - 2) * 0.15) * 10) / 10;
  const r = { id: d, date: d, kg, createdAt: T(d) };
  if (i < 30) r.fat = Math.round((20 - (30 - i) * 0.03) * 10) / 10;
  if (i % 7 === 0) { r.waist = Math.round((80 - (40 - i) * 0.05) * 10) / 10; r.arm = 30.5; }
  if (i === 5) r.intake = 2300; // typed: taken over the day's 食事
  weights.push(r);
}
const meals = [];
for (let i = 1; i <= 20; i++) { const d = addDays(today, -i); meals.push({ id: "m" + i, date: d, slot: "夕食", text: "ごはん", kcal: 2100, createdAt: T(d, 19) }); }
meals.push({ id: "m-low", date: addDays(today, -21), slot: "朝食", text: "パン", kcal: 300, createdAt: T(addDays(today, -21), 8) }); // under 800: left out
meals.push({ id: "m-today", date: today, slot: "朝食", text: "パン", kcal: 300, createdAt: T(today, 8) }); // today: not over yet
const SET = [{ id: "body", height: 170, age: 30, sex: "m", updatedAt: T("2026-11-01") }, { id: "weight", target: 62, updatedAt: T("2026-11-01") }];
const DATA = { weights, meals, settings: SET };
// what the app should say, worked out here on its own
const recs = weights.filter((r) => r.id <= today), last = recs[recs.length - 1];
const avgLast = (() => { const xs = recs.filter((r) => r.id >= addDays(last.id, -6)); return xs.reduce((s, r) => s + r.kg, 0) / xs.length; })();
const paceFrom = addDays(last.id, -27), paceRecs = recs.filter((r) => r.id >= paceFrom), paceDay = slopeOf(paceRecs.map((r) => [between(paceFrom, r.id), r.kg]));
const fmtPace = (w) => `${w < 0 ? "−" : "+"}${Math.abs(w).toFixed(Math.abs(w) < 0.095 ? 2 : 1)} kg/週`;
const when = addDays(today, Math.max(1, Math.ceil((last.kg - 62) / -paceDay)));
const estFrom = addDays(today, -28), estWs = recs.filter((r) => r.id >= estFrom), estSlope = slopeOf(estWs.map((r) => [between(estFrom, r.id), r.kg]));
const intakeDays = new Map(meals.filter((m) => m.date >= estFrom && m.date < today).map((m) => [m.date, 0]));
for (const m of meals) if (m.date >= estFrom && m.date < today) intakeDays.set(m.date, intakeDays.get(m.date) + m.kcal);
for (const r of estWs) if (r.id < today && typeof r.intake === "number") intakeDays.set(r.id, r.intake);
const dayKs = [...intakeDays.values()].filter((k) => k >= 800), meanIn = dayKs.reduce((s, k) => s + k, 0) / dayKs.length;
const est = Math.round((meanIn - estSlope * 7200) / 10) * 10;
const fmtN = (n) => n.toLocaleString("en-US");

(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:30", today));
  await seed(p, DATA, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await p.waitForTimeout(900);
  const stats = await txt(p, "#wtStats");
  // ①
  // (体重's 7日平均, its line, the legend's 「記録・7日平均」 and the tip's: taken out at the user's call, 2026-12-18,
  // tools/REMOVED.md; 体脂肪率's kept, and 最新's 「7日平均 ○ kg」)
  ok(await p.locator("#wtChart path.avg-line").count() === 0 && await p.locator("#wtChart path.line").count() === 1 && await p.locator("#wtChart path.line.raw").count() === 0 && await p.locator("#fatChart path.avg-line").count() === 1, "① no 7日平均 line on 体重 (its line alone); 体脂肪率's kept");
  ok(await p.locator("#wtLegend").count() === 0, "① no legend over the plot (「記録・7日平均」 taken out 2026-12-18, 「普通体重（BMI 18.5〜25）」 2026-12-25)");
  ok(stats.includes(`最新 ${last.kg.toFixed(1)} kg 7日平均 ${avgLast.toFixed(1)} kg`) && !/(きょう|きのう)の記録/.test(stats), "① 最新 with its 7日平均 " + avgLast.toFixed(2) + " (its 「きょうの記録」 taken out at the user's call, 2026-12-08)", stats);
  ok(stats.includes(`ペース ${fmtPace(paceDay * 7)} 最近4週間の記録から`), "① ペース " + fmtPace(paceDay * 7), stats);
  // the tip: a point's value, no 7日平均 (taken out, 2026-12-18)
  await p.locator("#wtChart").hover({ position: { x: (await p.locator("#wtChart").boundingBox()).width - 48, y: 100 } }); await p.waitForTimeout(100);
  ok(/ kg /.test(await txt(p, "#wtTip")) && !(await txt(p, "#wtTip")).includes("7日平均"), "① the tip: no 7日平均: " + await txt(p, "#wtTip"));
  // ②
  ok(stats.includes(`目標まで あと ${(last.kg - 62).toFixed(1)} kg ${when.slice(5).replace(/^0/, "").replace("-0", "/").replace("-", "/")}ごろ`), "② 目標まで with when: " + when, stats);
  let plan = await txt(p, "#wtPlan");
  ok(plan.includes(`今のペース（${fmtPace(paceDay * 7)}）なら ${short(when)}ごろに届きます。`) && plan.includes("期限を決めると"), "② the plan says when, and asks for a 期限", plan);
  // ③
  ok(stats.includes(`BMI ${(last.kg / 2.89).toFixed(1)}`) && !/目標 62\.0 kg|標準体重|普通体重・/.test(stats), "③ BMI; no 目標 ○ kg, class nor 標準体重 (taken out, 2026-12-23)", stats);
  ok(await p.locator("#wtChart rect.band").count() === 0, "③ no band");
  // ④
  const lastFat = recs.filter((r) => r.fat).pop();
  ok(stats.includes(`除脂肪体重 ${(lastFat.kg * (1 - lastFat.fat / 100)).toFixed(1)} kg`) && stats.includes(`体脂肪量 ${(lastFat.kg * lastFat.fat / 100).toFixed(1)} kg`), "④ 除脂肪体重 and 体脂肪量", stats);
  await p.locator("#fatChart").hover({ position: { x: (await p.locator("#fatChart").boundingBox()).width - 48, y: 60 } }); await p.waitForTimeout(100);
  ok((await txt(p, "#fatTip")).includes("脂肪 "), "④ 体脂肪率's tip says 脂肪の量: " + await txt(p, "#fatTip"));
  // ⑦
  ok(plan.includes(`推定メンテナンスカロリー ${fmtN(est)} kcal`) && plan.includes(`${dayKs.length} 日の平均 ${fmtN(Math.round(meanIn))} kcal`), "⑦ estimate " + est + " from " + dayKs.length + " days", plan);
  // ⑨
  const rows = await p.evaluate(() => [...document.querySelectorAll("#wtReviewTable tbody tr")].map((tr) => tr.innerText.replace(/\s+/g, " ").trim()));
  const wk0 = addDays(today, -new Date(today + "T12:00:00Z").getUTCDay()), wkRecs = recs.filter((r) => r.id >= wk0), wkPrev = recs.filter((r) => r.id >= addDays(wk0, -7) && r.id < wk0);
  const mean = (xs) => xs.reduce((s, r) => s + r.kg, 0) / xs.length;
  // (からだ その3 ⑩, 2026-11-13: 運動 and 摂取 added after 体脂肪率; since 2026-12-08, nothing to slide sideways: the units
  // under the column names, the values alone)
  ok(rows.length === 8 && rows[0].startsWith(`今週 ${wkRecs.length}回 ${mean(wkRecs).toFixed(1)} ${mean(wkRecs) - mean(wkPrev) < 0 ? "−" : "+"}${Math.abs(mean(wkRecs) - mean(wkPrev)).toFixed(1)} ${(wkRecs.reduce((s, r) => s + r.fat, 0) / wkRecs.length).toFixed(1)} `), "⑨ 8 weeks, this one first", rows.slice(0, 2));
  ok(rows[1].startsWith(`${Number(addDays(wk0, -7).slice(5, 7))}/${Number(addDays(wk0, -7).slice(8))}〜`), "⑨ the week before's days", rows[1]);
  await p.locator('#wtReviewBy [data-by="month"]').click(); await p.waitForTimeout(100);
  const mrows = await p.evaluate(() => [...document.querySelectorAll("#wtReviewTable tbody tr")].map((tr) => tr.innerText.replace(/\s+/g, " ").trim()));
  ok(mrows.length === 6 && mrows[0].startsWith("今月") && mrows[1].startsWith("10月") && mrows[3].startsWith("8月") && mrows[3].endsWith("— — —"), "⑨ 6 months", mrows.slice(0, 4));
  // ⑤ the size plot
  // (under it, 「ウエスト ○ cm（きょう）」 taken out at the user's call, 2026-12-08: the change over 1か月 kept)
  const waists = weights.filter((r) => r.waist && r.id >= addDays(today, -29)), dW = waists[waists.length - 1].waist - waists[0].waist;
  ok(await txt(p, "#sizePick") === "ウエスト 二の腕" && await txt(p, "#sizeNote") === `1か月で ${dW < 0 ? "−" : "+"}${Math.abs(dW).toFixed(1)} cm`, "⑤ the size plot: " + await txt(p, "#sizePick") + " | " + await txt(p, "#sizeNote"));
  await p.locator('#sizePick button:has-text("二の腕")').click(); await p.waitForTimeout(100);
  ok(await txt(p, "#sizeNote") === "1か月で ±0.0 cm" && (await p.getAttribute("#sizeChart", "aria-label")).startsWith("二の腕の推移グラフ"), "⑤ 二の腕 picked: " + await txt(p, "#sizeNote"));

  // ②⑧ a 期限 set under the gear
  await p.locator("#wtSettings").click(); await p.waitForTimeout(500);
  // ⑥ 測り忘れのお知らせ: in つみかさね's 毎日の記録のお知らせ since 2026-11-23 (the user's call; suites/recremind): none here
  ok(!(await p.$("#wtRemindForm, #wtRemindOn, #wtRemindAt")) && !(await txt(p, "#bodyGroup")).includes("測り忘れのお知らせ"), "⑥ (in 毎日の記録のお知らせ) no 測り忘れのお知らせ here");
  await p.evaluate(() => { const f = document.getElementById("wtBy"); f.value = "2027-01-31"; f.dispatchEvent(new Event("change", { bubbles: true })); }); // (its date field kept hidden under the wheels since 2026-12-19) await p.waitForTimeout(200);
  let set = await ls(p, "settings");
  ok(set.find((x) => x.id === "weightBy")?.date === "2027-01-31", "②⑧ the 期限 kept", set.find((x) => x.id === "weightBy"));
  await p.locator("#sheetDone").click(); await p.waitForTimeout(500);
  plan = await txt(p, "#wtPlan");
  const daysLeft = between(today, "2027-01-31"), need = (-(last.kg - 62) / daysLeft) * 7;
  ok(plan.includes(`期限 2027年1/31（日） ${need < 0 ? "−" : "+"}${Math.abs(need).toFixed(Math.abs(need) < 0.095 ? 2 : 1)} kg/週 今のペースで間に合います`) && !plan.includes("で届くペース"), "② the 期限's pace (its 「あと ○ 日で届くペース」 taken out at the user's call, 2026-12-08)", plan);
  const kcal = Math.round((est - ((last.kg - 62) * 7200) / daysLeft) / 10) * 10;
  // (how it came, 「推定メンテナンスカロリー ○ kcal から、1日 ○ kcal 減らした量です。」: taken out at the user's call, 2026-12-08,
  // tools/REMOVED.md; the day's kcal from it as before. Under it, 「食事の目安にする」 (a press made it 食事's 目安) and
  // 「食事の目安になっています。」: taken out at the user's call, 2026-12-17, tools/REMOVED.md; nothing under it)
  ok(plan.includes(`1日の摂取カロリー ${fmtN(kcal)} kcal`) && !/kcal から|減らした量|食事の目安/.test(plan), "⑧ a day's kcal " + kcal + " (from the 推定), no words on how, nothing under it", plan);
  set = await ls(p, "settings");
  ok(!(await p.locator('#wtPlan button:has-text("食事の目安")').count()) && !set.find((x) => x.id === "kcalGoal"), "⑧ no 「食事の目安にする」; 食事's 目安 left as it was (none)", set.find((x) => x.id === "kcalGoal"));

  // ⑤ sizes typed with a day's weight: the day before, which has none
  await p.locator("#wtForm").scrollIntoViewIfNeeded();
  const y1 = addDays(today, -1);
  await goDay(p, y1, "#sec-diet"); // (ダイエット's 前日 and 翌日: taken out at the user's call, 2026-12-04; the day on wheels)
  ok(await p.isVisible("#wtSizeOpen") && await p.isHidden("#wtSize-waist"), "⑤ the sizes asked for, not shown");
  await p.locator("#wtSizeOpen").click(); await p.waitForTimeout(100);
  ok(await p.isVisible("#wtSize-waist") && !(await p.$("#wtSize-thigh")), "⑤ shown once asked for: ウエスト (胸囲, ヒップ, 二の腕 and 太もも taken out of the page at the user's call, 2026-12-08)");
  await p.fill("#wtInput", "64.0"); await p.fill("#wtFat", "19.0"); await p.fill("#wtIntake", "2050"); await p.fill("#wtMaint", "2200"); await p.fill("#wtSize-waist", "5");
  await p.locator("#wtSubmit").click(); await p.waitForTimeout(200); // (メンテナンスカロリー wanted on the からだ page since 2026-12-05, the user's call: a value put in before each save)
  ok(await p.evaluate(() => document.querySelector("#wtSize-waist").validity.rangeUnderflow) && !(await ls(p, "weights")).some((r) => r.id === addDays("2026-11-10", -1) && r.waist), "⑤ a size out of range: not taken");
  await p.fill("#wtSize-waist", "79.3"); await p.locator("#wtSubmit").click(); await p.waitForTimeout(300);
  await p.locator("#wtKcalSubmit").click(); await p.waitForTimeout(300); // (the 摂取カロリー by カロリー's own 記録する since 2026-12-07, the user's call)
  let w1 = (await ls(p, "weights")).find((r) => r.id === y1);
  ok(w1 && w1.kg === 64 && w1.fat === 19 && w1.intake === 2050 && w1.waist === 79.3 && w1.thigh === undefined && w1.arm === undefined, "⑤ kept with the day's weight", w1);
  ok(await txt(p, "#sizePick") === "ウエスト 二の腕", "⑤ the plot's picker, as recorded: " + await txt(p, "#sizePick"));
  // today's in its sheet (きょう's 体重): the sizes there, one changed, one emptied, the rest kept
  await p.goto(URL0 + "#tsumi"); await p.reload(); await p.waitForTimeout(800); // (きょうの記録: つみかさね's page since 2026-11-26)
  await p.locator('.h3-rec[data-k="weight"]').click(); await p.waitForTimeout(500); // (きょうの記録's 体重: すぐに記録, taken out 2026-11-19, opened it before)
  ok(await p.inputValue("#reSize-waist") === "78.0" && await p.inputValue("#reSize-arm") === "30.5" && await p.inputValue("#reSize-hip") === "", "⑤ its sheet has the sizes");
  await p.fill("#reSize-waist", "77.9"); await p.fill("#reSize-arm", ""); await p.locator("#recSave").click(); await p.waitForTimeout(500);
  const w0 = (await ls(p, "weights")).find((r) => r.id === today);
  ok(w0 && w0.waist === 77.9 && w0.arm === undefined && w0.fat === last.fat && w0.kg === last.kg, "⑤ changed there, the rest kept", w0);

  // ⑩ photos
  await p.goto(URL0 + "#diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await p.waitForTimeout(800);
  // none yet: the card's head (写真を追加) alone. Its two lines (「表示している日の写真として残ります。…」 and 「写真はこの端末の
  // 中だけに保存され、…」): taken out at the user's call, 2026-12-05
  const pc0 = await txt(p, "#wtPhotos");
  ok(pc0 === "体型の写真 写真を追加" && !(await p.$("#photoEmpty")) && await p.isHidden("#photoCompare") && await p.isVisible("#wtPhotos .photo-add"), "⑩ none yet: the head alone, no lines of text", pc0);
  await goDay(p, addDays(today, -1), "#sec-diet");
  await p.setInputFiles("#wtPhotoFile", __dirname + "/photo1.png"); await p.waitForTimeout(800);
  ok(await p.locator("#photoStrip .photo-thumb").count() === 1 && (await txt(p, "#photoCompare")).includes("もう1枚追加すると"), "⑩ one photo: shown, asks for another");
  await goDay(p, today, "#sec-diet");
  await p.setInputFiles("#wtPhotoFile", __dirname + "/photo2.png"); await p.waitForTimeout(800);
  const cmp = await txt(p, "#photoCompare");
  ok(await p.locator("#photoCompare figure").count() === 2 && cmp.includes(short(addDays(today, -1))) && cmp.includes(short(today)) && cmp.includes("1 日のあいだ・体重 −0.3 kg"), "⑩ two side by side, older first, with the weights", cmp);
  const stored = await p.evaluate(() => new Promise((res) => { const r = indexedDB.open("tsumikasane-photos"); r.onsuccess = () => { const g = r.result.transaction("photos").objectStore("photos").getAll(); g.onsuccess = () => res(g.result.map((x) => [x.date, x.w, x.h, x.blob.type, x.blob.size > 100])); }; }));
  ok(stored.length === 2 && stored.every((x) => x[3] === "image/jpeg" && x[4]) && stored.some((x) => x[1] === 600 && x[2] === 800), "⑩ kept on this device as JPEG", stored);
  ok(!(await ls(p, "settings")).some((x) => JSON.stringify(x).includes("blob")), "⑩ not in the synced records");
  // deleted (pressed twice): said, with no 元に戻す (the message's 元に戻す: taken out at the user's call, 2026-12-02); the
  // one deleted (today's) put in again, for what follows
  const del = p.locator("#photoCompare figure").nth(1).locator(".photo-del");
  await del.click(); await del.click(); await p.waitForTimeout(500);
  ok(await p.locator("#photoStrip .photo-thumb").count() === 1, "⑩ deleted");
  ok(await noUndo(p), "⑩ said, with no 元に戻す");
  await p.setInputFiles("#wtPhotoFile", __dirname + "/photo2.png"); await p.waitForTimeout(800);
  ok(await p.locator("#photoStrip .photo-thumb").count() === 2 && await p.locator("#photoCompare figure").count() === 2, "⑩ (today's put in again)");
  await p.reload(); await p.waitForTimeout(900);
  ok(await p.locator("#photoStrip .photo-thumb").count() === 2 && await p.locator("#photoCompare figure").count() === 2, "⑩ still there after a reload");
  // a thumbnail pressed: only it, then both again
  await p.locator("#photoStrip .photo-thumb").first().click(); await p.waitForTimeout(200);
  ok(await p.locator("#photoCompare figure").count() === 1, "⑩ a picked one let go: one shown");
  await p.screenshot({ path: out + "/body-photos.png" });

  // ③ at 160 cm (25 at 64.0 kg, inside the plot): no band there either (taken out at the user's call, 2026-12-25)
  await p.evaluate((P) => { const k = P + "settings", list = JSON.parse(localStorage.getItem(k)); list.find((x) => x.id === "body").height = 160; localStorage.setItem(k, JSON.stringify(list)); }, P);
  await p.reload(); await p.waitForTimeout(900);
  ok(await p.locator("#wtChart rect.band").count() === 0 && await p.locator("#wtLegend").count() === 0 && await p.locator("#wtChart circle.dot").count() > 1, "③ (taken out, 2026-12-25) no band, no 普通体重 over the plot; the points there");
  ok(!/肥満|普通体重|標準体重/.test(await txt(p, "#wtStats")), "③ no class at 160 cm (taken out, 2026-12-23)", await txt(p, "#wtStats"));

  ok(!p.errs.length, "no page errors: " + p.errs.join(" | "));
  // dark
  const d = await phone(b, at("12:30", today), { colorScheme: "dark" });
  await seed(d, DATA, "diet"); await d.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await d.reload(); await d.waitForTimeout(900);
  await d.screenshot({ path: out + "/body-dark.png", fullPage: true });
  ok(!d.errs.length, "dark: no page errors: " + d.errs.join(" | "));
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
})();
