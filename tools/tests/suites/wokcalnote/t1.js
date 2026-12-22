// 運動 (the user's call, 2026-12-22, IMG_1602, tools/REMOVED.md): 「体重を記録すると、消費カロリーの目安が出ます。」, under the
// form's 消費カロリー while no weight was recorded, taken out, the words only. Without a weight nothing stands there, whatever
// the kind, with a time or a distance in, and no gap is left; the run is still added. Kept: with a weight, 「目安 約 ○ kcal を
// 入れる」, which puts its number in the field and goes. Nothing cut off sideways; no errors; the real notification server
// never asked. (The records here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-05";
const WORDS = /体重を記録すると|消費カロリーの目安が出ます/;
const st = (p) => p.evaluate(() => {
  const $ = (id) => document.getElementById(id), vis = (x) => !!x && x.getClientRects().length > 0, r = (x) => x.getBoundingClientRect();
  const add = document.querySelector('#workoutForm button[type="submit"]');
  return { hint: vis($("woKcalHint")) ? $("woKcalHint").textContent.replace(/\s+/g, " ") : null, kcal: $("woKcal").value, form: $("workoutForm").innerText.replace(/\s+/g, " "),
    gap: Math.round(r(add).top - r($("woKcal")).bottom), page: document.querySelector("#sec-diet, main").innerText, side: document.documentElement.scrollWidth - innerWidth };
});
const kind = async (p, v) => { await p.evaluate((v) => { const s = document.getElementById("woType"); s.value = v; s.dispatchEvent(new Event("input", { bubbles: true })); s.dispatchEvent(new Event("change", { bubbles: true })); }, v); await wait(p, 250); };
const put = async (p, o) => { await p.evaluate((o) => { for (const [id, v] of Object.entries(o)) { const x = document.getElementById(id); x.value = v; x.dispatchEvent(new Event("input", { bubbles: true })); } }, o); await wait(p, 250); };
async function device(b, weights, o = {}) {
  const p = await phone(b, at("15:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { weights, workouts: [], settings: [] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1000);
  return p;
}
async function run(b, tag, o) {
  // 1. no weight yet: nothing under 消費カロリー, whatever the kind
  let p = await device(b, [], o);
  const base = {};
  for (const [v, x] of [["ランニング", { woDist: "", woMin: "30" }], ["ランニング", { woDist: "5", woMin: "30" }], ["ウォーキング", { woDist: "3", woMin: "40" }], ["エアロバイク", { woMin: "20" }], ["その他", { woMin: "15" }]]) {
    if (!(await p.evaluate((v) => [...document.getElementById("woType").options].some((q) => q.value === v), v))) { ok(false, `${tag} 1. the kind ${v} is there`); continue; }
    await kind(p, v); await put(p, x);
    const g = await st(p), t = `${tag} 1. no weight, ${v}${x.woDist ? " with a distance" : ""}: `;
    ok(g.hint === null && !WORDS.test(g.page) && g.kcal === "", t + "nothing under 消費カロリー", [g.hint, g.kcal]);
    // (with the field filled in nothing ever stood there: 追加 as near then)
    await put(p, { woKcal: "100" }); const f = await st(p); await put(p, { woKcal: "" });
    ok(g.gap === f.gap && g.gap >= 0 && g.side <= 0, t + "no gap left where it stood", [g.gap, f.gap, g.side]);
  }
  // 2. added all the same
  await kind(p, "ランニング"); await put(p, { woDist: "5", woMin: "30" });
  await p.evaluate(() => document.querySelector('#workoutForm button[type="submit"]').click()); await wait(p, 700);
  const w = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "workouts") || "[]"), P);
  ok(w.length === 1 && w[0].type === "ランニング" && Number(w[0].minutes) === 30 && !w[0].kcal, `${tag} 2. without a weight the run is added, with no kcal`, w);
  ok(!WORDS.test((await st(p)).page), `${tag} 2. nor after it`);
  ok(!p.errs.length && !p.real.length, `${tag} no errors, the real server never asked`, [p.errs, p.real]);
  await p.context().close();
  // 3. with a weight: 目安, put in when pressed
  p = await device(b, [{ id: "2026-12-01", kg: 60, updatedAt: 1 }], o);
  await kind(p, "ランニング"); await put(p, { woDist: "5", woMin: "30" });
  let g = await st(p);
  ok(g.hint === "目安 約 300 kcal を入れる" && !WORDS.test(g.page), `${tag} 3. with a weight: 目安 with 入れる`, g.hint);
  await p.click("#woKcalHint button"); await wait(p, 250);
  g = await st(p);
  ok(g.kcal === "300" && g.hint === null, `${tag} 3. pressed: in the field, and gone`, [g.kcal, g.hint]);
  await put(p, { woKcal: "" });
  ok((await st(p)).hint === "目安 約 300 kcal を入れる", `${tag} 3. the field emptied: back`);
  await put(p, { woDist: "", woMin: "", woSec: "" });
  ok((await st(p)).hint === null, `${tag} 3. with no time and no distance: none`);
  ok(!p.errs.length && !p.real.length, `${tag} 3. no errors, the real server never asked`, [p.errs, p.real]);
  await p.context().close();
}
(async () => {
  const b = await chromium.launch();
  await Promise.all([run(b, "393", {}), run(b, "320, dark", { viewport: { width: 320, height: 640 }, colorScheme: "dark" })]);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
