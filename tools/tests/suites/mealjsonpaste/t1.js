// 食事：商品のJSONを貼るだけで記録の欄に入る (the user's call, 2026-12-17), as a user would: a product's JSON pasted into
// the 食事の記録画面's name field puts its name, kcal and PFC (a serving's) in the form, with no word about the field's
// length; 追加 keeps them (and not sugar, fiber, salt, brand or source), and the name typed again brings them back.
// One with 100 g's figures and the grams alone (in ```json```), its serving worked out; 成分表示から then has the 100 g
// figures and the grams, another amount worked out there; one pasted into 成分表示から's fields goes in the form too.
// Plain words and a JSON cut short go in as they were. A made-up product only
process.env.URL0 = process.env.URL0 || "http://localhost:8765/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const val = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.value ?? null, sel);
const DAY = "2026-11-18", WHEN = new Date(`${DAY}T08:00:00+09:00`);
const DATA = { meals: [{ id: "m1", date: "2026-11-17", slot: "夕食", text: "カレー", kcal: 700, createdAt: Date.parse("2026-11-17T19:00:00+09:00") }], settings: [] };
const ITEM = { name: "例のプロテイン（ココア風味）", brand: "例のブランド", type: "product", serving: { label: "1食", grams: 25 },
  per100g: { kcal: 400, protein: 70, fat: 8, carbs: 12 }, perServing: { kcal: 100, protein: 17.5, fat: 2, carbs: 3, sugar: 1, fiber: 1, salt: 0.5 }, source: "https://example.com/item" };
