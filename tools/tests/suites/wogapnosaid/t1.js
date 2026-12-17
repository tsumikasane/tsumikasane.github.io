// 運動's すきま運動 (the user's call, 2026-12-17, 保留中の修正案の119, tools/REMOVED.md): 「○○ ○回を記録しました」, said at the
// foot as a move was put in, taken out. Here スクワット 10 picked and 記録: in (the day's 筋トレ, 10 回 × 1 セット), nothing said
// at the foot all the while (watched from before 記録 to well after); again, a second in, still nothing; 腕立て伏せ 8 the same.
// Kept: none picked (クランチ), nothing put in and 「回数を選んでください。」 said, its wheel opened; the counts kept in the
// capsules; the records from before as they were; after a reload, the ones put in there. 393 light and 320 dark: no sideways
// scroll; no errors; the real notification server never asked. (All here made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-17", BEFORE = "2026-12-16";
const T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const OLD = [
  { id: "q1", date: BEFORE, type: "筋トレ", exercise: "スクワット", reps: 15, sets: 1, createdAt: T(BEFORE, "12:00") },
  { id: "q2", date: BEFORE, type: "ランニング", km: 3, minutes: 20, createdAt: T(BEFORE, "07:00") },
];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const press = (name) => `#dt13Quick button[aria-label="${name}を記録する"]`;
const pill = (name) => `#dt13Quick .dt13-quick-pill[aria-label^="${name}の回数、"]`;
// a count picked on a move's wheel: its capsule pressed (unless its wheel is open), the wheel turned by the keys from its
// first row
const pickQuick = async (p, name, n) => {
  if ((await p.getAttribute(pill(name), "aria-expanded")) !== "true") await p.click(pill(name));
  await p.focus(`#${await p.getAttribute(pill(name), "aria-controls")} .wheel-col`); await p.keyboard.press("Home");
  for (let k = 0; k < Math.floor((n - 1) / 5); k++) await p.keyboard.press("PageDown");
  for (let k = 0; k < (n - 1) % 5; k++) await p.keyboard.press("ArrowDown");
};
// everything said at the foot from now on (its words each time it changes or shows)
const watch = (p) => p.evaluate(() => {
  window.__said = [];
  window.__mo?.disconnect();
  const els = ["status", "sheetStatus"].map((id) => document.getElementById(id)).filter(Boolean);
  const f = () => { for (const s of els) if (s.classList.contains("show")) window.__said.push(s.textContent.trim()); };
  window.__mo = new MutationObserver(f);
  for (const s of els) window.__mo.observe(s, { childList: true, subtree: true, characterData: true, attributes: true });
});
const said = (p) => p.evaluate(() => [...new Set(window.__said)]);
const shownNow = (p) => p.evaluate(() => !!document.querySelector("#status.show, #sheetStatus.show"));
const mine = (ws) => ws.filter((w) => !OLD.some((o) => o.id === w.id));
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const errs = [], real = [];
async function device(b, o = {}) {
  const p = await phone(b, at("19:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [], workouts: OLD }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1500);
  await p.evaluate(() => document.getElementById("dt13Quick")?.scrollIntoView({ block: "start" })); await wait(p, 300);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
const put = (ws, name, n) => ws.filter((w) => w.date === DAY && w.type === "筋トレ" && w.exercise === name && w.reps === n && w.sets === 1).length;

async function run(b, tag, o) {
  const p = await device(b, o);

  // 1. スクワット 10 picked, 記録: in; nothing said at the foot (watched from before 記録 till 2.5 s after); 10回 kept
  await pickQuick(p, "スクワット", 10); await watch(p);
  await p.click(press("スクワット")); await wait(p, 2500);
  let ws = await ls(p, "workouts");
  ok(mine(ws).length === 1 && put(ws, "スクワット", 10) === 1, `${tag} 1. スクワット 10 picked: the day's 筋トレ, 10 回 × 1 セット`, mine(ws));
  ok(!(await said(p)).length && !(await shownNow(p)), `${tag} 1. nothing said at the foot (no 「スクワット 10回を記録しました」)`, await said(p));
  ok((await p.textContent(pill("スクワット"))) === "10回", `${tag} 1. 10回 kept in its capsule`, await p.textContent(pill("スクワット")));

  // 2. 記録 again: a second in; still nothing said
  await watch(p);
  await p.click(press("スクワット")); await wait(p, 2500);
  ws = await ls(p, "workouts");
  ok(mine(ws).length === 2 && put(ws, "スクワット", 10) === 2, `${tag} 2. again: a second in`, mine(ws));
  ok(!(await said(p)).length && !(await shownNow(p)), `${tag} 2. still nothing said`, await said(p));

  // 3. 腕立て伏せ 8: in; nothing said
  await pickQuick(p, "腕立て伏せ", 8); await watch(p);
  await p.click(press("腕立て伏せ")); await wait(p, 2500);
  ws = await ls(p, "workouts");
  ok(mine(ws).length === 3 && put(ws, "腕立て伏せ", 8) === 1, `${tag} 3. 腕立て伏せ 8: in`, mine(ws));
  ok(!(await said(p)).length && !(await shownNow(p)), `${tag} 3. nothing said (no 「腕立て伏せ 8回を記録しました」)`, await said(p));

  // 4. none picked (クランチ): nothing put in, 「回数を選んでください。」 still said, its wheel opened
  await watch(p);
  await p.click(press("クランチ")); await wait(p, 600);
  ws = await ls(p, "workouts");
  ok(mine(ws).length === 3 && J(await said(p)) === J(["回数を選んでください。"]), `${tag} 4. none picked: nothing put in, 「回数を選んでください。」 still said`, { said: await said(p), n: mine(ws).length });
  ok((await p.getAttribute(pill("クランチ"), "aria-expanded")) === "true", `${tag} 4. its wheel opened`);

  // 5. the records from before as they were; no sideways scroll
  ok(J(ws.filter((w) => OLD.some((o) => o.id === w.id))) === J(OLD) && (await side(p)) <= 0, `${tag} 5. the records from before as they were; no sideways scroll`, { side: await side(p) });

  // 6. after a reload: the 3 put in there, nothing said
  await p.reload(); await wait(p, 1500); await watch(p); await wait(p, 800);
  ws = await ls(p, "workouts");
  ok(mine(ws).length === 3 && put(ws, "スクワット", 10) === 2 && put(ws, "腕立て伏せ", 8) === 1 && !(await said(p)).length, `${tag} 6. after a reload: the 3 there; nothing said`, { mine: mine(ws), said: await said(p) });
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
