// バイト's 「○月分の見込み」: 予定より 長く・短く ○ 時間 ○ 分（○ 回） 働きました and ○/○ に、自動で収入に入ります taken out
// (the user's call, 2026-12-13, their showing; the figures written ○). A job paid twice (1回目 to the 15th, paid on the 25th;
// 2回目 to the month's end, paid on the 10th after), 自動で収入に入れる on, a shift 30 分 longer and one 30 分 shorter than
// planned: no block says either; the shifts' 予定 and 実際 as they were, 勤務カレンダー's day list by the time worked (its 予定 …（＋30 分）: taken out 2026-12-16);
// November's 2回目 (paid 12/10) put in 家計簿 by itself as before; 320 dark, no sideways scroll; no errors; the real
// notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const at = (s) => new Date(s + "+09:00");
const T0 = Date.parse("2026-11-01T09:00:00+09:00");
const S = (id, date, start, end, plan) => ({ id, date, start, end, rest: 0, jobId: "j1", createdAt: T0, ...(plan ? { plan } : {}) });
const SHIFTS = [S("n1", "2026-11-20", "17:00", "22:00"),
  S("a", "2026-12-05", "17:00", "22:30", { start: "17:00", end: "22:00" }), S("b", "2026-12-12", "17:00", "21:30", { start: "17:00", end: "22:00" }),
  S("c", "2026-12-20", "17:00", "22:00")];
const DATA = {
  shifts: SHIFTS,
  settings: [{ id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, cutoff: 15, payday: 25, cutoff2: 0, payday2: 10, autoIn: "2026-11-01", color: "blue" }], updatedAt: T0 }],
  expenses: [],
};
const NO = /予定より|働きました|自動で収入に入ります/;
async function open(b, o = {}) {
  const p = await phone(b, at("2026-12-13T23:00:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(1000);
  return p;
}
const blocks = (p) => p.evaluate(() => [...document.querySelectorAll("#jobSum .job-block")].map((b) => ({ text: b.innerText.replace(/\s+/g, " ").trim(), head: b.querySelector(".job-period")?.textContent })));
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const pickDay = async (p, d) => { if ((await p.getAttribute(`#bt6Cal button[data-day="${d}"]`, "aria-pressed")) !== "true") { await p.click(`#bt6Cal button[data-day="${d}"]`); await p.waitForTimeout(300); } };
const dayRow = (p, id) => p.evaluate((id) => document.querySelector(`#bt6Cal li:has([data-edit="${id}"])`)?.innerText.replace(/\s+/g, " ").trim() || "", id);
(async () => {
  const b = await chromium.launch();
  let p = await open(b);
  // 1. December's 1回目・2回目: neither 予定より … 働きました nor 自動で収入に入ります
  let k = await blocks(p);
  ok(k.length === 2 && k[0].head === "12月前半" && k[1].head === "12月後半", "1. December paid twice: 12月前半 and 12月後半 (1回目・2回目 till 2026-12-20)", k.map((x) => x.head));
  ok(k.length === 2 && k.every((x) => !NO.test(x.text)), "1. no 予定より … 働きました, no 自動で収入に入ります", k.map((x) => x.text));
  ok(!NO.test(await p.evaluate(() => document.getElementById("jobSum").innerText)), "1. nor anywhere in the month's pay");
  // 2. the shifts' 予定 and 実際 as they were; the day list still says the plan and the difference
  const sh = await ls(p, "shifts"), a = sh.find((x) => x.id === "a"), bb = sh.find((x) => x.id === "b");
  ok(sh.length === SHIFTS.length && a && a.end === "22:30" && a.plan?.end === "22:00" && bb && bb.end === "21:30" && bb.plan?.end === "22:00", "2. the shifts' 予定 and 実際 kept", { a, bb });
  await pickDay(p, "2026-12-05"); let row = await dayRow(p, "a");
  ok(row.startsWith("17:00〜22:30") && row.includes("5,625 円") && !row.includes("予定"), "2. 勤務カレンダー 12/5: 17:00〜22:30・5,625 円, no 予定 …（＋30 分） (taken out 2026-12-16)", row);
  await pickDay(p, "2026-12-12"); row = await dayRow(p, "b");
  ok(row.startsWith("17:00〜21:30") && row.includes("4,500 円") && !row.includes("予定"), "2. 勤務カレンダー 12/12: 17:00〜21:30・4,500 円, no 予定 …（−30 分） (taken out 2026-12-16)", row);
  // 3. 自動で収入に入れる kept: November's 2回目 (11/16〜11/30, paid 12/10) put in 家計簿 by itself, 5,000 円
  const ex = await ls(p, "expenses"), auto = ex.find((e) => e.id === "pay-j1-2026-11-2");
  ok(!!auto && auto.kind === "in" && auto.date === "2026-12-10" && auto.amount === 5000, "3. November's 2回目 put in by itself on 12/10 (kept)", ex);
  ok(!ex.some((e) => e.id === "pay-j1-2026-12"), "3. December's 1回目 (paid 12/25) not yet", ex.map((e) => e.id));
  ok(!p.errs.length, "no page errors", p.errs);
  ok(!p.real.length, "the real notification server never asked", p.real);
  await p.context().close();
  // 4. 320 wide, dark: no sideways scroll, neither said
  p = await open(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  const w = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  k = await blocks(p);
  ok(w.sw <= w.cw && k.length === 2 && k.every((x) => !NO.test(x.text)), "4. 320 dark: no sideways scroll, neither said", w);
  ok(!p.errs.length, "4. no page errors", p.errs);
  ok(!p.real.length, "4. the real notification server never asked", p.real);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
