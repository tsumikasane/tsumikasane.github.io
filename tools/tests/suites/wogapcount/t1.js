// 運動 (the user's call, 2026-12-05, asked twice: 「すきま運動の回数の表示を削除して、代わりに回数を入力できる機能を実装して
// ほしい」): すきま運動's set figure gone (スクワット 20回 and so on, and the row pressed to put that in: tools/REMOVED.md), a
// 回数 typed in by each move and 記録 instead. No figure shown, each its field, empty, 回 and 記録. What was put in before
// still counted in the day's line. A count typed in and 記録 pressed: the day's 筋トレ, that many × 1 セット, the field
// emptied, said so, added to the day's line; Enter puts it in too. None, 0, more than 999, 2.5 or under 0: nothing put in,
// the field back in hand (in a test program's browser, no shake: 動き off). A count being typed in stays while another
// move is put in. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const DAY = "2026-12-05";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const MOVES = ["スクワット", "腕立て伏せ", "クランチ", "ランジ", "バックエクステンション", "レッグレイズ", "カーフレイズ", "ヒップリフト"];
// put in before, by the row pressed (20回 × 1): kept, and counted
const OLD = { id: "q0", date: DAY, type: "筋トレ", exercise: "スクワット", reps: 20, sets: 1, createdAt: T(DAY, 7) };
const DATA = { workouts: [OLD], weights: [{ id: "2026-12-01", date: "2026-12-01", kg: 60, createdAt: T("2026-12-01", 7) }] };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const line = (p) => p.evaluate(() => document.querySelector("#dt13Quick > p.sub")?.textContent ?? null);
const field = (name) => `#dt13Quick input[aria-label="${name}の回数"]`;
const press = (name) => `#dt13Quick button[aria-label="${name}を記録する"]`;
// the field: its value, whether it is the one in hand; the button: moving or not
const state = (p, name) => p.evaluate(({ f, b }) => { const x = document.querySelector(f), y = document.querySelector(b); return { value: x?.value ?? null, focus: document.activeElement === x, moving: y ? y.getAnimations().length : -1 }; }, { f: field(name), b: press(name) });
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

  // 1. no figure shown; each its field, empty, 回 and 記録; what was put in before counted in the day's line
  const rows = await p.evaluate(() => [...document.querySelectorAll("#dt13Quick .dt13-quick-list li")].map((li) => ({
    name: li.querySelector(".dt13-quick-name")?.textContent, field: li.querySelector("input")?.getAttribute("aria-label"), type: li.querySelector("input")?.type, value: li.querySelector("input")?.value,
    unit: li.querySelector(".unit")?.textContent, button: li.querySelector("button")?.textContent, label: li.querySelector("button")?.getAttribute("aria-label"), text: li.innerText.replace(/\s+/g, " ").trim() })));
  ok(J(rows.map((r) => r.name)) === J(MOVES), "1. the 8 moves, in order", rows.map((r) => r.name));
  ok(rows.every((r) => !/[0-9０-９]/.test(r.text)), "1. no figure shown by any (スクワット 20回 and so on gone)", rows.map((r) => r.text));
  ok(rows.every((r, i) => r.field === MOVES[i] + "の回数" && r.type === "number" && r.value === "" && r.unit === "回" && r.button === "記録" && r.label === MOVES[i] + "を記録する"), "1. each its 回数 to type in, empty, 回 and 記録", rows);
  ok((await line(p)) === "きょうのすきま運動：スクワット 20回", "1. what was put in before: counted in the day's line", await line(p));

  // 2. 12 typed in, 記録: the day's 筋トレ, 12 × 1 セット; the field emptied; said so; added to the day's line
  await p.fill(field("スクワット"), "12"); await p.click(press("スクワット")); await wait(p, 600);
  let ws = await ls(p, "workouts");
  const w = ws.find((x) => x.id !== "q0");
  ok(ws.length === 2 && w && w.date === DAY && w.type === "筋トレ" && w.exercise === "スクワット" && w.reps === 12 && w.sets === 1 && !("per" in w), "2. 12 typed in: the day's 筋トレ, スクワット 12 回 × 1 セット", ws);
  ok(J(ws.find((x) => x.id === "q0")) === J(OLD), "2. what was put in before: kept as it was", ws.find((x) => x.id === "q0"));
  ok((await state(p, "スクワット")).value === "", "2. the field emptied", await state(p, "スクワット"));
  ok(/スクワット 12回を記録しました/.test((await p.textContent("#status")) || ""), "2. said so", await p.textContent("#status"));
  ok((await line(p)) === "きょうのすきま運動：スクワット 32回", "2. added to the day's line", await line(p));

  // 3. Enter: put in too (腕立て伏せ 8); the day's line after スクワット
  await p.fill(field("腕立て伏せ"), "8"); await p.press(field("腕立て伏せ"), "Enter"); await wait(p, 600);
  ws = await ls(p, "workouts");
  ok(ws.length === 3 && ws.some((x) => x.exercise === "腕立て伏せ" && x.reps === 8 && x.sets === 1 && x.type === "筋トレ" && x.date === DAY), "3. Enter: 腕立て伏せ 8 回 × 1 セット in", ws);
  ok((await line(p)) === "きょうのすきま運動：スクワット 32回・腕立て伏せ 8回", "3. the day's line", await line(p));

  // 4. none, 0, 1000, 2.5, under 0: nothing put in, the field back in hand, what was typed in left; no shake (動き off here)
  for (const v of ["", "0", "1000", "2.5", "-3"]) {
    await p.fill(field("クランチ"), v); await p.click(press("クランチ")); await wait(p, 400);
    const s = await state(p, "クランチ");
    ok((await ls(p, "workouts")).length === 3 && s.focus && s.value === v && s.moving === 0, `4. 「${v}」: nothing put in, the field back in hand, left as typed, no shake`, s);
  }
  ok(!/クランチ/.test((await line(p)) || ""), "4. the day's line: no クランチ", await line(p));
  // (999: the most, put in)
  await p.fill(field("クランチ"), "999"); await p.click(press("クランチ")); await wait(p, 600);
  ok((await ls(p, "workouts")).some((x) => x.exercise === "クランチ" && x.reps === 999), "4. 999: put in");

  // 5. a count being typed in (ランジ 15) stays while another move is put in (カーフレイズ 30)
  await p.fill(field("ランジ"), "15");
  await p.fill(field("カーフレイズ"), "30"); await p.click(press("カーフレイズ")); await wait(p, 600);
  ws = await ls(p, "workouts");
  ok(ws.some((x) => x.exercise === "カーフレイズ" && x.reps === 30) && !ws.some((x) => x.exercise === "ランジ"), "5. カーフレイズ in, ランジ not yet", ws.map((x) => [x.exercise, x.reps]));
  ok((await state(p, "ランジ")).value === "15", "5. ランジ's 15 still there", await state(p, "ランジ"));
  await p.click(press("ランジ")); await wait(p, 600);
  ok((await ls(p, "workouts")).some((x) => x.exercise === "ランジ" && x.reps === 15 && x.sets === 1), "5. then put in: ランジ 15");
  ok((await line(p)) === "きょうのすきま運動：スクワット 32回・腕立て伏せ 8回・クランチ 999回・ランジ 15回・カーフレイズ 30回", "5. the day's line, in the moves' order", await line(p));

  // 6. no errors; the real notification server never asked
  ok(!p.errs.length && !p.real.length, "6. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
