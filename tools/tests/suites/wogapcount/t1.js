// 運動 (the user's call, 2026-12-05, asked twice: 「すきま運動の回数の表示を削除して、代わりに回数を入力できる機能を実装して
// ほしい」): すきま運動's set figure gone (スクワット 20回 and so on, and the row pressed to put that in: tools/REMOVED.md), a
// 回数 put in by each move and 記録 instead; typed in at first, on a wheel since the same day (the user's call, 「すきま運動の
// 運動回数入力はドラムロール式に修正して」, asked twice; the wheel itself: wogapwheel). No figure shown, each its capsule
// of 回数, none picked, and 記録. What was put in before kept. A count picked and 記録 pressed: the day's 筋トレ, that many
// × 1 セット (said till 2026-12-17: 「○○ ○回を記録しました」 taken out since), the count kept in the capsule (the day's line under the moves, counting them: taken out at the user's
// call, 2026-12-08, none). None picked: nothing
// put in, said, its wheel opened (in a test program's browser, no shake: 動き off); the wheel holds whole numbers from 1 to
// 100 only (none of 0, past it, 2.5 or under 0 to pick), 100 put in. A count picked stays while another move is put in.
// No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
// a count picked on a move's wheel (すきま運動's 回数, on a wheel since the user's call, 2026-12-05: 「すきま運動の運動回数入力は
// ドラムロール式に修正して」; typed in till then): its capsule pressed (unless its wheel is open), the wheel turned by the
// keys from its first row (Home, then 5 rows at a time, then one)
const pickQuick = async (p, name, n) => {
  const pill = `#dt13Quick .dt13-quick-pill[aria-label^="${name}の回数、"]`;
  if ((await p.getAttribute(pill, "aria-expanded")) !== "true") await p.click(pill);
  await p.focus(`#${await p.getAttribute(pill, "aria-controls")} .wheel-col`); await p.keyboard.press("Home");
  for (let k = 0; k < Math.floor((n - 1) / 5); k++) await p.keyboard.press("PageDown");
  for (let k = 0; k < (n - 1) % 5; k++) await p.keyboard.press("ArrowDown");
};
const DAY = "2026-12-05";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const MOVES = ["スクワット", "腕立て伏せ", "クランチ", "ランジ", "バックエクステンション", "レッグレイズ", "カーフレイズ", "ヒップリフト"];
// put in before, by the row pressed (20回 × 1): kept, and counted
const OLD = { id: "q0", date: DAY, type: "筋トレ", exercise: "スクワット", reps: 20, sets: 1, createdAt: T(DAY, 7) };
const DATA = { workouts: [OLD], weights: [{ id: "2026-12-01", date: "2026-12-01", kg: 60, createdAt: T("2026-12-01", 7) }] };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const line = (p) => p.evaluate(() => document.querySelector("#dt13Quick > p")?.textContent ?? null); // (none since 2026-12-08)
const press = (name) => `#dt13Quick button[aria-label="${name}を記録する"]`;
// a move's capsule (its words, whether its wheel is open), its wheel's rows, and its 記録 (moving or not)
const state = (p, name) => p.evaluate(({ name, b }) => {
  const c = document.querySelector(`#dt13Quick .dt13-quick-pill[aria-label^="${name}の回数、"]`), w = c && document.getElementById(c.getAttribute("aria-controls")), y = document.querySelector(b);
  return { text: c?.textContent ?? null, label: c?.getAttribute("aria-label") ?? null, open: !!(w && !w.hidden), rows: w ? [...w.querySelectorAll('[role="option"]')].map((o) => o.textContent) : [], moving: y ? y.getAnimations().length : -1 };
}, { name, b: press(name) });
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 900);
  await p.evaluate(() => document.getElementById("dt13Quick")?.scrollIntoView({ block: "start" })); await wait(p, 300);

  // 1. no figure shown; each its capsule of 回数, none picked, and 記録; what was put in before kept; no day's line
  const rows = await p.evaluate(() => [...document.querySelectorAll("#dt13Quick .dt13-quick-list li")].map((li) => ({
    name: [...(li.querySelector(".dt13-quick-name")?.childNodes || [])].filter((n) => !n.classList?.contains("dt13-quick-way")).map((n) => n.textContent).join(""), pill: li.querySelector(".dt13-quick-pill")?.textContent, plabel: li.querySelector(".dt13-quick-pill")?.getAttribute("aria-label"), fields: li.querySelectorAll("input").length,
    button: li.querySelector(".dt13-quick-pick")?.textContent, label: li.querySelector(".dt13-quick-pick")?.getAttribute("aria-label"), text: li.innerText.replace(/\s+/g, " ").trim() })));
  ok(J(rows.map((r) => r.name)) === J(MOVES), "1. the 8 moves, in order", rows.map((r) => r.name));
  ok(rows.every((r) => !/[0-9０-９]/.test(r.text)), "1. no figure shown by any (スクワット 20回 and so on gone)", rows.map((r) => r.text));
  ok(rows.every((r, i) => r.pill === "回数" && r.plabel === MOVES[i] + "の回数、なし" && !r.fields && r.button === "記録" && r.label === MOVES[i] + "を記録する"), "1. each its capsule of 回数, none picked, and 記録 (no field to type in)", rows);
  ok((await line(p)) === null && J(await ls(p, "workouts")) === J([OLD]), "1. what was put in before: kept; no day's line under the moves (taken out 2026-12-08)", [await line(p), await ls(p, "workouts")]);

  // 2. 12 picked, 記録: the day's 筋トレ, 12 × 1 セット; said; no day's line; 12回 kept in the capsule
  await pickQuick(p, "スクワット", 12); await p.click(press("スクワット")); await wait(p, 600);
  let ws = await ls(p, "workouts");
  const w = ws.find((x) => x.id !== "q0");
  ok(ws.length === 2 && w && w.date === DAY && w.type === "筋トレ" && w.exercise === "スクワット" && w.reps === 12 && w.sets === 1 && !("per" in w), "2. 12 picked: the day's 筋トレ, スクワット 12 回 × 1 セット", ws);
  ok(J(ws.find((x) => x.id === "q0")) === J(OLD), "2. what was put in before: kept as it was", ws.find((x) => x.id === "q0"));
  let s = await state(p, "スクワット");
  ok(s.text === "12回" && s.label === "スクワットの回数、12回" && !s.open, "2. 12回 kept in the capsule, the wheel put away", s);
  ok(!/を記録しました/.test((await p.textContent("#status")) || ""), "2. not said (「スクワット 12回を記録しました」 taken out at the user's call, 2026-12-17)", await p.textContent("#status"));
  ok((await line(p)) === null, "2. no day's line", await line(p));

  // 3. another (腕立て伏せ 8): in; no day's line
  await pickQuick(p, "腕立て伏せ", 8); await p.click(press("腕立て伏せ")); await wait(p, 600);
  ws = await ls(p, "workouts");
  ok(ws.length === 3 && ws.some((x) => x.exercise === "腕立て伏せ" && x.reps === 8 && x.sets === 1 && x.type === "筋トレ" && x.date === DAY), "3. 腕立て伏せ 8 回 × 1 セット in", ws);
  ok((await line(p)) === null, "3. no day's line", await line(p));

  // 4. none picked (クランチ): nothing put in, said, its wheel opened; no shake (動き off here). Its rows: 1 to 100, whole
  // numbers (no 0, nothing past 100, no 2.5, nothing under 0); 100 put in
  await p.click(press("クランチ")); await wait(p, 500);
  s = await state(p, "クランチ");
  ok((await ls(p, "workouts")).length === 3 && s.open && s.moving === 0, "4. none picked: nothing put in, its wheel opened, no shake", s);
  ok(((await p.textContent("#status")) || "").trim() === "回数を選んでください。", "4. said: 回数を選んでください。", await p.textContent("#status"));
  ok(J(s.rows) === J(Array.from({ length: 100 }, (_, i) => String(i + 1))), "4. the wheel: 1 to 100, whole numbers only", [s.rows.length, s.rows[0], s.rows.at(-1)]);
  ok((await line(p)) === null, "4. no day's line", await line(p));
  await p.focus(`#${await p.getAttribute('#dt13Quick .dt13-quick-pill[aria-label^="クランチの回数、"]', "aria-controls")} .wheel-col`); await p.keyboard.press("End");
  await p.click(press("クランチ")); await wait(p, 600);
  ok((await ls(p, "workouts")).some((x) => x.exercise === "クランチ" && x.reps === 100 && x.sets === 1), "4. 100, the last: put in");

  // 5. a count picked (ランジ 15) stays while another move is put in (カーフレイズ 30)
  await pickQuick(p, "ランジ", 15);
  await pickQuick(p, "カーフレイズ", 30); await p.click(press("カーフレイズ")); await wait(p, 600);
  ws = await ls(p, "workouts");
  ok(ws.some((x) => x.exercise === "カーフレイズ" && x.reps === 30) && !ws.some((x) => x.exercise === "ランジ"), "5. カーフレイズ in, ランジ not yet", ws.map((x) => [x.exercise, x.reps]));
  ok((await state(p, "ランジ")).text === "15回", "5. ランジ's 15 still picked", await state(p, "ランジ"));
  await p.click(press("ランジ")); await wait(p, 600);
  ok((await ls(p, "workouts")).some((x) => x.exercise === "ランジ" && x.reps === 15 && x.sets === 1), "5. then put in: ランジ 15");
  ok((await line(p)) === null, "5. no day's line, the 5 moves in", await line(p));

  // 6. no errors; the real notification server never asked
  ok(!p.errs.length && !p.real.length, "6. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
