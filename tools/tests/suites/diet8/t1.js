// ダイエット その8 ①〜⑩, through the hook build at 8851 (the words parsed, the records) and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8851/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id);
const W = (p, f, ...a) => p.evaluate(({ f, a }) => window.__dt8[f](...a), { f, a });
const WHEN = new Date("2026-11-14T12:00:00+09:00");
const base = () => ({ weights: D.weights(), meals: D.meals(), workouts: D.workouts(), bodyDays: D.bodyDays(), settings: D.settings() });
async function part(p, k) { await p.evaluate(({ P, k }) => localStorage.setItem(P + "dietPart", k), { P, k }); await p.reload(); await p.waitForTimeout(1000); }
// (食事の記録画面, 2026-11-18) a 区分's screen opened (the one picked when none is given), and a tile's panel; closed
async function rec(p, slot, panel) {
  if (!(await p.evaluate(() => document.getElementById("mealRec").open))) { const s = slot || (await p.evaluate(() => document.querySelector('input[name="mealSlot"]:checked')?.value || "朝食")); await p.click(`#mealSlots button[data-slot="${s}"]`); await p.waitForTimeout(300); }
  else if (slot) { await p.click(`#mealRecSlots button:has-text("${slot}")`); await p.waitForTimeout(200); }
  if (panel && !(await p.evaluate((k) => document.getElementById({ often: "mealOften", sets: "dt4Sets", recipe: "dt18Recipe", label: "dt18Label", bulk: "dt8Bulk" }[k])?.classList.contains("mr-on"), panel))) { await p.click(panel === "bulk" ? "#mealRecBulk" : `#mealRecTiles button[data-tile="${panel}"]`); await p.waitForTimeout(250); }
}
async function unrec(p) { if (await p.evaluate(() => document.getElementById("mealRec").open)) { await p.click("#mealRecClose"); await p.waitForTimeout(200); } }
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, WHEN, { deviceScaleFactor: 1, permissions: ["clipboard-read", "clipboard-write"], acceptDownloads: true });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.goto(process.env.URL0);
  await seed(p, base(), "diet");
  await part(p, "meal");

  // ② PFCバランス: today's トースト alone has PFC (P 40・F 45・C 200 kcal)
  let r = await txt(p, "#mealGoalCard .dt8-pfc");
  ok(/たんぱく質 14%/.test(r) && /脂質 16%/.test(r) && /炭水化物 70%/.test(r) && !/多め|少なめ/.test(r) && /PFCのある 1 \/ 2 品から/.test(r), "② the shares, and no 多め・少なめ (taken out, 2026-12-23)", r);
  // ③ 食事の記録 (the days on end, of 30, 3食そろった日, 朝食を抜いた日): taken out at the user's call (2026-11-24, tools/REMOVED.md): no card, nor its もくじ's line
  ok(!(await p.$("#dt8Log")) && !(await p.evaluate(() => [...document.querySelectorAll("#dt16Toc-meal .dt16-toc-go")].some((b) => ["dt8Log"].includes(b.dataset.id)))), "③ gone");
  // ① 文でまとめて入れる: the words parsed (区分, kcal given, kcal guessed), then put in, no time
  const pz = await W(p, "parse", "朝 トースト 200、納豆（1パック）\n昼 定食 700\n夜 カレー\n夜食 300、おにぎり 2個", "間食");
  ok(pz.length === 6 && pz[0].slot === "朝食" && pz[0].kcal === 200 && pz[1].kcal === 86 && pz[1].guessed && pz[2].slot === "昼食" && pz[3].slot === "夕食" && pz[3].kcal === 750 && pz[3].guessed
    && pz[4].text === "夜食" && pz[4].slot === "夕食" && pz[4].kcal === 300 && pz[5].text === "おにぎり 2個" && pz[5].kcal === undefined, "① parsed", pz);
  await rec(p, null, "bulk");
  await p.fill("#dt8BulkText", "朝 トースト 200、納豆（1パック）\n昼 定食 700\n夜 カレー"); await p.waitForTimeout(200);
  r = await txt(p, "#dt8BulkList");
  ok(/朝食 トースト 200 kcal/.test(r) && /朝食 納豆（1パック） 約 86 kcal/.test(r) && /昼食 定食 700 kcal/.test(r) && /夕食 カレー 約 750 kcal/.test(r), "① the preview", r);
  ok((await txt(p, "#dt8BulkGo")) === "4品をきょうに追加", "① the button", await txt(p, "#dt8BulkGo"));
  const n0 = (await ls(p, "meals")).length;
  await p.click("#dt8BulkGo"); await p.waitForTimeout(600);
  const ms = (await ls(p, "meals")).slice(n0);
  ok(ms.length === 4 && ms.every((m) => m.date === D.DAY && !m.at) && ms.find((m) => m.text === "カレー")?.kcal === 750 && ms.find((m) => m.text === "納豆（1パック）")?.p === 7.4, "① put in, without a time", ms);
  ok((await p.inputValue("#dt8BulkText")) === "", "① the words cleared");

  await part(p, "workout");
  // ⑤ 自己ベストの更新: 5, the fastest run newest
  r = await txt(p, "#dt8Prs");
  ok(/この30日に 5 回/.test(r) && /ラン 最速 .*前は 6:00\/km 5:24\/km/.test(r) && /ベンチプレス .*前は 55 kg × 6 回 60 kg × 5 回/.test(r), "⑤ the list", r);
  ok((await W(p, "prs")).length === 5, "⑤ five");
  // ⑥ よくやった種目: taken out at the user's call (2026-11-19, tools/REMOVED.md)
  ok(!(await p.$("#dt8Moves")), "⑥ gone");
  // ⑦ 先月とくらべる: taken out at the user's call (2026-12-17, tools/REMOVED.md): no card, nor its words on 運動's page;
  // the records kept (⑤ above reads them)
  r = await p.evaluate(() => document.getElementById("part-workout")?.innerText || "");
  ok(!(await p.$("#dt8Month, #part-workout .dt8-month")) && !/先月とくらべる|11月1〜14日と、10月1〜14日/.test(r) && r.length > 0, "⑦ gone (nor anywhere on 運動)", r.slice(0, 120));
  // ④ ストップウォッチ: taken out at the user's call (2026-11-24, tools/REMOVED.md): no card, nor its もくじ's line; what it
  // was at on this device kept
  await p.evaluate((P) => localStorage.setItem(P + "dt8Watch", JSON.stringify({ start: 0, acc: 125000 })), P);
  await part(p, "workout");
  // (運動's もくじ: taken out itself at the user's call, 2026-12-05, tools/REMOVED.md; the page's words looked at)
  const wo4 = await txt(p, "#part-workout");
  ok(!(await p.$("#dt8Watch")) && !(await p.$("#dt8WTime")) && !/ストップウォッチ/.test(wo4) && wo4.length > 0 && JSON.parse(await p.evaluate((P) => localStorage.getItem(P + "dt8Watch"), P) || "{}").acc === 125000, "④ ストップウォッチ gone, what it was at kept", wo4.slice(0, 120));

  await part(p, "weight");
  // ⑧ 週のまとめ: the week's words; ‹ the week before (its 「文字でコピー」, the words put on the clipboard: taken out at the
  // user's call, 2026-12-17, tools/REMOVED.md: no button but ‹ ›, no 「文字でコピー」)
  r = await txt(p, "#dt8Week");
  ok(/のダイエット/.test(r) && /体重 平均 \d+\.\d kg（前の週より −0\.\d kg）/.test(r) && /食事 記録 \d 日・1日 平均/.test(r) && /運動 \d 日/.test(r) && /歩数 1日 平均 8,000 歩/.test(r) && /睡眠 平均 7/.test(r), "⑧ the words", r);
  const wkb = await p.evaluate(() => [...document.querySelectorAll("#dt8Week button")].map((b) => b.getAttribute("aria-label") || b.textContent.trim()));
  ok(JSON.stringify(wkb) === JSON.stringify(["前の週", "次の週"]) && !(await p.$("#dt8Week .dt8-week-bar")) && !/文字でコピー/.test(await txt(p, "#part-weight")), "⑧ 「文字でコピー」 gone (2026-12-17)", wkb);
  const head0 = await txt(p, "#dt8Week .dt8-week-ym");
  await p.click('#dt8Week [aria-label="前の週"]'); await p.waitForTimeout(200);
  ok((await txt(p, "#dt8Week .dt8-week-ym")) !== head0, "⑧ the week before", await txt(p, "#dt8Week .dt8-week-ym"));
  // ⑨ 健康診断: its card taken out at the user's call (2026-11-24, tools/REMOVED.md): no card, nor its もくじ's line; what was
  // put in (settings healthChecks) kept, and its 判定値 still there for からだのレポート
  await p.evaluate(({ P }) => { const k = P + "settings", l = JSON.parse(localStorage.getItem(k) || "[]").filter((x) => x.id !== "healthChecks"); l.push({ id: "healthChecks", list: [{ id: "h1", date: "2026-11-01", waist: 84.5, tg: 160 }], updatedAt: 1 }); localStorage.setItem(k, JSON.stringify(l)); }, { P });
  await part(p, "weight");
  // (its name looked for on the からだ part: からだ's もくじ taken out at the user's call, 2026-12-10, tools/REMOVED.md)
  const toc9 = await p.evaluate(() => document.getElementById("part-weight")?.innerText || "");
  ok(!(await p.$("#dt8Hc")) && !(await p.$("#dt8HcDate")) && !/健康診断/.test(toc9) && toc9.length > 0 && ((await setting(p, "healthChecks"))?.list || []).length === 1, "⑨ 健康診断 gone, what was put in kept", toc9);
  ok((await W(p, "flag", "hdl", 38)) === "低め" && (await W(p, "flag", "ldl", 150)) === "高い", "⑨ 判定値 (kept for からだのレポート)");
  // ⑩ グラフを画像にする (30日・90日・1年・はじめから, a PNG of the weights): taken out at the user's call (2026-11-28,
  // tools/REMOVED.md): no row under the weight's chart, no words of it on からだ; the chart and its 期間 as before
  const body10 = await p.evaluate(() => document.getElementById("part-weight")?.innerText || "");
  ok(!(await p.$("#dt8Img")) && !(await p.$("#dt8ImgDays")) && !/グラフを画像にする|画像にする期間/.test(body10) && (await p.isVisible("#wtRanges")) && !(await p.$("#dt8ImgView")),
    "⑩ グラフを画像にする: gone (the chart's 期間 kept)", body10.match(/グラフを画像にする|画像にする期間/)?.[0]);

  const wide = await p.evaluate(() => document.documentElement.scrollWidth);
  ok(wide <= 393, "no sideways scroll", wide);
  ok(!p.errs.length, "no errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
