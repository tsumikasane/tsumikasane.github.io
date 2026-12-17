// 運動's page (the user's call, 2026-12-17, 保留中の修正案の129 in part, tools/REMOVED.md): 「同じコースのラン」 (the runs of the
// year with the same メモ, the course's name, and about the same km, twice and more: ベスト・前回・ベストより, and このコースで記録)
// taken out, card and all. Here 3 runs of 5 km with the メモ 例の場所A (it would have been in it): no card, nor its words, on
// 運動. Kept: the menu's ＋1 (pressed: a set of the move recorded, as before), the runs with their メモ, 1年のラン's card.
// After a reload the same. 393 light and 320 dark: no sideways scroll; no errors; the real notification server never asked.
// (All here made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-17";
const T = (d, hm = "07:00") => Date.parse(`${d}T${hm}:00+09:00`);
const WO = [
  { id: "r1", date: "2026-11-20", type: "ランニング", km: 5, minutes: 31.5, note: "例の場所A", createdAt: T("2026-11-20") },
  { id: "r2", date: "2026-12-12", type: "ランニング", km: 5, minutes: 30.75, note: "例の場所A", createdAt: T("2026-12-12") },
  { id: "r3", date: "2026-12-15", type: "ランニング", km: 5, minutes: 31, note: "例の場所A", createdAt: T("2026-12-15") },
  { id: "r4", date: "2026-12-05", type: "ランニング", km: 3, minutes: 20, createdAt: T("2026-12-05") },
];
const MENU = { id: "woMenu", days: Array.from({ length: 7 }, () => ({ km: 0, moves: [["脚", "スクワット", 3, "10回"]] })), notes: [], updatedAt: Date.parse("2026-12-01T12:00:00+09:00") }; // (after the menu was remade, 2026-11-09: its moves as set)
const GONE = /同じコースのラン|このコースで記録|メモが同じランを|ベストより \+|前回がベストです/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const errs = [], real = [];
async function device(b, o = {}) {
  const p = await phone(b, at("21:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [{ id: "kcalGoal", target: 2000, updatedAt: 1 }, MENU], workouts: WO }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1500);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
const look = (p) => p.evaluate(() => {
  const part = document.getElementById("part-workout"), menu = document.getElementById("woMenu");
  const shown = (e) => !!e && !e.hidden && e.getClientRects().length > 0;
  return { shown: shown(part), text: part ? part.innerText.replace(/\s+/g, " ") : "", card: !!document.querySelector("#dt18Course, #part-workout .dt18-course, #part-workout .dt18-c"),
    plus: menu ? menu.querySelectorAll(".wo-plus1").length : 0, run: shown(document.getElementById("runMonthCard")), side: document.documentElement.scrollWidth - innerWidth };
});
async function check(p, tag) {
  const s = await look(p);
  ok(s.shown && !s.card && !GONE.test(s.text) && s.text.length > 0 && s.side <= 0, `${tag}: no 同じコースのラン on 運動, nor its words`, { card: s.card, m: (s.text.match(GONE) || [])[0], side: s.side });
  ok(s.plus === 1 && s.run, `${tag}: the menu's ＋1 and the month's ラン kept`, { plus: s.plus, run: s.run });
  const ws = await ls(p, "workouts");
  ok(WO.every((w) => J(ws.find((x) => x.id === w.id)) === J(w)), `${tag}: the runs as they were (their メモ too)`);
  return s;
}
async function run(b, tag, o) {
  const p = await device(b, o);
  await check(p, tag);
  // ＋1 pressed: a set of スクワット recorded, as before
  await p.evaluate(() => document.getElementById("woMenu")?.scrollIntoView({ block: "center" })); await wait(p, 200);
  await p.click('#woMenu .wo-plus1[aria-label^="スクワットを1セット記録する"]'); await wait(p, 900);
  const mine = (await ls(p, "workouts")).filter((w) => w.date === DAY);
  ok(mine.length === 1 && mine[0].exercise === "スクワット", `${tag}: ＋1 pressed: a set of スクワット recorded`, mine);
  await check(p, `${tag} (after ＋1)`);
  await p.reload(); await wait(p, 1500);
  await check(p, `${tag} (reload)`);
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
