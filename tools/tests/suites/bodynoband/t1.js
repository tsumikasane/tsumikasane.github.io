// からだ (the user's calls, 2026-12-25, IMG_1791・1792, tools/REMOVED.md): 「「記録しました」の文言を表示する機能を削除して」, カロリー's card
// (基礎代謝・メンテナンスカロリー・摂取カロリー): nothing beside its button once recorded nor once changed; 「「普通体重（BMI 18.5〜25）」の文言と
// グラフに色付けする機能を削除して」: 体重's plot with no grey band of 普通体重 and no line of words over it, in every period, with one
// record or many, at a height where the band had an edge in the plot. No gap left where the words were: the plot's name (or the
// plot) right under the periods. Kept: both records as before, 更新する, カロリー's words for a number out of range (gone once a
// good one is recorded), the goal's line and its number, the points, the tip, 体脂肪率's plot, BMI's tile. 320 wide and dark: the
// same, no sideways scroll. No errors; the real notification server never asked. (The figures here are made up)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-25", back = (n) => new Date(Date.parse(DAY + "T00:00:00Z") - n * 864e5).toISOString().slice(0, 10);
const T = (d) => Date.parse(`${d}T07:00:00+09:00`);
const W = (d, kg, more = {}) => ({ id: d, date: d, kg, createdAt: T(d), updatedAt: T(d), ...more });
const MANY = [0, 3, 6, 10, 15, 21, 27, 50, 80, 200].map((n) => W(back(n), 66 + n * 0.02, n % 2 ? {} : { fat: 22 + n * 0.01 })); // (160 cm: BMI 25 at 64.0 kg, the goal 62 under it)
const day = (p) => p.evaluate(({ P, DAY }) => JSON.parse(localStorage.getItem(P + "weights") || "[]").find((r) => r.id === DAY) || null, { P, DAY });
async function device(b, weights, o = {}) {
  const p = await phone(b, new Date(`${DAY}T11:30:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { weights, settings: [{ id: "body", height: 160, age: 30, sex: "m", updatedAt: 1 }, { id: "weight", target: 62, updatedAt: 1 }] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P);
  await p.reload(); await wait(p, 1200);
  return p;
}
const plot = (p) => p.evaluate(() => {
  const v = (id) => document.getElementById(id), svg = v("wtChart"), card = svg.closest(".card"), R = (x) => x.getBoundingClientRect(), vis = (x) => x && x.getClientRects().length > 0;
  const seg = R(v("wtRanges")), next = vis(v("wtChartName")) ? v("wtChartName") : v("wtChartWrap"), head = R(card.querySelector(".chart-head"));
  return { words: card.innerText.replace(/\s+/g, " "), band: card.querySelectorAll("rect").length, lg: !!v("wtLegend") || !!card.querySelector(".chart-legend, .lg-band"), dots: svg.querySelectorAll("circle.dot").length, goal: [...svg.querySelectorAll("text")].some((t) => t.textContent.startsWith("目標 62")) && !!svg.querySelector("line.target"),
    name: next.id, gap: Math.round(R(next).top - head.bottom), fat: vis(v("fatPlot")), side: document.documentElement.scrollWidth - innerWidth };
});
const kcal = (p) => p.evaluate(() => { const b = document.getElementById("wtKcalSubmit"); return b.closest(".actions").innerText.replace(/\s+/g, " ").replace(/^(きょう|この日)は記録しない /, "").trim(); }); // (きょうは記録しない at its left since 2027-01-01, aside)
async function run(b, tag, o) {
  const p = await device(b, MANY, o);
  // 1. the plot, in every period
  let s = await plot(p); const bad = [];
  for (const r of ["7", "30", "90", "365", "0"]) { await p.click(`#wtRanges button[data-range="${r}"]`); await wait(p, 250); s = await plot(p); if (s.band || s.lg || /普通体重|BMI 18/.test(s.words) || !s.goal || s.dots < 3 || s.name !== "wtChartName" || s.gap !== 0 || !s.fat || s.side > 0) bad.push([r, s]); }
  ok(!bad.length, `${tag} 1. each period: no band, no 「普通体重（BMI 18.5〜25）」, its name right under the periods; the goal's line, the points, 体脂肪率's plot there`, bad);
  await p.click(`#wtRanges button[data-range="30"]`); await wait(p, 250);
  const q = await p.locator("#wtChart").boundingBox(); await p.locator("#wtChart").hover({ position: { x: q.width - 46, y: 100 } }); await wait(p, 200);
  ok(/^66\.0 kg 12\/25/.test(((await p.textContent("#wtTip")) || "").trim()) && /BMI 25\.8/.test((await p.innerText("#wtStats")).replace(/\s+/g, " ")), `${tag} 1. the tip and BMI's tile as before`, [await p.textContent("#wtTip"), (await p.innerText("#wtStats")).slice(0, 200)]);
  // 2. カロリー's: out of range said, then a good one recorded with nothing said; changed, the same
  await p.evaluate(() => { document.getElementById("wtKcalForm").noValidate = true; });
  await p.fill("#wtMaint", "2300"); await p.fill("#wtIntake", "99999"); await p.click("#wtKcalSubmit"); await wait(p, 400);
  ok((await kcal(p)).startsWith("摂取カロリーは 0〜9999 の範囲で入力してください"), `${tag} 2. out of range: said, as before`, await kcal(p));
  await p.fill("#wtIntake", "1800"); await p.click("#wtKcalSubmit"); await wait(p, 700);
  let r = await day(p);
  ok(r?.maint === 2300 && r.intake === 1800 && r.kg === 66 && (await kcal(p)) === "更新する", `${tag} 2. recorded: 更新する alone, no 「記録しました」`, [r, await kcal(p)]);
  await p.fill("#wtIntake", "1900"); await p.click("#wtKcalSubmit"); await wait(p, 700); r = await day(p);
  ok(r?.intake === 1900 && (await kcal(p)) === "更新する", `${tag} 2. changed: the same`, [r, await kcal(p)]);
  ok(!p.errs.length && !p.real.length, `${tag} no errors, the real server never asked`, [p.errs, p.real]);
  await p.context().close();
}
(async () => {
  const b = await chromium.launch();
  await Promise.all([run(b, "393", {}), run(b, "320, dark", { viewport: { width: 320, height: 640 }, colorScheme: "dark" })]);
  // 3. one record, its weight over the band: no band; none of the other plots there, the plot right under the periods
  const p = await device(b, [W(DAY, 72)]);
  const s = await plot(p);
  ok(!s.band && !s.lg && !/普通体重/.test(s.words) && s.dots >= 1 && s.goal && s.name === "wtChartWrap" && s.gap === 0 && !p.errs.length, "3. one record: no band, the plot right under the periods", s);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
