// ルーティーン's day on wheels (the user's call, 2026-12-03): 「ルーティーンページの「前日翌日きょう」を削除して。2026/12/03は
// ドラムロール式にしてほしい」. On ルーティーン's page: no 前日 and 翌日, no きょう beside the day; the day alone as the date
// field showed it (2026/12/03), lined up with the title. Pressed: the sheet 「日付を選ぶ」 with 完了 (キャンセル taken out, 2026-12-16), the 年月
// and the 日（曜日） on two wheels with the day on show in the band (案B, the user's call, 2026-12-27: 「案bで」; the year, the
// month and the day on three before), ending at today, no day past it, none paler; 年月 turned to a month without that day,
// its last; the day turned past its month's first, the 年月 follows; 完了 goes to the day in
// the band (by a turn or a row pressed), that day's checks there; Esc and a tap above the sheet leave it as it
// was; the keyboard back on the day after. The day alone on any day: きのう beside the day before and きょうへ on another
// day taken out too (the user's call, 2026-12-03: 「全部やって」 to the offers), today picked on the wheels as any day;
// years thirty back to this one, none ahead. The other pages' date rows: 日記's the day as here and きょう today (its
// きょうへ, 前日, 翌日 and きのう taken out at the user's call, 2026-12-13, tools/REMOVED.md); ダイエット's (からだ・運動・食事) the day alone,
// its 前日 and 翌日 taken out at the user's call (2026-12-04, tools/REMOVED.md) and its きょうへ too (2026-12-17); 勉強's the day alone too (its きのう and きょうへ taken out at the user's call, 2026-12-19). Narrow screens too: no sideways scroll;
// no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { goDay, turn } = require("./pick");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const DATA = {
  routines: [{ id: "r1", name: "ストレッチ", createdAt: T("2026-10-01") }, { id: "r2", name: "読書", createdAt: T("2026-10-01") }],
  routineDays: [{ id: "2026-11-30", done: ["r1"], updatedAt: T("2026-11-30", "21:00") }, { id: "2026-12-02", done: ["r1", "r2"], updatedAt: T("2026-12-02", "21:00") }],
};
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// ルーティーン's date row: what is in it, its words, the field's place against the title's
const row = (p) => p.evaluate(() => {
  const nav = document.querySelector("#sec-routine .datenav"), b = nav?.querySelector(".dp-btn"), t = document.querySelector("#sec-routine .title-row");
  return { kids: nav ? [...nav.children].map((x) => x.tagName.toLowerCase() + "." + (x.className || "") + ":" + x.textContent.trim()) : null,
    text: nav?.innerText.replace(/\s+/g, " ").trim() ?? null, left: b && t ? Math.round(b.getBoundingClientRect().left - t.getBoundingClientRect().left) : null,
    head: document.getElementById("rtHead")?.textContent ?? null, checked: [...document.querySelectorAll("#rtList li[data-rt].done")].map((li) => li.dataset.rt) };
});
// the wheels: what is in the band, the rows paler, the first 年月 and the last there, the sheet's title and bar
const wheels = (p) => p.evaluate(() => {
  const cols = [...document.querySelectorAll("#dpWheels .wheel-col")];
  return { open: !!document.getElementById("daySheet")?.open && !document.getElementById("dayPickView").hidden, title: document.getElementById("sheetTitle").textContent,
    bar: ["sheetCancel", "sheetDone"].filter((id) => !document.getElementById(id).hidden).map((id) => document.getElementById(id).textContent),
    labels: cols.map((c) => c.getAttribute("aria-label")), band: cols.map((c) => c.querySelector(".wheel-item.on")?.textContent ?? null),
    first: document.querySelector('#dpWheels [id^="dpYM-"]')?.id.slice(5) ?? null, last: ["dpYM-", "dpD-"].map((k) => [...document.querySelectorAll(`#dpWheels [id^="${k}"]`)].pop()?.id.slice(k.length) ?? null),
    pale: document.querySelectorAll("#dpWheels .wheel-item.off").length,
    wide: document.documentElement.scrollWidth > innerWidth || (document.getElementById("daySheet").scrollWidth > document.getElementById("daySheet").clientWidth + 1) };
});
async function device(b, hm = "10:00", opts = {}) {
  const p = await phone(b, at(hm, today), { deviceScaleFactor: 1, ...opts });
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
  await seed(p, DATA, "routine"); await wait(p, 900);

  // 1–2. today: the day alone, lined up with the title
  let g = await row(p);
  ok(JSON.stringify(g.kids) === JSON.stringify(["button.dp-btn:2026/12/03"]) && g.text === "2026/12/03" && !/前日|翌日|きょう/.test(g.text),
    "1. ルーティーン's date row: the day alone (2026/12/03), no 前日, 翌日 nor きょう", g);
  ok(g.left !== null && Math.abs(g.left) <= 1 && g.head === "きょうのルーティーン", "2. the day's field lined up with the title, the page today's", g);
  await p.screenshot({ path: out + "/rtdaywheel.png" });

  // 3–4. pressed: 日付を選ぶ, the wheels at today, ending at it; no sideways scroll
  await p.click("#sec-routine .datenav .dp-btn"); await wait(p, 700);
  let w = await wheels(p);
  ok(w.open && w.title === "日付を選ぶ" && JSON.stringify(w.bar) === '["完了"]' && JSON.stringify(w.labels) === '["年月","日"]' && JSON.stringify(w.band) === '["2026年12月","3日（木）"]',
    "3. pressed: 日付を選ぶ (完了 alone: its キャンセル taken out, 2026-12-16), the 年月 and the day on wheels, 2026年12月 and 3日（木） in the band", w);
  ok(w.first === "1996-01" && JSON.stringify(w.last) === '["2026-12","2026-12-03"]' && w.pale === 0 && !w.wide,
    "4. from 1996年1月 to this month, the days to today (none past it, none paler); no sideways scroll", w);
  await p.screenshot({ path: out + "/rtdaywheel-sheet.png" });

  // 5. a flick as far as it goes: today, the last there is
  await p.evaluate(() => { const c = document.querySelector('#dpWheels .wheel-col[aria-label="日"]'); c.scrollTop = c.scrollHeight; }); await wait(p, 900);
  w = await wheels(p);
  ok(JSON.stringify(w.band) === '["2026年12月","3日（木）"]', "5. the days turned as far as they go: 3日, today", w.band);

  // 6. 10月31日, the 年月 following; then 年月 to 11月, which hasn't a 31日: its last, 30日
  await turn(p, "dpD-2026-10-31"); await wait(p, 900);
  w = await wheels(p);
  ok(JSON.stringify(w.band) === '["2026年10月","31日（土）"]', "6. the day turned to 10月31日: the 年月 follows", w.band);
  await turn(p, "dpYM-2026-11"); await wait(p, 900);
  w = await wheels(p);
  ok(JSON.stringify(w.band) === '["2026年11月","30日（月）"]' && w.pale === 0, "6. 年月 to 11月 (no 31日 in it): 30日, its last", w);
  await p.screenshot({ path: out + "/rtdaywheel-nov.png" });

  // 7. 完了: that day, its checks; the day alone (its きょうへ: taken out at the user's call, 2026-12-03)
  await p.click("#sheetDone"); await wait(p, 800);
  g = await row(p);
  ok(g.head === "11月30日（月）のルーティーン" && JSON.stringify(g.kids) === JSON.stringify(["button.dp-btn:2026/11/30"]) && g.text === "2026/11/30" && JSON.stringify(g.checked) === '["r1"]',
    "7. 完了: 11月30日 on the page, ストレッチ checked that day as recorded; the day alone (no きょうへ)", g);
  ok(!(await p.evaluate(() => document.getElementById("daySheet").open)), "the sheet put away");

  // 8. a row pressed: 12月 2日 (the day before today): the day alone (its きのう and きょうへ: taken out, 2026-12-03)
  await p.click("#sec-routine .datenav .dp-btn"); await wait(p, 700);
  ok(JSON.stringify((await wheels(p)).band) === '["2026年11月","30日（月）"]', "8. pressed again: the day on show in the band");
  await p.click("#dpYM-2026-12"); await wait(p, 700); // (30日 isn't there yet in 12月: today, the last there is)
  ok(JSON.stringify((await wheels(p)).band) === '["2026年12月","3日（木）"]', "8. 12月 pressed on 11月30日: today, no day past it");
  await p.click("#dpD-2026-12-02"); await wait(p, 900);
  w = await wheels(p);
  ok(JSON.stringify(w.band) === '["2026年12月","2日（水）"]', "8. 12月 and 2日 pressed: in the band", w.band);
  await p.click("#sheetDone"); await wait(p, 800);
  g = await row(p);
  ok(g.head === "12月2日（水）のルーティーン" && JSON.stringify(g.kids) === JSON.stringify(["button.dp-btn:2026/12/02"]) && g.text === "2026/12/02" && JSON.stringify(g.checked.sort()) === '["r1","r2"]',
    "8. 完了: 12月2日, the day alone (no きのう nor きょうへ), both checked as recorded", g);

  // 9. Esc and a tap above the sheet: as it was (キャンセル, which did the same: taken out, 2026-12-16)
  for (const [how, go] of [["Esc", () => p.keyboard.press("Escape")], ["a tap above the sheet", () => p.mouse.click(200, 40)]]) {
    await p.click("#sec-routine .datenav .dp-btn"); await wait(p, 700);
    await turn(p, "dpYM-2025-01"); await wait(p, 600);
    await go(); await wait(p, 800);
    g = await row(p);
    ok(!(await p.evaluate(() => document.getElementById("daySheet").open)) && g.head === "12月2日（水）のルーティーン" && g.text.startsWith("2026/12/02"), `9. turned, then ${how}: the page as it was`, g);
  }

  // 10. the keyboard: Enter on the day opens it, the arrow keys turn a wheel, 完了 there, back on the day after
  await p.focus("#sec-routine .datenav .dp-btn"); await p.keyboard.press("Enter"); await wait(p, 700);
  await p.focus('#dpWheels .wheel-col[aria-label="日"]'); await p.keyboard.press("ArrowUp"); await wait(p, 600);
  ok(JSON.stringify((await wheels(p)).band) === '["2026年12月","1日（火）"]', "10. Enter opens it; ↑ on 日: 1日");
  await p.click("#sheetDone"); await wait(p, 800);
  g = await row(p);
  ok(g.head === "12月1日（火）のルーティーン" && g.text === "2026/12/01", "10. 完了: 12月1日", g);
  await p.focus("#sec-routine .datenav .dp-btn"); await p.keyboard.press("Enter"); await wait(p, 700); await p.keyboard.press("Escape"); await wait(p, 800);
  ok(await p.evaluate(() => document.activeElement?.classList.contains("dp-btn")), "10. Esc: the keyboard back on the day");

  // 11. today again on the wheels (no きょうへ: taken out at the user's call, 2026-12-03), the day alone
  ok(!(await p.$("#sec-routine .datenav .chip-btn")) && !(await p.$("#sec-routine .datenav .rel")), "11. no きょうへ nor きのう in ルーティーン's date row");
  await goDay(p, today);
  g = await row(p);
  ok(g.head === "きょうのルーティーン" && JSON.stringify(g.kids) === JSON.stringify(["button.dp-btn:2026/12/03"]), "11. today picked on the wheels: today's, the day alone", g);

  // 12. the helper the other suites use: to a day and back
  await goDay(p, "2026-10-31");
  g = await row(p);
  ok(g.head === "10月31日（土）のルーティーン" && g.text === "2026/10/31", "12. turned to 2026-10-31 and 完了: that day", g);

  // 13. the other pages' date rows: 日記's the day as here (on wheels since 2026-12-03, the user's call: the date field
  // before) alone, no きょうへ, 前日, 翌日 nor きのう (taken out at the user's call, 2026-12-13: 「「きょうへ」ボタンを表示する機能を
  // 削除して」 and 「「前日 翌日 きのう」を表示する機能を削除して」, tools/REMOVED.md); ダイエット's the day alone too (its 前日 and 翌日 taken out at the user's call, 2026-12-04, and its きょうへ, 2026-12-17,
  // tools/REMOVED.md); 勉強's the day alone too (its 前日, 翌日 and きょう taken out at the user's call, 2026-12-12, and its きのう
  // and きょうへ, 2026-12-19: 「93、94、95、96をお願い」, tools/REMOVED.md)
  const others = await p.evaluate(() => ["#sec-journal", "#sec-diet", "#sec-study"].map((s) => { const n = document.querySelector(s + " .datenav");
    return n ? [...n.children].map((x) => x.tagName.toLowerCase() + (x.classList.contains("dp-btn") ? ".dp-btn" : "") + ":" + (x.type === "date" ? x.value : x.textContent.trim())).join("|") : null; }));
  ok(others[0] === "button.dp-btn:2026/10/31"
    && others[1] === "button.dp-btn:2026/10/31" && others[2] === "button.dp-btn:2026/10/31",
    "13. 日記's, ダイエット's and 勉強's date rows: the day on wheels alone", others);
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });

  // ---- 14. a narrow screen (320): the field and the wheels fit, no sideways scroll; 日記's row: the day, きょう
  const q = await device(b, "10:00", { viewport: { width: 320, height: 640 } });
  await seed(q, DATA, "routine"); await wait(q, 900);
  await q.click("#sec-routine .datenav .dp-btn"); await wait(q, 700);
  w = await wheels(q);
  const fit = await q.evaluate(() => { const c = document.querySelector("#dpWheels .card, #dpWheels").getBoundingClientRect(); return [...document.querySelectorAll("#dpWheels .wheel-col")].every((x) => { const r = x.getBoundingClientRect(); return r.left >= c.left - 1 && r.right <= c.right + 1; }); });
  ok(JSON.stringify(w.band) === '["2026年12月","3日（木）"]' && fit && !w.wide, "14. a narrow screen: the two wheels inside the card, no sideways scroll", { band: w.band, fit, wide: w.wide });
  await q.screenshot({ path: out + "/rtdaywheel-narrow.png" });
  await q.keyboard.press("Escape"); await wait(q, 700);
  const jn = await q.evaluate(() => [...document.querySelectorAll("#sec-journal .datenav > *")].map((x) => x.textContent.trim() || x.value).join("|"));
  ok(jn === "2026/12/03", "14. 日記's row: the day (on wheels) alone (its 前日 and 翌日 taken out 2026-12-13, its きょう 2026-12-19)", jn);
  ok(!q.errs.length && !q.real.length, "no page errors there, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
