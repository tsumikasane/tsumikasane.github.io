// ルーティーン (the user's call, 2026-12-12: 「「ぜんぶできた日 1 日・チェックした日 1 日」この文言を削除して」):
// the words under 1年のカレンダー, taken out (words alone): none said, nothing left under the months, no gap at the card's foot.
// Kept: the months and their days, what VoiceOver reads on them (この1年で、ぜんぶできた日 ○ 日、チェックした日 ○ 日), a day pressed opening that day.
// After a reload, 320 wide and dark the same; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-12", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const add = (d, n) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-12-01") }, { id: "r2", name: "読書", order: 1, createdAt: T("2026-12-01") }];
// 12/1〜12/10 both (ぜんぶ: 10 days), 12/11 ストレッチ alone (checked: 11 days), 12/12 nothing yet
const DAYS = [];
for (let d = "2026-12-01"; d <= "2026-12-11"; d = add(d, 1)) { const done = d === "2026-12-11" ? ["r1"] : ["r1", "r2"]; DAYS.push({ id: d, date: d, done, at: Object.fromEntries(done.map((id) => [id, T(d, "07:10")])), updatedAt: T(d, "07:10") }); }
const LABEL = "この1年で、ぜんぶできた日 10 日、チェックした日 11 日";
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { routines: ITEMS, routineDays: DAYS }, "routine"); await wait(p, 900);
  return p;
}
// the card: its words, its parts, its foot
const look = (p) => p.evaluate(() => {
  const card = document.getElementById("rt3YearCard"), wrap = document.getElementById("rt3YearWrap");
  if (!card || !wrap) return { none: true };
  const cs = getComputedStyle(card), cb = card.getBoundingClientRect(), wb = wrap.getBoundingClientRect(), grid = wrap.querySelector(".yr12");
  return { shown: !card.hidden && cb.height > 0, text: card.innerText.replace(/\s+/g, " ").trim(), sum: !!document.getElementById("rt3YearSum") || !!card.querySelector(".rt3-year-sum"),
    kids: [...card.children].map((k) => k.className), last: card.lastElementChild === wrap,
    foot: Math.round(cb.bottom - parseFloat(cs.borderBottomWidth) - parseFloat(cs.paddingBottom) - wb.bottom),
    days: wrap.querySelectorAll(".yr12-c[data-d]").length, today: wrap.querySelectorAll(".yr12-c.today").length, label: grid?.getAttribute("aria-label"),
    wide: document.documentElement.scrollWidth > innerWidth };
});
const WORDS = /ぜんぶできた日|チェックした日/;
const good = (l) => l.shown && !WORDS.test(l.text) && !l.sum && l.kids.length === 2 && l.kids[0] === "card-head" && l.kids[1].includes("rt3-year-wrap") && l.last
  && Math.abs(l.foot) <= 1 && l.days > 0 && l.today === 1 && l.label === LABEL && !l.wide;

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  await p.locator("#rt3YearCard").scrollIntoViewIfNeeded(); await wait(p, 300);
  const l1 = await look(p);
  // 1. none of the words under the months
  ok(l1.shown && !WORDS.test(l1.text) && !l1.sum, "1. no 「ぜんぶできた日 ○ 日・チェックした日 ○ 日」 under 1年のカレンダー", l1);
  // 2. the card: its head and the months alone, nothing after them, no gap at its foot
  ok(l1.kids.length === 2 && l1.kids[0] === "card-head" && l1.last && Math.abs(l1.foot) <= 1, "2. the card ends with the months: no gap left", l1);
  // 3. kept: the days, today's mark, and what VoiceOver reads
  ok(l1.days > 0 && l1.today === 1 && l1.label === LABEL, "3. kept: the months' days and what VoiceOver reads (この1年で、ぜんぶできた日 10 日、チェックした日 11 日)", l1);
  // 4. a day pressed: that day
  await p.evaluate(() => document.querySelector('#rt3YearWrap [data-d="2026-12-05"]').click()); await p.waitForTimeout(150); await p.evaluate(() => document.querySelector('#rt3YearWrap button[data-d="2026-12-05"]').click()); await wait(p, 400);
  ok((await p.evaluate(() => document.querySelector("#sec-routine .datenav .dp-btn")?.textContent.trim().replaceAll("/", "-"))) === "2026-12-05", "4. a day pressed: that day");
  // 5. after a reload: the same
  await p.goto(p.url().split("#")[0] + "#routine"); await p.reload(); await wait(p, 900);
  await p.locator("#rt3YearCard").scrollIntoViewIfNeeded(); await wait(p, 300);
  const l5 = await look(p);
  ok(good(l5), "5. after a reload: the same", l5);
  ok(!p.errs.length && !p.real.length, "5. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 6. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await q.locator("#rt3YearCard").scrollIntoViewIfNeeded(); await wait(q, 300);
  const l6 = await look(q);
  ok(good(l6), "6. 320 wide, dark: the same, no sideways scroll", l6);
  ok(!q.errs.length && !q.real.length, "6. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
