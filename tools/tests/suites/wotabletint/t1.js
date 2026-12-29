// 運動 記録の推移's 「数字で見る」 (the user's call, 2026-12-29: 「13、14、15をお願い」, 案13 of tools/HOLD.md): a light green capsule (案B,
// .btn.tint) as 家計簿's; pressed, its table unfolds, pressed again folds. 320 wide, dark: the same. Made-up runs. No errors;
// the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-29", P = process.env.PFX || "tsumikasane:", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`), wait = (p, ms) => p.waitForTimeout(ms);
const day = (n) => new Date(Date.parse(today + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
async function device(b, data, hash, [key, part], o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o }); p.setDefaultTimeout(8000);
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, hash); await p.evaluate(([k, v]) => localStorage.setItem(k, v), [P + key, part]); await p.reload(); await wait(p, 1300);
  return p;
}
// a button (or a summary) held to a light green capsule of the app's own (.btn.tint, made beside it and taken away): its
// words, ground, ink, height and roundness, its width against its card's, inside it; sideways scroll
const look = (p, sel, card) => p.evaluate(([sel, card]) => {
  const x = document.querySelector(sel), c = document.querySelector(card); if (!x || !x.getClientRects().length) return { missing: true };
  const ref = document.createElement("button"); ref.className = "btn tint"; ref.textContent = "見本"; c.append(ref);
  const f = (e) => { const s = getComputedStyle(e); return [s.backgroundColor, s.color, s.fontSize, s.fontWeight, s.borderRadius, Math.round(e.getBoundingClientRect().height)].join("|"); };
  const r = f(ref); ref.remove(); const q = x.getBoundingClientRect(), k = c.getBoundingClientRect();
  return { words: x.textContent.trim(), cls: x.className, me: f(x), ref: r, w: Math.round(q.width), cardW: Math.round(k.width), inside: q.left >= k.left && q.right <= k.right && q.bottom <= k.bottom, side: document.documentElement.scrollWidth - innerWidth };
}, [sel, card]);
const tint = (v, words) => !v.missing && v.words === words && /\bbtn tint\b/.test(v.cls) && v.me === v.ref && v.w < v.cardW - 60 && v.inside && v.side <= 0;
const SIZES = [[1, "the phone", {}], [2, "320 wide, dark", { viewport: { width: 320, height: 640 }, colorScheme: "dark" }]];
const S = "#woChartCard .ch-table > summary", C = "#woChartCard", TB = "#woChartTable";
const data = { workouts: Array.from({ length: 12 }, (_, i) => ({ id: "r" + i, date: day(-3 * i), type: "ランニング", km: 4, minutes: 25, createdAt: T(day(-3 * i), "07:00") })),
  settings: [{ id: "woMenu", updatedAt: T(today, "06:00"), days: Array.from({ length: 7 }, () => ({ theme: "", km: 0, run: "", moves: [["胸", "例の種目A", 3, "15回"]] })), notes: [] }] };
(async () => {
  const b = await chromium.launch();
  for (const [n, name, o] of SIZES) {
    const p = await device(b, data, "diet", ["dietPart", "workout"], o);
    let v = await look(p, S, C);
    ok(tint(v, "数字で見る"), `${n}. ${name}: 数字で見る: a light green capsule, as the app's others`, v);
    ok(await p.isHidden(TB), `${n}. ${name}: the table folded away at first`);
    await p.click(S); await wait(p, 400); v = await look(p, S, C);
    ok(await p.isVisible(TB) && (await p.locator(TB + " tr").count()) > 3 && tint(v, "数字で見る"), `${n}. ${name}: pressed: the table unfolded as before, still the capsule`, v);
    await p.click(S); await wait(p, 400); ok(await p.isHidden(TB), `${n}. ${name}: pressed again: folded`);
    ok(!p.errs.length && !p.real.length, `${n}. ${name}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
