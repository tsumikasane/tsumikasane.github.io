// 運動's form, 筋トレ (the user's call, 2026-12-17, 保留中の修正案の120, tools/REMOVED.md): under 「同じ部位（○）のほかの種目」,
// each move done before its last 重さ × 回数, 前回 ○kg×○ (前回 ○回, 前回あり), taken out, and from what each reads out too.
// Here スクワット typed, with レッグプレス 60 kg × 10 (12/14), ブルガリアンスクワット 12 回 (12/10) and レッグカール, no figures
// (12/07), done before: the 8 others of 脚, those done before first (the latest first), then the menu's and the list's; each
// just its name, nothing under it, read out 「○○にかえる」. One pressed (レッグプレス): put in its place, the list made again for
// it, as bare. A 筋トレ recorded (レッグプレス 62.5 × 10 × 3): スクワット typed again, レッグプレス still first, still bare. Kept:
// the records as they were; after a reload the same. 393 light and 320 dark: no sideways scroll; no errors; the real
// notification server never asked. (All here made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-17";
const T = (d, hm = "19:00") => Date.parse(`${d}T${hm}:00+09:00`);
const WO = [
  { id: "a1", date: "2026-12-14", type: "筋トレ", exercise: "レッグプレス", kg: 60, reps: 10, sets: 3, createdAt: T("2026-12-14") },
  { id: "a2", date: "2026-12-10", type: "筋トレ", exercise: "ブルガリアンスクワット", reps: 12, sets: 3, createdAt: T("2026-12-10") },
  { id: "a3", date: "2026-12-07", type: "筋トレ", exercise: "レッグカール", createdAt: T("2026-12-07") },
  { id: "a4", date: "2026-12-12", type: "ランニング", km: 4, minutes: 25, createdAt: T("2026-12-12", "07:00") },
];
const GONE = /前回/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const errs = [], real = [];
async function device(b, o = {}) {
  const p = await phone(b, at("21:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [], workouts: WO }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1500);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
// 「同じ部位（○）のほかの種目」: its head, each chip (its words, what it reads out, anything under its name), the whole box's
// words, how far the page sticks out
const look = (p) => p.evaluate(() => {
  const box = document.getElementById("dt12Alt");
  return { shown: !!box && !box.hidden, head: box?.querySelector(":scope > .sub")?.textContent.trim() ?? null,
    chips: [...(box?.querySelectorAll(".dt12-alt-btn") || [])].map((c) => ({ text: c.textContent.trim(), label: c.getAttribute("aria-label"), kids: c.children.length, small: c.querySelectorAll("small").length })),
    text: box?.innerText.replace(/\s+/g, " ").trim() ?? "", side: document.documentElement.scrollWidth - innerWidth };
});
const type = async (p, name) => {
  await p.selectOption("#woType", "筋トレ"); await wait(p, 150);
  await p.fill("#woExercise", name); await p.dispatchEvent("#woExercise", "input"); await p.dispatchEvent("#woExercise", "change"); await wait(p, 400);
  return look(p);
};
// each chip just its name: nothing under it, read out 「○○にかえる」, no 前回 anywhere in the box
const bare = (s) => s.shown && s.chips.length > 0 && s.chips.every((c) => c.kids === 1 && !c.small && c.label === `${c.text}にかえる` && !GONE.test(c.text) && !GONE.test(c.label)) && !GONE.test(s.text) && s.side <= 0;
const names = (s) => s.chips.map((c) => c.text);
const FIRST = ["レッグプレス", "ブルガリアンスクワット", "レッグカール"];

async function check(p, tag) {
  const s = await type(p, "スクワット");
  ok(s.head === "同じ部位（脚）のほかの種目" && s.chips.length === 8 && J(names(s).slice(0, 3)) === J(FIRST) && !names(s).includes("スクワット"), `${tag}: スクワット: the 8 others of 脚, those done before first (the latest first)`, names(s));
  ok(bare(s), `${tag}: each just its name, nothing under it (no 「前回 60kg×10」「前回 12回」「前回あり」), read out 「○○にかえる」`, s.chips);
  return s;
}

async function run(b, tag, o) {
  const p = await device(b, o);
  await check(p, tag);

  // one pressed (レッグプレス): put in its place; the list made again for it, as bare
  await p.click('#dt12Alt button[aria-label="レッグプレスにかえる"]'); await wait(p, 400);
  let s = await look(p);
  ok((await p.inputValue("#woExercise")) === "レッグプレス", `${tag}: レッグプレス pressed: put in its place`, await p.inputValue("#woExercise"));
  ok(!names(s).includes("レッグプレス") && J(names(s).slice(0, 2)) === J(["ブルガリアンスクワット", "レッグカール"]) && bare(s), `${tag}: the list made again for it, as bare`, s.chips);

  // a 筋トレ recorded (レッグプレス 62.5 × 10 × 3): in; スクワット typed again: レッグプレス still first, still bare
  await p.fill("#woWeight", "62.5"); await p.fill("#woReps", "10"); await p.fill("#woSets", "3");
  await p.evaluate(() => document.getElementById("workoutForm").requestSubmit()); await wait(p, 600);
  const ws = await ls(p, "workouts"), rec = ws.filter((w) => w.date === DAY && w.exercise === "レッグプレス");
  ok(rec.length === 1 && rec[0].kg === 62.5 && rec[0].reps === 10 && rec[0].sets === 3 && J(ws.filter((w) => w.date !== DAY)) === J(WO), `${tag}: a 筋トレ recorded as before, the records from before as they were`, { rec, n: ws.length });
  s = await check(p, `${tag} (after recording)`);

  // after a reload: the same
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
