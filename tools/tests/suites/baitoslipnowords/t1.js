// 家計簿 バイト, 「○月分の給料明細の写真」 (the user's calls, 2026-12-20): 「写真を入れる」 made a light green capsule as 案B
// (.btn.tint; a deep green .btn.sm till then); with no photo, 「まだありません。紙の給料明細を撮っておくと、ここで見返せます。」
// taken out, and under the button 「写真はこの端末だけに残ります（同期はしません）。」 too. The values here are made up (カフェ,
// 時給 1,000円; a 2 × 2 picture). 1. 393 light, opened, no photo: no such words, the empty list hidden (no gap over the button),
// the button the same ground and ink as the app's other light green capsules, at least 40px high, as wide as its words at the
// card's left, little room under it. 2. pressed: the picker for a photo; one put in: the list shows it, the heading says
// （1）, still no words. 3. November: no photo there, the list hidden again, no words; and 勤務カレンダー, no shift in the
// month, without 「この月の勤務はまだありません。」 (the user's call, 2026-12-20 too), its 30 days there and a day pressed
// still opening with この日に勤務を入れる. 4. 320 wide, dark: the same capsule with its own dark ground or ink, nothing out
// sideways. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { phone, seed } = require("./lib");
const { stepMoneyMonth } = require("../r17/moneymonth");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const shot = (p, sel, name) => process.env.SHOTS ? p.locator(sel).screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
// a 2 × 2 PNG
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==", "base64");
const T0 = Date.parse("2026-11-01T09:00:00+09:00");
const DATA = {
  shifts: [{ id: "a", date: "2026-12-05", start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T0 }],
  settings: [{ id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, cutoff: 0, payday: 25, color: "blue" }], updatedAt: T0 }],
  expenses: [],
};
const WORDS = /まだありません|紙の給料明細|ここで見返せます|この端末だけ|同期はしません/;
async function device(b, o = {}) {
  const p = await phone(b, new Date("2026-12-20T07:30:00+09:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "money"); await wait(p, 800);
  await p.click('#moneyParts button[data-part="job"]'); await wait(p, 700);
  await p.locator("#bt14Slips summary").scrollIntoViewIfNeeded();
  await p.click("#bt14Slips summary"); await wait(p, 500);
  return p;
}
const look = (p) => p.evaluate(() => {
  const c = document.getElementById("bt14Slips"), btn = [...c.querySelectorAll("button")].find((x) => x.textContent.trim() === "写真を入れる");
  const list = document.getElementById("bt14SlipList"), head = document.getElementById("bt14SlipHead");
  const out = { open: c.open, text: c.innerText.replace(/\s+/g, " ").trim(), subs: c.querySelectorAll("p").length, listShown: list.getClientRects().length > 0,
    imgs: list.querySelectorAll("img").length, head: head.textContent.trim(), side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  if (!btn) return { ...out, missing: true };
  const ref = document.createElement("button"); ref.className = "btn tint"; ref.textContent = "見本"; c.append(ref);
  const cs = (x) => { const s = getComputedStyle(x); return { bg: s.backgroundColor, ink: s.color }; };
  const r = cs(ref); ref.remove();
  const q = btn.getBoundingClientRect(), k = c.getBoundingClientRect(), h = head.getBoundingClientRect();
  return { ...out, cls: btn.className, ...cs(btn), ref: r, h: Math.round(q.height), w: Math.round(q.width), cardW: Math.round(k.width),
    left: Math.round(q.left - h.left - parseFloat(getComputedStyle(head).paddingLeft)), overGap: Math.round(q.top - h.bottom), underGap: Math.round(k.bottom - q.bottom),
    inCard: q.left >= k.left && q.right <= k.right && q.top >= k.top && q.bottom <= k.bottom };
});
const tint = (v) => !v.missing && /\bbtn\b/.test(v.cls) && /\btint\b/.test(v.cls) && !/\bsm\b|\blink-btn\b/.test(v.cls)
  && v.bg === v.ref.bg && v.ink === v.ref.ink && v.h >= 40 && v.w < v.cardW - 80 && v.inCard && v.side <= 0;
const clean = (p, m) => ok(!p.errs.length && !p.real.length, `${m}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });

(async () => {
  const b = await chromium.launch();
  // 1. no photo
  let p = await device(b);
  const v = await look(p);
  ok(v.open && !WORDS.test(v.text) && v.subs === 0, "1. no 「まだありません。紙の給料明細を…」, no 「写真はこの端末だけに…」", v.text);
  ok(!v.listShown && v.imgs === 0 && v.head === "12月分の給料明細の写真", "1. the empty list hidden; the heading as before", v);
  ok(tint(v) && Math.abs(v.left) <= 2 && v.overGap >= 0 && v.overGap <= 24 && v.underGap <= 24,
    "1. 写真を入れる: a light green capsule (.btn.tint), the same ground and ink as the others, as wide as its words at the card's left, just under the heading, little room under it", v);
  await shot(p, "#bt14Slips", "baitoslipnowords");
  // 2. pressed: the picker; a photo put in
  const [chooser] = await Promise.all([p.waitForEvent("filechooser", { timeout: 5000 }), p.locator("#bt14Slips button", { hasText: "写真を入れる" }).click()]);
  await chooser.setFiles({ name: "slip.png", mimeType: "image/png", buffer: PNG }); await wait(p, 1500);
  const w = await look(p);
  ok(w.listShown && w.imgs === 1 && w.head === "12月分の給料明細の写真（1）" && !WORDS.test(w.text) && w.subs === 0, "2. pressed: the picker; the photo in the list, （1） on the heading, still no words", w);
  await shot(p, "#bt14Slips", "baitoslipnowords-one");
  // 3. November: none there
  await stepMoneyMonth(p, -1); await wait(p, 600);
  const n = await look(p);
  ok(!n.listShown && n.imgs === 0 && n.head === "11月分の給料明細の写真" && !WORDS.test(n.text), "3. November: no photo, the list hidden, no words", n);
  const cal = await p.evaluate(() => { const c = document.getElementById("bt6Cal"); return { head: c.querySelector(".bt2-head")?.textContent, days: c.querySelectorAll(".bt6-d").length, subs: [...c.querySelectorAll("p.sub")].map((x) => x.textContent), text: c.innerText }; });
  ok(cal.head === "11月の勤務カレンダー" && cal.days === 30 && !/勤務はまだありません/.test(cal.text) && !cal.subs.length, "3. 勤務カレンダー, no shift in November: no 「この月の勤務はまだありません。」, its 30 days there", cal);
  await p.locator("#bt6Cal .bt6-d", { hasText: /^\s*12\s*$/ }).first().click(); await wait(p, 400);
  const day = await p.evaluate(() => ({ head: document.querySelector("#bt6Cal .bt6-cal-dayhead")?.textContent || "", add: [...document.querySelectorAll("#bt6Cal button")].some((x) => x.textContent.trim() === "この日に勤務を入れる") }));
  ok(day.head.startsWith("11月12日") && day.add, "3. a day pressed: the day and この日に勤務を入れる, as before", day);
  await shot(p, "#bt6Cal", "baitoslipnowords-cal");
  clean(p, "1-3");
  await p.context().close();

  // 4. 320 wide, dark
  p = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const d = await look(p);
  ok(tint(d) && !d.listShown && !WORDS.test(d.text), "4. 320 wide, dark: the same light green capsule, no words, nothing out sideways", d);
  ok(d.bg !== v.bg || d.ink !== v.ink, "4. dark: its own ground or ink, as the app's other light green capsules", { light: [v.bg, v.ink], dark: [d.bg, d.ink] });
  await shot(p, "#bt14Slips", "baitoslipnowords-dark");
  clean(p, "4");

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
