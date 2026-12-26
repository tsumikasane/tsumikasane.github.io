// Every wheel in 案B's form (the user's calls, 2026-12-27: 「案bで」 to the four drawn for 日付を選ぶ, then 「つみかさねアプリの
// ドラムロールを全てこのB案の形式に合わせて」). 日付を選ぶ is two wheels, 年月 and 日（曜日）: the days run on from a month to the
// next and the 年月 follows them; 年月 turned keeps the day of the month (its last, when it hasn't that one); nothing past
// today; a year far back can be picked; 完了 pressed while a wheel still turns takes the day in the band; the keys turn them
// too; 土 and 日 in their own colours. The others (月を選ぶ, a plan's time, 距離, 時間, すきま運動の回数, 科目, ダイエットを始めた日,
// 目標の期限) have the same rows (54 high), light green band and bold row in it, each on its band; one shut while it still
// turns isn't empty when opened again. 320 wide in the dark and a phone on its side: nothing cut off, no sideways scroll.
// No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "ok   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify, wait = (p, ms) => p.waitForTimeout(ms), DAY = "2026-12-25", T = (d, hm = "08:00") => Date.parse(`${d}T${hm}:00+09:00`);
const DATA = { weights: ["2026-11-20", "2026-12-06", DAY].map((d, i) => ({ id: d, date: d, kg: [61, 60.5, 60][i], createdAt: T(d) })),
  subjects: [{ id: "en", name: "英語", color: "blue", order: 0, createdAt: T("2026-08-01") }, { id: "ma", name: "数学", color: "red", order: 1, createdAt: T("2026-08-01") }],
  settings: [{ id: "weight", target: 57.5, updatedAt: T("2026-11-20") }, { id: "weightBy", date: "2027-03-31", updatedAt: T("2026-11-20") }, { id: "dietStart", date: "2026-11-01", updatedAt: T("2026-11-01") }] };
// the wheels in a box: each column's name, the row in the band, its look, and whether it sits on the band and fits its column
const look = (p, box) => p.evaluate((box) => {
  const w = [...document.querySelectorAll(`${box} .wheel`)].find((x) => x.getClientRects().length);
  if (!w) return null;
  const band = w.querySelector(".wheel-band"), B = band.getBoundingClientRect(), fg = getComputedStyle(document.body).color;
  const cols = [...w.querySelectorAll(".wheel-col")].map((c) => { const on = c.querySelector(".wheel-item.on"), s = on && getComputedStyle(on), r = on?.getBoundingClientRect(), C = c.getBoundingClientRect();
    return { label: c.getAttribute("aria-label"), on: on?.textContent ?? null, h: r?.height, off: r ? Math.round(Math.abs((r.top + r.bottom) / 2 - (B.top + B.bottom) / 2)) : null,
      bold: Number(s?.fontWeight), px: parseFloat(s?.fontSize), fg: s?.color === fg, last: [...c.querySelectorAll('[role="option"]')].at(-1)?.id ?? null, all: c.children.length,
      cut: [...c.children].some((x) => x.scrollWidth > c.clientWidth + 1), tall: C.height }; });
  return { cols, band: B.height, tint: getComputedStyle(band).backgroundColor, round: parseFloat(getComputedStyle(band).borderTopLeftRadius) };
}, box);
const words = (l) => l?.cols.map((c) => c.on);
const same = (l, small) => !!l && l.cols.length > 0 && l.band === 54 && l.round === 14 && !/^(rgba\(0, 0, 0, 0\)|transparent)$/.test(l.tint) && l.cols.every((c) => c.on && c.h === 54 && c.off <= 1 && c.bold >= 700 && c.px >= (small ? 20 : 23) && c.fg && !c.cut && c.tall === 270);
// a wheel turned to a row as a flick that comes to rest there does
const turn = async (p, id) => { const there = await p.evaluate((id) => { const it = document.getElementById(id); if (!it) return false; const c = it.parentElement; c.scrollTop = it.offsetTop - c.firstElementChild.offsetTop; return true; }, id); await wait(p, 500); return there; };
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
async function open(b, o, day = DAY) {
  const p = await phone(b, at("10:00", day), { deviceScaleFactor: 1, ...o }); p.real = 0;
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real++; r.abort(); });
  p.setDefaultTimeout(8000);
  return p;
}
const page = async (p, tab, part) => { await seed(p, DATA, tab); if (part) { await p.evaluate(([P, k]) => localStorage.setItem(P + "dietPart", k), [P, part]); await p.reload(); } await wait(p, 800); };
const shown = (p) => p.evaluate(() => document.querySelector("#sec-diet .datenav .dp-btn").textContent.trim());
const pick = async (p) => { await p.click("#sec-diet .datenav .dp-btn"); await wait(p, 700); };

