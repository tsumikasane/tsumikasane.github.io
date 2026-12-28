// からだ (the user's call, 2026-12-09: 「からだページの設定の「胸囲 cm ヒップ cm 二の腕 cm 太もも cm」の機能を削除して。
// ウエストは残して。」, tools/REMOVED.md): the gear's サイズの目標 has ウエスト alone: no 胸囲, ヒップ, 二の腕 nor 太もも (their
// names, their fields), right under its field 寝る時刻のお知らせ's head, as close as はじめた日's head is to 目標's fields (no
// room left); light, dark, 320 wide; nothing out sideways. Their goals set before do nothing now: with one of the four picked
// on サイズ's plot, its records shown but no goal's line and no 「目標 ○ cm まで、あと ○ cm」 (the change over the period
// kept). Kept: ウエスト's goal (set, out of range not kept, emptied, set again), its line and its 「目標 ○ cm まで、あと ○ cm」;
// the four's goals set before kept in the account as they were, through all that; 記録's からだの記録を編集 with the five;
// the records as they were. No errors; the real notification server never asked. (The values here are made up)
const { chromium } = require("playwright");
const { URL0, P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-09", T = (d, hm = "07:30") => Date.parse(`${d}T${hm}:00+09:00`);
const rec = (d, o) => ({ id: d, date: d, ...o, createdAt: T(d) });
// three days with the five
const WEIGHTS = [rec("2026-11-20", { kg: 60.4, waist: 80.0, chest: 88.0, hip: 94.0, arm: 27.0, thigh: 51.0 }),
  rec("2026-12-01", { kg: 60.0, waist: 79.2, chest: 87.6, hip: 93.5, arm: 26.8, thigh: 50.6 }),
  rec(DAY, { kg: 59.8, waist: 78.8, chest: 87.4, hip: 93.0, arm: 26.6, thigh: 50.2 })];
// the goals set before: ウエスト's, the four's, and a part of one's own's (from before その3 ⑦ went)
const GOALS = { id: "sizeGoals", waist: 75, chest: 85, hip: 90, arm: 25, thigh: 48, px_calf01: 34, updatedAt: T("2026-11-01", "09:00") };
const FOUR = [["chest", "胸囲"], ["hip", "ヒップ"], ["arm", "二の腕"], ["thigh", "太もも"]];
const KEPT = { chest: 85, hip: 90, arm: 25, thigh: 48, px_calf01: 34 };
// each one's change over 1か月 (11/20 → today)
const CHANGE = { 胸囲: "−0.6", ヒップ: "−1.0", 二の腕: "−0.4", 太もも: "−0.8" };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const goals = async (p) => (await ls(p, "settings")).find((x) => x.id === "sizeGoals") || null;
// the four's goals (and the part's) as they were
const fourKept = (g) => !!g && Object.entries(KEPT).every(([k, v]) => g[k] === v);
// the gear's サイズの目標: the sheet open, its head, its names and fields, any of the four's (a field, a name in the group),
// ウエスト's value, what comes next under it and how far, the same for 目標's fields, how far the page sticks out
const gear = (p) => p.evaluate((four) => {
  const shown = (n) => !!n && !n.hidden && getComputedStyle(n).display !== "none" && n.offsetHeight > 0;
  const next = (x) => { let n = x.nextElementSibling; while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (x) => { const n = next(x); return n ? Math.round(n.getBoundingClientRect().top - x.getBoundingClientRect().bottom) : null; };
  const g = document.getElementById("bodyGroup"), f = document.getElementById("bd2SizeGoalForm"), t = document.getElementById("wtTargetForm"), n = next(f);
  const text = g.innerText.replace(/\s+/g, "");
  return { open: !!document.getElementById("daySheet")?.open, head: f.previousElementSibling?.textContent.trim() ?? null,
    names: [...f.querySelectorAll("label")].map((l) => l.textContent.trim()), fields: [...f.querySelectorAll("input")].map((x) => x.id),
    waist: document.getElementById("bd2SizeGoal-waist")?.value ?? null,
    four: four.filter(([k, name]) => document.getElementById("bd2SizeGoal-" + k) || text.includes(name)).map(([, name]) => name),
    next: n ? n.textContent.trim() : null, gap: gap(f), tNext: next(t)?.textContent.trim() ?? null, tGap: gap(t), side: document.documentElement.scrollWidth - innerWidth };
}, FOUR);
// ウエスト alone (its goal as kept); none of the four; 寝る時刻のお知らせ's head right under, no room left; nothing out sideways
const waistAlone = (s, v) => s.open && s.head === "サイズの目標" && J(s.names) === J(["ウエスト"]) && J(s.fields) === J(["bd2SizeGoal-waist"]) && s.waist === v && !s.four.length
  && s.next === "サイズと体型写真のお知らせ" && s.tNext === "はじめた日" && s.gap === s.tGap && s.side <= 0;
// サイズ's plot: the one pressed, its name, its points (the records', not the one shown on a press), the goal's line (and 目標
// on the plot), the words under it
const plot = (p) => p.evaluate(() => {
  const svg = document.getElementById("sizeChart"), note = document.getElementById("sizeNote");
  return { pressed: document.querySelector('#sizePick [aria-pressed="true"]')?.textContent.trim() ?? null, label: svg.getAttribute("aria-label") || "",
    dots: svg.querySelectorAll("circle.dot:not([visibility])").length, line: svg.querySelectorAll("line.target").length, onPlot: svg.textContent.includes("目標"),
    note: note.hidden ? "" : note.innerText.replace(/\s+/g, "") };
});
const errs = [], real = [];
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { weights: WEIGHTS, settings: [GOALS] }, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);
  return p;
}
async function openGear(p) { await p.click("#wtSettings"); await wait(p, 900); await p.locator("#bd2SizeGoalForm").scrollIntoViewIfNeeded(); await wait(p, 200); return gear(p); }
const setGoal = async (p, v) => { await p.fill("#bd2SizeGoal-waist", v); await p.dispatchEvent("#bd2SizeGoal-waist", "change"); await wait(p, 400); };
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };

