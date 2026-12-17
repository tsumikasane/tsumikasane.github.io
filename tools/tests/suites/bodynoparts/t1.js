// からだ (the user's call, 2026-12-05: 「ダイエットのからだページの設定の「サイズの部位 部位を足す 追加 ウエスト・胸囲・ヒップ・
// 二の腕・太もものほかに、測りたいところを足せます。体重の記録の「サイズ」とサイズのグラフに出ます。」という文言と機能を削除
// して」): with a part of one's own added before (ふくらはぎ, its cm on two days and a goal), the gear has no サイズの部位 (its
// head, the list, 部位を足す, 追加, the words); the part is in none of the からだ page's サイズ, the plot, 記録's からだの記録を
// 編集 and サイズの目標 (記録's with the five as before; the からだ page's サイズ ウエスト alone since 2026-12-08, サイズの目標
// since 2026-12-09, the user's calls). Kept: the part added (settings bd3Parts), its cm on the days (saved from the
// からだ page, put right in 記録) and its goal (ウエスト's goal set). No errors; the real notification server never asked
const { chromium } = require("playwright");
const { URL0, P, at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-04", Y1 = "2026-12-02", Y2 = "2026-12-03", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const PART = { id: "bd3Parts", list: [{ key: "px_calf01", name: "ふくらはぎ" }], updatedAt: T("2026-11-20", "09:00") };
const GOALS = { id: "sizeGoals", waist: 76, px_calf01: 35, updatedAt: T("2026-11-20", "09:00") };
const DATA = { weights: [
  { id: Y1, date: Y1, kg: 62.4, waist: 78, px_calf01: 36.5, createdAt: T(Y1, "07:30") },
  { id: Y2, date: Y2, kg: 62.2, waist: 77.8, px_calf01: 36.2, createdAt: T(Y2, "07:30") },
], settings: [PART, GOALS] };
const GOAL_KINDS = ["ウエスト"]; // (サイズの目標: ウエスト alone since 2026-12-09, the user's call)
const GONE = ["サイズの部位", "部位を足す", "測りたいところを足せます", "ふくらはぎ"];
const J = JSON.stringify;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const day = async (p, d) => (await ls(p, "weights")).find((r) => r.id === d) || null;
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id) || null;
// the gear's からだ: its heads, サイズの目標's rows, any of サイズの部位's own, all its words
const gearLook = (p) => p.evaluate(() => {
  const g = document.getElementById("bodyGroup"), w = (e) => (e?.innerText ?? "").replace(/\s+/g, "");
  return { heads: [...g.querySelectorAll(".group-head")].map((h) => h.textContent.trim()), goals: [...document.querySelectorAll("#bd2SizeGoalRows label")].map((l) => l.textContent.trim()),
    waistGoal: document.getElementById("bd2SizeGoal-waist")?.value ?? null, own: document.querySelectorAll("#bd3PartForm, #bd3PartList, #bd3PartName, #bd2SizeGoal-px_calf01").length, text: w(g) };
});
// the からだ page's サイズ: its fields shown (names), any of the part's, the plot's picks and the words under it
const sizeLook = (p) => p.evaluate(() => {
  const shown = (e) => !!e && !e.hidden && !!e.offsetParent;
  return { fields: [...document.querySelectorAll("#wtForm label.wt-size")].filter(shown).map((l) => l.textContent.replace("任意", "").trim()),
    own: document.querySelectorAll('#wtForm [id^="wtSize-px_"], #wtForm .bd3-part').length, waist: document.getElementById("wtSize-waist").value,
    picks: [...document.querySelectorAll("#sizePick button")].map((b) => b.textContent.trim()), note: document.getElementById("sizeNote")?.innerText.replace(/\s+/g, "") ?? null,
    form: document.getElementById("wtForm").innerText.replace(/\s+/g, "") };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);

  // 1. the gear: no サイズの部位 (head, list, 部位を足す, 追加, its words), nor ふくらはぎ; サイズの目標 there with ウエスト alone (since 2026-12-09)
  await p.click("#wtSettings"); await wait(p, 900);
  let g = await gearLook(p);
  ok(!g.heads.includes("サイズの部位") && g.own === 0 && !GONE.some((x) => g.text.includes(x)), "1. the gear: no サイズの部位, 部位を足す, 追加, its words, nor ふくらはぎ", g);
  ok(g.heads.includes("サイズの目標") && J(g.goals) === J(GOAL_KINDS) && g.waistGoal === "76.0", "1. サイズの目標: ウエスト alone (76.0)", { goals: g.goals, waist: g.waistGoal });

  // 2. a goal set (ウエスト 75): kept, the part's kept as it was
  await p.locator("#bd2SizeGoal-waist").scrollIntoViewIfNeeded();
  await p.fill("#bd2SizeGoal-waist", "75"); await p.dispatchEvent("#bd2SizeGoal-waist", "change"); await wait(p, 500);
  const sg = await setting(p, "sizeGoals");
  ok(sg && sg.waist === 75 && sg.px_calf01 === 35, "2. ウエスト 75 set: kept, the part's 35 kept", sg);
  await p.click("#sheetDone"); await wait(p, 700);

  // 3. today (none yet): 「サイズ（ウエストなど）も記録する」, the five fields, no ふくらはぎ
  await p.click("#wtSizeOpen"); await wait(p, 300);
  let s = await sizeLook(p);
  ok(J(s.fields) === J(["ウエスト"]) && s.own === 0 && !s.form.includes("ふくらはぎ"), "3. today's サイズ: ウエスト (胸囲, ヒップ, 二の腕 and 太もも taken out of the page, 2026-12-08), no ふくらはぎ", s);

  // 4. the plot: ウエスト alone to pick (no ふくらはぎ), its change and its goal under it (「ウエスト ○ cm（きょう）」 there taken out
  // at the user's call, 2026-12-08)
  ok(J(s.picks) === J(["ウエスト"]) && s.note === "1か月で−0.2cm・目標75.0cmまで、あと2.8cm", "4. the plot: ウエスト alone (no ふくらはぎ), its change and goal under it", { picks: s.picks, note: s.note });

  // 5. a day with the part's cm (12/2): the five, its ウエスト; saved with its 体重 changed, the part's 36.5 kept
  await goDay(p, Y1, "#sec-diet");
  s = await sizeLook(p);
  ok(J(s.fields) === J(["ウエスト"]) && s.waist === "78.0" && s.own === 0 && !s.form.includes("ふくらはぎ"), "5. 12/2: ウエスト (78.0), no ふくらはぎ", s);
  await p.fill("#wtInput", "62.0"); await p.fill("#wtMaint", "2200"); await p.locator("#wtSubmit").click(); await wait(p, 700); // (メンテナンスカロリー wanted on the からだ page since 2026-12-05, the user's call: a value put in before each save)
  let r = await day(p, Y1);
  ok(r && r.kg === 62 && r.waist === 78 && r.px_calf01 === 36.5, "5. saved (62.0 kg): the part's 36.5 kept, ウエスト too", r);

  // 6. 記録's からだの記録を編集 (12/3): the five, no ふくらはぎ; ウエスト put right (77.6), the part's 36.2 kept
  await p.goto(URL0 + "#records"); await p.reload(); await wait(p, 1200);
  await p.locator('#sumCards .sum-open[data-kind="weight"]').click(); await wait(p, 800);
  await p.locator(`#recList [data-edit="${Y2}"]`).first().click(); await wait(p, 900);
  const sheet = await p.evaluate(() => ({ title: document.getElementById("sheetTitle")?.textContent.trim(), name: document.getElementById("sheetTitle")?.getAttribute("aria-label"), sizes: [...document.querySelectorAll('#recForm [id^="reSize-"]')].map((x) => x.id),
    text: document.getElementById("recForm").innerText.replace(/\s+/g, "") }));
  ok(sheet.title === "" && sheet.name === "からだの記録を編集" && J(sheet.sizes) === J(["reSize-waist", "reSize-chest", "reSize-hip", "reSize-arm", "reSize-thigh"]) && !sheet.text.includes("ふくらはぎ"), "6. 記録's からだの記録を編集: the five, no ふくらはぎ", sheet);
  await p.fill("#reSize-waist", "77.6"); await p.locator("#recSave").click(); await wait(p, 900);
  r = await day(p, Y2);
  ok(r && r.waist === 77.6 && r.px_calf01 === 36.2 && r.kg === 62.2, "6. ウエスト put right there (77.6): the part's 36.2 kept", r);

  // 7. the part added kept in 設定 (bd3Parts) as it was; no errors; the real notification server never asked
  ok(J(await setting(p, "bd3Parts")) === J(PART), "7. the part added kept in 設定 (bd3Parts) as it was", await setting(p, "bd3Parts"));
  ok(!p.errs.length && !p.real.length, "7. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
