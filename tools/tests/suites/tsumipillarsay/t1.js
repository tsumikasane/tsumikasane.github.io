// つみかさね (the user's call, 2026-12-15, 「16、17、18を消して」, 16): the pillars read aloud, without what a press does.
// 種類's pillars said 「日記 6 こ」, not 「…。この種類だけ色をつけて、階段で見る」; the year's month bars 「12月 9 こ」, not
// 「…。階段で見る」. Nothing seen changes: a pillar pressed still lights its kind on the stairs, a month bar pressed still
// goes there. Six days of 日記 and three of 食事 (made up). Light, dark, 320 wide; nothing out sideways. No errors; the
// real notification server never asked. 2026-12-18 (the user's call, 「4、5、6をお願い」, 5): the gear's 1日のタイムライン, its
// rows read aloud as 「12:10、食事、昼食・カレー」, not 「…。階段で見る」; a row pressed still goes to its block on the stairs
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-15", T = (d, hm = "12:00") => Date.parse(`${d}T${hm}:00+09:00`);
const add = (d, n) => { const x = new Date(`${d}T12:00:00+09:00`); x.setDate(x.getDate() + n); return x.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }); };
const JOURNAL = [...Array(6)].map((_, i) => { const d = add(today, i - 5); return { id: d, date: d, text: "例の日記", createdAt: T(d, "22:00") }; });
const MEALS = [...Array(3)].map((_, i) => { const d = add(today, -i); return { id: "m" + i, date: d, slot: "夕食", text: ["カレー", "うどん", "ラーメン"][i], createdAt: T(d, "19:00") }; });
const wait = (p, ms) => p.waitForTimeout(ms);
const ROWS = ["19:00、食事、夕食・カレー", "22:00、日記"]; // today's, the latest first (日記 with no words of its own)
async function device(b, opts = {}) {
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1, ...opts });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
const shown = (p, sel) => p.evaluate((sel) => { const e = document.querySelector(sel); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden"; }, sel);
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
async function run(b, name, opts) {
  const p = await device(b, opts);
  await seed(p, { journal: JOURNAL, meals: MEALS }, "tsumi"); await wait(p, 1500);
  // 種類: the pillars
  await p.click('#tsumiViews button[data-view="kinds"]'); await wait(p, 600);
  const pil = await p.evaluate(() => [...document.querySelectorAll("#tsumiCal .ts-pillar")].map((x) => x.getAttribute("aria-label")));
  ok(pil.includes("日記 6 こ") && pil.includes("食事 3 こ"), `${name}: 種類's pillars said 「日記 6 こ」「食事 3 こ」`, pil);
  ok(pil.length && pil.every((s) => /^\S+ [\d,]+ こ$/.test(s) && !s.includes("。") && !s.includes("階段で見る") && !s.includes("色をつけて")), `${name}: no 「。この種類だけ色をつけて、階段で見る」 on any pillar`, pil);
  const w1 = await wide(p);
  await p.locator("#tsumiCal .ts-pillar", { hasText: "日記" }).click(); await wait(p, 900);
  const tip = await p.evaluate(() => document.getElementById("tsumiTip").innerText.replace(/\s+/g, " ").trim());
  ok(await shown(p, "#tsumiCanvas") && !(await shown(p, "#tsumiCal .ts-pillars")) && tip.startsWith("日記") && !tip.includes("その日") && !tip.includes("こ目") && !tip.includes("いちばん新しい"), `${name}: a pillar pressed still lights its kind on the stairs (no 「その日の日記 ○ こ」「日記の ○ こ目」「いちばん新しい日記」, 2026-12-21)`, tip);
  // the gear's 1日のタイムライン: its rows read aloud without 「。階段で見る」; pressed, still its block on the stairs
  await p.click("#tsumiSettings"); await wait(p, 600);
  const rows = await p.evaluate(() => [...document.querySelectorAll("#ts6DayList button.row-btn")].map((x) => x.getAttribute("aria-label")));
  ok(JSON.stringify(rows) === JSON.stringify(ROWS), `${name}: 1日のタイムライン's rows said as they are, no 「。階段で見る」`, rows);
  await p.locator("#ts6DayList button.row-btn").first().click(); await wait(p, 1200);
  const tip2 = await p.evaluate(() => document.getElementById("tsumiTip").innerText.replace(/\s+/g, " ").trim());
  ok(!(await p.evaluate(() => !!document.querySelector("dialog[open]"))) && await shown(p, "#tsumiCanvas") && tip2.startsWith(ROWS[0].split("、")[1]), `${name}: a row pressed still goes to its block on the stairs`, tip2);
  // the year: its month bars
  await p.click("#tsumiSettings"); await wait(p, 600);
  await p.locator("#tsumiYears button", { hasText: "2026年" }).click(); await wait(p, 900);
  const bars = await p.evaluate(() => [...document.querySelectorAll(".ty-m")].map((x) => x.getAttribute("aria-label")).filter((s) => /^\d+月 /.test(s || "")));
  ok(bars.length === 12 && bars[11] === "12月 9 こ" && bars.every((s, i) => s === `${i + 1}月 ${i === 11 ? 9 : 0} こ`), `${name}: the month bars said 「12月 9 こ」, no 「。階段で見る」`, bars);
  const w2 = await wide(p);
  await p.locator('.ty-m[aria-label^="12月 "]').click(); await wait(p, 1200);
  ok(await shown(p, "#tsumiCanvas") && !(await shown(p, "#tyBody")), `${name}: a month bar pressed still goes to the stairs`);
  ok(!w1 && !w2 && !(await wide(p)), `${name}: nothing out sideways`);
  ok(!p.errs.length && !p.real.length, `${name}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
  await p.context().close();
}
(async () => {
  const b = await chromium.launch();
  await run(b, "light", {});
  await run(b, "dark", { colorScheme: "dark" });
  await run(b, "320 wide", { viewport: { width: 320, height: 700 } });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
