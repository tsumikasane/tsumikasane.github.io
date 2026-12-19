// 家計簿 まとめ's 予算を守れた月 (the user's call, 2026-12-17: 案134, 「記録のある月が出ます。」 taken out, the words alone): with a
// budget and no month recorded, the card its name alone, nothing under it and no room left where the words were; the words
// nowhere. 2026-12-19 (the user's call, 「147,148,149,150をお願い」): with a budget and no month recorded, the whole card hidden. Kept: with a month recorded, the months against the budget as before. 320 wide and dark: the same, nothing out
// sideways. No errors; the real notification server never asked. The records and the amounts are made up
const { chromium } = require("playwright");
const { P, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-17";
const BUD = { id: "budget", monthly: 20000, updatedAt: T0 };
const X = (id, date, amount) => ({ id, date, kind: "out", category: "食費", amount, memo: "パン", createdAt: T0 });
async function device(b, data, o = {}) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "money"); await wait(p, 800);
  await p.click('#moneyParts button[data-part="stats"]'); await wait(p, 500);
  await p.evaluate(() => document.getElementById("mo3BudCard").scrollIntoView({ block: "center" }));
  return p;
}
const look = (p) => p.evaluate(() => {
  const card = document.getElementById("mo3BudCard"), box = document.getElementById("mo3Bud"), head = card.querySelector(".card-head");
  const h = (x) => Math.round(x.getBoundingClientRect().height);
  return { shown: !!card.offsetParent, card: card.innerText.replace(/\s+/g, " ").trim(), kids: box.children.length, boxH: h(box), extra: h(card) - h(head),
    rows: box.querySelectorAll(".mo3-bud-row").length, words: document.body.innerText.includes("記録のある月が出ます"),
    side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
});
const bare = (s) => !s.shown && s.kids === 0 && !s.words && s.side <= 0;
(async () => {
  const b = await chromium.launch();
  const all = [];
  // 1. a budget, no month recorded: the card hidden, the words nowhere (2026-12-19)
  let p = await device(b, { expenses: [], settings: [BUD] }); all.push(p);
  let s = await look(p);
  ok(bare(s), "1. a budget, no month recorded: 予算を守れた月 hidden, card and all (記録のある月が出ます。 gone)", s);
  // 2. a month recorded: the months against the budget, as before
  p = await device(b, { expenses: [X("a1", "2026-11-12", 1500), X("a2", "2026-12-03", 800)], settings: [BUD] }); all.push(p);
  s = await look(p);
  ok(s.rows === 2 && s.card.includes("11月 1,500 円") && s.card.includes("12月 800 円 途中・残り 19,200 円") && !s.words && s.side <= 0, "2. months recorded: their rows against the budget, kept", s);
  // 3. dark and 320 wide: the card hidden, nothing out sideways
  p = await device(b, { expenses: [], settings: [BUD] }, { colorScheme: "dark", viewport: { width: 320, height: 700 } }); all.push(p);
  s = await look(p);
  ok(bare(s), "3. dark and 320 wide: 予算を守れた月 hidden, nothing out sideways", s);
  for (const x of all) ok(!x.errs.length && !x.real.length, "no page errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + (e.stack || e)); process.exit(1); });
