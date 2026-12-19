// 運動's page (the user's call, 2026-12-17, 保留中の修正案の128 in part, tools/REMOVED.md): the line under 種目 as a 筋トレ move
// is typed, 「推定1RM ○ kg・目安 5回 ○ kg・8回 ○ kg・10回 ○ kg」, taken out with what drew it. Here スクワット and ベンチプレス
// done before: 筋トレ, スクワット typed: no such line, nor its words, in the form; 「同じ部位（脚）のほかの種目」 just under 種目
// (where the line was) with its buttons, kept; one pressed puts its name in 種目, as before. 推定1RM's card (スクワット 53.5 kg)
// kept at first; taken out at the user's call, 2026-12-19: none now. A 筋トレ added: in, the records from before as they were. After a reload the same. 393 light and 320 dark: no
// sideways scroll; no errors; the real notification server never asked. (All here made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-17";
const T = (d, hm = "19:00") => Date.parse(`${d}T${hm}:00+09:00`);
const WO = [];
let n = 0;
for (const d of ["2026-11-04", "2026-11-13", "2026-12-03", "2026-12-10", "2026-12-14"]) {
  WO.push({ id: "l" + ++n, date: d, type: "筋トレ", exercise: "スクワット", kg: 40, reps: 10, sets: 3, minutes: 15, createdAt: T(d) });
  WO.push({ id: "l" + ++n, date: d, type: "筋トレ", exercise: "ベンチプレス", kg: 30, reps: 10, sets: 3, minutes: 15, createdAt: T(d) });
}
const GONE = /推定1RM [\d.]+ kg|目安 5回|8回 [\d.]+ kg|10回 [\d.]+ kg/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const errs = [], real = [];
async function device(b, o = {}) {
  const p = await phone(b, at("21:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [{ id: "kcalGoal", target: 2000, updatedAt: 1 }], workouts: WO }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1500);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
const type = (p, name) => p.evaluate((name) => { const t = document.getElementById("woType"); t.value = "筋トレ"; t.dispatchEvent(new Event("change", { bubbles: true }));
  const x = document.getElementById("woExercise"); x.value = name; for (const e of ["input", "change"]) x.dispatchEvent(new Event(e, { bubbles: true })); }, name);
// the form: its words, the line (by id or class), what comes just under 種目's row, the alt's words, 推定1RM's card
const look = (p) => p.evaluate(() => {
  const f = document.getElementById("workoutForm"), row = document.getElementById("woExercise").parentNode, alt = document.getElementById("dt12Alt"), rm = document.getElementById("dt5RmCard");
  const shown = (e) => !!e && !e.hidden && e.getClientRects().length > 0;
  let nx = row.nextElementSibling;
  while (nx && !shown(nx)) nx = nx.nextElementSibling;
  return { form: f.innerText.replace(/\s+/g, " "), line: !!document.querySelector("#dt5RmLine, .dt5-rm-line"), next: nx ? nx.id || nx.className : null,
    alt: shown(alt) ? alt.innerText.replace(/\s+/g, " ") : null, rm: shown(rm) ? rm.innerText.replace(/\s+/g, " ") : null, rmEl: !!document.querySelector("#dt5RmCard, .dt5-rm"), side: document.documentElement.scrollWidth - innerWidth };
});

async function check(p, tag) {
  await type(p, "スクワット"); await wait(p, 300);
  const s = await look(p);
  ok(!s.line && !GONE.test(s.form) && s.side <= 0, `${tag}: スクワット typed: no 推定1RM line under 種目, nor its words`, { line: s.line, m: (s.form.match(GONE) || [])[0], side: s.side });
  ok(s.next === "dt12Alt" && /同じ部位（脚）のほかの種目/.test(s.alt || "") && /レッグプレス/.test(s.alt || ""), `${tag}: 同じ部位（脚）のほかの種目 kept, just under 種目`, { next: s.next, alt: s.alt });
  // (推定1RM's card, kept here at first: taken out at the user's call, 2026-12-19, tools/REMOVED.md: none now)
  ok(s.rm === null && !s.rmEl, `${tag}: no 推定1RM card (taken out 2026-12-19)`, s.rm);
  return s;
}

async function run(b, tag, o) {
  const p = await device(b, o);
  await check(p, tag);
  // a button of 同じ部位 pressed: its name in 種目, still no line
  await p.click('#dt12Alt button[aria-label="レッグプレスにかえる"]'); await wait(p, 300);
  const s = await look(p);
  ok((await p.inputValue("#woExercise")) === "レッグプレス" && !s.line && !GONE.test(s.form), `${tag}: レッグプレス pressed: in 種目, no line`, s.form.slice(0, 120));
  // a 筋トレ added (スクワット 40 kg × 10 × 3): in; the records from before as they were
  await type(p, "スクワット"); await p.fill("#woWeight", "40"); await p.fill("#woReps", "10"); await p.fill("#woSets", "3");
  await p.evaluate(() => document.querySelector('#workoutForm button[type="submit"]').click()); await wait(p, 900);
  const ws = await ls(p, "workouts"), mine = ws.filter((w) => w.date === DAY);
  ok(mine.length === 1 && mine[0].exercise === "スクワット" && J(ws.filter((w) => w.date !== DAY)) === J(WO), `${tag}: a 筋トレ added, the records from before as they were`, mine);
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
