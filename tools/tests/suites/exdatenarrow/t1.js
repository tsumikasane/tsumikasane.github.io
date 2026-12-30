// 家計簿 (the user's call, 2026-12-30, 「22,23、24をお願い」): the date of a new record, 320 and 360 wide, inside its box: this
// year's without its year (before, it ran over the › and out of the card); another year's with its year over it, small. 375
// and 393 wide as before, the year and all on one line. ‹ and › step a day, and the text kept is the whole date. No errors;
// the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x).slice(0, 600) : "")); if (!c) fails++; };
const look = (p) => p.evaluate(() => {
  const t = document.getElementById("exDateText"), y = t.querySelector(".ex2-y"), R = document.createRange(); R.selectNodeContents(t);
  const q = [...R.getClientRects()].filter((r) => r.width), d = document.querySelector("#exForm .ex2-day").getBoundingClientRect(), n = document.getElementById("exDateNext").getBoundingClientRect(), c = document.getElementById("exForm").getBoundingClientRect();
  return { text: t.textContent, seen: t.innerText.replace(/\s+/g, ""), year: y ? y.getClientRects().length > 0 : null, in: q.every((r) => r.left >= d.left && r.right <= d.right && r.top >= d.top - 1 && r.bottom <= d.bottom + 1), clear: q.every((r) => r.right <= n.left && r.right <= c.right), h: Math.round(d.height), side: document.documentElement.scrollWidth - innerWidth };
});
(async () => {
  const b = await chromium.launch();
  for (const width of [320, 360, 375, 393]) {
    const p = await phone(b, at("10:00", "2026-12-29"), { viewport: { width, height: 852 }, deviceScaleFactor: 1 }), narrow = width < 375;
    p.setDefaultTimeout(8000);
    p.real = [];
    await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
    await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
    await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
    await seed(p, {}, "money"); await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "book"), P); await p.reload(); await p.waitForTimeout(700);
    let l = await look(p);
    ok(l.text === "2026年12月29日(火)" && l.seen === (narrow ? "12月29日(火)" : "2026年12月29日(火)") && l.in && l.clear && l.side <= 0, `1. ${width}px today: ${narrow ? "without its year" : "whole"}, inside its box`, l);
    await p.click("#exDatePrev"); await p.waitForTimeout(200); l = await look(p);
    ok(l.text === "2026年12月28日(月)" && l.in && l.clear, `2. ${width}px ‹: the day before`, l);
    await p.fill("#exDate", "2025-12-29"); await p.dispatchEvent("#exDate", "change"); await p.waitForTimeout(200); l = await look(p);
    ok(l.text === "2025年12月29日(月)" && l.seen === "2025年12月29日(月)" && l.in && l.clear && l.side <= 0 && l.h <= 46, `3. ${width}px another year's: its year there too, inside its box`, l);
    ok(!p.errs.length && !p.real.length, `4. ${width}px no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
