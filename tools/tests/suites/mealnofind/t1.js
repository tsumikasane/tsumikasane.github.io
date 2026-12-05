// 食事 (the user's call, 2026-12-05, asked twice: 「食事ページの「食事を探す」機能を削除して」): ダイエット その10 ③'s card,
// 食事を探す (its field, 食べたもので探す: the 食事 found grouped by name, how many times, the kcal on average and the last
// day, then the latest 20 each with its day, pressed to go there), taken out with all it did: not on the 食事 part with
// many 食事 kept over the days, nor after one is put in. Kept: the 食事 it found as they are; 平日と週末 (②, the card it
// followed); 食事の記録画面's 履歴を探す; 記録's 食事 list and its field (食べたものや区分で探す). No sideways scroll; no
// errors; the real notification server never asked
const { chromium } = require("playwright");
const { URL0, P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const DAY = "2026-12-05", dayAgo = (i) => new Date(Date.parse(`${DAY}T12:00:00+09:00`) - i * 864e5).toISOString().slice(0, 10);
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
// two weeks of 食事: トースト each morning, ケーキ every third day (5 of them)
const MEALS = [];
for (let i = 0; i < 14; i++) {
  const d = dayAgo(i);
  MEALS.push({ id: `t${i}`, date: d, slot: "朝食", text: "トースト", kcal: 300, at: "07:30", createdAt: T(d, "07:30") });
  if (i % 3 === 1) MEALS.push({ id: `c${i}`, date: d, slot: "間食", text: "ケーキ", kcal: 500, at: "15:00", createdAt: T(d, "15:00") });
}
const CAKES = MEALS.filter((m) => m.text === "ケーキ").length;
const meals = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "meals") || "[]"), P);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
// 食事を探す: no card, no field (by its id, its words or its kind: a search field on the page itself, out of the 記録画面),
// nothing said of it
const gone = (p) => p.evaluate(() => {
  const m = document.getElementById("part-meal");
  return { card: !!document.getElementById("dt10Find") || !!m.querySelector(".dt10-find"), field: !!document.getElementById("dt10FindIn") || !!m.querySelector('input[placeholder="食べたもので探す"], [aria-label="食事を探す"]'),
    search: [...m.querySelectorAll('input[type="search"]')].filter((x) => !x.closest("dialog")).length, said: /食事を探す|食べたもので探す/.test(m.innerText) };
});
const none = (g) => !g.card && !g.field && !g.search && !g.said;
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
async function open(b, o = {}) {
  const p = await phone(b, at("12:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { meals: MEALS, settings: [{ id: "kcalGoal", target: 2000, updatedAt: 1 }] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "meal"), P); await p.reload(); await p.waitForTimeout(1200);
  return p;
}
(async () => {
  const b = await chromium.launch();
  // 1. the 食事 part, two weeks of 食事: no 食事を探す; 平日と週末 (the card it followed) kept; the 食事 as they were
  let p = await open(b);
  let g = await gone(p);
  ok(none(g), "1. 食事を探す: no card, no field, nothing said", g);
  ok(await p.isVisible("#dt10Split") && /平日と週末/.test(await txt(p, "#dt10Split")), "1. 平日と週末 kept", await txt(p, "#dt10Split"));
  ok(J(await meals(p)) === J(MEALS), "1. the 食事 kept as they were");

  // 2. 間食's 記録画面: 履歴を探す kept (ケーキ found by its name); a 食事 put in there; the page drawn again, still no 食事を探す
  await p.click('#mealSlots button[data-slot="間食"]'); await p.waitForTimeout(500);
  await p.click("#mealRecHist .mr-h-find"); await p.waitForTimeout(300);
  await p.fill("#mealRecHist .mr-h-q", "ケーキ"); await p.waitForTimeout(300);
  const hist = await p.evaluate(() => [...document.querySelectorAll("#mealRecHistList .mr-h-name > span:first-child")].map((x) => x.textContent));
  ok(J(hist) === J(["ケーキ"]), "2. 履歴を探す kept: ケーキ found", hist);
  await p.fill("#mealText", "サラダ"); await p.fill("#mealKcal", "120"); await p.click("#mealRecAdd"); await p.waitForTimeout(600);
  await p.click("#mealRecClose"); await p.waitForTimeout(500);
  ok((await meals(p)).some((m) => m.date === DAY && m.slot === "間食" && m.text === "サラダ" && m.kcal === 120), "2. サラダ put in 間食");
  g = await gone(p);
  ok(none(g), "2. after it: still no 食事を探す", g);

  // 3. 記録's 食事 list: its field (食べたものや区分で探す) kept, ケーキ's 5 found
  await p.goto(URL0 + "#records"); await p.reload(); await p.waitForTimeout(900);
  await p.locator('#sumCards .sum-open[data-kind="meal"]').click(); await p.waitForTimeout(700);
  const ph = await p.getAttribute("#recSearch", "placeholder");
  await p.fill("#recSearch", "ケーキ"); await p.waitForTimeout(500);
  const note = await txt(p, "#recListNote");
  ok(ph === "食べたものや区分で探す" && new RegExp(`「ケーキ」の記録 ${CAKES} 件`).test(note), "3. 記録's 食事 list: 食べたものや区分で探す kept, ケーキ found", { ph, note });
  ok(!p.errs.length && !p.real.length && (await side(p)) <= 0, "3. no errors, the real notification server never asked, no sideways scroll", { errs: p.errs, real: p.real });
  await p.context().close();

  // 4. 320 wide: the 食事 part, no 食事を探す, no sideways scroll
  p = await open(b, { viewport: { width: 320, height: 700 } });
  g = await gone(p);
  ok(none(g) && (await side(p)) <= 0 && !p.errs.length && !p.real.length, "4. 320 wide: no 食事を探す; no sideways scroll; no errors; the real notification server never asked", { g, side: await side(p), errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
