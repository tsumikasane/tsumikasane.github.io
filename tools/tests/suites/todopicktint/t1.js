// ToDo's きょうやる (the user's call, 2026-12-14: 「「今日やるを選ぶ」のボタンを薄緑色のボタンに修正して」): with none
// picked, its 「きょうやるを選ぶ」 a light green capsule (as 案B), not the filled green one: its words as before, the accent
// colour on a little of it, round ends, 40 high with a 44px reach, at the card's left under its head, inside the card.
// Pressed: the sheet to pick, as before; one picked, the card's きょうやるだけ表示 (a light green capsule since 2026-12-19) and 選び直す (a link till 2026-12-21, a light green capsule, then taken out the same day: the user's call, IMG_1521).
// Dark and 320 wide: the same in the dark green, nothing out sideways. Made-up ToDos only. No errors; the real notification
// server never asked
const { chromium } = require("playwright");
const { phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const T = (d) => Date.parse(`${d}T09:00:00+09:00`);
const TODOS = [
  { id: "a", text: "例のレポート", done: false, due: "2026-12-09", createdAt: T("2026-12-01") },
  { id: "b", text: "単語", done: false, due: "2026-12-11", createdAt: T("2026-12-05") },
  { id: "c", text: "読書", done: false, createdAt: T("2026-12-06") },
];
async function device(b, o = {}) {
  const p = await phone(b, new Date("2026-12-09T18:30:00+09:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { todos: TODOS }, "todo"); await p.waitForTimeout(900);
  return p;
}
// the card's buttons, and the one saying きょうやるを選ぶ: its look and where it is
const look = (p) => p.evaluate(() => {
  const box = document.getElementById("tdFocusCard");
  if (!box || box.hidden || !box.getClientRects().length) return null;
  box.scrollIntoView({ block: "center" });
  const btns = [...box.querySelectorAll("button")], btn = btns.find((x) => x.textContent.trim() === "きょうやるを選ぶ");
  const all = btns.map((x) => ({ text: x.textContent.trim(), cls: x.className }));
  if (!btn) return { all };
  const cs = getComputedStyle(btn), after = getComputedStyle(btn, "::after"), b = btn.getBoundingClientRect(), k = box.getBoundingClientRect();
  const head = box.querySelector(".td-fc-head").getBoundingClientRect(), r = getComputedStyle(document.documentElement);
  return { all, cls: btn.className, color: cs.color, bg: cs.backgroundColor, radius: parseFloat(cs.borderRadius), h: Math.round(b.height),
    reach: Math.round(b.height + 2 * Math.max(0, -parseFloat(after.top) || 0)), left: Math.round(b.left - head.left), below: Math.round(b.top - head.bottom),
    inside: b.left >= k.left && b.right <= k.right && b.top >= k.top && b.bottom <= k.bottom, w: Math.round(b.width), kw: Math.round(k.width),
    accent: r.getPropertyValue("--accent").trim(), side: document.documentElement.scrollWidth - innerWidth };
});
const rgb = (hex) => { const n = parseInt(hex.replace("#", ""), 16); return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`; };
const tinted = (bg, acc) => { const m = bg.match(/[\d.]+/g); if (!m) return false; const a = m.length > 3 ? +m[3] : 1, w = rgb(acc).match(/\d+/g);
  return (a > 0.05 && a < 0.3 && m.slice(0, 3).every((v, i) => Math.abs(+v - +w[i]) <= 2)) || bg.startsWith("color(srgb"); };
const capsule = (t) => !!t && t.all.length === 1 && /\bbtn\b/.test(t.cls || "") && /\btint\b/.test(t.cls) && !/\b(sm|danger)\b/.test(t.cls)
  && t.color === rgb(t.accent) && tinted(t.bg, t.accent) && t.radius >= t.h / 2 - 1 && t.h === 40 && t.reach >= 44
  && Math.abs(t.left) <= 1 && t.below >= 0 && t.inside && t.w < t.kw * 0.85 && t.side <= 0;
const clean = (p, m) => ok(!p.errs.length && !p.real.length, m + ": no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

(async () => {
  const b = await chromium.launch();
  // ① none picked: きょうやるを選ぶ alone, a light green capsule at the card's left under its head
  const p = await device(b);
  const a = await look(p);
  ok(capsule(a), "① きょうやるを選ぶ: a light green capsule, its words as before, under the head at the card's left", a);
  // ② pressed: the sheet to pick, as before; one picked and the sheet shut: きょうやるだけ表示 and 選び直す as they were
  await p.locator("#tdFocusCard button", { hasText: "きょうやるを選ぶ" }).click(); await p.waitForTimeout(700);
  const title = await p.evaluate(() => document.getElementById("sheetTitle").textContent);
  ok(title === "きょうやるを選ぶ", "② pressed: the sheet to pick", title);
  await p.click('#tdPanelBody [data-pick="a"]'); await p.waitForTimeout(400);
  await p.evaluate(() => { const s = document.getElementById("daySheet"); if (s.open) s.close(); }); await p.waitForTimeout(600);
  const c = await look(p);
  const want = JSON.stringify([{ text: "きょうやるだけ表示", cls: "btn tint" }]); // きょうやるだけ表示 a light green capsule since 2026-12-19 (suites/pend144); 選び直す beside it taken out, 2026-12-21
  ok(!!c && JSON.stringify(c.all) === want, "② one picked: きょうやるだけ表示 (a light green capsule, 2026-12-19) alone (選び直す beside it: taken out, 2026-12-21)", c?.all);
  clean(p, "①②");
  await p.context().close();
  // ③ 320 wide, dark: the same capsule, nothing out sideways
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const d = await look(q);
  ok(capsule(d), "③ 320 wide, dark: the same capsule", d);
  clean(q, "③");
  await q.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
