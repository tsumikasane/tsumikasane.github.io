// バイト (the user's call, 2026-12-12: 「「給料日が2026年にある月の分を足しています。給料日を決めていないバイト先は、締め日で
// 数えています。」の文言を削除して」): 「○年に入る給料の見込み」 (named 「○年の給料」 since, the same day: baitoyearname) without
// the words under it, the words only (tools/REMOVED.md).
// Gone with a job with its 給料日 and one without, and with the year's mark set too; the year's sum as it was (each month's by
// its 給料日, or its 締め日 when it has none), 「1年の目安を決める」 and the mark's bar with 「目安の ○ まで、あと ○」 kept; no room
// left (nothing under the card's last line but its padding). 320 wide and dark, no sideways scroll; no errors; the real
// notification server never asked.
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const S = (id, jobId, date, start, end) => ({ id, jobId, date, start, end, rest: 0, createdAt: T0 });
// 例のバイト先: 1,000 an hour, paid on the 25th (11月分 → 12/25); 例のバイト先B: 1,200 an hour, no 給料日 (counted by its 締め日)
const JOBS = [{ id: "j1", name: "例のバイト先", wage: 1000, fare: 0, cutoff: 0, payday: 25 }, { id: "j2", name: "例のバイト先B", wage: 1200, fare: 0, cutoff: 0 }];
const SHIFTS = [S("a1", "j1", "2026-11-20", "17:00", "22:00"), S("a2", "j2", "2026-11-21", "10:00", "15:00")];
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, wall, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { shifts: SHIFTS, settings: [{ id: "jobs", items: JOBS, ...(wall ? { wall } : {}), updatedAt: T0 }] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900);
  return p;
}
// the card: its words, its lines, and the room under its last line against the room over its first
const card = (p) => p.evaluate(() => {
  const c = document.getElementById("jobYear"), kids = [...c.children].filter((k) => k.getClientRects().length);
  const r = c.getBoundingClientRect(), first = kids[0].getBoundingClientRect(), last = kids[kids.length - 1].getBoundingClientRect();
  return { shown: !c.hidden, text: c.innerText.replace(/\s+/g, " ").trim(), pay: c.querySelector(".job-pay")?.innerText.replace(/\s+/g, "") || "",
    last: kids[kids.length - 1].innerText.replace(/\s+/g, " ").trim(), over: Math.round(first.top - r.top), under: Math.round(r.bottom - last.bottom),
    empty: [...c.querySelectorAll("p, span")].filter((e) => e.getClientRects().length && !e.innerText.trim() && !e.children.length).length };
});
const gone = (c) => !/足しています|締め日で数えています|給料日が\d+年にある月|給料日を決めていないバイト先/.test(c.text);

(async () => {
  const b = await chromium.launch();

  // 1. a job with its 給料日 and one without: the words gone, the rest kept
  const p = await device(b, 0);
  const c1 = await card(p);
  ok(c1.shown && gone(c1), "1. the words under 「2026年の給料」: gone", c1.text);
  // 2. the sum as it was: 5 h × 1,000 (paid 12/25) + 5 h × 1,200 (by its 締め日 11/30) = 11,000
  ok(c1.text.startsWith("2026年の給料") && c1.pay === "11,000円", "2. the year's sum as it was", c1);
  // 3. 「1年の目安を決める」 kept, the card's last line; nothing under it but the padding
  ok(c1.last === "1年の目安を決める" && !c1.empty, "3. 「1年の目安を決める」 kept, the last line", c1);
  ok(Math.abs(c1.under - c1.over) <= 1, "3. no room left under it", { over: c1.over, under: c1.under });
  ok(!p.errs.length && !p.real.length, "3. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 4. the year's mark set: its bar, 「目安の ○ まで、あと ○」 and 「目安をこえないには…」 (バイト その9 ③) kept, that the last
  // line as it was under the words; the words gone
  const q = await device(b, 100000);
  const c4 = await card(q);
  ok(gone(c4) && c4.pay === "11,000円" && (await q.$("#jobYear .bar-track")) && c4.text.includes("目安の 100,000 円まで、あと 89,000 円")
    && c4.last.startsWith("目安をこえないには、のこり 2 か月分"), "4. the mark set: its bar and 目安 kept, the words gone", c4);
  ok(Math.abs(c4.under - c4.over) <= 1 && !c4.empty, "4. no room left under it", { over: c4.over, under: c4.under });
  ok(!q.errs.length && !q.real.length, "4. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await q.context().close();

  // 5. 320 wide, dark: gone, no sideways scroll
  const r = await device(b, 0, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  const c5 = await card(r), w = await r.evaluate(() => document.documentElement.scrollWidth);
  ok(gone(c5) && c5.last === "1年の目安を決める" && Math.abs(c5.under - c5.over) <= 1 && w <= 320, "5. 320 wide, dark: gone, no room left, no sideways scroll", { w, c5 });
  ok(!r.errs.length && !r.real.length, "5. no errors; the real notification server never asked", { errs: r.errs, real: r.real });
  await r.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
