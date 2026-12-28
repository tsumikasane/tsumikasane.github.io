// ダイエット その16 ①〜⑩, through the hook build at 8894 and as a user would (⑨⑩ もくじ・かくす: taken out on all three parts,
// the last, からだ's, 2026-12-10; ⑤ 運動の内訳: taken out, 2026-12-10; checked gone)
process.env.URL0 = process.env.URL0 || "http://localhost:8894/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id);
const W = (p, f, ...a) => p.evaluate(({ f, a }) => window.__dt16[f](...a), { f, a });
const WHEN = new Date("2026-11-16T12:00:00+09:00"), N = new Intl.NumberFormat("ja-JP");
const base = () => ({ weights: D.weights(), meals: D.meals(), workouts: D.workouts(), bodyDays: D.bodyDays(), settings: D.settings() });
async function part(p, k) { await p.evaluate(({ P, k }) => localStorage.setItem(P + "dietPart", k), { P, k }); await p.reload(); await p.waitForTimeout(1000); }
const off = (p, id) => p.evaluate((id) => document.getElementById(id)?.classList.contains("dt16-off"), id);
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, WHEN, { deviceScaleFactor: 1 });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.goto(process.env.URL0);
  await seed(p, base(), "diet");
  await p.evaluate((P) => { const s = JSON.parse(localStorage.getItem(P + "settings") || "[]"); s.push({ id: "slotShare", preset: "night", updatedAt: 1 }); localStorage.setItem(P + "settings", JSON.stringify(s)); }, P);
  await part(p, "meal");

  // ① 区分ごとの目安 and ③ 夜に食べなかった日: taken out at the user's call (2026-11-24, tools/REMOVED.md): no cards, nor their
  // もくじ's lines; the way chosen (slotShare) kept
  let r;
  ok(!(await p.$("#dt16Slots")) && !(await p.$("#dt16Night")) && !(await p.evaluate(() => [...document.querySelectorAll("#dt16Toc-meal .dt16-toc-go")].some((b) => ["dt16Slots", "dt16Night"].includes(b.dataset.id)))) && (await setting(p, "slotShare"))?.preset === "night", "①③ gone, slotShare kept");
  // ② 間食をよく食べる時間: 午後 6, 夜 3, 昼 1
  r = await txt(p, "#dt16Snack");
  ok(/この30日 10 回 朝 0 昼 1 午後 6 夕方 0 夜 3 深夜 0 いちばん多いのは午後です。/.test(r), "② the hours", r);
  // ⑨ 食事's もくじ: taken out at the user's call (2026-11-27, tools/REMOVED.md): none on 食事, its words nowhere; a 食事's
  // card kept hidden before (dietHide) shown, the setting as it was. 運動's the same (taken out at the user's call,
  // 2026-12-05, tools/REMOVED.md). からだ's the same (taken out at the user's call, 2026-12-10, tools/REMOVED.md)
  const mealWords = await txt(p, "#part-meal");
  ok(!(await p.$("#dt16Toc-meal")) && !mealWords.includes("もくじ") && !mealWords.includes("名前を押すと、そのカードへ行きます"), "⑨ no もくじ on 食事", mealWords.slice(0, 120));
  await p.evaluate((P) => { const s = JSON.parse(localStorage.getItem(P + "settings") || "[]"); s.push({ id: "dietHide", list: [{ id: "dt16Snack", name: "間食をよく食べる時間" }], updatedAt: 1 }); localStorage.setItem(P + "settings", JSON.stringify(s)); }, P);
  await part(p, "meal");
  ok(!(await off(p, "dt16Snack")) && await p.isVisible("#dt16Snack") && ((await setting(p, "dietHide"))?.list || []).some((x) => x.id === "dt16Snack"), "⑩ 食事's card hidden before: shown, dietHide kept");
  await p.evaluate((P) => { const s = JSON.parse(localStorage.getItem(P + "settings") || "[]").filter((x) => x.id !== "dietHide"); localStorage.setItem(P + "settings", JSON.stringify(s)); }, P);
  // ⑨ 運動's もくじ: none, nor its 上に, かくす, 探す or words; a 運動's card kept hidden before (1年の距離) shown, dietHide
  // as it was
  await p.evaluate((P) => { const s = JSON.parse(localStorage.getItem(P + "settings") || "[]"); s.push({ id: "dietHide", list: [{ id: "dt16Year", name: "1年の距離" }], updatedAt: 1 }); localStorage.setItem(P + "settings", JSON.stringify(s)); }, P);
  await part(p, "workout");
  const woWords = await txt(p, "#part-workout");
  ok(!(await p.$("#dt16Toc-workout")) && !(await p.$("#part-workout .dt16-toc, #part-workout .dt16-toc-go, #part-workout .dt16-toc-hide, #part-workout .dt19-pin, #part-workout .dt19-find-in"))
    && woWords.length > 0 && !/もくじ|かくしたカード|名前を押すと、そのカードへ行きます|このページから外せます/.test(woWords), "⑨ no もくじ on 運動", woWords.slice(0, 120));
  ok(!(await off(p, "dt16Year")) && await p.isVisible("#dt16Year") && ((await setting(p, "dietHide"))?.list || []).some((x) => x.id === "dt16Year"), "⑩ 運動's card hidden before: shown, dietHide kept");
  await p.evaluate((P) => { const s = JSON.parse(localStorage.getItem(P + "settings") || "[]").filter((x) => x.id !== "dietHide"); localStorage.setItem(P + "settings", JSON.stringify(s)); }, P);
  // ⑨⑩ からだ's もくじ: taken out at the user's call too (2026-12-10, tools/REMOVED.md), the last of the three: none on
  // からだ, nor its 上に, かくす, かくしたカード with 出す, 探す or words; a からだ's card kept hidden before (ウエスト・ヒップ比)
  // shown in its own place, dietHide as it was; the cards it listed still there
  await p.evaluate((P) => { const s = JSON.parse(localStorage.getItem(P + "settings") || "[]"); s.push({ id: "dietHide", list: [{ id: "dt16Whr", name: "ウエスト・ヒップ比" }], updatedAt: 1 }); localStorage.setItem(P + "settings", JSON.stringify(s)); }, P);
  await part(p, "weight");
  const bdWords = await txt(p, "#part-weight");
  ok(!(await p.$("#dt16Toc-weight")) && !(await p.$(".dt16-toc, .dt16-toc-go, .dt16-toc-hide, .dt19-pin, .dt19-find-in"))
    && bdWords.length > 0 && !/もくじ|かくしたカード|名前を押すと、そのカードへ行きます|このページから外せます|よく見るカードは/.test(bdWords), "⑨ no もくじ on からだ", bdWords.slice(0, 120));
  ok(!(await off(p, "dt16Whr")) && await p.isVisible("#dt16Whr") && ((await setting(p, "dietHide"))?.list || []).some((x) => x.id === "dt16Whr"), "⑩ からだ's card hidden before: shown, dietHide kept");
  ok((await p.$("#part-sleep > #bd2Daily")) && await p.isVisible("#wtPhotos") && await p.isVisible("#dt16Whr"), "⑨ the cards still there (睡眠's on its own part since 2026-12-28)");
  await p.evaluate((P) => { const s = JSON.parse(localStorage.getItem(P + "settings") || "[]").filter((x) => x.id !== "dietHide"); localStorage.setItem(P + "settings", JSON.stringify(s)); }, P);

  // ④ 1年の距離の目標: none, then 500 km
  await part(p, "workout");
  let y = await W(p, "year");
  r = await txt(p, "#dt16Year");
  ok(y.km === 230 && r.includes(`2026年のラン 230 km 1年の目標`) && !/年末に|予定とくらべ/.test(r), "④ none set", [y, r]);
  await p.selectOption("#dt16Year select", "500"); await p.waitForTimeout(400);
  y = await W(p, "year"); r = await txt(p, "#dt16Year");
  ok((await setting(p, "yearKm"))?.km === 500 && y.should === Math.round((500 * y.done) / y.days) && r.includes(`230 / 500 km`) && !/予定より/.test(r) && r.includes(`このペースなら年末に ${N.format(y.pace)} km`) && r.includes("あと 1か月") && !!(await p.$("#dt16Year .dt16-y-bar b")), "④ against 500 (予定より ○ km おくれ: taken out at the user's call, 2026-12-17, tools/REMOVED.md; the mark on the bar kept)", [y, r]);
  // ⑤ 運動の内訳: taken out at the user's call (2026-12-10, tools/REMOVED.md): no card on 運動 (a week of 78 分 in the
  // records, ラン 30, 筋トレ 7.5, ウォーキング 40), nor its words; the 運動 records kept as they were
  const sig = (x) => [x.date, x.type, x.exercise || "", x.sets || 0, x.km || 0, x.minutes || 0].join();
  r = await txt(p, "#part-workout");
  ok(!(await p.$("#dt16Mix")) && !(await p.$(".dt16-mix")) && !/運動の内訳|4週平均|1セット2\.5分で数えています/.test(r) && r.length > 0
    && JSON.stringify((await ls(p, "workouts")).map(sig).sort()) === JSON.stringify(D.workouts().map(sig).sort()), "⑤ gone, the records kept", r);
  // ⑥ 部位ごとのセット数の推移: 脚 none these 2 weeks (said under the table, 脚は、この2週間やっていません。, till it was
  // taken out at the user's call, 2026-12-17, tools/REMOVED.md (wopartstrendnote): nowhere now)
  const pt = await W(p, "parts"); r = await txt(p, "#dt16Parts");
  ok(pt.none === undefined && !/この2週間やっていません/.test(r) && pt.rows.find((x) => x.p === "脚").sets.slice(-2).join() === "0,0" && pt.rows.find((x) => x.p === "脚").sets.some((v) => v)
    && pt.rows.find((x) => x.p === "胸").sets.join() === "6,6,6,6,6,6,6,3", "⑥ the weeks; no 「脚は、この2週間やっていません。」", [pt, r]);

  // ⑦ 水分と次の朝の体重: taken out at the user's call (2026-12-08, tools/REMOVED.md), with all of 水分: no card, nor its
  // words on the からだ part; the 30 days' ml put in kept as they were (its line in からだ's もくじ: the もくじ gone, 2026-12-10)
  await part(p, "weight");
  const tocBd = await txt(p, "#part-weight");
  ok(!(await p.$("#dt16Water")) && tocBd.length > 0 && !/水分を目標まで飲んだ日|ml 以上飲んだ日/.test(await txt(p, "#part-weight")) && JSON.stringify((await ls(p, "bodyDays")).map((x) => [x.id, x.water]).sort()) === JSON.stringify(D.bodyDays().map((x) => [x.id, x.water]).sort()), "⑦ gone, the ml kept", tocBd);
  // ⑧ ウエスト・ヒップ比
  r = await txt(p, "#dt16Whr");
  ok(/ウエスト・ヒップ比 0\.89 11\/14（土）：ウエスト 85\.0 cm ÷ ヒップ 96\.0 cm 0\.90 未満で、内臓脂肪型ではありません。 9\/27（日）は 0\.94（−0\.05）/.test(r), "⑧ the ratio", r);
  // ⑨ no もくじ on からだ, after a reload too (2026-12-10)
  ok(!(await p.$("#dt16Toc-weight")) && !(await p.$(".dt16-toc")), "⑨ still no もくじ on からだ");

  const wide = await p.evaluate(() => document.documentElement.scrollWidth);
  ok(wide <= 393, "no sideways scroll", wide);
  ok(!p.errs.length, "no errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