(async () => {
  const b = await chromium.launch();

  // 1. light, 393 wide: サイズの目標 with ウエスト alone (75.0 as set); no 胸囲, ヒップ, 二の腕 nor 太もも; 寝る時刻のお知らせ's
  // head right under, no room left; nothing out sideways
  let p = await device(b);
  let s = await openGear(p);
  ok(waistAlone(s, "75.0"), "1. light: サイズの目標 ウエスト alone (75.0); no 胸囲, ヒップ, 二の腕, 太もも; サイズと体型写真のお知らせ right under (寝る時刻のお知らせ in 睡眠's settings since 2026-12-28), no room left", s);

  // 2. ウエスト's goal: set (74), kept; 5 not (its field back to 74.0); emptied, gone; set again (75), kept. The four's (and the
  // part's) kept as they were all along
  await setGoal(p, "74");
  let g = await goals(p);
  ok(g?.waist === 74 && fourKept(g), "2. ウエスト 74 set: kept; the four's goals kept as they were", g);
  await setGoal(p, "5");
  g = await goals(p);
  ok(g?.waist === 74 && (await p.inputValue("#bd2SizeGoal-waist")) === "74.0" && fourKept(g), "2. 5: not kept (its field back to 74.0); the four's kept", g);
  await setGoal(p, "");
  g = await goals(p);
  ok(g && !("waist" in g) && (await p.inputValue("#bd2SizeGoal-waist")) === "" && fourKept(g), "2. emptied: ウエスト's gone; the four's kept", g);
  await setGoal(p, "75");
  g = await goals(p);
  ok(g?.waist === 75 && fourKept(g), "2. set again (75): kept; the four's kept", g);
  await p.click("#sheetDone"); await wait(p, 700);

  // 3. the からだ page, サイズ's plot: ウエスト first, its 3 records, its goal's line (目標 75.0 on it) and 「1か月で −1.2 cm・
  // 目標 75.0 cm まで、あと 3.8 cm」 under it
  await p.locator("#sizeChart").scrollIntoViewIfNeeded(); await wait(p, 300);
  let v = await plot(p);
  ok(v.pressed === "ウエスト" && v.dots === 3 && v.line === 1 && v.onPlot && v.note === "1か月で−1.2cm・目標75.0cmまで、あと3.8cm",
    "3. サイズ's plot, ウエスト: its 3 records, its goal's line, 「1か月で −1.2 cm・目標 75.0 cm まで、あと 3.8 cm」 (kept)", v);

  // 4. 胸囲, ヒップ, 二の腕, 太もも picked in turn (their goals set before): their records shown, no goal's line, no 目標 on the
  // plot nor under it; the change over the period kept
  for (const [, name] of FOUR) {
    await p.locator("#sizePick button", { hasText: name }).click(); await wait(p, 300);
    v = await plot(p);
    ok(v.pressed === name && v.label.startsWith(name + "の推移グラフ") && v.dots === 3 && v.line === 0 && !v.onPlot && v.note === `1か月で${CHANGE[name]}cm`,
      `4. ${name}: its 3 records, no goal's line, no 目標 on the plot nor under it; 「1か月で ${CHANGE[name]} cm」 kept`, v);
  }

  // 5. back to ウエスト: its line and its words again
  await p.locator("#sizePick button", { hasText: "ウエスト" }).click(); await wait(p, 300);
  v = await plot(p);
  ok(v.pressed === "ウエスト" && v.line === 1 && v.note.includes("目標75.0cmまで、あと3.8cm"), "5. ウエスト again: its line, 「目標 75.0 cm まで、あと 3.8 cm」", v);

  // 6. kept: 記録's からだの記録を編集 (today) with the five, as recorded
  await p.goto(URL0 + "#records"); await p.reload(); await wait(p, 1200);
  await p.locator('#sumCards .sum-open[data-kind="weight"]').click(); await wait(p, 800);
  await p.locator(`#recList [data-edit="${DAY}"]`).first().click(); await wait(p, 900);
  const sheet = await p.evaluate(() => ({ title: document.getElementById("sheetTitle")?.textContent.trim(), name: document.getElementById("sheetTitle")?.getAttribute("aria-label"), sizes: [...document.querySelectorAll('#recForm [id^="reSize-"]')].map((x) => [x.id, x.value]) }));
  ok(sheet.title === "" && sheet.name === "からだの記録を編集" && J(sheet.sizes) === J([["reSize-waist", "78.8"], ["reSize-chest", "87.4"], ["reSize-hip", "93.0"], ["reSize-arm", "26.6"], ["reSize-thigh", "50.2"]]),
    "6. 記録's からだの記録を編集: the five, as recorded (kept)", sheet);

  // 7. kept: the records as they were; the goals (ウエスト 75, the four's and the part's as they were)
  ok(J(await ls(p, "weights")) === J(WEIGHTS), "7. the records kept as they were", await ls(p, "weights"));
  g = await goals(p);
  ok(g?.waist === 75 && fourKept(g), "7. the goals kept: ウエスト 75; 胸囲, ヒップ, 二の腕, 太もも (and the part's) as they were", g);
  await done(p);

  // 8. dark: サイズの目標 ウエスト alone, nothing of the four, no room left
  p = await device(b, { colorScheme: "dark" });
  s = await openGear(p);
  ok(waistAlone(s, "75.0"), "8. dark: サイズの目標 ウエスト alone; nothing of the four; no room left", s);
  await done(p);

  // 9. 320 wide: the same; nothing out sideways
  p = await device(b, { viewport: { width: 320, height: 700 } });
  s = await openGear(p);
  ok(waistAlone(s, "75.0"), "9. 320 wide: サイズの目標 ウエスト alone; no room left; nothing out sideways", s);
  await done(p);

  // 10. no errors; the real notification server never asked
  ok(!errs.length && !real.length, "10. no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
