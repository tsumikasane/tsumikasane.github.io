// からだ・運動・食事's day (the user's call, 2026-12-04: 「からだページ、運動ページ、食事ページの「<前日 翌日>」を削除し、
// 2026/12/04の日付変更のボタンをドラムロール式に修正して」, tools/REMOVED.md). ダイエット's date row, one for its three pages:
// no 前日 and 翌日, the day alone (2026/12/04) lined up with the title, on からだ, 運動 and 食事 alike; pressed, 日付を選ぶ
// with the year, the month and the day on wheels at the day on show (as since 2026-12-03), the days past today paler;
// a tap above the sheet leaves it (キャンセル: taken out, 2026-12-16); turned to 11月28日 and 完了, each page at that day (its weight, its run (食事 − 運動 since the day's list
// was taken out, 2026-12-10), its meal), the row the day alone (its きょうへ on another day: taken out at the user's call,
// 2026-12-17, tools/REMOVED.md (dietnotoday)); today again on the wheels; opened by the keyboard and shut with Esc, the keyboard back on the day. 日記's and 勉強's
// rows (日記's the day alone, its 前日 and 翌日 taken out at the user's call 2026-12-13, its きょう 2026-12-19, tools/REMOVED.md), ルーティーン's the day alone. The weights, the runs and the meals as they were.
// A narrow screen: the row on one line inside the page, the wheels inside it, no sideways scroll; no errors; the real
// notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { goDay, dayOn } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-04", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const DATA = {
  weights: [{ id: "2026-11-28", kg: 61.4, createdAt: T("2026-11-28", "07:00") }, { id: today, kg: 60.6, createdAt: T(today, "07:00") }],
  workouts: [{ id: "w1", date: "2026-11-28", type: "ランニング", km: 5, minutes: 30, createdAt: T("2026-11-28", "07:30") }],
  meals: [{ id: "m1", date: "2026-11-28", slot: "夕食", text: "カレー", kcal: 700, at: "19:00", createdAt: T("2026-11-28", "19:10") },
    { id: "m2", date: today, slot: "朝食", text: "トースト", kcal: 200, at: "07:30", createdAt: T(today, "07:40") }],
};
const PARTS = [["weight", "からだ"], ["workout", "運動"], ["meal", "食事"]];
const wait = (p, ms) => p.waitForTimeout(ms);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// a page's date row: what is in it ("tag.dp-btn:words"); ダイエット's: also its day against the title, the words in its head
const row = (p, sec = "#sec-diet") => p.evaluate((sec) => { const n = document.querySelector(sec + " .datenav");
  return n ? [...n.children].map((x) => x.tagName.toLowerCase() + (x.classList.contains("dp-btn") ? ".dp-btn" : "") + ":" + x.textContent.trim()).join("|") : null; }, sec);
const head = (p) => p.evaluate(() => { const b = document.querySelector("#sec-diet .datenav .dp-btn"), t = document.querySelector("#sec-diet .title-row");
  return { left: b && t ? Math.round(b.getBoundingClientRect().left - t.getBoundingClientRect().left) : null, steps: document.querySelectorAll("#sec-diet .navbtn").length,
    words: document.querySelector("#sec-diet .sec-head")?.innerText.replace(/\s+/g, " ").trim() ?? "", shown: !!b && b.getClientRects().length > 0 }; });
