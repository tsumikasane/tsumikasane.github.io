// 運動's 今週のメニュー (the user's call, 2026-12-20: 「「できなかった…まだ」を表示する機能を削除し、代わりに全て完了したら「完了」と表示
// されるようにして」, IMG_1478): at a row's right, a day gone by with none of its menu done said 「できなかった」, today 「まだ」, a
// day all done a ✓. Taken out: those two words; a day whose menu is all done says 「完了」, in words. Here the week
// 日 12/13〜土 12/19, today 木 12/17: 日 the run alone (partly), 月 and 水 none, 火 all, 木 none yet, 金 メニューなし, 土 to come:
// 火 alone says 完了, the others nothing, nor read out. 木's menu done (as if recorded): 完了. A row pressed shows its day.
// The week from 月 (the calendar's setting): the same. The records as they were. 393 light and 320 dark: no sideways
// scroll; no errors; the real notification server never asked. (All here made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const shot = (p, name) => process.env.SHOTS ? p.locator("#woWeekCard").screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY0 = "2026-12-17";
const T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const REST = { theme: "", km: 0, run: "", moves: [] };
const DAY = { theme: "", km: 3, run: "", moves: [["脚", "スクワット", 2, "15回"], ["胸", "腕立て伏せ", 2, "10回"]] };
const MENU = { id: "woMenu", updatedAt: T("2026-12-01"), notes: [], days: [DAY, DAY, DAY, DAY, DAY, REST, DAY] }; // (金 a rest)
let n = 0;
const RUN = (date) => ({ id: "w" + ++n, date, type: "ランニング", km: 3, minutes: 20, createdAt: T(date, "07:00") + n });
const ST = (date, exercise, reps) => ({ id: "w" + ++n, date, type: "筋トレ", exercise, reps, sets: 2, createdAt: T(date, "08:00") + n });
const WO = [RUN("2026-12-13"), RUN("2026-12-15"), ST("2026-12-15", "スクワット", 15), ST("2026-12-15", "腕立て伏せ", 10)];
const GONE = /できなかった|まだ/;
const ROWS = ["日 12/13 ラン 3 km・2種目", "月 12/14 ラン 3 km・2種目", "火 12/15 ラン 3 km・2種目 完了", "水 12/16 ラン 3 km・2種目",
  "木 12/17 ラン 3 km・2種目", "金 12/18 メニューなし", "土 12/19 ラン 3 km・2種目"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const errs = [], real = [];
async function device(b, data, o = {}) {
  const p = await phone(b, at("19:00", DAY0), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [], ...data }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1500);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
// 今週のメニュー: each row's words, what is at its right (words, a ✓), what it reads out, done, to come or shown; the card's words
const look = (p) => p.evaluate(() => {
  const lis = [...document.querySelectorAll("#woWeekList > li")], col = (e) => e ? getComputedStyle(e).color : "";
  const word = document.querySelector("#woWeekList .wo-week-done"), day = document.querySelector("#woWeekList .wo-week-day .dn");
  return { rows: lis.map((li) => li.innerText.replace(/\s+/g, " ").trim()),
    state: lis.map((li) => { const s = li.querySelector(".wo-week-state"); return s.querySelector(".wo-done, svg") ? "✓" : s.textContent.trim(); }),
    aria: lis.map((li) => li.querySelector(".wo-week-row").getAttribute("aria-label")), done: lis.map((li) => li.classList.contains("done")),
    future: lis.map((li) => li.classList.contains("future")), cur: lis.map((li) => li.classList.contains("cur")),
    off: lis.map((li) => li.querySelector(".wo-week-row").disabled),
    card: document.getElementById("woWeekCard").innerText.replace(/\s+/g, " "), wordCol: col(word), dayCol: col(day),
    wordIn: !!word && word.getBoundingClientRect().right <= innerWidth && word.getBoundingClientRect().width > 20,
    side: document.documentElement.scrollWidth - innerWidth };
});

async function run(b, tag, o) {
  const p = await device(b, { settings: [MENU], workouts: WO }, o);
  let g = await look(p);
  ok(J(g.rows) === J(ROWS), `${tag}: 火 (all done) 「完了」; the others nothing after their menu`, g.rows);
  ok(!GONE.test(g.card) && !g.aria.some((a) => GONE.test(a)), `${tag}: no 「できなかった」, no 「まだ」, on the card nor read out`, { card: g.card, aria: g.aria });
  ok(J(g.state) === J(["", "", "完了", "", "", "", ""]), `${tag}: at the rows' right: 完了 for 火 in words (no ✓), nothing else`, g.state);
  ok(g.aria[2] === "12月15日（火）：ラン 3 km・2種目。完了" && g.aria[1] === "12月14日（月）：ラン 3 km・2種目。" && g.aria[4] === "12月17日（木）：ラン 3 km・2種目。"
    && g.aria[5].startsWith("12月18日（金）：メニューなし") && g.aria[6].endsWith("。これから"), `${tag}: read out: 完了 for 火, nothing for 月・木, これから for 土`, g.aria);
  ok(J(g.done) === J([false, false, true, false, false, false, false]) && J(g.future) === J([false, false, false, false, false, true, true])
    && J(g.off) === J(g.future) && g.cur[4], `${tag}: 火 done, 金・土 to come (not pressed), today marked`, g);
  ok(g.wordIn && g.wordCol && g.wordCol !== g.dayCol, `${tag}: 「完了」 in sight, in 運動's colour (not the grey of the dates)`, { w: g.wordCol, d: g.dayCol });
  ok(g.side <= 0, `${tag}: no sideways scroll`, g.side);
  await shot(p, `woweekdoneword-${tag.replace(/\s+/g, "-")}`);
  // a row pressed shows its day, as before
  await p.locator("#woWeekList li:nth-child(3) .wo-week-row").click(); await wait(p, 700);
  g = await look(p);
  ok(g.cur[2] && !g.cur[4] && J(g.rows) === J(ROWS), `${tag}: 火 pressed: its day shown, the rows the same`, g.cur);
  await p.locator("#woWeekList li:nth-child(5) .wo-week-row").click(); await wait(p, 700);
  ok(J(await ls(p, "workouts")) === J(WO), `${tag}: the records as they were`);
  // 木's menu done (as if recorded): 完了
  await p.evaluate(({ P, add }) => { const k = P + "workouts", ws = JSON.parse(localStorage.getItem(k) || "[]"); localStorage.setItem(k, JSON.stringify([...ws, ...add])); },
    { P, add: [RUN(DAY0), ST(DAY0, "スクワット", 15), ST(DAY0, "腕立て伏せ", 10)] });
  await p.reload(); await wait(p, 1500);
  g = await look(p);
  ok(g.state[4] === "完了" && g.done[4] && g.aria[4].endsWith("。完了") && g.rows[4] === "木 12/17 ラン 3 km・2種目 完了", `${tag}: 木 all done: 完了`, g);
  ok(J(g.state) === J(["", "", "完了", "", "完了", "", ""]) && !GONE.test(g.card), `${tag}: 日・月・水 still nothing`, g.state);
  await done(p);
}

(async () => {
  const b = await chromium.launch();
  await run(b, "393");
  await run(b, "320 dark", { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  // the week from 月 (the calendar's setting): 月 12/14〜日 12/20, 日 12/20 to come
  const p = await device(b, { settings: [MENU, { id: "calendar", weekStart: 1, updatedAt: T("2026-12-01") }], workouts: WO });
  const g = await look(p);
  ok(g.rows.length === 7 && g.rows[0] === "月 12/14 ラン 3 km・2種目" && g.rows[1] === "火 12/15 ラン 3 km・2種目 完了" && g.rows[3] === "木 12/17 ラン 3 km・2種目"
    && !GONE.test(g.card) && J(g.state) === J(["", "完了", "", "", "", "", ""]), "the week from 月: the same", g.rows);
  await done(p);
  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
