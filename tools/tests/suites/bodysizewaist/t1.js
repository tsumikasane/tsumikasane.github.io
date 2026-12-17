// からだ (the user's call, 2026-12-08: 「からだページの「胸囲 cm ヒップ cm 二の腕 cm 太もも cm」を記録する機能を削除して」,
// tools/REMOVED.md): the page's form, its サイズ, ウエスト alone: no 胸囲, ヒップ, 二の腕 nor 太もも (their fields, their
// names), 記録する right under ウエスト; a day with one of the four alone asks for サイズ as a day with none does. Kept: the
// four recorded (a save from the page keeps the day's: with its weight and ウエスト changed, and a day with 二の腕 alone; none
// made on a day without), 「サイズ（ウエストなど）も記録する」 and ウエスト, the plot's five, 記録's からだの記録を編集 with the
// five (二の腕 put right there); the gear's サイズの目標 ウエスト alone (since 2026-12-09, the user's call). No sideways scroll at 320 wide; no errors, the real
// notification server never asked. (The values here are made up)
const { chromium } = require("playwright");
const { URL0, P, at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-08", Y1 = "2026-12-01", Y2 = "2026-12-04", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const rec = (d, o) => ({ id: d, date: d, ...o, createdAt: T(d, "07:30") });
const DATA = { weights: [rec(Y1, { kg: 65.4, waist: 82.9, chest: 90.2, hip: 95.1, arm: 28.3, thigh: 52.4 }), rec(Y2, { kg: 65.1, arm: 28 })] };
const FIVE = ["ウエスト", "胸囲", "ヒップ", "二の腕", "太もも"], FOUR = FIVE.slice(1), KEYS = ["waist", "chest", "hip", "arm", "thigh"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const day = async (p, d) => (await ls(p, "weights")).find((r) => r.id === d) || null;
const sizes = (r) => KEYS.map((k) => r?.[k] ?? null);
// the page's form: サイズ's button (shown), the size fields shown (their names), any of the four's fields or names in the page,
// ウエスト's value, what comes right after its field, its words; how far the page sticks out
const form = (p) => p.evaluate(() => {
  const shown = (e) => !!e && !e.hidden && !!e.offsetParent, f = document.getElementById("wtForm"), w = document.getElementById("wtSize-waist");
  return { ask: shown(document.getElementById("wtSizeOpen")), fields: [...f.querySelectorAll("label.wt-size")].filter(shown).map((l) => l.textContent.replace("任意", "").trim()),
    four: document.querySelectorAll('[id^="wtSize-"]:not(#wtSize-waist), #wtForm label[for^="wtSize-"]:not([for="wtSize-waist"])').length,
    waist: w.value, next: w.closest(".ffield").nextElementSibling?.className ?? null, text: f.innerText.replace(/\s+/g, ""), side: document.documentElement.scrollWidth - innerWidth };
});
const save = async (p, kg, waist) => {
  await p.fill("#wtInput", kg); if (waist !== undefined) await p.fill("#wtSize-waist", waist);
  await p.locator("#wtSubmit").click(); await wait(p, 800);
};
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);

  // 1. the gear's サイズの目標: ウエスト alone (胸囲, ヒップ, 二の腕 and 太もも taken out there, 2026-12-09)
  await p.click("#wtSettings"); await wait(p, 900);
  const goals = await p.evaluate(() => [...document.querySelectorAll("#bd2SizeGoalRows label")].map((l) => l.textContent.trim()));
  ok(J(goals) === J(["ウエスト"]), "1. the gear's サイズの目標: ウエスト alone (since 2026-12-09)", goals);
  await p.click("#sheetDone"); await wait(p, 700);

  // 2. 12/4, 二の腕 alone: サイズ asked for (as a day with none), no field of the four; saved with its weight changed, its
  // 二の腕 kept, no other made
  await goDay(p, Y2, "#sec-diet");
  let s = await form(p);
  ok(s.ask && J(s.fields) === "[]" && s.four === 0 && !FOUR.some((n) => s.text.includes(n)), "2. 12/4 (二の腕 alone): 「サイズ（ウエストなど）も記録する」 asked, no field of the four", s);
  await save(p, "65.0");
  let r = await day(p, Y2);
  ok(r && r.kg === 65 && J(sizes(r)) === J([null, null, null, 28, null]), "2. saved (65.0 kg): its 二の腕 28.0 kept, no other made", r);

  // 3. 12/1, the five: ウエスト alone in the form (82.9); saved with its weight and ウエスト changed, the four kept as they were
  await goDay(p, Y1, "#sec-diet");
  s = await form(p);
  ok(!s.ask && J(s.fields) === J(["ウエスト"]) && s.waist === "82.9" && s.four === 0 && !FOUR.some((n) => s.text.includes(n)), "3. 12/1 (the five): ウエスト alone (82.9), no field of the four", s);
  ok(s.next === "actions", "3. 記録する right under ウエスト (nothing left between)", s.next);
  await save(p, "65.2", "82.7");
  r = await day(p, Y1);
  ok(r && r.kg === 65.2 && J(sizes(r)) === J([82.7, 90.2, 95.1, 28.3, 52.4]), "3. saved (65.2 kg, ウエスト 82.7): 胸囲, ヒップ, 二の腕, 太もも kept as they were", r);

  // 4. today, none yet: サイズ asked for; once asked, ウエスト alone; saved with ウエスト (82.5): none of the four made
  await goDay(p, DAY, "#sec-diet");
  s = await form(p);
  ok(s.ask && J(s.fields) === "[]", "4. today (none yet): 「サイズ（ウエストなど）も記録する」 there", s);
  await p.click("#wtSizeOpen"); await wait(p, 300);
  s = await form(p);
  ok(!s.ask && J(s.fields) === J(["ウエスト"]) && s.four === 0 && !FOUR.some((n) => s.text.includes(n)) && s.next === "actions", "4. asked: ウエスト alone, 記録する right under it", s);
  await save(p, "64.8", "82.5");
  r = await day(p, DAY);
  ok(r && r.kg === 64.8 && J(sizes(r)) === J([82.5, null, null, null, null]), "4. saved (64.8 kg, ウエスト 82.5): none of the four made", r);

  // 5. the plot: the five to pick, as recorded (kept)
  const picks = await p.evaluate(() => [...document.querySelectorAll("#sizePick button")].map((x) => x.textContent.trim()));
  ok(J(picks) === J(FIVE), "5. the plot: the five to pick, as recorded", picks);

  // 6. 320 wide: ウエスト alone, no sideways scroll
  await p.setViewportSize({ width: 320, height: 700 }); await wait(p, 500);
  s = await form(p);
  ok(J(s.fields) === J(["ウエスト"]) && s.next === "actions" && s.side <= 0, "6. 320 wide: ウエスト alone, no sideways scroll", { fields: s.fields, side: s.side });
  await p.setViewportSize({ width: 393, height: 852 }); await wait(p, 300);

  // 7. 記録's からだの記録を編集 (12/1): the five and their values, kept; 二の腕 put right there (28.1), the rest as they were
  await p.goto(URL0 + "#records"); await p.reload(); await wait(p, 1200);
  await p.locator('#sumCards .sum-open[data-kind="weight"]').click(); await wait(p, 800);
  await p.locator(`#recList [data-edit="${Y1}"]`).first().click(); await wait(p, 900);
  const sheet = await p.evaluate(() => ({ title: document.getElementById("sheetTitle")?.textContent.trim(), name: document.getElementById("sheetTitle")?.getAttribute("aria-label"), sizes: [...document.querySelectorAll('#recForm [id^="reSize-"]')].map((x) => [x.id, x.value]) }));
  ok(sheet.title === "" && sheet.name === "からだの記録を編集" && J(sheet.sizes) === J([["reSize-waist", "82.7"], ["reSize-chest", "90.2"], ["reSize-hip", "95.1"], ["reSize-arm", "28.3"], ["reSize-thigh", "52.4"]]),
    "7. 記録's からだの記録を編集: the five and their values, kept", sheet);
  await p.fill("#reSize-arm", "28.1"); await p.locator("#recSave").click(); await wait(p, 900);
  r = await day(p, Y1);
  ok(r && r.kg === 65.2 && J(sizes(r)) === J([82.7, 90.2, 95.1, 28.1, 52.4]), "7. 二の腕 put right there (28.1): the rest as they were", r);

  // 8. the records kept; no errors; the real notification server never asked
  const all = (await ls(p, "weights")).map((x) => [x.id, x.kg, ...sizes(x)]).sort((a, c) => a[0].localeCompare(c[0]));
  ok(J(all) === J([[Y1, 65.2, 82.7, 90.2, 95.1, 28.1, 52.4], [Y2, 65, null, null, null, 28, null], [DAY, 64.8, 82.5, null, null, null, null]]), "8. the records as saved, the four kept", all);
  ok(!p.errs.length && !p.real.length, "8. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
