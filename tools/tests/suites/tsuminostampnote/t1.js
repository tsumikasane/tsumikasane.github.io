// つみかさね (the user's call, 2026-12-13): under スタンプカード in the gear, its words 「あと ○ 日でいっぱい・いっぱいにしたカード ○ 枚」
// taken out. 1. A card being filled (3 days with blocks): 「1 枚目 3 / 30」 and the stamps (each named with its day for
// VoiceOver) as before, no words under them, no gap left (as far from the card's foot as its head from its top).
// 2. A card filled today: its words 「このカードはいっぱいです。いっぱいにしたカード 1 枚」 taken out too (the user's call,
// 2026-12-15): none under the stamps, no gap left; the line at the card's foot kept.
// 3. No errors, the real notification server never asked. 4. 320 wide and dark: no sideways scroll, no errors
const { chromium } = require("playwright");
const { phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-13";
const wait = (p, ms) => p.waitForTimeout(ms);
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const meals = (n) => [...Array(n)].map((_, i) => ({ id: "m" + i, date: addDays(DAY, -i), slot: "朝食", text: "パン", createdAt: T(addDays(DAY, -i), 8) }));
const GONE = ["でいっぱい", "日でいっぱい・"];
async function guard(p) {
  const c = p.context(); p.real = [];
  await c.addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await c.route("https://push.example.test/**", (x) => x.fulfill({ status: 404, body: "" }));
  await c.route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => { p.real.push(x.request().url()); x.abort(); });
}
async function open(b, n, o = {}) {
  const p = await phone(b, new Date(`${DAY}T21:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  await guard(p);
  await seed(p, { meals: meals(n) }, "tsumi"); await wait(p, 1200);
  await p.click("#tsumiSettings"); await wait(p, 800);
  await p.locator("#ts9Stamp").scrollIntoViewIfNeeded(); await wait(p, 300);
  return p;
}
const card = (p) => p.evaluate(() => {
  const c = document.getElementById("ts9Stamp"), r = (n) => n.getBoundingClientRect();
  if (!c || c.hidden) return null;
  const first = c.firstElementChild, last = c.lastElementChild, cs = getComputedStyle(c);
  return { text: c.innerText.replace(/\s+/g, " ").trim(), sub: c.querySelector(".sub")?.textContent || null, on: c.querySelectorAll(".ts9-stamp.on").length,
    label: c.querySelector(".ts9-stamp")?.getAttribute("aria-label") || "", last: last?.className || "",
    top: Math.round(r(first).top - r(c).top - parseFloat(cs.borderTopWidth)), foot: Math.round(r(c).bottom - r(last).bottom - parseFloat(cs.borderBottomWidth)),
    head: !document.getElementById("ts9StampHead")?.hidden };
});
(async () => {
  const b = await chromium.launch();
  // 1. a card being filled
  let p = await open(b, 3);
  let c = await card(p);
  ok(c && c.head && c.text.startsWith("1 枚目 3 / 30") && c.on === 3 && c.label === "1 こ目、12月11日（金）", "1. スタンプカード: 1 枚目 3 / 30, its stamps as before", c);
  ok(c && c.sub === null && !GONE.some((w) => c.text.includes(w)) && !c.text.includes("いっぱいにしたカード"), "1. no 「あと ○ 日でいっぱい・いっぱいにしたカード ○ 枚」", c?.sub);
  ok(c && c.last === "ts9-stamps" && Math.abs(c.foot - c.top) <= 2, "1. no gap left under the stamps (as far from the foot as from the top)", c && { top: c.top, foot: c.foot, last: c.last });
  ok(!p.errs.length && !p.real.length, "3. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 2. a card filled today: no words under it either (the user's call, 2026-12-15), nor the line at the card's foot (2026-12-18)
  p = await open(b, 30);
  c = await card(p);
  ok(c && c.text.startsWith("1 枚目 30 / 30") && c.on === 30 && c.sub === null && !c.text.includes("いっぱい"), "2. filled today: 1 枚目 30 / 30, no 「このカードはいっぱいです。いっぱいにしたカード 1 枚」", c);
  ok(c && c.last === "ts9-stamps" && Math.abs(c.foot - c.top) <= 2, "2. filled today: no gap left under the stamps", c && { top: c.top, foot: c.foot, last: c.last });
  await p.evaluate(() => { const x = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((y) => y && !y.hidden); x?.click(); }); await wait(p, 800);
  const line = await p.evaluate(() => ({ line: !!document.getElementById("ts9StampLine"), btn: !!document.getElementById("ts9StampBtn"), said: document.body.innerText.includes("いっぱいになりました") }));
  ok(!line.line && !line.btn && !line.said, "2. (taken out, 2026-12-18) no 「スタンプカード ○ 枚目が、いっぱいになりました！」 at the card's foot either", line);
  ok(!p.errs.length && !p.real.length, "3. no page errors, the real notification server never asked (filled)", { errs: p.errs, real: p.real });
  await p.context().close();
  // 4. 320 wide and dark
  p = await open(b, 3, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  c = await card(p);
  const w = await p.evaluate(() => { const d = document.querySelector("dialog[open]"), e = document.documentElement; return { doc: e.scrollWidth - e.clientWidth, sheet: d ? d.scrollWidth - d.clientWidth : 0 }; });
  ok(w.doc <= 0 && w.sheet <= 0 && c && c.sub === null && c.on === 3 && !p.errs.length && !p.real.length, "4. 320 wide: no sideways scroll, no errors", { w, c, errs: p.errs });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0); })().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
