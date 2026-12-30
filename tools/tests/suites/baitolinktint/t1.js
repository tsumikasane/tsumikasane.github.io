// バイト (the user's call, 2026-12-30: 「16、17、18をお願い」, 案17 and 案18 of tools/HOLD.md): 「この日に勤務を入れる」 under a day pressed in
// 勤務カレンダー, 「時給を決める」 under a job with no 時給 and 「給料明細を入れる」 under a 見込み whose 給料日 has passed: light green capsules
// (案B, .btn.tint) with room over them. Pressed, as before: the new shift on that day, バイトの設定 with the 時給 ready, the slip's
// fields. 320 wide, dark: the same, inside their cards. Made-up records. No errors; the real notification server never asked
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
const base = (job) => ({ settings: [{ id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, cutoff: 15, payday: 25, ...job }], updatedAt: 1 }],
  shifts: ["2026-11-20", "2026-12-04", "2026-12-23"].map((d, i) => ({ id: "s" + i, date: d, start: "10:00", end: "15:00", rest: 0, jobId: "j1", createdAt: T(d, "09:00") })) });
const DAY = "#bt6Cal .bt6-cal-day", IN = DAY + " > button", WAGE = "#jobSum .job-act:not(.job-in)", SLIP = "#jobSum .bt5-slip-open", CAL = "#bt6Cal", SUM = "#jobSum";
// the room over it, to what is right above
const over = (p, sel) => p.evaluate((sel) => { const x = document.querySelector(sel), q = x.previousElementSibling || x.parentElement.previousElementSibling; return Math.round(x.getBoundingClientRect().top - q.getBoundingClientRect().bottom); }, sel);
(async () => {
  const b = await chromium.launch();
  for (const [n, name, o] of SIZES) {
    let p = await device(b, base({}), "money", ["moneyPart", "job"], o);
    let v = await look(p, SLIP, SUM), g = await over(p, SLIP);
    ok(tint(v, "給料明細を入れる") && g >= 4, `${n}. ${name}: 給料明細を入れる: a light green capsule, room over it`, { v, g });
    await p.click(SLIP); await wait(p, 500);
    ok(await p.evaluate(() => { const f = document.querySelector("#jobSum [data-slip] input"); return !!f && document.activeElement === f && !document.querySelector("#jobSum .bt5-slip-open"); }), `${n}. ${name}: pressed: its fields, the first ready to type in`);
    for (const [d, had] of [["2026-12-20", 0], ["2026-12-23", 1]]) {
      await p.click(`#bt6Cal button[data-day="${d}"]`); await wait(p, 400);
      v = await look(p, IN, CAL); g = await over(p, IN);
      ok(tint(v, "この日に勤務を入れる") && g >= 4 && (await p.locator(DAY + " li").count()) === had, `${n}. ${name}: ${d}: この日に勤務を入れる: a light green capsule, room over it`, { v, g });
    }
    await p.click(IN); await wait(p, 900);
    const f = await p.evaluate(() => ({ open: document.getElementById("daySheet")?.open, dates: [...document.querySelectorAll('dialog[open] input[type="date"]')].map((x) => x.value) }));
    ok(f.open && f.dates.includes("2026-12-23"), `${n}. ${name}: pressed: a new shift on that day`, f);
    ok(!p.errs.length && !p.real.length, `${n}. ${name}: no page errors so far`, { errs: p.errs, real: p.real }); await p.context().close();
    p = await device(b, base({ wage: 0 }), "money", ["moneyPart", "job"], o);
    v = await look(p, WAGE, SUM); g = await over(p, WAGE);
    ok(tint(v, "時給を決める") && g >= 8, `${n}. ${name}: 時給を決める: a light green capsule, room over it`, { v, g });
    await p.click(WAGE); await wait(p, 900);
    const w = await p.evaluate(() => ({ f: document.activeElement?.dataset.f, vis: !!document.activeElement?.getClientRects().length }));
    ok(w.f === "wage" && w.vis, `${n}. ${name}: pressed: バイトの設定, the 時給 ready to type in`, w);
    ok(!p.errs.length && !p.real.length, `${n}. ${name}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