async function days(b) {
  const p = await open(b), DP = "#dayPickView";
  await page(p, "diet", "weight");
  // 1. opened: 年月 and 日（曜日） on today, nothing past it
  await pick(p);
  let l = await look(p, DP);
  ok(J(l?.cols.map((c) => c.label)) === J(["年月", "日"]) && J(words(l)) === J(["2026年12月", "25日（金）"]) && same(l), "1. 日付を選ぶ: 2026年12月 and 25日（金） on two wheels", l);
  ok(l?.cols[0].last === "dpYM-2026-12" && l.cols[1].last === `dpD-${DAY}`, "1. today the last day there is", l?.cols.map((c) => c.last));
  const col = await p.evaluate(() => ["2026-12-19", "2026-12-20", "2026-12-21"].map((d) => { const x = document.getElementById(`dpD-${d}`); return x ? getComputedStyle(x.querySelector("span") || x).color : null; }));
  ok(col.every(Boolean) && new Set(col).size === 3, "1. 土 and 日 in their own colours", col);
  // 2. the days turned back into 11月: the 年月 follows; the page as it was till 完了
  await turn(p, "dpD-2026-11-28"); l = await look(p, DP);
  ok(J(words(l)) === J(["2026年11月", "28日（土）"]) && same(l), "2. 28日 of 11月 on the days: 年月 at 2026年11月", l);
  ok((await shown(p)) === "2026/12/25", "2. not taken before 完了", await shown(p));
  // 3. the keys, over a month's end: 11月30日, ↓: 12月1日
  await turn(p, "dpD-2026-11-30"); await p.focus(`${DP} .wheel-col:last-child`); await p.keyboard.press("ArrowDown"); await wait(p, 600); l = await look(p, DP);
  ok(J(words(l)) === J(["2026年12月", "1日（火）"]) && same(l), "3. ↓ from 11月30日: 12月1日, 年月 at 12月", l);
  // 4. 年月 back: the day kept; a month without it, its last; one past today, today
  await turn(p, "dpD-2026-10-31"); await turn(p, "dpYM-2026-08"); l = await look(p, DP);
  ok(J(words(l)) === J(["2026年8月", "31日（月）"]) && same(l), "4. 年月 to 8月: 31日 kept", l);
  await turn(p, "dpYM-2026-06"); l = await look(p, DP);
  ok(J(words(l)) === J(["2026年6月", "30日（火）"]) && same(l), "4. 年月 to 6月: 30日, its last", l);
  await turn(p, "dpD-2026-07-31"); await turn(p, "dpYM-2026-12"); l = await look(p, DP);
  ok(J(words(l)) === J(["2026年12月", "25日（金）"]) && same(l), "4. 年月 to 12月 on a 31日: today", l);
  // 5. a year far back, its 2月29日, kept by 完了; opened again on it
  await turn(p, "dpYM-2024-02"); l = await look(p, DP);
  ok(J(words(l)) === J(["2024年2月", "25日（日）"]) && same(l), "5. 年月 to 2024年2月", l);
  await turn(p, "dpD-2024-02-29"); await p.click("#sheetDone"); await wait(p, 700);
  ok((await shown(p)) === "2024/02/29", "5. 完了: 2024/02/29", await shown(p));
  await pick(p); l = await look(p, DP);
  ok(J(words(l)) === J(["2024年2月", "29日（木）"]) && same(l), "5. opened again on it", l);
  await turn(p, "dpYM-2026-12");
  // 6. 完了 while the days still turn, then while 年月 does: the row in the band
  const early = (id) => p.evaluate((id) => new Promise((done) => { const it = document.getElementById(id), c = it.parentElement; c.scrollTop = it.offsetTop - c.firstElementChild.offsetTop;
    requestAnimationFrame(() => requestAnimationFrame(() => { document.getElementById("sheetDone").click(); done(); })); }), id);
  await early("dpD-2026-12-11"); await wait(p, 800);
  ok((await shown(p)) === "2026/12/11", "6. 完了 while the days turn: the day in the band", await shown(p));
  await pick(p); await early("dpYM-2026-09"); await wait(p, 800);
  ok((await shown(p)) === "2026/09/11", "6. 完了 while 年月 turns: that month's 11日", await shown(p));
  ok(!p.errs.length && !p.real, "日付を選ぶ: no errors, the real server not asked", [p.errs, p.real]);
  await p.context().close();
}

