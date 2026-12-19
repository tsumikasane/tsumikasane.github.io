// 日記's きょうへ on another day: taken out (the user's call, 2026-12-13: 「「きょうへ」ボタンを表示する機能を削除して」,
// tools/REMOVED.md). (Its 前日, 翌日 and きのう: taken out at the user's call too, 2026-12-13 (jnnosteps): its row the day
// alone; きょう beside it today: taken out at the user's call too, 2026-12-19, jnnodevicewords.) Today: the day alone; the day before on the wheels: that day's 日記, no きょうへ; another
// day on the wheels: that day's 日記, no きょうへ anywhere in 日記's row; back to today on the wheels: today's 日記, the row
// as today's. 勉強's きょうへ kept (another day: the day and きょうへ; きょうへ back to today); ダイエット's taken out at the
// user's call too, 2026-12-17, tools/REMOVED.md (dietnotoday): another day the day alone. No errors; the
// real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
const { goDay, dayOn } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-13", T = (d, hm = "21:00") => Date.parse(`${d}T${hm}:00+09:00`);
const DATA = {
  journal: [{ id: "2026-12-13", text: "例の日記A", updatedAt: T("2026-12-13", "08:00") }, { id: "2026-12-12", text: "例の日記B", updatedAt: T("2026-12-12") },
    { id: "2026-11-28", text: "例の日記C", updatedAt: T("2026-11-28") }, { id: "2026-11-29", text: "例の日記D", updatedAt: T("2026-11-29") }],
  weights: [{ id: "2026-11-28", kg: 61.4, createdAt: T("2026-11-28", "07:00") }],
  subjects: [{ id: "en", name: "英語", color: "blue", order: 0, createdAt: T("2026-08-01") }],
  study: [{ id: "s1", date: "2026-11-28", subjectId: "en", minutes: 45, note: "単語帳", createdAt: T("2026-11-28") }],
};
const wait = (p, ms) => p.waitForTimeout(ms);
const row = (p, sec = "#sec-journal") => p.evaluate((sec) => { const n = document.querySelector(sec + " .datenav");
  return n ? [...n.children].map((x) => x.tagName.toLowerCase() + (x.classList.contains("dp-btn") ? ".dp-btn" : "") + ":" + (x.textContent.trim() || x.value || "")).join("|") : null; }, sec);
const noToday = (p) => p.evaluate(() => { const n = document.querySelector("#sec-journal .datenav");
  return !n.querySelector(".chip-btn") && !/きょうへ/.test(n.textContent) && ![...document.querySelectorAll("#sec-journal button")].some((x) => x.offsetParent && x.textContent.trim() === "きょうへ"); });
async function device(b) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  await seed(p, DATA, "journal"); await wait(p, 1000);
  // 1. today: as before
  let r = await row(p);
  ok(r === "button.dp-btn:2026/12/13" && (await p.inputValue("#journalText")) === "例の日記A", "1. today: the day alone (its きょう taken out, 2026-12-19); today's 日記", r);
  // 2. the day before on the wheels: no きょうへ
  await goDay(p, "2026-12-12", "#sec-journal"); await wait(p, 400);
  r = await row(p);
  ok(r === "button.dp-btn:2026/12/12" && (await noToday(p)) && (await p.inputValue("#journalText")) === "例の日記B",
    "2. 12/12 on the wheels: the day, no きょうへ; that day's 日記", { r, t: await p.inputValue("#journalText") });
  // 3. another day on the wheels: the day alone
  await goDay(p, "2026-11-28", "#sec-journal"); await wait(p, 400);
  r = await row(p);
  ok(r === "button.dp-btn:2026/11/28" && (await noToday(p)) && (await p.inputValue("#journalText")) === "例の日記C",
    "3. 11/28 on the wheels: the day alone, no きょうへ; that day's 日記", { r, t: await p.inputValue("#journalText") });
  // 4. a day on, on the wheels: still no きょうへ
  await goDay(p, "2026-11-29", "#sec-journal"); await wait(p, 400);
  r = await row(p);
  ok(r === "button.dp-btn:2026/11/29" && (await noToday(p)) && (await p.inputValue("#journalText")) === "例の日記D",
    "4. 11/29 on the wheels: no きょうへ; that day's 日記", { r, t: await p.inputValue("#journalText") });
  // 5. back to today on the wheels
  await goDay(p, today, "#sec-journal"); await wait(p, 400);
  r = await row(p);
  ok((await dayOn(p, "#sec-journal")) === today && r === "button.dp-btn:2026/12/13" && (await p.inputValue("#journalText")) === "例の日記A",
    "5. today on the wheels: today's row and 日記", r);
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 6. 勉強's きょうへ kept; ダイエット's taken out (2026-12-17): the day alone, today on the wheels
  for (const [tab, sec, name] of [["diet", "#sec-diet", "ダイエット"], ["study", "#sec-study", "勉強"]]) {
    const q = await device(b);
    await seed(q, DATA, tab); await wait(q, 1000);
    await goDay(q, "2026-11-28", sec); await wait(q, 400);
    const r1 = await row(q, sec);
    if (tab === "diet") await goDay(q, "2026-12-13", sec); else { await q.click(sec + " .datenav .chip-btn"); await wait(q, 600); }
    const r2 = await row(q, sec);
    ok(r1 === "button.dp-btn:2026/11/28" + (tab === "diet" ? "" : "|button:きょうへ") && r2 === "button.dp-btn:2026/12/13",
      tab === "diet" ? `6. ${name}: another day the day alone (きょうへ taken out); today on the wheels` : `6. ${name}: another day the day and きょうへ; きょうへ back to today, kept`, { r1, r2 });
    ok(!q.errs.length && !q.real.length, `no page errors on ${name}, the real notification server never asked`, { errs: q.errs, real: q.real });
    await q.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
