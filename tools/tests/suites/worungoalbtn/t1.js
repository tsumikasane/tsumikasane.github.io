// 運動 (the user's call, 2026-12-10: 「Bでお願い」, #478's 案B): 12月のラン's 月の目標を決める, with no goal, a tinted capsule (the
// tint at 13% behind it, its words in the tint and bold, a ＋ before them) in place of words in the tint alone: round at its
// ends, 40 px tall at least, on one line, 10 px under the card's head (past the card's own gap), the card's padding under it (no gap). Pressed or
// with Enter: 運動's settings at 月の目標 (runGoal). With a goal, no button (the bar and 3 / 50 km); the goal reached, 「目標の
// 3 km に届きました」 as before. 今週の運動's button: 「週の目標を決める」, the same capsule (2026-12-12; words in the tint before). 320 wide and
// dark: the same, no sideways scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const RUN = { id: "w1", date: "2026-12-07", type: "ランニング", km: 3, minutes: 20, createdAt: T("2026-12-07", "07:00") };
const GOAL = (km) => ({ id: "runGoal", km, updatedAt: T("2026-12-01", "09:00") });
// the card and its button
const look = (p) => p.evaluate(() => {
  const c = document.getElementById("runMonthCard");
  if (!c) return null;
  const r = c.getBoundingClientRect(), cs = getComputedStyle(c), head = c.querySelector(".card-head"), bt = c.querySelector("button");
  const probe = document.createElement("i"); probe.style.color = "var(--accent)"; c.append(probe); const accent = getComputedStyle(probe).color; probe.remove();
  const o = { text: c.innerText.replace(/\s+/g, " ").trim(), bar: !!c.querySelector(".bar-track"), links: c.querySelectorAll(".link-btn").length, side: document.documentElement.scrollWidth - innerWidth };
  if (bt) {
    const q = bt.getBoundingClientRect(), bs = getComputedStyle(bt);
    Object.assign(o, { cls: bt.className, words: bt.textContent.trim(), icon: !!bt.querySelector("svg.icon"), iconFirst: bt.firstElementChild?.tagName === "svg",
      h: Math.round(q.height), w: Math.round(q.width), radius: parseFloat(bs.borderTopLeftRadius), bg: bs.backgroundColor, cardBg: cs.backgroundColor, color: bs.color, accent, weight: bs.fontWeight,
      lines: Math.round(q.height / parseFloat(bs.lineHeight)) <= 2 && q.height < 2 * parseFloat(bs.lineHeight) + 16, inside: q.left >= r.left + 1 && q.right <= r.right - 1,
      above: Math.round(q.top - head.getBoundingClientRect().bottom - parseFloat(cs.rowGap)), below: Math.round(r.bottom - q.bottom - parseFloat(cs.paddingBottom)) });
  }
  return o;
});
const tinted = (g) => !!g && g.cls === "btn tint" && g.words === "月の目標を決める" && g.icon && g.iconFirst && g.h >= 40 && g.radius >= g.h / 2 - 0.5
  && g.bg !== "rgba(0, 0, 0, 0)" && g.bg !== g.cardBg && g.color === g.accent && Number(g.weight) >= 600 && g.lines && g.inside && g.links === 0
  && g.above >= 8 && g.above <= 14 && Math.abs(g.below) <= 1 && g.side <= 0;
async function device(b, data, o = {}) {
  const p = await phone(b, new Date("2026-12-10T10:00:00+09:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P);
  await p.reload(); await wait(p, 1200);
  return p;
}
(async () => {
  const b = await chromium.launch(), all = [];

  // 1. no goal: the capsule
  const p = await device(b, { workouts: [RUN] }); all.push(p);
  let g = await look(p);
  ok(tinted(g) && g.text === "12月のラン 3 km 月の目標を決める", "1. no goal: 月の目標を決める a tinted capsule with ＋ (round, 40 px, one line, in the tint, bold), 10 px under the head, no gap under it", g);
  // 2. pressed: the settings at 月の目標; then with Enter
  await p.locator("#runMonthCard button").click(); await wait(p, 700);
  ok(await p.evaluate(() => document.activeElement?.id) === "runGoal", "2. pressed: 運動's settings at 月の目標", await p.evaluate(() => document.activeElement?.id));
  await p.locator("#sheetDone").click(); await wait(p, 700);
  await p.locator("#runMonthCard button").focus(); await p.keyboard.press("Enter"); await wait(p, 700);
  ok(await p.evaluate(() => document.activeElement?.id) === "runGoal", "2. with Enter: the same", await p.evaluate(() => document.activeElement?.id));
  // a goal put in there: the capsule gone, the bar
  await p.fill("#runGoal", "50"); await wait(p, 200);
  await p.locator("#sheetDone").click(); await wait(p, 700);
  g = await look(p);
  ok(!!g && g.text === "12月のラン 3 / 50 km" && g.bar && !g.cls, "2. a goal put in: no button, 3 / 50 km and the bar", g);
  // 今週の運動's words as they were
  const wk = await p.evaluate(() => [...document.querySelectorAll("#dt5WoGoal button")].map((x) => x.className + ":" + x.textContent.trim()));
  ok(JSON.stringify(wk) === JSON.stringify(["btn tint:週の目標を決める"]), "2. 今週の運動's button: 「週の目標を決める」, the same tinted capsule (2026-12-12)", wk);

  // 3. the goal reached: its words, no button
  const q = await device(b, { workouts: [RUN], settings: [GOAL(3)] }); all.push(q);
  g = await look(q);
  ok(!!g && g.text === "12月のラン 3 / 3 km 目標の 3 km に届きました" && !g.cls, "3. the goal reached: 「目標の 3 km に届きました」, no button", g);

  // 4. 320 wide and dark: the same, no sideways scroll
  const s = await device(b, { workouts: [RUN] }, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(s);
  g = await look(s);
  ok(tinted(g), "4. 320 wide and dark: the capsule as above, in the dark's tint; no sideways scroll", g);

  for (const x of all) ok(!x.errs.length && !x.real.length, "no errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})();