const part = async (p, k) => { await p.evaluate((k) => document.querySelector(`#dietParts button[data-part="${k}"]`)?.click(), k); await wait(p, 600); };
// each page's own things for the day on show
// (運動's: 「食事 ○ kcal − 運動 約 ○ kcal = ○ kcal」 till it was taken out at the user's call, 2026-12-17, tools/REMOVED.md;
// the day picked on 運動カレンダー since)
const said = { weight: (p) => p.inputValue("#wtInput"), workout: (p) => p.evaluate(() => document.querySelector("#dt4WoCal .dt4-cal-day.sel")?.getAttribute("aria-label") ?? null), meal: (p) => txt(p, "#mealList") };
const wheels = (p) => p.evaluate(() => { const cols = [...document.querySelectorAll("#dpWheels .wheel-col")], s = document.getElementById("daySheet");
  return { open: !!s?.open && !document.getElementById("dayPickView").hidden, title: document.getElementById("sheetTitle").textContent,
    labels: cols.map((c) => c.getAttribute("aria-label")), band: cols.map((c) => c.querySelector(".wheel-item.on")?.textContent ?? null),
    paleDays: [...document.querySelectorAll('#dpWheels [id^="dpD-"]')].filter((x) => x.classList.contains("off")).map((x) => Number(x.id.slice(4))),
    wide: document.documentElement.scrollWidth > innerWidth || s.scrollWidth > s.clientWidth + 1 }; });
// the records, as kept: each weight, run and meal by what it holds
const kept = async (p) => [(await ls(p, "weights")).map((w) => `${w.id}:${w.kg}`).sort().join(","),
  (await ls(p, "workouts")).map((w) => `${w.id}:${w.date}:${w.type}:${w.km}:${w.minutes}`).sort().join(","),
  (await ls(p, "meals")).map((m) => `${m.id}:${m.date}:${m.slot}:${m.text}:${m.kcal}:${m.at}`).sort().join(",")].join(" / ");
