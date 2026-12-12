// 運動 (the user's call, 2026-12-12): 今週の運動's 「週に何日運動するか、目標を決める」 as 「週の目標を決める」, a tinted capsule with a
// ＋ as 12月のラン's 月の目標を決める (#479's 案B): the same tint, height, roundness and words' size; on one line, as far under the
// week as 月の目標を決める under its head, the card's padding under it (no gap, no empty line). Pressed or with Enter: 運動's
// settings at 週の目標 (dt5WoDays). 週 3 日 picked: 2 / 3 日 and あと 1 日, no button; the goal reached: 「今週の目標に届きました」,
// no button. 320 wide and dark: the same, no sideways scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
// 運動 on 12/7 and 12/9: 2 days this week (as the week starts on Sunday or Monday); no run goal, so 月の目標を決める shows too
const WO = [{ id: "w1", date: "2026-12-07", type: "ランニング", km: 3, minutes: 20, createdAt: T("2026-12-07", "07:00") },
  { id: "w2", date: "2026-12-09", type: "ランニング", km: 2, minutes: 15, createdAt: T("2026-12-09", "07:00") }];
const DAYS = (n) => ({ id: "woDaysGoal", days: n, updatedAt: T("2026-12-01", "09:00") });
const look = (p) => p.evaluate(() => {
  const c = document.getElementById("dt5WoGoal");
  if (!c) return null;
  const r = c.getBoundingClientRect(), cs = getComputedStyle(c), week = c.querySelector(".dt5-week"), bt = c.querySelector("button");
  const probe = document.createElement("i"); probe.style.color = "var(--accent)"; c.append(probe); const accent = getComputedStyle(probe).color; probe.remove();
  const o = { text: c.innerText.replace(/\s+/g, " ").trim(), bar: !!c.querySelector(".bar-track"), links: c.querySelectorAll(".link-btn").length,
    empty: [...c.children].filter((k) => !k.matches(".bar-track") && (k.getBoundingClientRect().height === 0 || !k.textContent.trim() && !k.querySelector("svg,button"))).map((k) => k.tagName + "." + k.className),
    side: document.documentElement.scrollWidth - innerWidth };
  // 12月のラン's 月の目標を決める, to look the same
  const m = document.querySelector("#runMonthCard button.btn.tint"), mh = document.querySelector("#runMonthCard .card-head");
  if (m) { const ms = getComputedStyle(m), q = m.getBoundingClientRect(), mc = getComputedStyle(document.getElementById("runMonthCard"));
    o.month = { bg: ms.backgroundColor, h: Math.round(q.height), radius: ms.borderTopLeftRadius, size: ms.fontSize, weight: ms.fontWeight, above: Math.round(q.top - mh.getBoundingClientRect().bottom - parseFloat(mc.rowGap)) }; }
  if (bt) {
    const q = bt.getBoundingClientRect(), bs = getComputedStyle(bt);
    Object.assign(o, { cls: bt.className, words: bt.textContent.trim(), icon: !!bt.querySelector("svg.icon"), iconFirst: bt.firstElementChild?.tagName === "svg",
      h: Math.round(q.height), radius: bs.borderTopLeftRadius, rad: parseFloat(bs.borderTopLeftRadius), bg: bs.backgroundColor, cardBg: cs.backgroundColor, color: bs.color, accent, weight: bs.fontWeight, size: bs.fontSize,
      lines: q.height < 2 * parseFloat(bs.lineHeight) + 16, inside: q.left >= r.left + 1 && q.right <= r.right - 1,
      above: Math.round(q.top - week.getBoundingClientRect().bottom - parseFloat(cs.rowGap)), below: Math.round(r.bottom - q.bottom - parseFloat(cs.paddingBottom)) });
  }
  return o;
});
const tinted = (g) => !!g && g.cls === "btn tint" && g.words === "週の目標を決める" && g.icon && g.iconFirst && g.h >= 40 && g.rad >= g.h / 2 - 0.5
  && g.bg !== "rgba(0, 0, 0, 0)" && g.bg !== g.cardBg && g.color === g.accent && Number(g.weight) >= 600 && g.lines && g.inside && g.links === 0
  && g.above >= 8 && g.above <= 14 && Math.abs(g.below) <= 1 && !g.empty.length && g.side <= 0 && !/週に何日運動するか/.test(g.text)
  // as 月の目標を決める: the same tint, height, roundness, words' size and weight, as far under what is above it
  && !!g.month && g.month.bg === g.bg && g.month.h === g.h && g.month.radius === g.radius && g.month.size === g.size && g.month.weight === g.weight && Math.abs(g.month.above - g.above) <= 1;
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
const goal = (p) => p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "woDaysGoal") || {}).days ?? null, P);
(async () => {
  const b = await chromium.launch(), all = [];

  // 1. no goal: the capsule
  const p = await device(b, { workouts: WO }); all.push(p);
  let g = await look(p);
  ok(tinted(g) && /^今週の運動 2 日 /.test(g.text) && g.text.endsWith(" 週の目標を決める"),
    "1. no goal: 週の目標を決める, a tinted capsule with ＋ as 月の目標を決める (the same tint, height, roundness, size), as far under the week; no gap, no empty line", g);
  // 2. pressed: the settings at 週の目標; then with Enter
  await p.locator("#dt5WoGoal button").click(); await wait(p, 700);
  ok(await p.evaluate(() => document.activeElement?.id) === "dt5WoDays", "2. pressed: 運動's settings at 週の目標", await p.evaluate(() => document.activeElement?.id));
  await p.locator("#sheetDone").click(); await wait(p, 700);
  await p.locator("#dt5WoGoal button").focus(); await p.keyboard.press("Enter"); await wait(p, 700);
  ok(await p.evaluate(() => document.activeElement?.id) === "dt5WoDays", "2. with Enter: the same", await p.evaluate(() => document.activeElement?.id));
  // 週 3 日 picked: 2 / 3 日, あと 1 日, the bar; the capsule gone
  await p.selectOption("#dt5WoDays", "3"); await wait(p, 400);
  await p.locator("#sheetDone").click(); await wait(p, 700);
  g = await look(p);
  ok((await goal(p)) === 3 && !!g && /^今週の運動 2 \/ 3 日 /.test(g.text) && g.text.endsWith("あと 1 日") && g.bar && !g.cls && !g.empty.length,
    "2. 週 3 日 picked: 2 / 3 日, あと 1 日 and the bar; no button", { goal: await goal(p), g });

  // 3. the goal reached: its words, no button
  const q = await device(b, { workouts: WO, settings: [DAYS(2)] }); all.push(q);
  g = await look(q);
  ok(!!g && /^今週の運動 2 \/ 2 日 /.test(g.text) && g.text.endsWith("今週の目標に届きました") && !g.cls, "3. the goal reached: 「今週の目標に届きました」, no button", g);

  // 4. 320 wide and dark: the same, no sideways scroll
  const s = await device(b, { workouts: WO }, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(s);
  g = await look(s);
  ok(tinted(g), "4. 320 wide and dark: the capsule as above, in the dark's tint; no sideways scroll", g);

  for (const x of all) ok(!x.errs.length && !x.real.length, "no errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
