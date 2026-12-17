// 目標・運動・からだ (the user's call, 2026-12-17: 「82、83、84をお願い」, tools/REMOVED.md): a goal's 印刷する（A4） taken out,
// the feature with it (the chart on paper); the words 「まだ記録がありません」 taken out where nothing is there yet, under a
// goal's 取り組んだ時間 and in 運動's 記録の推移 chart; and からだ's 見通し, with nothing to start a day's kcal from, says
// 「1日の摂取カロリー —」 alone (its 「メンテナンスカロリーを記録するか、身長・年齢・性別を入れると出ます。」 taken out). Kept: 画像で保存,
// the 取り組んだ時間 card with 勉強の記録にも入れる, the 記録の推移 chart and its choice, the row's 「—」. 320 wide and dark: no
// sideways scroll; no errors; the real notification server never asked. (The values here are made up)
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-17";
const T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const N8 = (a) => [...a, ...Array(8 - a.length).fill(null)];
const G1 = { id: "g1", title: "例の目標", criterion: "例の基準", deadline: "2027-02-24", depth: 2, done: false, createdAt: T("2026-11-01"),
  mandala: N8([{ t: "例の要素", c: N8([{ t: "例のマス", d: true, at: T("2026-12-15", "20:00") }, { t: "例のマス2" }]) }, { t: "例の要素2", c: N8([{ t: "例のマス3" }]) }]) };
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const line = (n, kg0, step) => Array.from({ length: n }, (_, k) => { const d = addDays(today, -(n - 1 - k)); return { id: d, date: d, kg: Math.round((kg0 + step * k) * 10) / 10, createdAt: T(d, "07:30") }; });
const S = (id, v) => ({ id, ...v, updatedAt: T("2026-11-01") });
const NONE = "まだ記録がありません";
const wait = (p, ms) => p.waitForTimeout(ms);
const side = (p, sel) => p.evaluate((sel) => { const s = sel && document.querySelector(sel); return Math.max(document.documentElement.scrollWidth - innerWidth, s ? s.scrollWidth - s.clientWidth : 0); }, sel);
async function page(b, o, data, hash) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, hash); await wait(p, 900);
  return p;
}
const clean = (p, n, w) => ok(!p.errs.length && !p.real.length, `${n}. no page errors; the real notification server never asked${w}`, { errs: p.errs, real: p.real });
(async () => {
  const b = await chromium.launch();
  for (const [i, o] of [{}, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }].entries()) {
    const n = i + 1, w = n === 2 ? " (320 wide, dark)" : "";
    // (82) (83) a goal's sheet, no time put in yet
    let p = await page(b, o, { goals: [G1] }, "goal");
    await p.locator(".goal-open", { hasText: "例の目標" }).first().click(); await wait(p, 1000);
    const g = await p.evaluate((NONE) => {
      const t = document.getElementById("mTime"), s = document.getElementById("daySheet");
      return { left: document.querySelectorAll("#mPrint, #mPrintCard, #goalPrint").length, a4: (s?.innerText || "").includes("印刷する（A4）"),
        image: !!document.getElementById("mImage"), card: !!t && !t.hidden && t.getClientRects().length > 0,
        none: (t?.innerText || "").includes(NONE), sum: !!t?.querySelector(".m-time-sum"), study: (t?.innerText || "").includes("勉強の記録にも入れる") };
    }, NONE);
    ok(!g.left && !g.a4, `${n}. (82) the goal's sheet${w}: no 印刷する（A4）`, g);
    ok(g.image, `${n}. (82) kept: 画像で保存`, g);
    ok(g.card && !g.none && !g.sum, `${n}. (83) 取り組んだ時間 with no time: no 「${NONE}」, no line for it`, g);
    ok(g.study, `${n}. (83) kept: the card, its 勉強の記録にも入れる`, g);
    ok((await side(p, "#daySheet")) <= 0, `${n}. the sheet: no sideways scroll${w}`);
    clean(p, n, w);
    await p.context().close();
    // (83) 運動's 記録の推移: a run with its km but no time, ランのペース picked
    p = await page(b, o, { workouts: [{ id: "w1", date: "2026-12-15", type: "ランニング", km: 3, createdAt: T("2026-12-15", "07:00") }] }, "diet");
    await p.click('#dietParts button[data-part="workout"]'); await wait(p, 700);
    await p.evaluate(() => document.getElementById("woChartCard")?.scrollIntoView({ block: "center" })); await wait(p, 300);
    await p.selectOption("#woChartPick", { label: "ランのペース" }); await wait(p, 600);
    const c = await p.evaluate((NONE) => { const s = document.getElementById("woChart");
      return { shown: !!s && s.getClientRects().length > 0, texts: [...(s?.querySelectorAll("text") || [])].map((x) => x.textContent), none: (s?.textContent || "").includes(NONE),
        label: s?.getAttribute("aria-label") || "", card: (document.getElementById("woChartCard")?.innerText || "").includes(NONE), pick: document.getElementById("woChartPick")?.selectedOptions[0]?.textContent }; }, NONE);
    ok(c.shown && !c.none && !c.card && !c.label.includes(NONE), `${n}. (83) 記録の推移 with none to draw${w}: no 「${NONE}」`, c);
    ok(c.pick === "ランのペース", `${n}. (83) kept: the chart and its choice`, c);
    // then one that draws (a run with its time): drawn as before
    await p.selectOption("#woChartPick", { index: 0 }); await wait(p, 600);
    const d = await p.evaluate(() => ({ marks: document.querySelectorAll("#woChart circle, #woChart rect, #woChart path").length, pick: document.getElementById("woChartPick")?.selectedOptions[0]?.textContent }));
    ok(d.marks > 0, `${n}. (83) 記録の推移 with something to draw: drawn`, d);
    ok((await side(p)) <= 0, `${n}. 運動: no sideways scroll${w}`);
    clean(p, n, w);
    await p.context().close();
    // (84) からだ's 見通し: a goal and a 期限, no 身長・年齢・性別, no メンテナンスカロリー
    p = await page(b, o, { weights: line(21, 70, -0.05), settings: [S("weight", { target: 66 }), S("weightBy", { date: "2027-03-01" })] }, "diet");
    await p.click('#dietParts button[data-part="weight"]'); await wait(p, 700);
    const k = await p.evaluate(() => { const r = [...document.querySelectorAll("#wtPlan .plan-row")].find((x) => x.querySelector(".k")?.textContent.trim() === "1日の摂取カロリー");
      return { row: r ? r.innerText.replace(/\s+/g, " ").trim() : null, plan: (document.getElementById("wtPlan")?.innerText || "").replace(/\s+/g, " ") }; });
    ok(k.row === "1日の摂取カロリー —", `${n}. (84) 1日の摂取カロリー with nothing to start from${w}: its 「—」 alone`, k.row);
    ok(!/身長・年齢・性別を入れると出ます|メンテナンスカロリーを記録するか/.test(k.plan), `${n}. (84) nor those words anywhere in 見通し`, k.plan);
    ok((await side(p)) <= 0, `${n}. からだ: no sideways scroll${w}`);
    clean(p, n, w);
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `${fails} FAIL` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