async function rest(b, name, o, small) {
  const p = await open(b, o), n = (s) => `${name}: ${s}`;
  const see = async (what, box, sel) => { await wait(p, 600); const l = await look(p, box); ok(same(l, small) && (!sel || J(words(l)) === J(sel)), n(what), l); ok((await side(p)) <= 0, n(`${what}, no sideways scroll`), await side(p)); };
  await page(p, "diet", "weight");
  await pick(p); await see("日付を選ぶ", "#dayPickView", ["2026年12月", "25日（金）"]); await p.keyboard.press("Escape"); await wait(p, 600);
  await p.click("#wtSettings"); await wait(p, 800);
  await p.click("#dt4StartPill"); await see("ダイエットを始めた日", "#dt4StartPick", ["2026年11月", "1日（日）"]);
  // shut while it still turns: the wheels there when opened again
  await p.evaluate(() => new Promise((done) => { document.querySelector("#dt4StartPick .wheel-col:last-child").scrollTop += 54 * 2; requestAnimationFrame(() => requestAnimationFrame(() => { document.getElementById("dt4StartPill").click(); done(); })); })); await wait(p, 500);
  await p.click("#dt4StartPill"); await see("ダイエットを始めた日, shut while it turned and opened again", "#dt4StartPick"); await p.click("#dt4StartPill");
  await p.click("#wtByPill"); await see("目標の期限", "#wtByPick", ["2027年3月", "31日（水）"]); await p.keyboard.press("Escape"); await wait(p, 600);
  await page(p, "diet", "workout");
  await p.click("#woDistPill"); await see("距離", "#woDistPick"); await p.click("#woMinPill"); await see("時間", "#woMinPick");
  await p.evaluate(() => new Promise((done) => { document.querySelector("#woMinPick .wheel-col:nth-of-type(n+2)").scrollTop += 54 * 3; requestAnimationFrame(() => requestAnimationFrame(() => { document.getElementById("woMinPill").click(); done(); })); })); await wait(p, 500);
  await p.click("#woMinPill"); await see("時間, shut while it turned and opened again", "#woMinPick");
  await p.click("#dt13QuickPill0"); await see("すきま運動の回数", "#dt13QuickWheel0");
  await page(p, "study"); await p.click("#stSubjectPill"); await see("科目", "#stSubjectPick", ["なし"]);
  await page(p, "calendar"); await p.click("#calMonthBtn"); await see("月を選ぶ", "#mpWheels", ["2026年12月"]);
  await turn(p, "mpYM-2027-02"); await p.click("#sheetDone"); await wait(p, 700);
  ok((await p.evaluate(() => document.getElementById("calMonthName").textContent)) === "2027年2月", n("月を選ぶ: 2027年2月, 完了"), await p.evaluate(() => document.getElementById("calMonthName").textContent));
  await p.click("#calAdd"); await wait(p, 800);
  await p.locator("#planForm .when-pill", { hasText: /^\d+:\d\d$/ }).first().click(); await see("予定の時刻", "#planForm");
  ok(!p.errs.length && !p.real, n("no errors, the real server not asked"), [p.errs, p.real]);
  await p.context().close();
}

(async () => {
  const b = await chromium.launch();
  const run = (f) => f.catch((e) => { fails++; console.log("FAIL stopped: " + e.message.split("\n")[0]); });
  await Promise.all([run(days(b)), run(rest(b, "393", {})), run(rest(b, "320 dark", { viewport: { width: 320, height: 640 }, colorScheme: "dark" }, true)), run(rest(b, "on its side", { viewport: { width: 852, height: 393 } }))]);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
