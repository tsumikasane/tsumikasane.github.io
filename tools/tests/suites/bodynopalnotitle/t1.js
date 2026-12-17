// からだ (the user's call, 2026-12-17, 保留中の修正案の85・86): 「活動レベルを選ぶと、自動で出ます」 (no 活動レベル chosen, under
// メンテナンスカロリー: a link to the gear's 活動レベル) taken out, the 摂取カロリー right under it; the gear's 活動レベル kept,
// choosing one putting it in as before. 記録's からだ day opened: no words in the middle of the sheet's bar
// (「からだの記録を編集」 taken out), the name kept for screen readers; the day's 体重 and 保存 kept; the gear's own name
// still shown. Light, dark, 320 wide: no sideways scroll. No errors; the real notification server never asked.
// (The records here are made up)
const { chromium } = require("playwright");
const { URL0, P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-08", Y = "2026-12-07", T = (d, hm = "07:30") => Date.parse(`${d}T${hm}:00+09:00`);
const PROF = { id: "body", height: 170, age: 30, sex: "m", updatedAt: T("2026-11-01", "09:00") };
const WEIGHTS = [{ id: Y, date: Y, kg: 62.4, createdAt: T(Y) }, { id: DAY, date: DAY, kg: 62.0, createdAt: T(DAY) }];
// the からだ form: メンテナンスカロリー, what's shown right under its field, the link's there or not, its words anywhere
const form = (p) => p.evaluate(() => {
  const v = (id) => document.getElementById(id);
  let x = v("wtMaint").closest(".ffield").nextElementSibling;
  while (x && !x.getClientRects().length) x = x.nextElementSibling;
  return { maint: v("wtMaint").value, under: x ? (x.getAttribute("for") || x.id || x.className) : null,
    link: !!v("wtPalRow") || !!v("wtPalSet"), said: document.body.innerText.includes("活動レベルを選ぶと") || document.body.innerText.includes("自動で出ます"),
    side: document.documentElement.scrollWidth - innerWidth };
});
// the sheet's bar: open, its words, its name for screen readers, the 体重 there, 保存 shown
const bar = (p) => p.evaluate(() => {
  const t = document.getElementById("sheetTitle"), shown = (id) => { const n = document.getElementById(id); return !!n && !n.hidden && n.getClientRects().length > 0; };
  return { open: !!document.getElementById("daySheet")?.open, text: t.textContent.trim(), name: t.getAttribute("aria-label"),
    label: document.getElementById("daySheet").getAttribute("aria-labelledby"), kg: document.getElementById("reKg")?.value ?? null, save: shown("recSave"),
    said: document.getElementById("daySheet").innerText.includes("からだの記録を編集"), side: document.documentElement.scrollWidth - innerWidth };
});
const errs = [], real = [];
async function device(b, data, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);
  return p;
}
async function openDay(p, d) {
  await p.goto(URL0 + "#records"); await p.reload(); await wait(p, 1200);
  await p.locator('#sumCards .sum-open[data-kind="weight"]').click(); await wait(p, 800);
  await p.locator(`#recList [data-edit="${d}"]`).first().click(); await wait(p, 900);
  return bar(p);
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };

(async () => {
  const b = await chromium.launch();
  for (const [name, o] of [["393 light", {}], ["320 dark", { viewport: { width: 320, height: 700 }, colorScheme: "dark" }]]) {
    // 1. 85: no 活動レベル chosen, a weight typed: メンテナンスカロリー empty, nothing under it (the 摂取カロリー right there),
    // no link, none of its words
    const p = await device(b, { weights: [WEIGHTS[0]], settings: [PROF] }, o);
    await p.fill("#wtInput", "62.0"); await wait(p, 300);
    let f = await form(p);
    ok(f.maint === "" && f.under === "wtIntake" && !f.link && !f.said && f.side <= 0, `${name} 1. none chosen: nothing under メンテナンスカロリー, no 「活動レベルを選ぶと、自動で出ます」, no sideways scroll`, f);

    // 2. kept: the gear's 活動レベル; ふつう chosen there: put in as 基礎代謝 × 1.75, as before
    await p.click("#wtSettings"); await wait(p, 900);
    await p.locator("#bodyPal").scrollIntoViewIfNeeded(); await wait(p, 300);
    const g = await p.evaluate(() => ({ shown: !!document.getElementById("bodyPal")?.getClientRects().length, opts: [...document.getElementById("bodyPal").options].length,
      text: document.getElementById("sheetTitle").textContent.trim(), name: document.getElementById("sheetTitle").getAttribute("aria-label") }));
    ok(g.shown && g.opts === 4 && g.text !== "" && g.name === null, `${name} 2. the gear: its name shown, its 活動レベル there (kept)`, g);
    await p.selectOption("#bodyPal", "mid"); await wait(p, 500);
    await p.click("#sheetDone"); await wait(p, 900);
    await p.fill("#wtInput", "62.0"); await wait(p, 300);
    f = await form(p);
    ok(Number(f.maint) > 0 && !f.link && !f.said, `${name} 2. ふつう chosen there: メンテナンスカロリー put in (${f.maint}), as before`, f);
    await done(p);

    // 3. 86: 記録's からだ day opened: no words in the bar, the name for screen readers kept; its 体重 and 保存 there
    const q = await device(b, { weights: WEIGHTS, settings: [PROF] }, o);
    const s = await openDay(q, Y);
    ok(s.open && s.text === "" && s.name === "からだの記録を編集" && s.label === "sheetTitle" && !s.said, `${name} 3. からだの記録: no 「からだの記録を編集」 in the bar, its name kept for screen readers`, s);
    ok(s.kg === "62.4" && s.save && s.side <= 0, `${name} 3. kept: the day's 62.4 kg, 保存; no sideways scroll`, s);

    // 4. saved there as before; the page's other sheet (the gear) with its name again, no name left over
    await q.fill("#reKg", "62.2"); await q.locator("#recSave").click(); await wait(q, 900);
    const w = await q.evaluate((P) => JSON.parse(localStorage.getItem(P + "weights") || "[]"), P);
    ok(w.find((r) => r.id === Y)?.kg === 62.2 && w.find((r) => r.id === DAY)?.kg === 62.0, `${name} 4. saved there (62.2 kg), the other day kept`, w);
    await q.goto(URL0 + "#diet"); await q.reload(); await wait(q, 1200);
    await q.click("#wtSettings"); await wait(q, 900);
    const h = await q.evaluate(() => ({ text: document.getElementById("sheetTitle").textContent.trim(), name: document.getElementById("sheetTitle").getAttribute("aria-label") }));
    ok(h.text !== "" && h.name === null, `${name} 4. the gear after it: its name shown, none left over`, h);
    await done(q);
  }
  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
