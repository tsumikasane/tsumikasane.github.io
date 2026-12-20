// 運動 (the user's call, 2026-12-10: 「ラン ○ / ○ km・筋トレ ○ / ○ セット・メニューをぜんぶできた日 ○ 日」の文言を削除して, the words
// only; the numbers as ○): 今週のメニュー has nothing under its days: no run's km and sets against the menu's, no
// メニューをぜんぶできた日; the card its head and its 7 rows, the last row at its bottom (no gap), that row's colour, today's
// or pressed, keeping to the card's round corners. Kept: each day's row (曜日, 日付, ラン ○ km・○種目, a day all done 「完了」 (its ✓ till
// 2026-12-20; できなかった / まだ taken out then, the user's call), days to come greyed), a day pressed shown. 320 wide and dark: no sideways scroll. No errors; the real
// notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const REST = { theme: "", km: 0, run: "", moves: [] }; // (as 運動のメニューを編集 keeps a day, saveWoMenu)
const DAY = { theme: "", km: 3, run: "", moves: [["脚", "スクワット", 2, "15回"], ["胸", "腕立て伏せ", 2, "10回"]] };
const MENU = { id: "woMenu", updatedAt: T("2026-12-01", "09:00"), notes: [], days: [REST, DAY, REST, DAY, REST, DAY, DAY] }; // (月・水・金・土)
let n = 0;
const RUN = (date, km) => ({ id: "w" + ++n, date, type: "ランニング", km, minutes: 20, createdAt: T(date, "07:00") + n });
const ST = (date, exercise, reps, sets) => ({ id: "w" + ++n, date, type: "筋トレ", exercise, reps, sets, createdAt: T(date, "08:00") + n });
// 月 12/7 all done, 水 12/9 the run alone; the week 日 12/6 〜 土 12/12
const DATA = { settings: [MENU], workouts: [RUN("2026-12-07", 3), ST("2026-12-07", "スクワット", 15, 2), ST("2026-12-07", "腕立て伏せ", 10, 2), RUN("2026-12-09", 3)] };
const GONE = ["メニューをぜんぶできた日", "筋トレ", "セット"];
// 今週のメニュー: what is in it, its rows, the last row against its bottom, the last row's corners
const look = (p) => p.evaluate(() => {
  const c = document.getElementById("woWeekCard");
  if (!c) return null;
  const r = c.getBoundingClientRect(), lis = [...c.querySelectorAll("#woWeekList > li")], last = lis[lis.length - 1], lb = last?.querySelector(".wo-week-row");
  return { kids: [...c.children].map((k) => k.id || k.className), text: c.innerText.replace(/\s+/g, " ").trim(), sum: !!document.querySelector("#woWeekSum, .wo-week-sum"),
    rows: lis.map((li) => li.innerText.replace(/\s+/g, " ").trim()), cur: lis.findIndex((li) => li.classList.contains("cur")), done: lis.map((li) => li.classList.contains("done")),
    gap: last ? Math.round(r.bottom - last.getBoundingClientRect().bottom) : null, corner: lb ? getComputedStyle(lb).borderBottomLeftRadius + " " + getComputedStyle(lb).borderBottomRightRadius : null,
    cardR: getComputedStyle(c).borderBottomLeftRadius, side: document.documentElement.scrollWidth - innerWidth };
});
const quiet = (g) => !!g && J(g.kids) === J(["card-head", "woWeekList"]) && !g.sum && !GONE.some((w) => g.text.includes(w)) && !/\d+ \/ \d+ km/.test(g.text);
async function device(b, day, o = {}) {
  const p = await phone(b, new Date(`${day}T10:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P);
  await p.reload(); await wait(p, 1200);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const all = [];

  // 1. 水 12/9: the card its head and its 7 rows alone, nothing under them, the last row at its bottom
  const p = await device(b, "2026-12-09"); all.push(p);
  let g = await look(p);
  ok(quiet(g), "1. 今週のメニュー: its head and its days alone (no ラン ○ / ○ km, no 筋トレ ○ / ○ セット, no メニューをぜんぶできた日)", g);
  ok(!!g && J(g.rows) === J(["日 12/6 メニューなし", "月 12/7 ラン 3 km・2種目 完了", "火 12/8 メニューなし", "水 12/9 ラン 3 km・2種目", "木 12/10 メニューなし", "金 12/11 ラン 3 km・2種目", "土 12/12 ラン 3 km・2種目"]),
    "1. its days as before (月 done: 「完了」 in words where its ✓ was, 2026-12-20; 水 partly done: nothing said, its 「1 / 3」 taken out 2026-12-17, the days to come)", g?.rows);
  ok(!!g && J(g.done) === J([false, true, false, false, false, false, false]) && g.cur === 3, "1. 月 marked done, 水 the day shown", g && { done: g.done, cur: g.cur });
  ok(!!g && g.gap === 0, "1. no gap: the last row at the card's bottom", g?.gap);

  // 2. a day pressed (月): shown, and still nothing under the days
  await p.locator("#woWeekList li:nth-child(2) .wo-week-row").click(); await wait(p, 700);
  g = await look(p);
  ok(!!g && g.cur === 1 && quiet(g) && g.gap === 0, "2. 月 pressed: the day shown, nothing under the days, no gap", g && { cur: g.cur, kids: g.kids, gap: g.gap });

  // 3. 土 12/12 (the week's last day, today): its row the last and marked, its colour keeping to the card's round corners
  const q = await device(b, "2026-12-12"); all.push(q);
  g = await look(q);
  ok(quiet(g) && g.cur === 6 && g.gap === 0, "3. 土: marked, the card's last row, nothing under it, no gap", g);
  ok(!!g && g.cardR !== "0px" && g.corner === `${g.cardR} ${g.cardR}`, "3. its colour round at the card's corners", g && { corner: g.corner, card: g.cardR });

  // 4. 320 wide and dark: the same, no sideways scroll
  const s = await device(b, "2026-12-09", { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(s);
  g = await look(s);
  ok(quiet(g) && g.rows.length === 7 && g.gap === 0 && g.side <= 0, "4. 320 wide and dark: its days, nothing under them, no gap, no sideways scroll", g);

  for (const x of all) ok(!x.errs.length && !x.real.length, "no errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})();
