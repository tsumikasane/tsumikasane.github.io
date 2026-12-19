// からだ・食事・運動's はじめにやること (the user's call, 2026-12-10: the same capsule and colours as 案B): each 決める and
// 記録する a tinted capsule as 運動's 月の目標を決める (class btn tint: the tint at 13% behind it, its words in the tint and
// bold), round at its ends, 40 px tall at least, on one line, its words in the middle (as much room on each side, no
// icon), at the right of its row and not over the words. 月の目標を決める's room before its ＋ as it was (12 px, 16 after).
// Pressed or with Enter: the settings at that field (記録する: からだ's weight field). 320 wide and dark: the same, no
// sideways scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const look = (p) => p.evaluate(() => {
  const box = document.getElementById("dt19Setup"), run = document.querySelector("#runMonthCard button");
  if (!box || box.hidden) return null;
  const r = box.getBoundingClientRect(), cs = getComputedStyle(box);
  const probe = document.createElement("i"); probe.style.color = "var(--accent)"; box.append(probe); const accent = getComputedStyle(probe).color; probe.remove();
  const rs = run && getComputedStyle(run);
  return { text: box.innerText.replace(/\s+/g, " ").trim(), accent, cardBg: cs.backgroundColor, side: document.documentElement.scrollWidth - innerWidth,
    run: run && { bg: rs.backgroundColor, pl: rs.paddingLeft, pr: rs.paddingRight },
    bts: [...box.querySelectorAll("li button")].map((bt) => {
      const q = bt.getBoundingClientRect(), bs = getComputedStyle(bt), w = bt.closest("li").querySelector(".dt19-setup-w").getBoundingClientRect(), rg = document.createRange();
      rg.selectNodeContents(bt);
      return { cls: bt.className, words: bt.textContent.trim(), label: bt.getAttribute("aria-label"), icon: !!bt.querySelector("svg"), h: Math.round(q.height), radius: parseFloat(bs.borderTopLeftRadius),
        bg: bs.backgroundColor, color: bs.color, weight: bs.fontWeight, pl: bs.paddingLeft, pr: bs.paddingRight,
        oneLine: rg.getBoundingClientRect().height < 1.5 * parseFloat(bs.lineHeight), inside: q.left >= r.left + 1 && q.right <= r.right - 1, right: Math.round(r.right - parseFloat(cs.paddingRight) - q.right), clear: q.left >= w.right };
    }) };
});
const WORDS = [["身長・年齢・性別へ", "決める"], ["目標体重へ", "決める"], ["目標の期限へ", "決める"], ["食事の目安（1日の kcal）へ", "決める"], ["体重をはじめて記録へ", "記録する"]];
const tinted = (g) => !!g && g.bts.length === 5 && g.bts.every((b, i) => b.cls === "btn tint" && b.label === WORDS[i][0] && b.words === WORDS[i][1] && !b.icon && b.h >= 40 && b.radius >= b.h / 2 - 0.5
  && b.bg !== "rgba(0, 0, 0, 0)" && b.bg !== g.cardBg && (!g.run || b.bg === g.run.bg) && b.color === g.accent && Number(b.weight) >= 600 && b.pl === b.pr && b.oneLine && b.inside && Math.abs(b.right) <= 1 && b.clear)
  && g.side <= 0;
async function device(b, o = {}) {
  const p = await phone(b, new Date("2026-12-10T10:00:00+09:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, {}, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P);
  await p.reload(); await wait(p, 1200);
  return p;
}
(async () => {
  const b = await chromium.launch(), all = [];

  // 1. a new account on 運動: the five, each a tinted capsule as 月の目標を決める; its ＋'s room as it was
  const p = await device(b); all.push(p);
  let g = await look(p);
  ok(tinted(g) && g.text.startsWith("はじめにやること 0 / 5") && !!g.run, "1. 決める・記録する: tinted capsules as 月の目標を決める (round, 40 px, one line, in the tint, bold, words in the middle), at the right of each row", g);
  ok(!!g?.run && g.run.pl === "12px" && g.run.pr === "16px", "1. 月の目標を決める: 12 px before its ＋, 16 px after, as it was", g?.run);
  // 2. pressed: the settings at the field; with Enter the same; 記録する: からだ's weight field
  await p.locator('#dt19Setup button[aria-label="目標の期限へ"]').click(); await wait(p, 700);
  ok(await p.evaluate(() => document.activeElement?.id) === "wtByPill", "2. 目標の期限 pressed: the settings at it", await p.evaluate(() => document.activeElement?.id));
  await p.locator("#sheetDone").click(); await wait(p, 700);
  await p.locator('#dt19Setup button[aria-label="目標体重へ"]').focus(); await p.keyboard.press("Enter"); await wait(p, 700);
  ok(await p.evaluate(() => document.activeElement?.id) === "wtTarget", "2. 目標体重 with Enter: the settings at it", await p.evaluate(() => document.activeElement?.id));
  await p.locator("#sheetDone").click(); await wait(p, 700);
  await p.locator('#dt19Setup button[aria-label="体重をはじめて記録へ"]').click(); await wait(p, 900);
  ok(await p.evaluate(() => document.activeElement?.id) === "wtInput", "2. 記録する pressed: からだ's weight field", await p.evaluate(() => document.activeElement?.id));
  g = await look(p);
  ok(tinted({ ...g, run: null }), "2. on からだ: the same capsules", g);

  // 3. 320 wide and dark: the same, no sideways scroll
  const s = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(s);
  g = await look(s);
  ok(tinted(g), "3. 320 wide and dark: the capsules as above, in the dark's tint; no sideways scroll", g);

  for (const x of all) ok(!x.errs.length && !x.real.length, "no errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})();
