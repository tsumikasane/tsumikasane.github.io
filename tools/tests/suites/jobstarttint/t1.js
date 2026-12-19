// 家計簿 バイト's 「バイト先を決める」 (with no バイト先 yet) made a light green capsule as 案B (.btn.tint), at the user's call,
// 2026-12-20: 「「バイト先を決める」のボタンを薄緑色のボタンに修正して」 (a deep green bar across the card till then). The same
// ground and ink as the app's other light green capsules, at least 40px high, as wide as its words and at the card's left,
// under the words above it (時給や締め日を決めると、… as they were). Pressed, what it did before: バイトの設定, one blank
// バイト先, its 時給 there to type in. 320 wide and dark: the same, nothing out sideways. No errors; the real notification
// server never asked. Nothing is recorded but the empty page
const { chromium } = require("playwright");
const { phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const shot = (p, sel, name) => process.env.SHOTS ? p.locator(sel).screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
const DAY = "2026-12-20";
async function device(b, o = {}) {
  const p = await phone(b, new Date(`${DAY}T07:30:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, {}, "money"); await wait(p, 800);
  await p.click('#moneyParts button[data-part="job"]'); await wait(p, 600);
  return p;
}
// the button: words, classes, ground and ink against a light green capsule of the app's own (made beside it and taken away),
// height, width and left edge against the card's, the words above it; sideways scroll
const look = (p) => p.evaluate(() => {
  const c = document.getElementById("jobSum"), btn = [...c.querySelectorAll("button")].find((x) => x.textContent.trim() === "バイト先を決める");
  if (!btn) return { missing: true, text: c.textContent.trim().slice(0, 80) };
  const ref = document.createElement("button"); ref.className = "btn tint"; ref.textContent = "見本"; c.append(ref);
  const cs = (x) => { const s = getComputedStyle(x); return { bg: s.backgroundColor, ink: s.color }; };
  const r = cs(ref); ref.remove();
  const q = btn.getBoundingClientRect(), k = c.getBoundingClientRect(), pad = parseFloat(getComputedStyle(c).paddingLeft);
  const said = c.querySelector(".job-start");
  return { cls: btn.className, ...cs(btn), ref: r, h: Math.round(q.height), w: Math.round(q.width), cardW: Math.round(k.width),
    left: Math.round(q.left - k.left - pad), inCard: q.left >= k.left && q.right <= k.right && q.top >= k.top && q.bottom <= k.bottom,
    said: said ? said.textContent.trim() : null, under: said ? Math.round(q.top - said.getBoundingClientRect().bottom) : null,
    side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
});
const tint = (v) => !v.missing && /\bbtn\b/.test(v.cls) && /\btint\b/.test(v.cls) && !/\blink-btn\b/.test(v.cls)
  && v.bg === v.ref.bg && v.ink === v.ref.ink && v.h >= 40 && v.w < v.cardW - 80 && Math.abs(v.left) <= 1 && v.inCard
  && v.said === "時給や締め日を決めると、働いた時間から給料の見込みが出ます。" && v.under >= 0 && v.side <= 0;
const clean = (p, m) => ok(!p.errs.length && !p.real.length, `${m}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });

(async () => {
  const b = await chromium.launch();
  // 1. バイト, no バイト先, 393 wide: a light green capsule as wide as its words, at the left, under the words
  let p = await device(b);
  const v = await look(p);
  ok(tint(v), "1. バイト先を決める: a light green capsule (.btn.tint), the same ground and ink as the others, as wide as its words at the card's left, under 時給や締め日を決めると、…", v);
  await shot(p, "#jobSum", "jobstarttint");

  // 2. pressed: バイトの設定, one blank バイト先, its 時給 there to type in
  await p.locator("#jobSum button", { hasText: "バイト先を決める" }).click(); await wait(p, 700);
  const s = await p.evaluate(() => ({ open: document.getElementById("daySheet").open, forms: document.querySelectorAll('#jobForms [data-f="wage"]').length,
    wage: !!document.querySelector('#jobForms [data-f="wage"]') && document.querySelector('#jobForms [data-f="wage"]').getClientRects().length > 0 }));
  ok(s.open && s.forms === 1 && s.wage, "2. pressed: バイトの設定, one blank バイト先, its 時給 there to type in, as before", s);
  clean(p, "1-2");
  await p.context().close();

  // 3. 320 wide, dark: the same capsule, its own dark ground or ink, nothing out sideways
  p = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const w = await look(p);
  ok(tint(w), "3. 320 wide, dark: the same light green capsule, at the left, inside the card, nothing out sideways", w);
  ok(w.bg !== v.bg || w.ink !== v.ink, "3. dark: its own ground or ink, as the app's other light green capsules", { light: v, dark: w });
  await shot(p, "#jobSum", "jobstarttint-dark");
  clean(p, "3");

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
