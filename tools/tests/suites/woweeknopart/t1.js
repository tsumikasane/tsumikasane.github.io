// 運動's 今週のメニュー (the user's call, 2026-12-17, 保留中の修正案の115, tools/REMOVED.md): a day partly done, its 「○ / ○」
// (the menu's parts done of all), taken out, the words alone. Here the week 日 12/13〜土 12/19, today 木 12/17: 日 the run
// alone, 月 the run and スクワット, 木 the run alone: each row says nothing after its menu, nor reads it out; 火 all done still
// its ✓ (できた), 水 none done still できなかった, 金 メニューなし, 土 to come greyed. The rest of 木's menu done (as if recorded):
// its ✓. The records as they were. 393 light and 320 dark: no sideways scroll; no errors; the real notification server never
// asked. (All here made up)
// (2026-12-20, the user's call: 「できなかった」「まだ」 taken out, a day all done its 「完了」 in words where its ✓ was: 火 says 完了,
// 水 nothing; its own test is woweekdoneword)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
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
const WO = [RUN("2026-12-13"), RUN("2026-12-14"), ST("2026-12-14", "スクワット", 15),
  RUN("2026-12-15"), ST("2026-12-15", "スクワット", 15), ST("2026-12-15", "腕立て伏せ", 10), RUN(DAY0)];
const PART = /\d+ \/ \d+/; // (as 「1 / 3」 was said; a date, 12/13, not)
const ROWS = ["日 12/13 ラン 3 km・2種目", "月 12/14 ラン 3 km・2種目", "火 12/15 ラン 3 km・2種目 完了", "水 12/16 ラン 3 km・2種目",
  "木 12/17 ラン 3 km・2種目", "金 12/18 メニューなし", "土 12/19 ラン 3 km・2種目"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const errs = [], real = [];
async function device(b, data, o = {}) {
  const p = await phone(b, at("19:00", DAY0), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [], ...data }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1500);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
// 今週のメニュー: each row's words, its state (words, a ✓), what it reads out, done or to come; the card's words
const look = (p) => p.evaluate(() => {
  const lis = [...document.querySelectorAll("#woWeekList > li")];
  return { rows: lis.map((li) => li.innerText.replace(/\s+/g, " ").trim()),
    state: lis.map((li) => { const s = li.querySelector(".wo-week-state"); return s.querySelector(".wo-done") ? "✓" : s.textContent.trim(); }),
    aria: lis.map((li) => li.querySelector(".wo-week-row").getAttribute("aria-label")), done: lis.map((li) => li.classList.contains("done")),
    future: lis.map((li) => li.classList.contains("future")), card: document.getElementById("woWeekCard").innerText.replace(/\s+/g, " "),
    side: document.documentElement.scrollWidth - innerWidth };
});

async function run(b, tag, o) {
  const p = await device(b, { settings: [MENU], workouts: WO }, o);
  let g = await look(p);
  ok(J(g.rows) === J(ROWS) && !PART.test(g.card), `${tag}: the days partly done (日・月・木) say nothing after their menu: no 「○ / ○」`, g.rows);
  ok(J(g.state) === J(["", "", "完了", "", "", "", ""]), `${tag}: 火 完了 (2026-12-20), 水 nothing now, the rest nothing`, g.state);
  ok(g.aria.every((a) => !PART.test(a)) && g.aria[0] === "12月13日（日）：ラン 3 km・2種目。" && g.aria[4] === "12月17日（木）：ラン 3 km・2種目。"
    && g.aria[2].endsWith("。完了") && g.aria[3] === "12月16日（水）：ラン 3 km・2種目。" && g.aria[6].endsWith("。これから"), `${tag}: read out the same: nothing for a day partly done`, g.aria);
  ok(J(g.done) === J([false, false, true, false, false, false, false]) && J(g.future) === J([false, false, false, false, false, true, true]), `${tag}: 火 done, 金・土 to come`, g);
  ok(g.side <= 0, `${tag}: no sideways scroll`, g.side);
  ok(J(await ls(p, "workouts")) === J(WO), `${tag}: the records as they were`);
  // the rest of 木's menu done: its ✓
  await p.evaluate(({ P, add }) => { const k = P + "workouts", ws = JSON.parse(localStorage.getItem(k) || "[]"); localStorage.setItem(k, JSON.stringify([...ws, ...add])); },
    { P, add: [ST(DAY0, "スクワット", 15), ST(DAY0, "腕立て伏せ", 10)] });
  await p.reload(); await wait(p, 1500);
  g = await look(p);
  ok(g.state[4] === "完了" && g.done[4] && g.aria[4].endsWith("。完了") && g.rows[4] === "木 12/17 ラン 3 km・2種目 完了", `${tag}: 木 all done: 完了`, g);
  ok(J(g.state.slice(0, 2)) === J(["", ""]) && !PART.test(g.card), `${tag}: 日・月 still nothing`, g.state);
  await done(p);
}

(async () => {
  const b = await chromium.launch();
  await run(b, "393");
  await run(b, "320 dark", { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
