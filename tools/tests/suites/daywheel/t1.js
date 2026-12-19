// 日記・からだ・勉強's day on wheels (the user's call, 2026-12-03: 「全部やって」 to the offers, one of them 「日記・からだ・勉強
// の日付も、ドラムロールで選ぶ形にするか」). On each of the three pages the date row is 前日, the day as a button (2026/12/03),
// 翌日 and きょう (none on ダイエット's), and no date field in any date row; the day pressed opens 日付を選ぶ with the year,
// the month and the day on wheels at the day on show, the days past today paler; turned and 完了, the page is at that day
// (that day's 日記, weight, 勉強), its row 前日, the day, 翌日 and きょうへ; 前日, 翌日 and きょうへ as before; a tap above the sheet
// leaves it as it was (キャンセル, which did the same: taken out, 2026-12-16); opened by the keyboard and shut with Esc, the keyboard back on that page's day. ルーティーン's day on wheels
// as before. A narrow screen too: no sideways scroll; no errors; the real notification server never asked. (ダイエット's
// 前日 and 翌日 (からだ・運動・食事): taken out at the user's call, 2026-12-04, tools/REMOVED.md (dietdaywheel): its row the
// day alone, and きょうへ on another day; its 11月27日 picked on the wheels. 勉強's 前日, 翌日 and きょう: taken out at the
// user's call too, 2026-12-12, tools/REMOVED.md (stnodaystep): its row the day alone as ダイエット's. 日記's きょうへ: taken out at
// the user's call, 2026-12-13, tools/REMOVED.md (jnnotoday), and its 前日, 翌日 and きのう too, 2026-12-13 (jnnosteps): its row
// the day alone (きょう beside it today: taken out at the user's call too, 2026-12-19, jnnodevicewords), its 11月27日 and today picked on the wheels. ダイエット's きょうへ: taken out at
// the user's call too, 2026-12-17, tools/REMOVED.md (dietnotoday): its row the day alone on any day, today picked on the
// wheels. 勉強's きのう and きょうへ: taken out at the user's call too, 2026-12-19, tools/REMOVED.md (stnoemptyclock): its row
// the day alone on any day, as the others)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { goDay, dayOn } = require("../rtdaywheel/pick");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03", T = (d, hm = "21:00") => Date.parse(`${d}T${hm}:00+09:00`);
const DATA = {
  journal: [{ id: "2026-11-28", text: "11月28日の日記", updatedAt: T("2026-11-28") }, { id: "2026-11-27", text: "11月27日の日記", updatedAt: T("2026-11-27") }],
  weights: [{ id: "2026-11-28", kg: 61.4, createdAt: T("2026-11-28", "07:00") }, { id: "2026-11-27", kg: 61.9, createdAt: T("2026-11-27", "07:00") }],
  subjects: [{ id: "en", name: "英語", color: "blue", order: 0, createdAt: T("2026-08-01") }],
  study: [{ id: "s1", date: "2026-11-28", subjectId: "en", minutes: 45, note: "関係代名詞", createdAt: T("2026-11-28") }, { id: "s2", date: "2026-11-27", subjectId: "en", minutes: 30, note: "不定詞", createdAt: T("2026-11-27") }],
  routines: [{ id: "r1", name: "ストレッチ", createdAt: T("2026-10-01") }],
};
const wait = (p, ms) => p.waitForTimeout(ms);
// a page's date row: what is in it ("tag.class:words")
const row = (p, sec) => p.evaluate((sec) => { const n = document.querySelector(sec + " .datenav");
  return n ? [...n.children].map((x) => x.tagName.toLowerCase() + (x.classList.contains("dp-btn") ? ".dp-btn" : "") + ":" + (x.textContent.trim() || x.value || "")).join("|") : null; }, sec);
