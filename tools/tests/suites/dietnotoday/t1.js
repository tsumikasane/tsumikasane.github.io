// ダイエット (からだ・運動・食事, one date for all three; the user's call, 2026-12-17, 保留中の修正案の98, tools/REMOVED.md):
// きょうへ beside the day on another day taken out, with what it did (back to today). Today and on another day picked on
// the wheels, the date row is the day alone on からだ, 運動 and 食事, no きょうへ anywhere in ダイエット; each page at that
// day (its weight, its meal); today picked on the wheels as any day. 勉強's きょうへ: taken out too, 2026-12-19
// (stnoemptyclock): another day the day alone, today picked on the wheels. 393 light and 320 dark: the row inside the page, no sideways scroll. The records as they were; no
// errors; the real notification server never asked. (The values here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { goDay, dayOn } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-10", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const DATA = {
  weights: [{ id: "2026-12-05", kg: 61.4, createdAt: T("2026-12-05", "07:00") }, { id: today, kg: 60.6, createdAt: T(today, "07:00") }],
  workouts: [{ id: "w1", date: "2026-12-05", type: "ランニング", km: 5, minutes: 30, createdAt: T("2026-12-05", "07:30") }],
  meals: [{ id: "m1", date: "2026-12-05", slot: "夕食", text: "カレー", kcal: 700, at: "19:00", createdAt: T("2026-12-05", "19:10") },
    { id: "m2", date: today, slot: "朝食", text: "トースト", kcal: 200, at: "07:30", createdAt: T(today, "07:40") }],
  subjects: [{ id: "en", name: "英語", color: "blue", order: 0, createdAt: T("2026-08-01", "20:00") }],
  study: [{ id: "s1", date: "2026-12-05", subjectId: "en", minutes: 30, note: "単語帳", createdAt: T("2026-12-05", "20:00") }],
};
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const ls = (p, k) => p.evaluate(({ P, k }) => localStorage.getItem(P + k), { P, k });
const KEYS = ["weights", "workouts", "meals", "subjects", "study"];
const kept = async (p) => { const o = {}; for (const k of KEYS) o[k] = await ls(p, k); return o; };
// a page's date row: what is in it ("tag.dp-btn:words"); ダイエット's: きょうへ anywhere in it, its row inside the page
const row = (p, sec = "#sec-diet") => p.evaluate((sec) => { const n = document.querySelector(sec + " .datenav");
  return n ? [...n.children].filter((x) => x.getClientRects().length).map((x) => x.tagName.toLowerCase() + (x.classList.contains("dp-btn") ? ".dp-btn" : "") + ":" + x.textContent.trim()).join("|") : null; }, sec);
const diet = (p) => p.evaluate(() => { const s = document.getElementById("sec-diet"), n = s.querySelector(".datenav");
  const kids = [...n.children].filter((x) => x.getClientRects().length).map((x) => x.getBoundingClientRect());
  return { toToday: /きょうへ/.test(s.innerText) || [...s.querySelectorAll("button")].some((b) => b.getClientRects().length && /きょうへ/.test(b.textContent)),
    chips: n.querySelectorAll(".chip-btn").length, inside: kids.length > 0 && kids.every((r) => r.left >= 0 && r.right <= innerWidth),
    side: document.documentElement.scrollWidth - innerWidth }; });
const part = async (p, k) => { await p.evaluate((k) => document.querySelector(`#dietParts button[data-part="${k}"]`)?.click(), k); await wait(p, 600); };
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
const PARTS = [["weight", "からだ"], ["workout", "運動"], ["meal", "食事"]];

(async () => {
  const b = await chromium.launch();

  // 1. today, 393 light: the day alone on からだ, 運動 and 食事, no きょうへ
  const p = await device(b);
  await seed(p, DATA, "diet"); await wait(p, 1000);
  const before = await kept(p);
  for (const [k, name] of PARTS) {
    await part(p, k);
    const r = await row(p), d = await diet(p);
    ok(r === "button.dp-btn:2026/12/10" && !d.toToday && !d.chips, `1. today, ${name}: the day alone, no きょうへ`, { r, d });
  }

  // 2. another day (12/05) picked on the wheels: the day alone on each page, no きょうへ anywhere in ダイエット; that day's own
  await goDay(p, "2026-12-05", "#sec-diet");
  const thatDay = { weight: async () => (await p.inputValue("#wtInput")) === "61.4", workout: async () => true,
    meal: async () => { const s = (await txt(p, "#mealList")) || ""; return s.includes("カレー") && !s.includes("トースト"); } };
  for (const [k, name] of PARTS) {
    await part(p, k);
    const r = await row(p), d = await diet(p);
    ok(r === "button.dp-btn:2026/12/05" && !d.toToday && !d.chips && (await thatDay[k]()) && d.inside && d.side <= 0,
      `2. 12/05 on the wheels, ${name}: that day, the day alone, no きょうへ (taken out); inside the page`, { r, d });
  }

  // 3. today again, picked on the wheels: today's (食事 today's), the row the day alone
  await goDay(p, today, "#sec-diet");
  const m = (await txt(p, "#mealList")) || "";
  ok((await dayOn(p, "#sec-diet")) === today && (await row(p)) === "button.dp-btn:2026/12/10" && m.includes("トースト") && !m.includes("カレー"),
    "3. today on the wheels: today's 食事, the day alone", { r: await row(p), m: m.slice(0, 80) });

  // 4. the records as they were
  ok(JSON.stringify(await kept(p)) === JSON.stringify(before), "4. the weights, the runs, the meals and 勉強 as they were");
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. 勉強's きょうへ: taken out at the user's call too, 2026-12-19 (stnoemptyclock): another day the day alone; today on the wheels
  const q = await device(b);
  await seed(q, DATA, "study"); await wait(q, 1000);
  await goDay(q, "2026-12-05", "#sec-study");
  const r1 = await row(q, "#sec-study");
  await goDay(q, today, "#sec-study");
  const r2 = await row(q, "#sec-study");
  ok(r1 === "button.dp-btn:2026/12/05" && r2 === "button.dp-btn:2026/12/10", "5. 勉強: another day the day alone (no きょうへ); today on the wheels", { r1, r2 });
  ok(!q.errs.length && !q.real.length, "5. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await q.context().close();

  // 6. 320 dark, 食事 on another day: the day alone inside the page, no きょうへ, no sideways scroll
  const z = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  await seed(z, DATA, "diet"); await wait(z, 1000);
  await part(z, "meal");
  await goDay(z, "2026-12-05", "#sec-diet");
  const zr = await row(z), zd = await diet(z);
  ok(zr === "button.dp-btn:2026/12/05" && !zd.toToday && !zd.chips && zd.inside && zd.side <= 0, "6. 320 dark, 食事 on 12/05: the day alone inside the page, no きょうへ, no sideways scroll", { zr, zd });
  ok(!z.errs.length && !z.real.length, "6. no page errors, the real notification server never asked", { errs: z.errs, real: z.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
