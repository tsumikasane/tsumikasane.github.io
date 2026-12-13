// つみかさね (the user's call, 2026-12-13): under この30日の積み方 in the gear, its words with no day pressed,
// 「平均 ○ こ・積んだ日 ○ 日・いちばん多い日 ○/○（○） ○ こ」, taken out.
// 1. The chart as before (30 columns, the top's number, each column named with its day and count for VoiceOver), nothing
// under it, no gap left (the card's foot its own padding under the dates). 2. A column pressed: its count, its day and
// 「階段で見る」 as before, read out (the line a polite live region). 3. No errors, the real notification server never asked.
// 4. 320 wide and dark: no sideways scroll, no errors
const { chromium } = require("playwright");
const { phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-13";
const wait = (p, ms) => p.waitForTimeout(ms);
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
// 2 days ago a meal, a 日記 and 勉強 (3 blocks), today a meal (1)
const D2 = "2026-12-11";
const meals = [{ id: "m1", date: D2, slot: "朝食", text: "パン", createdAt: T(D2, 8) }, { id: "m2", date: DAY, slot: "朝食", text: "パン", createdAt: T(DAY, 8) }];
const journal = [{ id: D2, date: D2, text: "きょうの日記", createdAt: T(D2, 21) }];
const study = [{ id: "s1", date: D2, minutes: 30, createdAt: T(D2, 19) }];
const GONE = ["平均", "積んだ日", "いちばん多い日"];
async function guard(p) {
  const c = p.context(); p.real = [];
  await c.addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await c.route("https://push.example.test/**", (x) => x.fulfill({ status: 404, body: "" }));
  await c.route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => { p.real.push(x.request().url()); x.abort(); });
}
async function open(b, o = {}) {
  const p = await phone(b, new Date(`${DAY}T21:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  await guard(p);
  await seed(p, { meals, journal, study }, "tsumi"); await wait(p, 1200);
  await p.click("#tsumiSettings"); await wait(p, 800);
  await p.locator("#ts8Chart").scrollIntoViewIfNeeded(); await wait(p, 300);
  return p;
}
const chart = (p) => p.evaluate(() => {
  const c = document.getElementById("ts8Chart"), r = (n) => n.getBoundingClientRect();
  if (!c || c.hidden) return null;
  const x = c.querySelector(".ts8-x"), read = document.getElementById("ts8ChartRead"), cs = getComputedStyle(c), bars = [...c.querySelectorAll(".ts8-bar")];
  return { text: c.innerText.replace(/\s+/g, " ").trim(), read: read?.innerText.replace(/\s+/g, " ").trim() ?? null, live: read?.getAttribute("aria-live") || "",
    bars: bars.length, top: c.querySelector(".ts8-top")?.textContent || "", labels: bars.slice(-3).map((b) => b.getAttribute("aria-label")),
    foot: Math.round(r(c).bottom - r(x).bottom - parseFloat(cs.borderBottomWidth)), pad: parseFloat(cs.paddingBottom), head: !document.getElementById("ts8ChartHead")?.hidden };
});
(async () => {
  const b = await chromium.launch();
  // 1. the chart, nothing under it
  let p = await open(b);
  let c = await chart(p);
  ok(c && c.head && c.bars === 30 && c.top === "3 こ" && JSON.stringify(c.labels) === JSON.stringify(["12月11日（金）、3 こ", "12月12日（土）、0 こ", "12月13日（日）、1 こ"]), "1. この30日の積み方: 30 columns, the top 3 こ, each named as before", c);
  ok(c && c.read === "" && !GONE.some((w) => c.text.includes(w)), "1. no 「平均 ○ こ・積んだ日 ○ 日・いちばん多い日 ○/○（○） ○ こ」", c?.text);
  ok(c && Math.abs(c.foot - c.pad) <= 1, "1. no gap left under the dates (the card's foot its own padding)", c && { foot: c.foot, pad: c.pad });
  // 2. a column pressed
  await p.locator("#ts8Chart .ts8-bar").nth(27).click(); await wait(p, 300);
  c = await chart(p);
  ok(c && c.read.startsWith("3 こ ") && c.read.includes("12月11日（金）") && c.read.endsWith("階段で見る") && c.live === "polite" && (await p.locator("#ts8Chart .ts8-bar.on").count()) === 1, "2. a column pressed: its count, its day and 階段で見る, read out", c && { read: c.read, live: c.live });
  ok(!p.errs.length && !p.real.length, "3. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 4. 320 wide and dark
  p = await open(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  c = await chart(p);
  const w = await p.evaluate(() => { const d = document.querySelector("dialog[open]"), e = document.documentElement; return { doc: e.scrollWidth - e.clientWidth, sheet: d ? d.scrollWidth - d.clientWidth : 0 }; });
  ok(w.doc <= 0 && w.sheet <= 0 && c && c.read === "" && c.bars === 30 && !p.errs.length && !p.real.length, "4. 320 wide: no sideways scroll, no errors", { w, c, errs: p.errs });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0); })().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