// the day's own things on each page
const said = {
  "#sec-journal": (p) => p.inputValue("#journalText"),
  "#sec-diet": (p) => p.inputValue("#wtInput"), // (the day's weight in its field, to change: 更新する)
  "#sec-study": (p) => p.evaluate(() => document.getElementById("studyList")?.innerText.replace(/\s+/g, " ").trim() ?? ""),
};
const wheels = (p) => p.evaluate(() => ({ open: !!document.getElementById("daySheet")?.open && !document.getElementById("dayPickView").hidden, title: document.getElementById("sheetTitle").textContent,
  band: [...document.querySelectorAll("#dpWheels .wheel-col")].map((c) => c.querySelector(".wheel-item.on")?.textContent ?? null),
  paleDays: [...document.querySelectorAll('#dpWheels [id^="dpD-"]')].filter((x) => x.classList.contains("off")).length, wide: document.documentElement.scrollWidth > innerWidth }));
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
  for (const [tab, sec, name, rel, d28, d27] of [
    ["journal", "#sec-journal", "日記", true, "11月28日の日記", "11月27日の日記"],
    ["diet", "#sec-diet", "からだ", false, "61.4", "61.9"],
    ["study", "#sec-study", "勉強", true, "関係代名詞", "不定詞"]]) {
    const p = await device(b);
    // (no 前日 nor 翌日 on any: ダイエット's taken out 2026-12-04; 勉強's, with its きょう, 2026-12-12; 日記's, with its きのう and
    // きょうへ, 2026-12-13, and its きょう, 2026-12-19)
    // (勉強's きょうへ: taken out at the user's call, 2026-12-19, tools/REMOVED.md (stnoemptyclock): the day alone on all three)
    const jn = tab === "journal", alone = true;
    const rowToday = "button.dp-btn:2026/12/03";
    await seed(p, DATA, tab); await wait(p, 1000);
    // 1. today: 前日, the day, 翌日, きょう; no date field in any date row
    let r = await row(p, sec);
    const fields = await p.evaluate(() => document.querySelectorAll(".datenav input").length);
    ok(r === rowToday && fields === 0,
      `1. ${name}: the day (2026/12/03) alone, no 前日 nor 翌日; no date field in any date row`, { r, fields });
    if (tab === "journal") await p.screenshot({ path: out + "/daywheel-journal.png", clip: { x: 0, y: 0, width: 390, height: 300 } });
    // 2. pressed: 日付を選ぶ, the wheels at today, the days past today paler
    await p.click(sec + " .datenav .dp-btn"); await wait(p, 700);
    let w = await wheels(p);
    ok(w.open && w.title === "日付を選ぶ" && JSON.stringify(w.band) === '["2026年","12月","3日"]' && w.paleDays === 28 && !w.wide, `2. ${name}: the day pressed opens 日付を選ぶ, the wheels at 2026年12月3日, the days past it paler`, w);
    if (tab === "diet") await p.screenshot({ path: out + "/daywheel-diet-sheet.png" });
    // 3. no キャンセル (taken out at the user's call, 2026-12-16, tools/REMOVED.md; dpnocancel); a tap above the sheet: as it was
    const noCancel = (await p.evaluate(() => document.getElementById("sheetCancel").hidden && ![...document.querySelectorAll("#daySheet button")].some((x) => x.offsetParent && /キャンセル/.test(x.textContent))));
    await p.mouse.click(200, 40); await wait(p, 800);
    ok(noCancel && (await dayOn(p, sec)) === today && !(await p.evaluate(() => document.getElementById("daySheet").open)), `3. ${name}: no キャンセル; a tap above the sheet, as it was`);
    // 4. turned to 11/28 and 完了: that day, its things; the row the day (and きょうへ on 勉強's alone)
    await goDay(p, "2026-11-28", sec);
    r = await row(p, sec);
    let s = await said[sec](p);
    // (日記's きょうへ, 前日, 翌日 and きのう: taken out at the user's call, 2026-12-13, tools/REMOVED.md (jnnotoday, jnnosteps))
    // (ダイエット's きょうへ: taken out at the user's call, 2026-12-17, tools/REMOVED.md (dietnotoday))
    ok(r === (alone ? "button.dp-btn:2026/11/28" : "button.dp-btn:2026/11/28|button:きょうへ") && s.includes(d28) && !s.includes(d27),
      `4. ${name}: turned to 11月28日 and 完了: that day's (${d28}); ${alone ? "the day alone" : "the day, きょうへ"}`, { r, s: s.slice(0, 120) });
    // 5. 11月27日 on the wheels (no 前日 nor 翌日 on any), and back to today: 日記's and ダイエット's on the wheels, 勉強's with きょうへ
    await goDay(p, "2026-11-27", sec);
    s = await said[sec](p);
    ok((await dayOn(p, sec)) === "2026-11-27" && s.includes(d27) && (await row(p, sec)) === "button.dp-btn:2026/11/27" + (alone ? "" : "|button:きょうへ"), `5. ${name}: 11月27日 on the wheels (${d27}), no 前日 nor 翌日`, { s: s.slice(0, 120), r: await row(p, sec) });
    if (alone) await goDay(p, today, sec);
    else { await p.click(sec + " .datenav .chip-btn"); await wait(p, 600); }
    ok((await dayOn(p, sec)) === today && (await row(p, sec)) === rowToday, `5. ${name}: ${alone ? "today on the wheels" : "きょうへ: today"}`, await row(p, sec));
    // 6. the keyboard: Enter on the day opens it, Esc shuts it, the keyboard back on this page's day
    await p.focus(sec + " .datenav .dp-btn"); await p.keyboard.press("Enter"); await wait(p, 700);
    w = await wheels(p);
    await p.keyboard.press("Escape"); await wait(p, 800);
    const back = await p.evaluate((sec) => document.activeElement === document.querySelector(sec + " .datenav .dp-btn"), sec);
    ok(w.open && back, `6. ${name}: Enter opens it, Esc: the keyboard back on ${name}'s day`, { open: w.open, back });
    ok(!p.errs.length && !p.real.length, `${name}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
    await p.context().close();
  }
  // 7. ルーティーン's day on wheels as before
  const q = await device(b);
  await seed(q, DATA, "routine"); await wait(q, 900);
  ok((await row(q, "#sec-routine")) === "button.dp-btn:2026/12/03", "7. ルーティーン's: the day alone, as before", await row(q, "#sec-routine"));
  await goDay(q, "2026-11-28");
  ok((await row(q, "#sec-routine")) === "button.dp-btn:2026/11/28" && (await q.evaluate(() => document.getElementById("rtHead").textContent)) === "11月28日（土）のルーティーン", "7. ルーティーン's: turned to 11月28日, that day's", await row(q, "#sec-routine"));
  await q.context().close();
  // ---- 8. a narrow screen (320): the rows and the wheels fit, no sideways scroll
  const n = await device(b, { viewport: { width: 320, height: 640 } });
  await seed(n, DATA, "study"); await wait(n, 900);
  await goDay(n, "2026-12-02", "#sec-study"); // (勉強's 前日: taken out 2026-12-12)
  const nr = await n.evaluate(() => ({ wide: document.documentElement.scrollWidth > innerWidth, kids: [...document.querySelectorAll("#sec-study .datenav > *")].every((x) => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }) }));
  await n.click("#sec-study .datenav .dp-btn"); await wait(n, 700);
  const nw = await wheels(n);
  const fit = await n.evaluate(() => { const c = document.getElementById("dpWheels").getBoundingClientRect(); return [...document.querySelectorAll("#dpWheels .wheel-col")].every((x) => { const r = x.getBoundingClientRect(); return r.left >= c.left - 1 && r.right <= c.right + 1; }); });
  ok(!nr.wide && nr.kids && JSON.stringify(nw.band) === '["2026年","12月","2日"]' && fit && !nw.wide, "8. a narrow screen: the row inside the page, the wheels inside the card, no sideways scroll", { nr, band: nw.band, fit, wide: nw.wide });
  await n.screenshot({ path: out + "/daywheel-narrow.png" });
  ok(!n.errs.length && !n.real.length && !q.errs.length && !q.real.length, "no page errors there, the real notification server never asked", { errs: [...n.errs, ...q.errs], real: [...n.real, ...q.real] });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
