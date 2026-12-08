// ダイエット その18 ①〜⑩, through the hook build at 8855 and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8855/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id);
const W = (p, f, ...a) => p.evaluate(({ f, a }) => window.__dt18[f](...a), { f, a });
const WHEN = new Date("2026-11-16T12:00:00+09:00"), N = new Intl.NumberFormat("ja-JP");
const base = () => ({ weights: D.weights(), meals: D.meals(), workouts: D.workouts(), events: D.events(), settings: D.settings() });
async function part(p, k) { await p.evaluate(({ P, k }) => localStorage.setItem(P + "dietPart", k), { P, k }); await p.reload(); await p.waitForTimeout(1000); }
// (食事の記録画面, 2026-11-18) a 区分's screen opened (the one picked when none is given), and a tile's panel; closed
async function rec(p, slot, panel) {
  if (!(await p.evaluate(() => document.getElementById("mealRec").open))) { const s = slot || (await p.evaluate(() => document.querySelector('input[name="mealSlot"]:checked')?.value || "朝食")); await p.click(`#mealSlots button[data-slot="${s}"]`); await p.waitForTimeout(300); }
  else if (slot) { await p.click(`#mealRecSlots button:has-text("${slot}")`); await p.waitForTimeout(200); }
  if (panel && !(await p.evaluate((k) => document.getElementById({ often: "mealOften", sets: "dt4Sets", recipe: "dt18Recipe", label: "dt18Label", bulk: "dt8Bulk" }[k])?.classList.contains("mr-on"), panel))) { await p.click(panel === "bulk" ? "#mealRecBulk" : `#mealRecTiles button[data-tile="${panel}"]`); await p.waitForTimeout(250); }
}
async function unrec(p) { if (await p.evaluate(() => document.getElementById("mealRec").open)) { await p.click("#mealRecClose"); await p.waitForTimeout(200); } }
// the message's 元に戻す, taken out at the user's call (2026-12-02, tools/REMOVED.md): the message shows, alone
const noUndo = (p) => p.evaluate(() => !!document.querySelector("#status.show, #sheetStatus.show") && ![...document.querySelectorAll("#status button, #sheetStatus button")].some((b) => b.textContent.includes("元に戻す")));
// the app's reckonings, done here from the example
const days = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);
const ws = D.weights(), kgOn = new Map(ws.map((w) => [w.id, w.kg]));
const avg7 = (d) => { const xs = ws.filter((w) => w.id <= d && w.id >= D.addDays(d, -6)); return xs.reduce((s, w) => s + w.kg, 0) / xs.length; };
const mmss = (s) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, WHEN, { deviceScaleFactor: 1 });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.goto(process.env.URL0);
  await seed(p, base(), "diet");
  await part(p, "meal");

  // ① 手作り料理のカロリー: the カレー kept, put in; a サンドイッチ written (ゆで卵 the last time's, からし none), kept; カレー mended
  // (the message's 元に戻す, which took the カレー put in and the サンドイッチ taken out back: taken out at the user's call, 2026-12-02)
  await rec(p, null, "recipe");
  let r = await txt(p, "#dt18Recipe");
  ok(/^手作り料理のカロリー 保存 1 カレー 1人分 350 kcal（4 人分） 記録 直す 消す レシピを作る/.test(r), "① the one kept", r);
  const slot = await p.evaluate(() => document.querySelector('input[name="mealSlot"]:checked')?.value || "朝食");
  await p.click('#dt18Recipe button[aria-label="「カレー」を1人分記録する"]'); await p.waitForTimeout(400);
  let m = (await ls(p, "meals")).find((x) => x.text === "カレー");
  ok(m && m.kcal === 350 && m.date === D.DAY && m.slot === slot, "① カレー put in", [m, slot]);
  ok(await noUndo(p), "① said, with no 元に戻す");
  await p.click("#dt18Recipe .dt18-r-make > summary"); await p.waitForTimeout(200);
  await p.fill("#dt18RName", "サンドイッチ"); await p.fill("#dt18RServ", "2");
  await p.fill("#dt18RText", "食パン 4枚 600\nゆで卵\nハム 4枚 80\nレタス 20\nマヨネーズ 大さじ1 100\nからし 少々"); await p.waitForTimeout(200);
  r = await txt(p, "#dt18Recipe .dt18-r-make");
  ok(/食パン 4枚 600 kcal ゆで卵 約 70 kcal ハム 4枚 80 kcal レタス 20 kcal マヨネーズ 大さじ1 100 kcal からし 少々 kcal なし 1人分 435 kcal ?（ぜんぶで 870 kcal・2 人分） kcal のない材料が 1 つあります/.test(r) && (await p.locator("#dt18RList li.none").count()) === 1, "① lines read", r);
  await p.click("#dt18RSave"); await p.waitForTimeout(400);
  let rs = (await setting(p, "recipes"))?.list || [];
  ok(rs.length === 2 && rs[0].name === "サンドイッチ" && rs[0].one === 435 && rs[0].kcal === 870 && rs[0].serv === 2 && !(await p.inputValue("#dt18RText")), "① kept", rs);
  await p.click('#dt18Recipe button[aria-label="「カレー」を直す"]'); await p.waitForTimeout(300);
  ok((await p.inputValue("#dt18RName")) === "カレー" && (await p.inputValue("#dt18RText")) === D.CURRY && /「カレー」を直す/.test(await txt(p, "#dt18Recipe summary")), "① カレー in to mend");
  await p.fill("#dt18RServ", "5"); await p.waitForTimeout(150);
  await p.click("#dt18RSave"); await p.waitForTimeout(400);
  rs = (await setting(p, "recipes"))?.list || [];
  ok(rs.length === 2 && rs[0].name === "カレー" && rs[0].id === "r1" && rs[0].one === 280 && rs[0].serv === 5, "① mended", rs);
  await p.click('#dt18Recipe button[aria-label="「サンドイッチ」を消す"]'); await p.waitForTimeout(400);
  ok(((await setting(p, "recipes"))?.list || []).length === 1, "① taken out");
  ok(await noUndo(p), "① taken out: said, with no 元に戻す");
  // ② 栄養成分表示から: 100 g あたり 250 kcal・P 10・F 8・C 35, 120 g eaten; then 1袋 180 kcal × 2
  await rec(p, null, "label");
  await p.fill("#dt18L-kcal", "250"); await p.fill("#dt18L-amt", "120"); await p.fill("#dt18L-p", "10"); await p.fill("#dt18L-f", "8"); await p.fill("#dt18L-c", "35"); await p.waitForTimeout(150);
  r = await txt(p, "#dt18LOut");
  ok(r === "120 gで 300 kcal（P 12 g・F 9.6 g・C 42 g）", "② worked out", r);
  await p.click("#dt18LGo"); await p.waitForTimeout(300);
  const form = await p.evaluate(() => ["mealKcal", "mealP", "mealF", "mealC"].map((id) => document.getElementById(id).value));
  ok(form.join() === "300,12,9.6,42", "② put in the form", form);
  await rec(p, null, "label");
  await p.click('#dt18Label .dt18-l-per button:has-text("1個・1袋あたり")'); await p.waitForTimeout(200);
  await p.fill("#dt18L-kcal", "180"); await p.fill("#dt18L-amt", "2"); await p.fill("#dt18L-p", ""); await p.fill("#dt18L-f", ""); await p.fill("#dt18L-c", ""); await p.waitForTimeout(150);
  ok((await txt(p, "#dt18LOut")) === "2 個で 360 kcal" && (await p.textContent("#dt18LUnit")) === "個", "② by the 袋", await txt(p, "#dt18LOut"));
  await p.evaluate(() => { for (const id of ["mealKcal", "mealP", "mealF", "mealC"]) document.getElementById(id).value = ""; });
  await unrec(p);
  // ③ がまんできたもの: taken out at the user's call (2026-11-23, tools/REMOVED.md): no card, nor its もくじ's line; what was
  // put in (settings resisted) kept
  await p.evaluate(({ P }) => { const k = P + "settings", l = JSON.parse(localStorage.getItem(k) || "[]"); l.push({ id: "resisted", list: [{ id: "g1", date: "2026-11-15", text: "ケーキ", kcal: 400, at: 1 }], updatedAt: 1 }); localStorage.setItem(k, JSON.stringify(l)); }, { P });
  await part(p, "meal");
  const toc18 = await p.evaluate(() => document.getElementById("dt16Toc-meal")?.textContent || "");
  ok(!(await p.$("#dt18Resist")) && !(await p.$(".dt18-g-what")) && !/がまんできた/.test(toc18) && ((await setting(p, "resisted"))?.list || []).length === 1, "③ がまんできたもの gone, what was put in kept", toc18);
  // ④ 食べる予定の前に (the calendar's plans of the 14 days named for eating out, each with its day and time, how far off, what
  // it tends to add and how to make it even, a tip, and the words under them): taken out at the user's call (2026-12-08,
  // tools/REMOVED.md): with ランチ tomorrow and 忘年会 on Thursday in the calendar, no card and none of its words on 食事;
  // the calendar's plans as they were (it only read them)
  const meal = await p.evaluate(() => document.getElementById("part-meal")?.innerText.replace(/\s+/g, " ") || "");
  ok(await p.isVisible("#part-meal") && !(await p.$("#dt18Party, .dt18-party, .dt18-p-list, .dt18-p-name"))
    && !/食べる予定の前に|多くなりがちです|ならせます|カレンダーの予定の名前から見つけています|次の朝に体重が増えても|ごはん少なめ・野菜の小鉢/.test(meal), "④ 食べる予定の前に gone, none of its words on 食事", meal.slice(0, 160));
  const evs = (l) => l.map((e) => `${e.id} ${e.title} ${e.date} ${e.time}${e.cancel ? " ×" : ""}`).sort().join(" / ");
  ok(evs(await ls(p, "events")) === evs(D.events()), "④ the calendar's plans as they were", evs(await ls(p, "events")));

  // ⑤ ピッチのメトロノーム: taken out at the user's call (2026-11-24, tools/REMOVED.md): no card, nor its もくじ's line; the
  // steps a minute chosen before (settings cadence) kept
  await p.evaluate(({ P }) => { const k = P + "settings", l = JSON.parse(localStorage.getItem(k) || "[]").filter((x) => x.id !== "cadence"); l.push({ id: "cadence", bpm: 180, updatedAt: 1 }); localStorage.setItem(k, JSON.stringify(l)); }, { P });
  await part(p, "workout");
  // (運動's もくじ: taken out itself at the user's call, 2026-12-05, tools/REMOVED.md; the page's words looked at)
  const wo5 = await txt(p, "#part-workout");
  ok(!(await p.$("#dt18Metro")) && !(await p.$(".dt18-m-go")) && !/メトロノーム/.test(wo5) && wo5.length > 0 && (await setting(p, "cadence"))?.bpm === 180, "⑤ メトロノーム gone, the 歩数 kept", wo5.slice(0, 120));
  // ⑥ ジムの会費の元 (月の会費, 数える日 筋トレの日・運動した日, 今月 and 先月's days and the fee a visit, 「会費を入れると、
  // 行った日数から1回あたりの金額がわかります。」): taken out at the user's call (2026-11-27, tools/REMOVED.md): no card, nor its
  // もくじ's line, anywhere on 運動; the fee put in before (settings gymFee: 8,000 円) kept
  const wo6 = await txt(p, "#part-workout");
  ok(!(await p.$("#dt18Gym")) && !(await p.$(".dt18-gym-set")) && !/ジムの会費|月の会費|数える日|1回あたりの金額|日行くと、1回/.test(wo6) && wo6.length > 0
    && JSON.stringify(await setting(p, "gymFee")) === JSON.stringify(D.settings().find((x) => x.id === "gymFee")), "⑥ ジムの会費の元 gone, the fee kept", [wo6.match(/ジムの会費|月の会費|数える日|1回あたりの金額|日行くと、1回/)?.[0], await setting(p, "gymFee")]);
  // ⑦ 同じコースのラン: 川沿い (best 27:30, last 28:20) and 公園 (the last the best)
  const cs = await W(p, "courses");
  r = await txt(p, "#dt18Course");
  ok(cs.length === 2 && cs[0].name === "川沿い" && cs[0].n === 4 && cs[1].name === "公園"
    && /^同じコースのラン 川沿い（5 km） 4 回 ベスト 27:30（10\/3）・前回 28:20（11\/14）・ベストより \+0:50 このコースで記録 公園（3 km） 2 回 ベスト 17:30（11\/12）・前回がベストです このコースで記録/.test(r), "⑦ the courses", [cs, r]);
  await p.click('#dt18Course button[aria-label="「川沿い」のランを記録に入れる"]'); await p.waitForTimeout(300);
  ok((await p.inputValue("#woType")) === "ランニング" && (await p.inputValue("#woDist")) === "5" && (await p.inputValue("#woNote")) === "川沿い", "⑦ put in the form");
  await p.evaluate(() => { for (const id of ["woDist", "woNote"]) document.getElementById(id).value = ""; document.activeElement?.blur(); });
  // ⑧ 運動のきつさ: taken out at the user's call (2026-11-19, tools/REMOVED.md); a 運動's rpe stays
  ok(!(await p.$("#dt18Rpe")), "⑧ gone");
  // ⑨ 予定の線: 9/1's 7日平均 to 68 kg on 12/31, against today's
  await part(p, "weight");
  const startKg = avg7("2026-09-01"), span = days("2026-09-01", "2026-12-31"), cur = avg7(D.DAY), plan = startKg + ((68 - startKg) * days("2026-09-01", D.DAY)) / span, ahead = plan - cur, a1 = Math.round(ahead * 10) / 10;
  const need = Math.round((((68 - cur) / days(D.DAY, "2026-12-31")) * 7200) / 10) * 10, pl = await W(p, "plan");
  r = await txt(p, "#dt18Plan");
  const head = a1 >= 0.1 ? `予定より ${a1.toFixed(1)} kg 先` : a1 <= -0.1 ? `予定より ${(-a1).toFixed(1)} kg おくれ` : "予定どおり";
  ok(pl && Math.abs(pl.startKg - startKg) < 1e-9 && Math.abs(pl.cur - cur) < 1e-9 && Math.abs(pl.plan - plan) < 1e-9 && pl.need === need && r.startsWith(`予定の線 ${head}`) && r.includes(`予定では 11/16（月）に ${plan.toFixed(1)} kg、7日平均は ${cur.toFixed(1)} kg です。`) && (await p.locator("#dt18Plan line.plan").count()) === 1 && (await p.locator("#dt18Plan polyline.real").count()) === 1, "⑨ the plan", [pl, { startKg, cur, plan, need, head }, r]);
  ok(a1 <= -0.1 ? r.includes(`期限に間に合わせるには、1日 約 ${N.format(Math.abs(need))} kcal へらすペースです。`) : a1 >= 0.1 ? r.includes("予定より先を行っています。") : r.includes("予定どおりに進んでいます。"), "⑨ what it says", r);
  // ⑩ 日々のゆれの幅: the band 8 days in 10 stay in, today 0.8 over
  const devs = [];
  for (const w of ws) { if (w.id < D.addDays(D.DAY, -29)) continue; const prev = Array.from({ length: 7 }, (_, i) => kgOn.get(D.addDays(w.id, -1 - i))).filter((v) => v > 0); if (prev.length >= 3) devs.push(Math.round((w.kg - prev.reduce((s, v) => s + v, 0) / prev.length) * 100) / 100); }
  const abs = devs.map(Math.abs).sort((x, y) => x - y), band = Math.max(0.1, Math.ceil(abs[Math.ceil(abs.length * 0.8) - 1] * 10 - 1e-6) / 10), last = devs[devs.length - 1], inside = devs.filter((v) => Math.abs(v) <= band + 1e-6).length;
  const nz = await W(p, "noise");
  r = await txt(p, "#dt18Noise");
  ok(nz && nz.band === band && nz.n === devs.length && nz.inside === inside && Math.abs(nz.last.dev - last) < 1e-9 && last > band && r.startsWith(`日々のゆれの幅 ±${band.toFixed(1)} kg 11/16（月）の 70.7 kg は、前の7日の平均より +${last.toFixed(1)} kg。ふだんのゆれ（±${band.toFixed(1)} kg）より大きめです。`) && r.includes(`この30日、体重を測った ${devs.length} 日のうち ${inside} 日が ±${band.toFixed(1)} kg の中です。`), "⑩ the band", [nz, { band, n: devs.length, inside, last }, r]);
  ok((await p.locator("#dt18Noise circle").count()) === devs.length && (await p.locator("#dt18Noise circle.last.out").count()) === 1, "⑩ the dots");

  const wide = await p.evaluate(() => document.documentElement.scrollWidth);
  ok(wide <= 393, "no sideways scroll", wide);
  ok(!p.errs.length, "no errors", p.errs);

  // a new account: only the tools (①②; ④⑤ taken out) shown
  await seed(p, { settings: [] }, "diet");
  for (const k of ["meal", "workout", "weight"]) {
    await part(p, k);
    const shown = await p.evaluate(() => ["dt18Gym", "dt18Course", "dt18Rpe", "dt18Plan", "dt18Noise"].filter((id) => { const e = document.getElementById(id); return e && !e.hidden; }));
    ok(!shown.length, `nothing but the tools on a new account (${k})`, shown);
  }
  ok(!p.errs.length, "no errors on a new account", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
