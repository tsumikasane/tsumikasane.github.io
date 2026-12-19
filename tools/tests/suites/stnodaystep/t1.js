// 勉強's date row: its 前日, 翌日 and きょう taken out (the user's call, 2026-12-12: 「「前日 翌日 きょう」を削除して」,
// tools/REMOVED.md). Today the row is the day alone (2026/12/12), no 前日, 翌日 nor きょう, lined up with the title; the day
// pressed opens 日付を選ぶ on wheels at it; the day before picked on the wheels: the day alone (its きのう and きょうへ beside
// it: taken out at the user's call, 2026-12-19, stnoemptyclock), that day's record; another day: the day alone, that day's
// record; today picked on the wheels: the day alone. 日記's row: the day alone (its きょう: taken out
// at the user's call, 2026-12-19, jnnodevicewords)
// (its 前日 and 翌日 taken out at the user's call too, 2026-12-13, tools/REMOVED.md (jnnosteps)). 320 and dark: no sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const at = (s) => new Date(s + "+09:00");
const T = (d) => at(d + "T21:00:00").getTime();
const DATA = {
  subjects: [{ id: "en", name: "英語", color: "blue", order: 0, createdAt: T("2026-08-01") }],
  study: [{ id: "s1", date: "2026-12-11", subjectId: "en", minutes: 45, note: "単語", createdAt: T("2026-12-11") },
    { id: "s2", date: "2026-12-05", subjectId: "en", minutes: 30, note: "単語帳", createdAt: T("2026-12-05") }],
};
async function open(b, o = {}) {
  const p = await phone(b, at("2026-12-12T19:42:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "study"); await p.waitForTimeout(900);
  return p;
}
// a page's date row: what is in it ("tag.dp-btn:words"); 勉強's: its day against the title, its steps, the words in its head
const row = (p, sec = "#sec-study") => p.evaluate((sec) => { const n = document.querySelector(sec + " .datenav");
  return n ? [...n.children].map((x) => x.tagName.toLowerCase() + (x.classList.contains("dp-btn") ? ".dp-btn" : "") + ":" + x.textContent.trim()).join("|") : null; }, sec);
const head = (p) => p.evaluate(() => { const b = document.querySelector("#sec-study .datenav .dp-btn"), t = document.querySelector("#sec-study .title-row");
  return { left: b && t ? Math.round(b.getBoundingClientRect().left - t.getBoundingClientRect().left) : null, steps: document.querySelectorAll("#sec-study .navbtn").length,
    words: document.querySelector("#sec-study .datenav")?.innerText.replace(/\s+/g, " ").trim() ?? "", shown: !!b && b.getClientRects().length > 0 }; });
const list = (p) => p.evaluate(() => document.getElementById("studyList")?.innerText.replace(/\s+/g, " ").trim() ?? "");
const fits = (p) => p.evaluate(() => ({ wide: document.documentElement.scrollWidth > innerWidth,
  inside: [...document.querySelectorAll("#sec-study .datenav > *")].every((x) => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }) }));
(async () => {
  const b = await chromium.launch();
  const p = await open(b);
  // 1. today: the day alone, no 前日, 翌日 nor きょう, lined up with the title
  let r = await row(p), h = await head(p);
  ok(r === "button.dp-btn:2026/12/12" && h.steps === 0 && !/前日|翌日|きょう/.test(h.words) && h.shown && Math.abs(h.left) <= 1,
    "1. today: the day alone (2026/12/12), no 前日, 翌日 nor きょう, lined up with the title", { r, h });
  // 2. the day pressed: 日付を選ぶ, on wheels at today; no キャンセル (2026-12-16, dpnocancel); a tap above the sheet: as it was
  await p.click("#sec-study .datenav .dp-btn"); await p.waitForTimeout(700);
  const w = await p.evaluate(() => ({ open: !!document.getElementById("daySheet")?.open && !document.getElementById("dayPickView").hidden, title: document.getElementById("sheetTitle").textContent,
    band: [...document.querySelectorAll("#dpWheels .wheel-col")].map((c) => c.querySelector(".wheel-item.on")?.textContent ?? null) }));
  ok(w.open && w.title === "日付を選ぶ" && JSON.stringify(w.band) === '["2026年","12月","12日"]', "2. the day pressed: 日付を選ぶ, the wheels at 2026年12月12日", w);
  const noCancel = (await p.evaluate(() => document.getElementById("sheetCancel").hidden && ![...document.querySelectorAll("#daySheet button")].some((x) => x.offsetParent && /キャンセル/.test(x.textContent))));
  await p.mouse.click(200, 40); await p.waitForTimeout(800);
  ok(noCancel && (await row(p)) === "button.dp-btn:2026/12/12", "2. no キャンセル (taken out, 2026-12-16); a tap above the sheet: as it was", await row(p));
  // 3. the day before, picked on the wheels: the day alone (its きのう and きょうへ: taken out, 2026-12-19), its record
  await goDay(p, "2026-12-11", "#sec-study");
  r = await row(p); let l = await list(p);
  ok(r === "button.dp-btn:2026/12/11" && /45 分/.test(l), "3. 12/11 on the wheels: the day alone (no きのう nor きょうへ); its record", { r, l: l.slice(0, 120) });
  ok((await head(p)).steps === 0, "3. still no 前日 nor 翌日");
  // 4. another day: the day alone (no きょうへ), its record
  await goDay(p, "2026-12-05", "#sec-study");
  r = await row(p); l = await list(p);
  ok(r === "button.dp-btn:2026/12/05" && /30 分/.test(l) && !/45 分/.test(l), "4. 12/05 on the wheels: the day alone (no きょうへ); its record", { r, l: l.slice(0, 120) });
  // 5. today picked on the wheels: the day alone
  await goDay(p, "2026-12-12", "#sec-study");
  ok((await row(p)) === "button.dp-btn:2026/12/12", "5. today on the wheels: the day alone", await row(p));
  // 6. 日記's row: the day alone (its 前日 and 翌日 taken out 2026-12-13, its きょう 2026-12-19)
  const j = await row(p, "#sec-journal");
  ok(j === "button.dp-btn:2026/12/12", "6. 日記's row: the day alone", j);
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 7. 320 and dark: the row inside the page on the day before too, no sideways scroll
  const d = await open(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  let f = await fits(d), h2 = await head(d);
  ok(!f.wide && f.inside && Math.abs(h2.left) <= 1, "7. 320 dark, today: inside the page, lined up with the title", { f, h2 });
  await goDay(d, "2026-12-11", "#sec-study");
  f = await fits(d);
  ok(!f.wide && f.inside && (await row(d)) === "button.dp-btn:2026/12/11", "7. 320 dark, 12/11: the day alone inside the page", { f, r: await row(d) });
  ok(!d.errs.length && !d.real.length, "no page errors there, the real notification server never asked", { errs: d.errs, real: d.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
