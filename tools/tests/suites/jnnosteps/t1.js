// 日記's 前日, 翌日 and きのう: taken out (the user's call, 2026-12-13: 「「前日 翌日 きのう」を表示する機能を削除して。ドラムロール
// 式のやつは残して」, tools/REMOVED.md). Today: the day alone (2026/12/13; きょう beside it: taken out, 2026-12-19, jnnodevicewords), no 前日 nor 翌日, the day
// lined up with the title; the day pressed: 日付を選ぶ on wheels at today, a tap above the sheet as it was (キャンセル: taken out, 2026-12-16); the day before on the
// wheels: the day alone (no きのう), that day's 日記; another day: the day alone, its 日記; the keyboard: Enter opens it, Esc
// back on the day; today on the wheels again. The 日記 kept. 320 and dark: inside the page, no sideways scroll; no errors;
// the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
const { goDay, dayOn } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-13", T = (d, hm = "21:00") => Date.parse(`${d}T${hm}:00+09:00`);
const DATA = {
  journal: [{ id: "2026-12-13", text: "例の日記A", updatedAt: T("2026-12-13", "08:00") }, { id: "2026-12-12", text: "例の日記B", updatedAt: T("2026-12-12") },
    { id: "2026-11-28", text: "例の日記C", updatedAt: T("2026-11-28") }],
};
const wait = (p, ms) => p.waitForTimeout(ms);
const row = (p) => p.evaluate(() => { const n = document.querySelector("#sec-journal .datenav");
  return n ? [...n.children].map((x) => x.tagName.toLowerCase() + (x.classList.contains("dp-btn") ? ".dp-btn" : "") + ":" + x.textContent.trim()).join("|") : null; });
const head = (p) => p.evaluate(() => { const b = document.querySelector("#sec-journal .datenav .dp-btn"), t = document.querySelector("#sec-journal .title-row");
  return { left: b && t ? Math.round(b.getBoundingClientRect().left - t.getBoundingClientRect().left) : null, steps: document.querySelectorAll("#sec-journal .navbtn").length,
    words: document.querySelector("#sec-journal .datenav")?.innerText.replace(/\s+/g, " ").trim() ?? "", shown: !!b && b.getClientRects().length > 0 }; });
const fits = (p) => p.evaluate(() => ({ wide: document.documentElement.scrollWidth > innerWidth,
  inside: [...document.querySelectorAll("#sec-journal .datenav > *")].every((x) => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }) }));
const text = (p) => p.inputValue("#journalText");
async function open(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "journal"); await wait(p, 1000);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await open(b);
  // 1. today: the day and きょう, no 前日 nor 翌日, lined up with the title
  let r = await row(p), h = await head(p);
  ok(r === "button.dp-btn:2026/12/13" && h.steps === 0 && !/前日|翌日|きのう/.test(h.words) && h.shown && Math.abs(h.left) <= 1 && (await text(p)) === "例の日記A",
    "1. today: the day (2026/12/13) and きょう, no 前日 nor 翌日, lined up with the title; today's 日記", { r, h });
  // 2. the day pressed: 日付を選ぶ on wheels at today; no キャンセル (2026-12-16, dpnocancel); a tap above the sheet: as it was
  await p.click("#sec-journal .datenav .dp-btn"); await wait(p, 700);
  const w = await p.evaluate(() => ({ open: !!document.getElementById("daySheet")?.open && !document.getElementById("dayPickView").hidden, title: document.getElementById("sheetTitle").textContent,
    band: [...document.querySelectorAll("#dpWheels .wheel-col")].map((c) => c.querySelector(".wheel-item.on")?.textContent ?? null) }));
  ok(w.open && w.title === "日付を選ぶ" && JSON.stringify(w.band) === '["2026年","12月","13日"]', "2. the day pressed: 日付を選ぶ, the wheels at 2026年12月13日", w);
  const noCancel = (await p.evaluate(() => document.getElementById("sheetCancel").hidden && ![...document.querySelectorAll("#daySheet button")].some((x) => x.offsetParent && /キャンセル/.test(x.textContent))));
  await p.mouse.click(200, 40); await wait(p, 800);
  ok(noCancel && (await row(p)) === "button.dp-btn:2026/12/13" && (await dayOn(p, "#sec-journal")) === today, "2. no キャンセル (taken out, 2026-12-16); a tap above the sheet: as it was", await row(p));
  // 3. the day before on the wheels: the day alone, no きのう
  await goDay(p, "2026-12-12", "#sec-journal"); await wait(p, 400);
  r = await row(p); h = await head(p);
  ok(r === "button.dp-btn:2026/12/12" && h.steps === 0 && !/前日|翌日|きのう|きょう/.test(h.words) && Math.abs(h.left) <= 1 && (await text(p)) === "例の日記B",
    "3. 12/12 on the wheels: the day alone, no きのう, 前日 nor 翌日; that day's 日記", { r, h, t: await text(p) });
  // 4. another day on the wheels: the day alone
  await goDay(p, "2026-11-28", "#sec-journal"); await wait(p, 400);
  r = await row(p);
  ok(r === "button.dp-btn:2026/11/28" && (await text(p)) === "例の日記C", "4. 11/28 on the wheels: the day alone; that day's 日記", { r, t: await text(p) });
  // 5. the keyboard: Enter on the day opens it, Esc shuts it, the keyboard back on the day
  await p.focus("#sec-journal .datenav .dp-btn"); await p.keyboard.press("Enter"); await wait(p, 700);
  const kOpen = await p.evaluate(() => !!document.getElementById("daySheet")?.open);
  await p.keyboard.press("Escape"); await wait(p, 800);
  const back = await p.evaluate(() => document.activeElement === document.querySelector("#sec-journal .datenav .dp-btn"));
  ok(kOpen && back, "5. Enter opens it, Esc: the keyboard back on the day", { kOpen, back });
  // 6. today on the wheels again
  await goDay(p, today, "#sec-journal"); await wait(p, 400);
  ok((await dayOn(p, "#sec-journal")) === today && (await row(p)) === "button.dp-btn:2026/12/13" && (await text(p)) === "例の日記A", "6. today on the wheels: the day alone; today's 日記", await row(p));
  // 7. the 日記 kept
  const kept = await p.evaluate(() => JSON.parse(localStorage.getItem("tsumikasane:journal") || "[]").map((x) => x.id + ":" + x.text).sort().join(","));
  ok(kept === "2026-11-28:例の日記C,2026-12-12:例の日記B,2026-12-13:例の日記A", "7. the 日記 kept", kept);
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 8. 320 and dark: the row inside the page, no sideways scroll
  const d = await open(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  let f = await fits(d), h2 = await head(d);
  ok(!f.wide && f.inside && Math.abs(h2.left) <= 1, "8. 320 dark, today: inside the page, lined up with the title", { f, h2 });
  await goDay(d, "2026-12-12", "#sec-journal"); await wait(d, 400);
  f = await fits(d);
  ok(!f.wide && f.inside && (await row(d)) === "button.dp-btn:2026/12/12", "8. 320 dark, 12/12: the day alone inside the page", { f, r: await row(d) });
  ok(!d.errs.length && !d.real.length, "no page errors there, the real notification server never asked", { errs: d.errs, real: d.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