const BAR = { name: "例のバー", serving: { label: "1食", grams: 40 }, per100g: { kcal: 400, protein: 70, fat: 8, carbs: 12 } };
const form = (p) => Promise.all(["#mealText", "#mealKcal", "#mealP", "#mealF", "#mealC"].map((s) => val(p, s)));
async function paste(p, sel, text) {
  await p.evaluate((t) => navigator.clipboard.writeText(t), text);
  await p.focus(sel);
  await p.keyboard.press("ControlOrMeta+V"); await p.waitForTimeout(300);
}
async function clear(p) {
  await p.evaluate(() => { for (const id of ["mealText", "mealKcal", "mealP", "mealF", "mealC"]) { const f = document.getElementById(id); f.value = ""; f.dispatchEvent(new Event("input", { bubbles: true })); } });
  await p.waitForTimeout(200);
}
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, WHEN, { deviceScaleFactor: 1, permissions: ["clipboard-read", "clipboard-write"] });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.goto(process.env.URL0);
  await seed(p, DATA, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "meal"), P); await p.reload(); await p.waitForTimeout(1000);
  await p.click('#mealSlots button[data-slot="朝食"]'); await p.waitForTimeout(400);

  // the JSON (as written, over lines) pasted into the name field: its name, a serving's kcal and PFC, the form open
  await paste(p, "#mealText", JSON.stringify(ITEM, null, 2));
  ok(JSON.stringify(await form(p)) === JSON.stringify([ITEM.name, "100", "17.5", "2", "3"]), "pasted: the name, kcal and PFC", await form(p));
  ok((await txt(p, "#mealFillNote")) === "1食（25 g）の 100 kcal を入れました" && await p.isVisible("#mealKcal") && (await txt(p, "#mealRecFoot")) === "0 kcal 追加", "the note, the form open, 追加", [await txt(p, "#mealFillNote"), await txt(p, "#mealRecFoot")]);
  ok(!/字まで/.test((await txt(p, "#status")) || ""), "no word about the field's length", await txt(p, "#status"));
  // 追加: kept with its kcal and PFC, nothing else of the JSON
  await p.click("#mealRecAdd"); await p.waitForTimeout(500);
  let ms = (await ls(p, "meals")).filter((m) => m.date === DAY);
  ok(ms.length === 1 && ms[0].text === ITEM.name && ms[0].slot === "朝食" && ms[0].kcal === 100 && ms[0].p === 17.5 && ms[0].f === 2 && ms[0].c === 3 && !["sugar", "fiber", "salt", "brand", "source", "serving"].some((k) => k in ms[0]), "kept", ms);
  ok((await txt(p, "#mealRecDone")) === `この朝食に入れたもの ${ITEM.name} 100 kcal`, "on the screen", await txt(p, "#mealRecDone"));
  // the name typed again: the last time's kcal and PFC
  await p.fill("#mealText", ITEM.name); await p.waitForTimeout(300);
  ok(JSON.stringify(await form(p)) === JSON.stringify([ITEM.name, "100", "17.5", "2", "3"]) && (await txt(p, "#mealFillNote")) === "前回の 100 kcal を入れました", "typed again", [await form(p), await txt(p, "#mealFillNote")]);
  await clear(p);

  // 100 g's figures and the grams alone, in ```json```: the serving's worked out
  await paste(p, "#mealText", "```json\n" + JSON.stringify(BAR) + "\n```");
  ok(JSON.stringify(await form(p)) === JSON.stringify(["例のバー", "160", "28", "3.2", "4.8"]) && (await txt(p, "#mealFillNote")) === "1食（40 g）の 160 kcal を入れました", "100 g's figures: worked out", [await form(p), await txt(p, "#mealFillNote")]);
  // 成分表示から: the 100 g figures and the grams, 45 g worked out and put in
  await p.click('#mealRecTiles button[data-tile="label"]'); await p.waitForTimeout(400);
  ok((await p.getAttribute('#dt18Label .dt18-l-per button:has-text("100 g あたり")', "aria-pressed")) === "true" && JSON.stringify(await Promise.all(["kcal", "p", "f", "c", "amt"].map((k) => val(p, "#dt18L-" + k)))) === '["400","70","8","12","40"]', "成分表示から has them",
    await Promise.all(["kcal", "p", "f", "c", "amt"].map((k) => val(p, "#dt18L-" + k))));
  await p.fill("#dt18L-amt", "45"); await p.waitForTimeout(200);
  ok((await txt(p, "#dt18LOut")) === "45 gで 180 kcal（P 31.5 g・F 3.6 g・C 5.4 g）", "45 g", await txt(p, "#dt18LOut"));
  await p.click("#dt18LGo"); await p.waitForTimeout(400);
  ok(JSON.stringify(await form(p)) === JSON.stringify(["例のバー", "180", "31.5", "3.6", "5.4"]), "45 g in the form", await form(p));
  await clear(p);

  // pasted into 成分表示から's fields: a serving's figures alone, in the form, the panel closed
  await p.click('#mealRecTiles button[data-tile="label"]'); await p.waitForTimeout(400);
  await paste(p, "#dt18L-kcal", JSON.stringify({ name: "例のおにぎり", perServing: { kcal: "200", protein: 5, fat: 1.5, carbs: 40 } }));
  ok(JSON.stringify(await form(p)) === JSON.stringify(["例のおにぎり", "200", "5", "1.5", "40"]) && (await txt(p, "#mealFillNote")) === "200 kcal を入れました", "pasted in 成分表示から", [await form(p), await txt(p, "#mealFillNote")]);
  ok((await p.getAttribute('#mealRecTiles button[data-tile="label"]', "aria-pressed")) === "false" && (await val(p, "#dt18L-kcal")) === "200" && (await val(p, "#dt18L-amt")) === "1", "the panel closed, its figures a serving's", [await val(p, "#dt18L-kcal"), await val(p, "#dt18L-amt")]);
  await clear(p);

  // plain words: as they were, the last time's kcal
  await paste(p, "#mealText", "カレー");
  ok(JSON.stringify(await form(p)) === JSON.stringify(["カレー", "700", "", "", ""]) && (await txt(p, "#mealFillNote")) === "前回の 700 kcal を入れました", "plain words", [await form(p), await txt(p, "#mealFillNote")]);
  await clear(p);
  // a JSON cut short: as it was
  const cut = '{"name": "例のバー", "perServing": {"kcal": 1';
  await paste(p, "#mealText", cut);
  ok(JSON.stringify(await form(p)) === JSON.stringify([cut, "", "", "", ""]), "a JSON cut short", await form(p));

  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
