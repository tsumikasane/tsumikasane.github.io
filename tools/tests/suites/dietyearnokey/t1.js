// からだ (the user's call, 2026-12-18: 「41をお願い」, the pending proposal 41, tools/REMOVED.md): 体重の記録の1年's key
// 「前より軽い・前より重い・同じ」 taken out. Kept: the card and its 「○ 日」, the year of squares tinted down/up/same, the weights,
// no card with one weight. Dark at 320 wide, nothing out sideways and the card's foot not cut; no errors; the real
// notification server never asked. Weights made up
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-18";
const W = (d, kg) => ({ id: d, date: d, kg, createdAt: Date.parse(`${d}T07:30:00+09:00`) });
// first (same), down, up, same, down, down
const WEIGHTS = [W("2026-12-01", 61.2), W("2026-12-08", 60.8), W("2026-12-14", 60.9), W("2026-12-15", 60.9), W("2026-12-16", 60.5), W("2026-12-17", 60.2)];
const GONE = ["前より軽い", "前より重い"];
const year = (p) => p.evaluate(() => {
  const b = document.getElementById("dt11Year");
  if (!b) return null;
  const n = (s) => b.querySelectorAll(s).length, r = b.getBoundingClientRect(), last = b.lastElementChild;
  return { hidden: b.hidden, text: b.innerText.replace(/\s+/g, " ").trim(), cells: n(".dt11-y-col i"), down: n(".dt11-y-col i.down"), up: n(".dt11-y-col i.up"), same: n(".dt11-y-col i.same"),
    key: n(".dt4-cal-key") + n(".dt11-key"), lastIsGrid: !!last && last.classList.contains("dt11-y-scroll"), footIn: !!last && last.getBoundingClientRect().bottom <= r.bottom + 0.5 };
});
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
async function device(b, weights, width = 393, dark = false) {
  const p = await phone(b, new Date(`${DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width, height: 852 }, colorScheme: dark ? "dark" : "light" });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { weights }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P);
  await p.reload(); await wait(p, 1200);
  return p;
}
(async () => {
  const b = await chromium.launch();
  // 1. the card, its days and squares with their colours; no key
  let p = await device(b, WEIGHTS);
  let y = await year(p);
  ok(y && !y.hidden && /^体重の記録の1年 6 日( \d+月)+$/.test(y.text), "1. 体重の記録の1年 and 「6 日」 shown, only the months besides, no words under it", y);
  ok(y && y.cells === 371 && y.down === 3 && y.up === 1 && y.same === 2, "1. the year of squares, tinted 3 down, 1 up, 2 the same (kept)", y);
  ok(y && y.key === 0 && y.lastIsGrid, "1. no key line and no key squares; the squares are the card's last", y);
  const body = await p.evaluate(() => document.body.innerText);
  ok(GONE.every((w) => !body.includes(w)), "1. 「前より軽い」「前より重い」 nowhere on the page", GONE.filter((w) => body.includes(w)));
  // 2. the weights as they were
  const kept = await ls(p, "weights");
  ok(JSON.stringify(kept.map((r) => [r.id, r.kg]).sort()) === JSON.stringify(WEIGHTS.map((r) => [r.id, r.kg]).sort()), "2. the weights kept as they were", kept);
  ok(!p.errs.length && !p.real.length, "1–2. no errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 3. one weight: no card (as before)
  p = await device(b, [W("2026-12-17", 60.2)]);
  y = await year(p);
  ok(!y || (y.hidden && y.cells === 0), "3. one weight: no 体重の記録の1年 (kept)", y);
  ok(!p.errs.length && !p.real.length, "3. no errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 4. dark, 320 wide
  p = await device(b, WEIGHTS, 320, true);
  y = await year(p);
  ok(y && !y.hidden && y.key === 0 && y.footIn && (await side(p)) <= 0, "4. dark at 320: the card shown, no key, its foot not cut, nothing out sideways", { y, side: await side(p) });
  ok(!p.errs.length && !p.real.length, "4. no errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + e.message); process.exit(1); });
