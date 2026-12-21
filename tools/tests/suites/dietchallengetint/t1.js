// からだ's 30日チャレンジ (the user's call, 2026-12-21: 「このボタンを薄緑色のボタンに修正して」): its six picks, 毎日体重を測る …
// 毎日運動する, each a light green capsule (案B, btn tint: the accent on its tint at 13%, bold), 40 tall with a 44 reach, round,
// as long as its words, to the left with the ・ before it, one a line with room between (never side by side, the user's
// call of 2026-11-30 kept). One pressed begins it (1 日目). 320 wide and dark: the same, its words whole inside the card,
// no sideways scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-21";
const WORDS = ["毎日体重を測る", "間食をしない", "21時以降に食べない", "目安のカロリー以内", "歩数の目標", "毎日運動する"];
const look = (p) => p.evaluate(() => {
  const box = document.getElementById("dt10Ch"), list = box?.querySelector(".dt10-ch-picks");
  if (!list) return null;
  const R = Math.round, cr = box.getBoundingClientRect();
  const probe = document.createElement("i"); probe.style.color = "var(--accent)"; box.append(probe); const accent = getComputedStyle(probe).color; probe.remove();
  return { accent, side: document.documentElement.scrollWidth - innerWidth, rows: [...list.children].map((li) => {
    const b = li.querySelector("button"), q = b.getBoundingClientRect(), bs = getComputedStyle(b), af = getComputedStyle(b, "::after"), l = li.getBoundingClientRect(), rg = document.createRange();
    rg.selectNodeContents(b); const t = rg.getBoundingClientRect();
    return { words: b.textContent.trim(), cls: b.className, color: bs.color, bg: bs.backgroundColor, weight: Number(bs.fontWeight), h: R(q.height), reach: R(q.height - parseFloat(af.top || 0) - parseFloat(af.bottom || 0)),
      round: parseFloat(bs.borderTopLeftRadius) >= Math.min(q.height / 2, 20) - 1, left: R(q.left), liL: R(l.left), w: R(q.width), liW: R(l.width), top: R(q.top), bottom: R(q.bottom),
      dot: getComputedStyle(li, "::before").content, whole: t.left >= q.left - 0.5 && t.right <= q.right + 0.5 && t.top >= q.top - 0.5 && t.bottom <= q.bottom + 0.5, inside: q.left >= cr.left && q.right <= cr.right };
  }) };
});
const capsules = (g) => !!g && g.rows.length === 6 && JSON.stringify(g.rows.map((r) => r.words)) === JSON.stringify(WORDS)
  && g.rows.every((r) => /\bbtn\b/.test(r.cls) && /\btint\b/.test(r.cls) && r.color === g.accent && r.bg !== r.color && /[ ,]0\.13\)$/.test(r.bg) && r.weight >= 600 && r.h >= 40 && r.reach >= 44 && r.round && r.whole && r.inside)
  && g.rows.every((r) => r.dot === '"・"' && r.left > r.liL + 8 && Math.abs(r.left - g.rows[0].left) <= 1 && r.w < r.liW - 40)
  && g.rows.every((r, i) => i === 0 || r.top - g.rows[i - 1].bottom >= 4) && g.side <= 0;
async function device(b, o = {}) {
  const p = await phone(b, new Date(`${DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { weights: [{ id: DAY, date: DAY, kg: 60, createdAt: Date.parse(`${DAY}T07:00:00+09:00`) }] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P);
  await p.reload(); await wait(p, 1200);
  await p.locator("#dt10Ch").scrollIntoViewIfNeeded();
  return p;
}
(async () => {
  const b = await chromium.launch(), all = [];
  // 1. the six, each a light green capsule, one a line
  const p = await device(b); all.push(p);
  let g = await look(p);
  ok(capsules(g), "1. the six picks: light green capsules (btn tint, the accent on its 13% tint, bold, 40 tall, a 44 reach, round), as long as their words, to the left with the ・, one a line with room between", g);
  // 2. pressed: begun
  await p.locator("#dt10Ch .dt10-ch-pick", { hasText: "歩数の目標" }).click(); await wait(p, 500);
  const ch = await p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]")).find((x) => x.id === "dietChallenge"), P);
  const t = await p.evaluate(() => document.getElementById("dt10Ch")?.innerText.replace(/\s+/g, " ") || "");
  ok(ch?.kind === "steps" && ch?.start === DAY && /1 日目/.test(t) && /歩数の目標/.test(t), "2. 歩数の目標 pressed: begun (1 日目)", [ch, t.slice(0, 80)]);
  // 3. 320 wide and dark
  const s = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(s);
  g = await look(s);
  ok(capsules(g), "3. 320 wide and dark: the same capsules, whole inside the card; no sideways scroll", g);
  for (const x of all) ok(!x.errs.length && !x.real.length, "no errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