const KEPT = "2026-11-28:61.4,2026-12-04:60.6 / w1:2026-11-28:ランニング:5:30 / m1:2026-11-28:夕食:カレー:700:19:00,m2:2026-12-04:朝食:トースト:200:07:30";
async function device(b, opts = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...opts });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  await seed(p, DATA, "diet"); await wait(p, 1000);

  // 1. today, on からだ, 運動 and 食事: the day alone, no 前日 and 翌日, lined up with the title; each page today's
  const todays = { weight: (s) => s === "60.6", workout: (s) => /^12\/4（.）、運動なし$/.test(s || ""), meal: (s) => s.includes("トースト") && !s.includes("カレー") };
  for (const [k, name] of PARTS) {
    await part(p, k);
    const r = await row(p), h = await head(p), s = await said[k](p);
    ok(r === "button.dp-btn:2026/12/04" && h.steps === 0 && !/前日|翌日/.test(h.words) && h.shown && h.left !== null && Math.abs(h.left) <= 1 && todays[k](s),
      `1. ${name}: the day alone (2026/12/04), no 前日 and 翌日, lined up with the title; today's there`, { r, h, s: String(s).slice(0, 120) });
  }

  // 2. pressed (on 運動): 日付を選ぶ, the wheels at today, the days past today paler; no sideways scroll
  await part(p, "workout");
  await p.click("#sec-diet .datenav .dp-btn"); await wait(p, 700);
  let w = await wheels(p);
  ok(w.open && w.title === "日付を選ぶ" && JSON.stringify(w.labels) === '["年","月","日"]' && JSON.stringify(w.band) === '["2026年","12月","4日"]'
    && JSON.stringify(w.paleDays) === JSON.stringify(Array.from({ length: 27 }, (_, i) => i + 5)) && !w.wide,
    "2. the day pressed: 日付を選ぶ, the year, the month and the day on wheels at 2026年12月4日, 5日〜31日 paler, no sideways scroll", w);
  // 3. no キャンセル (taken out at the user's call, 2026-12-16, tools/REMOVED.md; dpnocancel); a tap above the sheet: as it was
  const noCancel = (await p.evaluate(() => document.getElementById("sheetCancel").hidden && ![...document.querySelectorAll("#daySheet button")].some((x) => x.offsetParent && /キャンセル/.test(x.textContent))));
  await p.mouse.click(200, 40); await wait(p, 800);
  ok(noCancel && (await dayOn(p, "#sec-diet")) === today && !(await p.evaluate(() => document.getElementById("daySheet").open)) && (await row(p)) === "button.dp-btn:2026/12/04", "3. no キャンセル; a tap above the sheet: as it was");

  // 4. turned to 11月28日 and 完了: that day on 運動, からだ and 食事; the row the day alone (its きょうへ: taken out, 2026-12-17)
  await goDay(p, "2026-11-28", "#sec-diet");
  const thatDay = { weight: (s) => s === "61.4", workout: (s) => /^11\/28（.）、ラン 5 km$/.test(s || ""), meal: (s) => s.includes("カレー") && !s.includes("トースト") };
  for (const [k, name] of [PARTS[1], PARTS[0], PARTS[2]]) {
    await part(p, k);
    const r = await row(p), s = await said[k](p);
    ok(r === "button.dp-btn:2026/11/28" && thatDay[k](s), `4. 11月28日 picked on the wheels: ${name} at that day; the day alone, no きょうへ`, { r, s: String(s).slice(0, 120) });
  }
  // 5. today again on the wheels (食事 today's)
  await goDay(p, today, "#sec-diet");
  ok((await dayOn(p, "#sec-diet")) === today && (await row(p)) === "button.dp-btn:2026/12/04" && todays.meal(await said.meal(p)), "5. today on the wheels: today, the day alone", await row(p));
  // 6. the keyboard: Enter on the day opens it, Esc shuts it, the keyboard back on the day
  await p.focus("#sec-diet .datenav .dp-btn"); await p.keyboard.press("Enter"); await wait(p, 700);
  w = await wheels(p);
  await p.keyboard.press("Escape"); await wait(p, 800);
  const back = await p.evaluate(() => document.activeElement === document.querySelector("#sec-diet .datenav .dp-btn"));
  ok(w.open && back, "6. Enter opens it, Esc: the keyboard back on the day", { open: w.open, back });

  // 7. 日記's and 勉強's rows as before, ルーティーン's the day alone
  const others = { journal: await row(p, "#sec-journal"), study: await row(p, "#sec-study"), routine: await row(p, "#sec-routine") };
  ok(others.journal === "button.dp-btn:2026/12/04" && others.study === "button.dp-btn:2026/12/04" && others.routine === "button.dp-btn:2026/12/04",
    "7. 日記's row: the day alone (its 前日 and 翌日 taken out 2026-12-13, its きょう 2026-12-19); 勉強's and ルーティーン's the day alone (勉強's 前日, 翌日 and きょう taken out 2026-12-12)", others);
  // 8. the records as they were
  ok((await kept(p)) === KEPT, "8. the weights, the runs and the meals as they were", await kept(p));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 9. a narrow screen (320): the row on one line inside the page (on another day too), the wheels inside it, no sideways scroll
  const n = await device(b, { viewport: { width: 320, height: 640 } });
  await seed(n, DATA, "diet"); await wait(n, 900);
  await part(n, "meal");
  await goDay(n, "2026-11-28", "#sec-diet");
  const nr = await n.evaluate(() => { const kids = [...document.querySelectorAll("#sec-diet .datenav > *")].map((x) => x.getBoundingClientRect());
    return { wide: document.documentElement.scrollWidth > innerWidth, n: kids.length, inside: kids.every((r) => r.left >= 0 && r.right <= innerWidth), line: kids.every((r) => Math.abs((r.top + r.bottom) / 2 - (kids[0].top + kids[0].bottom) / 2) <= 2) }; });
  await n.click("#sec-diet .datenav .dp-btn"); await wait(n, 700);
  const nw = await wheels(n);
  const fit = await n.evaluate(() => { const c = document.getElementById("dpWheels").getBoundingClientRect();
    return [...document.querySelectorAll("#dpWheels .wheel-col")].every((x) => { const r = x.getBoundingClientRect(); return r.left >= c.left - 1 && r.right <= c.right + 1; }); });
  ok(!nr.wide && nr.n === 1 && nr.inside && nr.line && JSON.stringify(nw.band) === '["2026年","11月","28日"]' && fit && !nw.wide,
    "9. a narrow screen: the day alone inside the page, the wheels inside it, no sideways scroll", { nr, band: nw.band, fit, wide: nw.wide });
  ok(!n.errs.length && !n.real.length, "no page errors there, the real notification server never asked", { errs: n.errs, real: n.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
