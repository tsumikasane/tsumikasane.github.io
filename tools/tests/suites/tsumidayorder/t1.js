// つみかさね's stairs (the user's call, 2026-12-23): the blocks in the order of their days, not of when they were recorded.
// One recorded today for a day of November is the first (the bottom) (its 「○/○ に積んだ」, and a month's first's 「○月は ○ こ」:
// taken out at the user's call, 2026-12-29 (「7、8、9をお願い」)); within a day, in the order
// they were recorded; ‹ ›, Home, End and PageUp / PageDown go through them so, each month's blocks together. Opened after one
// for a day gone by was recorded: that one shown where it is; with one of today's too: today's, on top. ＋ with a day gone by
// picked: the block shown where its day is. The 1か月前 line and the year page's 段 go by the days too. 393 and 320 wide, no
// sideways scroll; no errors; the real notification server never asked. Made-up records
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify, DAY = "2026-12-23", T = (d, hm = "08:00") => Date.parse(`${d}T${hm}:00+09:00`);
const meals = (days) => days.map((d) => ({ id: "m" + d, date: d, slot: "朝食", text: "例のごはん", kcal: 300, createdAt: T(d), updatedAt: T(d) }));
const money = (id, date, amount, made) => ({ id, date, kind: "out", category: "食費", amount, createdAt: made, updatedAt: made });
const DEC = Array.from({ length: 12 }, (_, i) => `2026-12-${String(i + 11).padStart(2, "0")}`); // 12/11〜12/22
const SEEN = T("2026-12-22", "09:00");
async function device(b, data, o = {}) {
  const p = await phone(b, at("21:30", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { tsumiSeen: SEEN, ...data }, "tsumi"); await p.waitForTimeout(900);
  return p;
}
const now = (p) => p.evaluate(() => ({ day: document.getElementById("tsumiMonthText").textContent, tip: document.getElementById("tsumiTip").innerText.replace(/\s+/g, " ").trim(),
  first: document.getElementById("tsumiPrev").getAttribute("aria-disabled") === "true", last: document.getElementById("tsumiNext").getAttribute("aria-disabled") === "true", side: document.documentElement.scrollWidth - innerWidth }));
const key = async (p, k) => { await p.focus("#tsumiCanvas"); await p.keyboard.press(k); await p.waitForTimeout(60); return now(p); };
// every block from the first to the last, by its day (and its words)
async function walk(p) {
  const out = [await key(p, "Home")];
  while (!out.at(-1).last && out.length < 60) out.push(await key(p, "ArrowRight"));
  return out;
}
const md = (d) => `${Number(d.slice(5, 7))}月${Number(d.slice(8))}日`;
const clean = (p, n) => ok(!p.errs.length && !p.real.length, `${n} no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
(async () => {
  const b = await chromium.launch();
  // 1. one of November and one of 12/15 recorded today: each where its day is
  const late = [money("x1", "2026-11-30", 1111, T(DAY, "09:30")), money("x2", "2026-12-15", 2222, T(DAY, "09:40"))];
  for (const w of [393, 320]) {
    const p = await device(b, { meals: meals(DEC), expenses: late }, w === 393 ? {} : { viewport: { width: 320, height: 640 } }), n = `1. ${w} wide:`;
    const open = await now(p);
    ok(open.day === "12月15日" && /2,222/.test(open.tip) && !/に積んだ/.test(open.tip), `${n} opened: the one recorded last shown, where its day is (no 「12/23 に積んだ」)`, open);
    const all = await walk(p), want = ["11月30日", ...DEC.flatMap((d) => (d === "2026-12-15" ? [md(d), md(d)] : [md(d)]))];
    ok(J(all.map((x) => x.day)) === J(want), `${n} the blocks in the order of their days, November's first`, all.map((x) => x.day));
    ok(all[0].first && /1,111/.test(all[0].tip) && !/に積んだ/.test(all[0].tip), `${n} the first: November's, recorded today (not said)`, all[0]);
    ok(/例のごはん/.test(all[5].tip) && /2,222/.test(all[6].tip), `${n} within a day, in the order they were recorded`, [all[5].tip, all[6].tip]);
    ok(all.every((x) => !/月は/.test(x.tip)), `${n} no month's count at its first block`, all.map((x) => x.tip));
    const up = await key(p, "PageUp"), up2 = await key(p, "PageUp"), down = await key(p, "PageDown");
    ok(up.day === "11月30日" && up2.day === "11月30日" && down.day === "12月11日", `${n} PageUp, PageDown: a month a press, each month's blocks together`, [up.day, up2.day, down.day]);
    ok(open.side <= 0 && down.side <= 0, `${n} no sideways scroll`, [open.side, down.side]);
    clean(p, n); await p.context().close();
  }
  // 2. one of today's too since the last look: today's shown, on top
  let p = await device(b, { meals: meals([...DEC, DAY]), expenses: late });
  let s = await now(p);
  ok(s.day === "12月23日" && s.last && /例のごはん/.test(s.tip), "2. today's recorded too: today's shown, the last", s);
  ok((await key(p, "Home")).day === "11月30日", "2. and November's the first", await now(p));
  clean(p, "2."); await p.context().close();
  // 3. nothing since the last look: the last day's, as before
  p = await device(b, { tsumiSeen: T(DAY, "10:00"), meals: meals(DEC), expenses: late }); s = await now(p);
  ok(s.day === "12月22日" && s.last, "3. looked at already: the last day's block shown", s);
  // 4. ＋ with a day gone by picked: shown where its day is, not on top
  await p.click("#tsumiAdd"); await p.locator("#tsumiAddGroup button", { hasText: "家計簿に記録" }).click(); await p.waitForTimeout(600);
  await p.fill("#reAmount", "3333"); await p.fill("#reDate", "2026-12-01"); await p.waitForTimeout(150);
  await p.evaluate(() => document.getElementById("recSave").click()); await p.waitForTimeout(1500);
  s = await now(p);
  ok(s.day === "12月1日" && /3,333/.test(s.tip) && !s.first && !s.last, "4. ＋, 家計簿 for 12/1: its block shown, where 12/1 is", s);
  s = await walk(p);
  ok(J(s.slice(0, 3).map((x) => x.day)) === J(["11月30日", "12月1日", "12月11日"]) && s.length === 15, "4. after November's, before 12/11's", s.map((x) => x.day));
  clean(p, "3, 4."); await p.context().close();
  // 5. by the days too: 1か月前から, and the year page's 段 (a block of last year's recorded this year belongs to last year)
  p = await device(b, { meals: meals(["2026-11-10", "2026-12-20", "2026-12-21"]), expenses: [money("y1", "2025-12-30", 100, T(DAY, "09:00")), money("y2", "2026-11-20", 200, T(DAY, "09:10"))] });
  s = await p.evaluate(() => document.getElementById("tsumiFlagBtn").textContent);
  ok(s === "1か月前から 2 こ積みました", "5. 1か月前から: those of the days since then alone", s);
  await p.evaluate(() => document.getElementById("tsumiYearBtn").click()); await p.waitForTimeout(900);
  s = await p.evaluate(() => document.querySelector("#tyBody .ty-sub")?.innerText.replace(/\s+/g, " ") || "");
  ok(/（1 段 → 2 段）/.test(s), "5. the year page: the steps by the days", s);
  clean(p, "5."); await p.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
