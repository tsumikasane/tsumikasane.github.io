// つみかさね (the user's call, 2026-11-30): 「つみかさねぺーじのつみネコを撫でたらコメントが表示される機能を削除してほしい」.
// つみねこ pressed: no word in its bubble, none read out (pressed again too), glad with its hearts as before; made glad by
// はじめてからの記念日's line (the 100th day; till 2026-12-24 a 記念日's, taken out then), it still says its word; no errors. Through the hook build at 8981
process.env.URL0 = process.env.URL0 || "http://localhost:8981/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const today = "2026-11-30";
const T = (h) => Date.parse(`${today}T${String(h).padStart(2, "0")}:00:00+09:00`);
const nekoXY = (p) => p.evaluate(() => { const g = window.__tn.geo(), r = document.getElementById("tsumiCanvas").getBoundingClientRect(); return g?.nekoAt ? { x: r.left + (g.nekoAt.x0 + g.nekoAt.x1) / 2, y: r.top + (g.nekoAt.y0 + g.nekoAt.y1) / 2 + 6 } : null; });
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${today}T15:00:00+09:00`), { deviceScaleFactor: 1 });
  const meals = [7, 12].map((h, i) => ({ id: "m" + i, date: today, slot: i ? "昼食" : "朝食", text: i ? "うどん" : "パン", createdAt: T(h) }));
  meals.unshift({ id: "mf", date: "2026-08-23", slot: "朝食", text: "パン", createdAt: Date.parse("2026-08-23T08:00:00+09:00") }); // (11/30 the 100th day from it)
  await seed(p, { meals }, "tsumi"); await p.waitForTimeout(1500);
  await p.click("#tsumiToTop").catch(() => {}); await p.waitForTimeout(300);
  const xy = await nekoXY(p), lines = await p.evaluate(() => window.__tn.lines());
  ok(!!xy && lines[0] === "きょうはつみかさねをはじめて100日目！おめでとう！", "つみねこ on the stairs; its words as they were", { xy, lines: lines.slice(0, 3) });
  const sr0 = await txt(p, "#nekoSaySr");

  // 1. pressed: no word, none read out; glad, its hearts
  await p.mouse.click(xy.x, xy.y); await p.waitForTimeout(150);
  const pet = await p.evaluate(() => !!window.__tn.pet());
  await p.waitForTimeout(150);
  ok(!(await p.isVisible("#nekoSay")) && (await txt(p, "#nekoSaySr")) === sr0, "1. pressed: no word in a bubble, none read out", [await txt(p, "#nekoSay"), await txt(p, "#nekoSaySr")]);
  ok(pet, "1. pressed: glad, its hearts (as before)");
  await p.locator("#tsumiWrap").screenshot({ path: out + "/tsuminade-pressed.png" }).catch(() => {});
  // 2. pressed again, and again: none still
  for (let i = 0; i < 2; i++) { await p.mouse.click(xy.x, xy.y); await p.waitForTimeout(300); }
  ok(!(await p.isVisible("#nekoSay")) && (await txt(p, "#nekoSaySr")) === sr0, "2. pressed again: none still", await txt(p, "#nekoSaySr"));

  // 3. made glad by はじめてからの記念日's line: its word, in its bubble and read out, as before
  await p.waitForTimeout(1800);
  ok(await p.isVisible("#tsumiStartBtn"), "3. the 100th day's line there", await txt(p, "#tsumiStartLine"));
  await p.click("#tsumiStartBtn"); await p.waitForTimeout(400);
  ok(await p.isVisible("#nekoSay") && (await txt(p, "#nekoSaySr")) === "きょうはつみかさねをはじめて100日目！おめでとう！", "3. pressed: つみねこ glad, its word as before", [await txt(p, "#nekoSay"), await txt(p, "#nekoSaySr")]);
  // 4. the cat pressed then: the bubble goes, none comes
  await p.mouse.click(xy.x, xy.y); await p.waitForTimeout(300);
  ok(!(await p.isVisible("#nekoSay")), "4. pressed after: the bubble goes, no new word");
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
