// バイト's 「○月分の見込み」: 先月より ±○ 回・±○ 時間・±○ 円 taken out (the user's call, 2026-12-13, the words alone, the
// figures written ○). A job paid twice (1回目 to the 15th, 2回目 to the month's end) with shifts in the month before, in the
// same month a year before and 6 days in a row: no block says 先月より, nor the month before's; the heading, the amount,
// ○ 連勤があります kept (去年の○月分より taken out too, 2026-12-19); the records as they were; 320 dark, no sideways scroll; no errors; the real
// notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const { stepMoneyMonth } = require("../r17/moneymonth");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const at = (s) => new Date(s + "+09:00");
const T0 = Date.parse("2025-11-01T09:00:00+09:00");
const S = (id, date) => ({ id, date, start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T0 });
// カフェ (時給 1,000円): 15日締め 25日払い and 末日締め 翌月10日払い; a year before, October, November (both halves) and
// December, its first 6 days in a row
const SHIFTS = [S("y1", "2025-12-03"), S("y2", "2025-12-20"), S("o1", "2026-10-08"), S("o2", "2026-10-22"),
  S("n1", "2026-11-05"), S("n2", "2026-11-06"), S("n3", "2026-11-20"), S("n4", "2026-11-21"),
  ...[1, 2, 3, 4, 5, 6].map((d) => S("d" + d, `2026-12-0${d}`)), S("d18", "2026-12-18")];
const DATA = {
  shifts: SHIFTS,
  settings: [{ id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, cutoff: 15, payday: 25, cutoff2: 0, payday2: 10, color: "blue" }], updatedAt: T0 }],
  expenses: [],
};
async function open(b, o = {}) {
  const p = await phone(b, at("2026-12-13T12:00:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(900);
  return p;
}
const blocks = (p) => p.evaluate(() => [...document.querySelectorAll("#jobSum .job-block")].map((b) => ({
  text: b.innerText.replace(/\s+/g, " ").trim(), head: b.querySelector(".job-period")?.textContent, pay: b.querySelector(".job-pay")?.textContent.replace(/\s+/g, "") })));
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
(async () => {
  const b = await chromium.launch();
  let p = await open(b);
  // 1. December, paid twice: no block says 先月より
  let k = await blocks(p);
  ok(k.length === 2 && k.every((x) => !/先月より/.test(x.text)), "1. December's 1回目・2回目: no 先月より", k.map((x) => x.text));
  // 2. kept: the headings, the amounts, 6 連勤 in the 1回目 (去年の12月分より: taken out at the user's call, 2026-12-19)
  ok(k[0] && k[0].head === "12月分・1回目（12/1〜12/15）の見込み" && k[1] && k[1].head === "12月分・2回目（12/16〜12/31）の見込み", "2. the headings kept", k.map((x) => x.head));
  ok(k.length === 2 && k.every((x) => /^\d[\d,]*円$/.test(x.pay || "")), "2. the amounts kept", k.map((x) => x.pay));
  ok(k[0] && k[0].text.includes("6 連勤があります（12/1〜12/6）"), "2. 6 連勤があります kept", k[0] && k[0].text);
  ok(k.length === 2 && k.every((x) => !/月分より/.test(x.text)), "2. 去年の12月分より: none (taken out 2026-12-19)", k.map((x) => x.text));
  // 3. the month before (against October): no 先月より either
  await stepMoneyMonth(p, -1);
  k = await blocks(p);
  ok(k.length === 2 && k[0].head.startsWith("11月分・1回目") && k.every((x) => !/先月より/.test(x.text)), "3. November: no 先月より", k.map((x) => x.text));
  // 4. the records as they were
  const sh = await ls(p, "shifts");
  ok(sh.length === SHIFTS.length && SHIFTS.every((x) => sh.some((y) => y.id === x.id && y.date === x.date)), "4. the shifts as they were", sh.length);
  ok(!p.errs.length, "no page errors", p.errs);
  ok(!p.real.length, "the real notification server never asked", p.real);
  await p.context().close();
  // 5. 320 wide, dark: no sideways scroll, no 先月より
  p = await open(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  const w = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  k = await blocks(p);
  ok(w.sw <= w.cw && k.length === 2 && k.every((x) => !/先月より/.test(x.text)), "5. 320 dark: no sideways scroll, no 先月より", w);
  ok(!p.errs.length, "5. no page errors", p.errs);
  ok(!p.real.length, "5. the real notification server never asked", p.real);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
