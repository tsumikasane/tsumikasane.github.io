// 家計簿 まとめ (the user's call, 2026-12-19: 「147,148,149,150をお願い」, the pending 修正案 149, tools/REMOVED.md): 予算を守れた月
// hidden, card and all, when a budget is set and no month of the six to the one shown has records (it had been its name
// alone); no room left where it was, the cards about it spaced as the others. Kept: with a month recorded, the months
// against the budget; with no budget, 「月の予算を決める」 (records or none). Live: a budget put in from 月の予算を決める with no
// month recorded, the card gone; the budget taken out again, back with 月の予算を決める. Records only from before the six
// months: hidden too. Dark and 320 wide: the same, nothing out sideways. No page errors; the real notification server
// never asked. (The records and the amounts are made up)
const { chromium } = require("playwright");
const { P, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-19";
const BUD = { id: "budget", monthly: 20000, updatedAt: T0 };
const X = (id, date, amount) => ({ id, date, kind: "out", category: "食費", amount, memo: "例のメモ", createdAt: T0 });
const RECS = [X("a1", "2026-11-12", 1500), X("a2", "2026-12-03", 800)];
const budget = (p) => p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((s) => s.id === "budget") || {}).monthly || 0, P);
const sheetOpen = (p) => p.evaluate(() => document.getElementById("daySheet").open);
async function device(b, data, o = {}) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "money"); await wait(p, 800);
  await p.click('#moneyParts button[data-part="stats"]'); await wait(p, 600);
  return p;
}
// the card: shown or not, what it holds; the gaps between the cards shown about it (all alike: no room left where it was)
const look = (p) => p.evaluate(() => {
  const card = document.getElementById("mo3BudCard"), box = document.getElementById("mo3Bud");
  const cards = [...card.parentElement.children].filter((c) => c.offsetParent && c.getBoundingClientRect().height > 0);
  const gaps = cards.slice(1).map((c, i) => Math.round(c.getBoundingClientRect().top - cards[i].getBoundingClientRect().bottom));
  const btn = box.querySelector("button");
  return { shown: !!card.offsetParent, hidden: card.hidden, text: box.innerText.replace(/\s+/g, " ").trim(), rows: box.querySelectorAll(".mo3-bud-row").length,
    btn: btn ? btn.textContent.trim() : null, gaps, even: gaps.length > 1 && Math.max(...gaps) - Math.min(...gaps) <= 1,
    side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
});
const gone = (s) => !s.shown && s.hidden && s.even && s.side <= 0;
const ask = (s) => s.shown && !s.hidden && s.btn === "月の予算を決める" && s.rows === 0 && s.side <= 0;
(async () => {
  const b = await chromium.launch(), all = [];
  // 1. a budget, no month recorded: hidden, card and all; the cards about it spaced as the others
  let p = await device(b, { expenses: [], settings: [BUD] }); all.push(p);
  let s = await look(p);
  ok(gone(s), "1. a budget, no month recorded: 予算を守れた月 hidden, card and all; no room left", s);
  // 2. a month recorded: the months against the budget, kept
  p = await device(b, { expenses: RECS, settings: [BUD] }); all.push(p);
  s = await look(p);
  ok(s.shown && s.rows === 2 && s.text.includes("11月 1,500 円") && s.text.includes("12月 800 円 途中・残り 19,200 円") && s.btn === null && s.side <= 0, "2. months recorded: shown, their rows against the budget", s);
  // 3. no budget, no records: 月の予算を決める, kept
  p = await device(b, { expenses: [] }); all.push(p);
  s = await look(p);
  ok(ask(s), "3. no budget, no records: shown, 月の予算を決める", s);
  // 4. live: a budget put in from it, no month recorded: the card gone
  await p.click("#mo3Bud button"); await wait(p, 700);
  ok(await sheetOpen(p) && (await p.evaluate(() => document.activeElement?.id)) === "budgetInput", "4. 月の予算を決める pressed: the settings open, the budget ready to type in");
  await p.fill("#budgetInput", "20000"); await p.keyboard.press("Enter"); await wait(p, 500);
  await p.keyboard.press("Escape"); await wait(p, 900);
  s = await look(p);
  ok(!(await sheetOpen(p)) && (await budget(p)) === 20000 && gone(s), "4. the budget kept (20,000); the card gone at once", { s, bud: await budget(p) });
  // 5. the budget taken out again: back, with 月の予算を決める
  await p.click("#moneySettings"); await wait(p, 700);
  await p.fill("#budgetInput", ""); await p.keyboard.press("Enter"); await wait(p, 500);
  await p.keyboard.press("Escape"); await wait(p, 900);
  s = await look(p);
  ok((await budget(p)) === 0 && ask(s), "5. the budget taken out: the card back, 月の予算を決める", { s, bud: await budget(p) });
  // 6. no budget, months recorded: 月の予算を決める, kept
  p = await device(b, { expenses: RECS }); all.push(p);
  s = await look(p);
  ok(ask(s), "6. no budget, months recorded: shown, 月の予算を決める", s);
  // 7. a budget, records only from before the six months: hidden too
  p = await device(b, { expenses: [X("o1", "2026-04-10", 3000)], settings: [BUD] }); all.push(p);
  s = await look(p);
  ok(gone(s), "7. a budget, records only from April (before the six months): hidden", s);
  // 8. dark and 320 wide: hidden with a budget and no month; shown with one
  p = await device(b, { expenses: [], settings: [BUD] }, { colorScheme: "dark", viewport: { width: 320, height: 700 } }); all.push(p);
  s = await look(p);
  ok(gone(s), "8. dark and 320 wide, no month recorded: hidden, nothing out sideways", s);
  p = await device(b, { expenses: RECS, settings: [BUD] }, { colorScheme: "dark", viewport: { width: 320, height: 700 } }); all.push(p);
  s = await look(p);
  ok(s.shown && s.rows === 2 && s.side <= 0, "8. dark and 320 wide, months recorded: shown, nothing out sideways", s);
  for (const x of all) ok(!x.errs.length && !x.real.length, "no page errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + (e.stack || e)); process.exit(1); });
