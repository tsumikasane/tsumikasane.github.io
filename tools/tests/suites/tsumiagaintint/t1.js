// つみかさね, the stairs (the user's call, 2026-12-30: 「16、17、18をお願い」, 案16 of tools/HOLD.md): 「きょうも同じ運動を記録」, 「きょうも同じ
// 勉強を記録」 and 「きょうも同じ項目にチェック（○ 項目）」 under a block's words: a light green capsule (案B, .btn.tint) as その日をまとめて
// 見る by it, 8px between the two when one is over the other; pressed, put in for today as before; none under a 日記 block.
// 320 wide, dark: the same, inside the card. Made-up records. No errors; the real notification server never asked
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
const C = "#sec-tsumi .tsumi-card", A = "#tsumiAgain", D = "#tsumiDayAll", Y = day(-1);
const data = { workouts: [{ id: "w1", date: Y, type: "ランニング", km: 4, minutes: 25, createdAt: T(Y, "07:00") }], study: [{ id: "s1", date: Y, minutes: 45, note: "例の勉強", createdAt: T(Y, "08:00") }],
  routines: [1, 2, 3].map((n) => ({ id: "r" + n, name: "例の項目" + n, order: n, createdAt: T(day(-20), "08:00") })), routineDays: [{ id: Y, date: Y, done: ["r1", "r2"], at: { r1: T(Y, "09:00"), r2: T(Y, "09:01") }, createdAt: T(Y, "09:00") }],
  journal: [{ id: Y, date: Y, text: "例の日記A", createdAt: T(Y, "21:00") }],
  settings: [{ id: "woMenu", updatedAt: T(today, "06:00"), days: Array.from({ length: 7 }, () => ({ theme: "", km: 0, run: "", moves: [["胸", "例の種目A", 3, "15回"]] })), notes: [] }] };
const bare = (x) => x.split("|").slice(0, 5).join("|"); // (all but its height: the longest words are over two lines at 320 wide)
const tip = (p) => p.evaluate(() => document.getElementById("tsumiTip").textContent.trim());
const go = (p, id) => p.evaluate((id) => { const x = document.getElementById(id); if (!x || x.disabled || x.hidden) return false; x.click(); return true; }, id);
const to = async (p, kind) => { for (const id of ["tsumiPrev", "tsumiNext"]) for (let i = 0; i < 14 && !(await tip(p)).startsWith(kind) && (await go(p, id)); i++) await wait(p, 120); return tip(p); };
const ls = (p, k) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || "[]"), P + k);
const gap = (p) => p.evaluate(([D, A]) => { const d = document.querySelector(D).getBoundingClientRect(), a = document.querySelector(A).getBoundingClientRect(); return Math.abs(a.top - d.top) < 4 ? "beside " + Math.round(a.left - d.right) : "under " + Math.round(a.top - d.bottom); }, [D, A]);
(async () => {
  const b = await chromium.launch();
  for (const [n, name, o] of SIZES) {
    const p = await device(b, data, "tsumi", ["dietPart", "body"], o);
    const d = await to(p, "日記");
    ok(d.startsWith("日記") && await p.isHidden(A) && await p.isVisible(D), `${n}. ${name}: a 日記 block: no きょうも同じ…, その日をまとめて見る as it was`, d);
    for (const [kind, words, key] of [["運動", "きょうも同じ運動を記録", "workouts"], ["勉強", "きょうも同じ勉強を記録", "study"], ["ルーティーン", "きょうも同じ項目にチェック（2 項目）", "routineDays"]]) {
      const t = await to(p, kind), v = await look(p, A, C), w = await look(p, D, C), g = await gap(p);
      ok(t.startsWith(kind) && v.words === words && v.cls === "btn tint" && bare(v.me) === bare(v.ref) && bare(v.me) === bare(w.me) && (v.me === v.ref || (n === 2 && kind === "ルーティーン" && +v.me.split("|")[5] <= 56)) && v.inside && v.side <= 0 && !/link-btn/.test(v.cls), `${n}. ${name}: ${kind}: ${words}: a light green capsule, as その日をまとめて見る`, { t, v, w: w.me });
      ok(g === "under 8" || /^beside (1[0-9]|2[0-9]|[89])$/.test(g), `${n}. ${name}: ${kind}: room between the two`, g);
      const was = (await ls(p, key)).filter((x) => x.date === today).length; await p.click(A); await wait(p, 700);
      const now = (await ls(p, key)).filter((x) => x.date === today);
      ok(was === 0 && now.length === 1 && (key !== "routineDays" || now[0].done.length === 2), `${n}. ${name}: ${kind}: pressed: put in for today, as before`, { was, now });
    }
    ok(!p.errs.length && !p.real.length, `${n}. ${name}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
