// からだ (the user's call, 2026-12-05: 「ダイエットのからだページの「体組成（筋肉量など）も記録する」機能を削除して」): the
// からだ page's form has no 「体組成（筋肉量など）も記録する」 nor its fields (筋肉量・内臓脂肪・体水分率・骨量・体内年齢), on a
// day without them or with them. A day with them saved there keeps them (a save writes the day afresh); a day without
// them gets none. Kept: the 体組成 graph, 「サイズ（ウエストなど）も記録する」, and 記録's からだの記録を編集 with its 体組成
// fields (put right there). No errors; the real notification server never asked
const { chromium } = require("playwright");
const { URL0, P, at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-04", Y1 = "2026-12-02", Y2 = "2026-12-03", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
// a day with all five, as a 体組成計 shows them; the next with 筋肉量 alone
const COMP = { muscle: 45.2, visceral: 8.5, bodyWater: 55.1, bone: 2.6, bodyAge: 30 }, KEYS = Object.keys(COMP);
const DATA = { weights: [
  { id: "2026-11-30", date: "2026-11-30", kg: 62.6, createdAt: T("2026-11-30", "07:30") },
  { id: Y1, date: Y1, kg: 62.4, fat: 21.0, waist: 78.0, ...COMP, createdAt: T(Y1, "07:30") },
  { id: Y2, date: Y2, kg: 62.2, muscle: 45.4, createdAt: T(Y2, "07:30") },
] };
const WORDS = ["体組成", "筋肉量", "内臓脂肪", "体水分率", "骨量", "体内年齢"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const day = async (p, d) => (await ls(p, "weights")).find((r) => r.id === d) || null;
const compOf = (r) => Object.fromEntries(KEYS.filter((k) => r && k in r).map((k) => [k, r[k]]));
// the からだ page's form: its words, any 体組成 field or its button in the page, サイズ's button (shown), the day's 体重
const form = (p) => p.evaluate(() => {
  const f = document.getElementById("wtForm"), sz = document.getElementById("wtSizeOpen");
  return { text: f.innerText.replace(/\s+/g, ""), comp: document.querySelectorAll('[id^="bd3-"], .bd3-comp, #bd3CompOpen, #bd3CompOpenRow').length,
    size: sz && sz.offsetParent ? sz.textContent.trim() : null, kg: document.getElementById("wtInput").value };
});
const noComp = (s) => s.comp === 0 && !WORDS.some((w) => s.text.includes(w));
// the 体組成 graph: shown, its picks, its name, its words under it
const plot = (p) => p.evaluate(() => {
  const g = document.getElementById("bd3CompPlot");
  return { shown: !!g && !g.hidden && !!g.offsetParent, pick: [...document.querySelectorAll("#bd3CompPick button")].map((b) => b.textContent.trim()),
    name: document.getElementById("bd3CompName")?.textContent.trim(), note: document.getElementById("bd3CompNote")?.innerText.replace(/\s+/g, "") };
});
async function save(p, kg) {
  if (kg) await p.fill("#wtInput", kg);
  if (!(await p.inputValue("#wtMaint"))) await p.fill("#wtMaint", "2200"); // (メンテナンスカロリー wanted on the からだ page since 2026-12-05, the user's call: a value put in before each save)
  await p.locator("#wtSubmit").click(); await wait(p, 600);
  return p.evaluate(() => document.getElementById("wtState").textContent.trim());
}
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);

  // 1. today (none yet): no 「体組成（筋肉量など）も記録する」 nor its fields; 「サイズ（ウエストなど）も記録する」 there
  let s = await form(p);
  ok(noComp(s), "1. today: no 「体組成（筋肉量など）も記録する」, nor 筋肉量・内臓脂肪・体水分率・骨量・体内年齢's fields", s);
  ok(s.size === "サイズ（ウエストなど）も記録する", "1. 「サイズ（ウエストなど）も記録する」 there, as before", s.size);

  // 2. the 体組成 graph, as before: its five, 筋肉量 first, the last one under it
  const g = await plot(p);
  ok(g.shown && JSON.stringify(g.pick) === JSON.stringify(["筋肉量", "内臓脂肪レベル", "体水分率", "骨量", "体内年齢"]) && g.name === "筋肉量（kg）" && g.note.includes("筋肉量45.4kg"),
    "2. the 体組成 graph there, as before (筋肉量 45.4 kg, the last)", g);

  // 3. today's weight saved: recorded, no 体組成 made up
  let said = await save(p, "61.8"), r = await day(p, DAY);
  ok(said === "記録しました" && r && r.kg === 61.8 && !KEYS.some((k) => k in r), "3. today's weight saved, no 体組成 made up", { said, r });

  // 4. a day with all five: no fields for them there either; saved with its 体重 changed, the five kept as they were, its
  // 体脂肪率 and ウエスト too
  await goDay(p, Y1, "#sec-diet");
  s = await form(p);
  ok(s.kg === "62.4" && noComp(s), "4. a day with 体組成 (12/2): its 体重 there, no 体組成's fields", s);
  said = await save(p, "62.0"); r = await day(p, Y1);
  ok(said === "記録しました" && r && r.kg === 62 && JSON.stringify(compOf(r)) === JSON.stringify(COMP) && r.fat === 21 && r.waist === 78,
    "4. saved (62.0 kg): 筋肉量・内臓脂肪・体水分率・骨量・体内年齢 kept as they were, 体脂肪率 and ウエスト too", { said, r });

  // 5. a day with 筋肉量 alone, saved as it is: its 筋肉量 kept, no others made up
  await goDay(p, Y2, "#sec-diet");
  s = await form(p);
  said = await save(p); r = await day(p, Y2);
  ok(s.kg === "62.2" && noComp(s) && said === "記録しました" && JSON.stringify(compOf(r)) === JSON.stringify({ muscle: 45.4 }), "5. a day with 筋肉量 alone, saved: kept, none made up", { s, said, r });

  // 6. 記録's からだの記録を編集 (12/2), as before: its 体組成 fields holding the day's; 筋肉量 put right there, saved
  await p.goto(URL0 + "#records"); await p.reload(); await wait(p, 1200);
  await p.locator('#sumCards .sum-open[data-kind="weight"]').click(); await wait(p, 800);
  await p.locator(`#recList [data-edit="${Y1}"]`).first().click(); await wait(p, 900);
  const sheet = await p.evaluate((keys) => ({ title: document.getElementById("sheetTitle")?.textContent.trim(), name: document.getElementById("sheetTitle")?.getAttribute("aria-label"), vals: keys.map((k) => document.getElementById("reComp-" + k)?.value ?? null),
    names: ["筋肉量", "内臓脂肪", "体水分率", "骨量", "体内年齢"].every((w) => document.getElementById("recForm").innerText.includes(w)) }), KEYS);
  ok(sheet.title === "" && sheet.name === "からだの記録を編集" && sheet.names && JSON.stringify(sheet.vals) === JSON.stringify(["45.2", "8.5", "55.1", "2.6", "30"]), "6. 記録's からだの記録を編集: its 体組成 fields (筋肉量・内臓脂肪・体水分率・骨量・体内年齢), the day's in them", sheet);
  await p.fill("#reComp-muscle", "45.6"); await p.locator("#recSave").click(); await wait(p, 900);
  r = await day(p, Y1);
  ok(r && r.muscle === 45.6 && r.visceral === 8.5 && r.bodyWater === 55.1 && r.bone === 2.6 && r.bodyAge === 30 && r.kg === 62, "6. 筋肉量 put right there (45.6), the others kept", r);
  ok(!p.errs.length && !p.real.length, "6. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
