// バイト (the user's call, 2026-12-12: 「「2026年に入る給料の見込み」の名前を「2026年の給料」に修正して」): the year's card named
// 「○年の給料」, its name only. 2026's as 「2026年の給料」 with its sum as it was (each month's by its 給料日), 2027's as
// 「2027年の給料」 when the months go there; in 設定's 「カードを選ぶ」 as 「年の給料」 (till it was taken out, 2026-12-12); 「〜年に入る給料の見込み」 nowhere. The
// card's other lines as they were (「1年の目安を決める」, the next card 「2026年の月ごとの給料」). 320 wide and dark: on one
// line, no sideways scroll; no errors; the real notification server never asked.
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const S = (id, date, start, end) => ({ id, jobId: "j1", date, start, end, rest: 0, createdAt: T0 });
const JOBS = [{ id: "j1", name: "例のバイト先", wage: 1000, fare: 0, cutoff: 0, payday: 25 }];
// 11月分 (paid 12/25) in 2026, 12月分 (paid 1/25) in 2027
const SHIFTS = [S("a1", "2026-11-20", "17:00", "22:00"), S("a2", "2026-12-04", "10:00", "13:00")];
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { shifts: SHIFTS, settings: [{ id: "jobs", items: JOBS, updatedAt: T0 }] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900);
  return p;
}
const card = (p) => p.evaluate(() => {
  const c = document.getElementById("jobYear"), h = c.querySelector(".job-period"), r = h.getBoundingClientRect(), lh = parseFloat(getComputedStyle(h).lineHeight);
  return { head: h.innerText.trim(), pay: c.querySelector(".job-pay")?.innerText.replace(/\s+/g, "") || "", text: c.innerText.replace(/\s+/g, " ").trim(),
    lines: Math.round(r.height / lh), next: document.getElementById("bt2Year")?.querySelector(".bt2-head")?.innerText.trim() || "" };
});
const old = /年に入る給料の見込み/;

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 2026's card: 「2026年の給料」, its sum as it was (11月分 5 h × 1,000, paid 12/25)
  const c1 = await card(p);
  ok(c1.head === "2026年の給料" && c1.pay === "5,000円", "1. 2026's card: 「2026年の給料」, 5,000 円", c1);
  // 2. the rest as it was: 「1年の目安を決める」, the next card 「2026年の月ごとの給料」; the old name nowhere on the page
  ok(c1.text === "2026年の給料 5,000円 1年の目安を決める" && c1.next === "2026年の月ごとの給料", "2. the card's lines and the next card as they were", c1);
  ok(!old.test(await p.evaluate(() => document.body.innerText)), "2. 「〜年に入る給料の見込み」 nowhere on the page");
  // 3. on to 2027 (12月 → 2027年1月): 「2027年の給料」, 12月分 3 h × 1,000 paid 1/25
  await p.click("#monthNav .navbtn:nth-of-type(2)"); await wait(p, 400);
  await p.click("#monthNav .navbtn:nth-of-type(2)"); await wait(p, 400);
  const c3 = await card(p);
  ok(c3.head === "2027年の給料" && c3.pay === "3,000円", "3. 2027's card: 「2027年の給料」, 3,000 円", c3);
  // 4. 設定's 「カードを選ぶ」 (with 「年の給料」 there till ページに出すカード was taken out at the user's call, 2026-12-12): none, the old name nowhere
  await p.click("#moneySettings"); await wait(p, 500);
  const none4 = await p.evaluate(() => !document.getElementById("bt16CardsBox") && !document.getElementById("bt16Cards") && ![...document.querySelectorAll("h3.group-head")].some((h) => h.textContent.includes("ページに出すカード")) && !/カードを選ぶ/.test(document.querySelector("dialog[open]")?.innerText || "x"));
  ok(none4 && !old.test(await p.evaluate(() => document.querySelector("dialog[open]")?.innerText || "")), "4. no カードを選ぶ (ページに出すカード taken out 2026-12-12); the old name nowhere");
  ok(!p.errs.length && !p.real.length, "4. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. 320 wide, dark: 「2026年の給料」 on one line, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  const c5 = await card(q), w = await q.evaluate(() => document.documentElement.scrollWidth);
  ok(c5.head === "2026年の給料" && c5.lines === 1 && w <= 320, "5. 320 wide, dark: on one line, no sideways scroll", { c5, w });
  ok(!q.errs.length && !q.real.length, "5. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await q.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
