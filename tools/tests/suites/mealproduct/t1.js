// 食事の記録画面 (the user's calls, 2026-12-22, from photos of two packs: 「これのカロリー、pfcをまとめて。…食事記録に実装できるようにして」):
// a product typed by its name, or by other words it goes by (SAVAS, ローソン), comes up among the names, its kcal said without
// 約 (a label's figure, not a 目安); pressed, its kcal and PFC as printed (a 0 g of fat too) go in the form, 成分表示の said;
// 追加 keeps them and nothing else, and the name typed again brings the last time's. The dishes beside it as before (約,
// 料理の目安). 320 wide and dark: each name whole in its chip, with room
// above and below it over 2 lines (one of 1 line as tall as before, 36), no sideways scroll. No errors; the real server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-22";
const ITEMS = [
  { name: "ザバス ミルクプロテイン 脂肪0 バナナ風味（200ml）", figs: ["103", "15", "0", "10.8"], by: ["ザバス", "ざばす", "SAVAS", "savas milk", "ミルクプロテイン", "明治"], slot: "朝食" },
  { name: "炭火焼サラダチキン ねぎ塩だれ（80g）", figs: ["88", "11.8", "3.2", "3.2"], by: ["サラダチキン", "炭火焼", "炭火焼き", "ねぎ塩", "ローソン"], slot: "昼食" },
];
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const form = (p) => p.evaluate(() => ["mealKcal", "mealP", "mealF", "mealC"].map((id) => document.getElementById(id).value));
const picks = (p) => p.evaluate(() => [...document.querySelectorAll("#mealSuggest:not([hidden]) button")].map((b) => {
  const q = b.getBoundingClientRect(), n = b.querySelector(".meal-pick-name").getBoundingClientRect();
  return { name: b.querySelector(".meal-pick-name").textContent, kcal: b.querySelector("small").textContent, label: b.getAttribute("aria-label"), whole: q.left >= 0 && q.right <= innerWidth && n.left >= q.left && n.right <= q.right + 0.5 && b.scrollWidth <= b.clientWidth + 1,
    room: Math.min(n.top - q.top, q.bottom - b.querySelector("small").getBoundingClientRect().bottom) >= 6, h: Math.round(q.height) };
}));
async function type(p, t) { await p.fill("#mealText", ""); await p.fill("#mealText", t); await p.waitForTimeout(200); }
async function run(b, tag, o) {
  const p = await phone(b, new Date(`${DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { meals: [], settings: [] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "meal"), P);
  await p.reload(); await p.waitForTimeout(1000);
  for (const it of ITEMS) {
    await p.click(`#mealSlots button[data-slot="${it.slot}"]`); await p.waitForTimeout(400);
    for (const w of it.by) {
      await type(p, w);
      const x = (await picks(p)).find((s) => s.name === it.name);
      ok(x && x.kcal === `${it.figs[0]} kcal` && x.label === `${it.name} ${it.figs[0]} kcal を入れる` && x.whole && x.room, `${tag} 「${w}」: ${it.name}, its kcal without 約, whole, room above and below`, await picks(p));
    }
    await type(p, it.by[0]);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag} no sideways scroll`);
    if (process.env.SHOTS && it.slot) await p.screenshot({ path: `${process.env.SHOTS}/${tag}-${it.slot}-1.png` });
    const btn = p.locator("#mealSuggest button", { hasText: it.name });
    if (!(await btn.count())) { ok(false, `${tag} no chip for ${it.name}`); await p.click("#mealRecClose"); await p.waitForTimeout(400); continue; }
    await btn.click(); await p.waitForTimeout(300);
    ok(JSON.stringify(await form(p)) === JSON.stringify(it.figs) && (await p.inputValue("#mealText")) === it.name, `${tag} pressed: its label's kcal and PFC`, await form(p));
    ok((await txt(p, "#mealFillNote")) === `成分表示の ${it.figs[0]} kcal を入れました`, `${tag} what was put in, said`, await txt(p, "#mealFillNote"));
    if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${tag}-${it.slot}-2.png` });
    await p.click("#mealRecAdd"); await p.waitForTimeout(500);
    const m = await p.evaluate(({ P, n }) => JSON.parse(localStorage.getItem(P + "meals") || "[]").filter((x) => x.text === n), { P, n: it.name });
    ok(m.length === 1 && m[0].date === DAY && m[0].slot === it.slot && ["kcal", "p", "f", "c"].every((k, i) => m[0][k] === Number(it.figs[i])) && !("also" in m[0]) && !("label" in m[0]), `${tag} 追加: kept as printed`, m);
    await type(p, it.name);
    ok(JSON.stringify(await form(p)) === JSON.stringify(it.figs) && (await txt(p, "#mealFillNote")) === `前回の ${it.figs[0]} kcal を入れました`, `${tag} typed again: the last time's`, [await form(p), await txt(p, "#mealFillNote")]);
    await type(p, "");
    await p.click("#mealRecClose"); await p.waitForTimeout(400);
  }
  // the dishes beside them, as before
  await p.click('#mealSlots button[data-slot="夕食"]'); await p.waitForTimeout(400);
  await type(p, "サラダチキン（1個）");
  ok((await txt(p, "#mealFillNote")) === "料理の目安 約 110 kcal を入れました" && JSON.stringify(await form(p)) === '["110","24","1.2","0.5"]', `${tag} a dish: 料理の目安 約, as before`, [await txt(p, "#mealFillNote"), await form(p)]);
  await type(p, "プロテイン");
  const d = (await picks(p)).find((s) => s.name === "プロテイン（1杯 30g）");
  ok(d && d.h === 36 && d.kcal === "約 115 kcal" && d.label === "プロテイン（1杯 30g） 約 115 kcal を入れる", `${tag} a dish's chip: 約, as before`, await picks(p));
  ok(!p.errs.length && !p.real.length, `${tag} no page errors, the real server never asked`, [p.errs, p.real]);
  await p.context().close();
}
(async () => {
  const b = await chromium.launch();
  await run(b, "393", process.env.SHOTS ? { deviceScaleFactor: 2 } : {});
  await run(b, "320 dark", { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
