// バイト (the user's call, 2026-12-12: 「「1年の目安を決める」のボタンを薄緑色のボタンに修正して」): 「○年の給料」's 1年の目安を決める
// a light green capsule, as 案B (the same as the other light green buttons: 運動's 月の目標を決める, ToDo's 期限なしにする …),
// not a green text link. As wide as its words, at the card's left as the name over it; a 44px reach. Pressed, 設定 opens at
// 1年の目安 as before; with a mark set, no button (its bar instead). Light and dark, 320 wide: on one line, no sideways
// scroll; no errors; the real notification server never asked.
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const JOBS = [{ id: "j1", name: "例のバイト先", wage: 1000, fare: 0, cutoff: 0, payday: 25 }];
const SHIFTS = [{ id: "a1", jobId: "j1", date: "2026-11-20", start: "17:00", end: "22:00", rest: 0, createdAt: T0 }];
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, wall, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { shifts: SHIFTS, settings: [{ id: "jobs", items: JOBS, ...(wall ? { wall } : {}), updatedAt: T0 }] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900);
  return p;
}
// the button against a light green capsule drawn the same way (.btn.tint) on the same page
const look = (p) => p.evaluate(() => {
  const c = document.getElementById("jobYear"), b = [...c.querySelectorAll("button")].find((x) => x.innerText.trim() === "1年の目安を決める");
  if (!b) return null;
  const ref = document.createElement("button"); ref.className = "btn tint"; ref.textContent = "見本"; c.append(ref);
  const keys = ["backgroundColor", "color", "borderRadius", "fontSize", "fontWeight", "minHeight"], cs = getComputedStyle(b), rs = getComputedStyle(ref);
  const same = keys.filter((k) => cs[k] !== rs[k]).map((k) => [k, cs[k], rs[k]]);
  ref.remove();
  const r = b.getBoundingClientRect(), head = c.querySelector(".job-period").getBoundingClientRect(), cr = c.getBoundingClientRect(), after = getComputedStyle(b, "::after");
  const range = document.createRange(); range.selectNodeContents(b); const words = range.getBoundingClientRect();
  return { cls: b.className, bg: cs.backgroundColor, same, w: Math.round(r.width), words: Math.round(words.width), inner: Math.round(cr.width), left: Math.round(r.left - head.left),
    h: Math.round(r.height), reach: Math.round(r.height + 2 * Math.max(0, -parseFloat(after.top || "0"))), lines: Math.round(words.height / parseFloat(cs.lineHeight)), last: c.lastElementChild === b };
});

(async () => {
  const b = await chromium.launch();
  const p = await device(b, 0);

  // 1. a light green capsule, drawn as the other ones are; not a text link
  const l1 = await look(p);
  ok(l1 && /\bbtn\b/.test(l1.cls) && /\btint\b/.test(l1.cls) && !/link-btn/.test(l1.cls) && !l1.same.length && l1.bg !== "rgba(0, 0, 0, 0)", "1. a light green capsule as the others", l1);
  // 2. as wide as its words, at the card's left as the name over it; the card's last line still; a 44px reach
  ok(l1 && l1.w < l1.words + 48 && l1.w < l1.inner / 2 && Math.abs(l1.left) <= 1 && l1.last, "2. as wide as its words, at the left", l1);
  ok(l1 && l1.h >= 40 && l1.reach >= 44 && l1.lines === 1, "2. 40px high, a 44px reach, on one line", l1);
  // 3. pressed: 設定 opens at 1年の目安, as before
  await p.locator("#jobYear button", { hasText: "1年の目安を決める" }).click(); await wait(p, 900);
  const s3 = await p.evaluate(() => { const i = document.getElementById("jobWall"); if (!i) return null; const r = i.getBoundingClientRect(); return { shown: !!i.getClientRects().length, inView: r.top >= 0 && r.bottom <= innerHeight, dialog: !!i.closest("dialog[open]") }; });
  ok(s3 && s3.shown && s3.inView && s3.dialog, "3. pressed: 設定 at 1年の目安", s3);
  ok(!p.errs.length && !p.real.length, "3. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 4. a mark set: no button, its bar and 目安 as before
  const q = await device(b, 100000);
  ok(!(await look(q)) && (await q.$("#jobYear .bar-track")) && (await q.evaluate(() => document.getElementById("jobYear").innerText.includes("目安の 100,000 円"))), "4. a mark set: no button, its bar");
  await q.context().close();

  // 5. 320 wide, dark: drawn as the others in dark, on one line, no sideways scroll
  const r = await device(b, 0, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  const l5 = await look(r), w = await r.evaluate(() => document.documentElement.scrollWidth);
  ok(l5 && !l5.same.length && l5.lines === 1 && Math.abs(l5.left) <= 1 && w <= 320, "5. 320 wide, dark: as the others, on one line, no sideways scroll", { l5, w });
  ok(!r.errs.length && !r.real.length, "5. no errors; the real notification server never asked", { errs: r.errs, real: r.real });
  await r.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
