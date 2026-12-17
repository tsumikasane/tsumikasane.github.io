// からだ (the user's call, 2026-12-17, 保留中の修正案の91〜93, tools/REMOVED.md): taken out, each with what it did —
// 目標までの見通し's 「食事の目安にする」 under 1日の摂取カロリー (and, once made 食事's 目安, 「食事の目安になっています。」);
// under a メンテナンスカロリー typed by hand, 「基礎代謝 × ○ の ○ kcal にする」 (a press put the worked-out one back); and the
// からだ page's 「この日の記録を削除」 in both cards (体重's and カロリー's). None of them anywhere, 393 light and 320 dark.
// Kept: the day's kcal (○ kcal) on its row; 食事の目安 set under the gear, as it was; the メンテナンスカロリー typed, kept and
// recorded as typed; each card's 更新する; 記録's からだの記録を編集 and its この日の記録を削除. No sideways scroll; no errors;
// the real notification server never asked. (The values here are made up)
const { chromium } = require("playwright");
const { URL0, P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-08", T = (d) => Date.parse(`${d}T07:30:00+09:00`);
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
// a line of weights up to today, 70.0 going down 0.05 a day (69.0 today); today with a メンテナンスカロリー typed (2,000) and
// an 摂取カロリー (1,900)
const W = Array.from({ length: 21 }, (_, k) => { const d = addDays(DAY, -(20 - k)); return { id: d, date: d, kg: Math.round((70 - 0.05 * k) * 10) / 10, createdAt: T(d) }; });
W[20] = { ...W[20], maint: 2000, intake: 1900 };
const S = (id, v) => ({ id, ...v, updatedAt: T("2026-11-01") });
// 基礎代謝 as the app works it out (170 cm, 30 歳, 男性); the day's kcal: 基礎代謝 × 1.75 less what the kg to go come to a day
const bmr = (kg) => Math.round((0.1238 + 0.0481 * kg + 0.0234 * 170 - 0.0138 * 30 - 0.5473) * 1000 / 4.186);
const r10 = (v) => Math.round(v / 10) * 10;
const K = r10(r10(bmr(69) * 1.75) - ((69 - 66) * 7200) / Math.round((Date.parse("2027-03-01") - Date.parse(DAY)) / 864e5));
const n = (v) => v.toLocaleString("en-US");
// 食事の目安 already the day's kcal (set under the gear)
const SET = [S("body", { height: 170, age: 30, sex: "m" }), S("activity", { level: "mid" }), S("weight", { target: 66 }), S("weightBy", { date: "2027-03-01" }), S("kcalGoal", { target: K })];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const GONE = /食事の目安にする|食事の目安になっています|kcal\s*にする/;
// the 1日の摂取カロリー row; the two cards (what's in them, what's under the メンテナンスカロリー, their 更新する, any
// この日の記録を削除); the words anywhere; how far it sticks out
const look = (p) => p.evaluate((src) => {
  const GONE = new RegExp(src), v = (id) => document.getElementById(id), t = (e) => e?.innerText.replace(/\s+/g, " ").trim() ?? null;
  const r = [...document.querySelectorAll("#wtPlan .plan-row")].find((x) => t(x.querySelector(".k")) === "1日の摂取カロリー");
  const w = v("wtForm"), k = v("wtKcalForm");
  let x = v("wtMaint").closest(".ffield").nextElementSibling;
  while (x && !x.getClientRects().length) x = x.nextElementSibling;
  const box = (e) => { const b = e.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom) }; };
  const btns = (f) => [...f.querySelectorAll(".actions button")].filter((b) => b.getClientRects().length).map((b) => b.textContent.trim());
  return {
    row: r ? { v: t(r.querySelector(".num")), subs: [...r.querySelectorAll(":scope > p")].map(t), btns: [...r.querySelectorAll("button")].map(t) } : null,
    plan: GONE.test(v("wtPlan").innerText), words: GONE.test(document.body.innerText) || /この日の記録を削除/.test(t(w) + t(k)),
    ids: ["wtDelete", "wtKcalDelete", "wtMaintAutoRow", "wtMaintAuto"].filter((id) => v(id)),
    kg: v("wtInput").value, maint: v("wtMaint").value, intake: v("wtIntake").value, under: x ? (x.getAttribute("for") || x.id || x.className) : null,
    wBtns: btns(w), kBtns: btns(k), wBox: box(w), kBox: box(k), wSub: box(v("wtSubmit")), kSub: box(v("wtKcalSubmit")),
    side: document.documentElement.scrollWidth - innerWidth, vw: innerWidth,
  };
}, GONE.source);
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { weights: W, settings: SET }, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);
  return p;
}
const inside = (s) => s.wSub.r <= s.wBox.r && s.kSub.r <= s.kBox.r && s.wSub.r <= s.vw && s.kSub.r <= s.vw && s.wBox.l >= 0 && s.kBox.l >= 0;
async function check(p, tag) {
  const s = await look(p);
  // 91: the day's kcal on its row, nothing under it; 食事の目安 as it was
  ok(s.row && s.row.v === `${n(K)} kcal` && !s.row.subs.length && !s.row.btns.length && !s.plan, `${tag} 91. 1日の摂取カロリー ${n(K)} kcal, nothing under it (「食事の目安にする」「食事の目安になっています。」 gone)`, s.row);
  const goal = (await ls(p, "settings")).find((x) => x.id === "kcalGoal");
  ok(goal && goal.target === K, `${tag} 91. 食事の目安 kept as set (${n(K)} kcal)`, goal);
  // 92: the typed 2,000 kept, nothing under it (摂取カロリー right under), no 「基礎代謝 × … kcal にする」
  ok(s.maint === "2000" && s.intake === "1900" && s.under === "wtIntake" && !s.ids.length, `${tag} 92. the typed 2,000 kept, the 摂取カロリー right under it (「基礎代謝 × ○ の ○ kcal にする」 gone)`, { maint: s.maint, under: s.under, ids: s.ids });
  // 93: each card's 更新する alone, inside it; no この日の記録を削除
  ok(s.kg === "69.0" && JSON.stringify(s.wBtns) === JSON.stringify(["更新する"]) && JSON.stringify(s.kBtns) === JSON.stringify(["更新する"]) && inside(s), `${tag} 93. each card its 更新する alone, inside it (「この日の記録を削除」 gone)`, { kg: s.kg, w: s.wBtns, k: s.kBtns, wSub: s.wSub, kSub: s.kSub });
  ok(!s.words && s.side <= 0, `${tag} none of the words anywhere; no sideways scroll`, { words: s.words, side: s.side });
  return s;
}

(async () => {
  const b = await chromium.launch();

  // 1. 393 light
  const p = await device(b);
  await check(p, "1. 393:");

  // 2. another メンテナンスカロリー typed (2,100): kept, nothing under it; recorded as typed; after a reload, the same
  await p.fill("#wtMaint", "2100"); await wait(p, 300);
  let s = await look(p);
  ok(s.maint === "2100" && s.under === "wtIntake" && !s.ids.length && !s.words, "2. 2,100 typed: kept, nothing under it", { maint: s.maint, under: s.under, ids: s.ids });
  await p.locator("#wtKcalSubmit").click(); await wait(p, 800);
  let r = (await ls(p, "weights")).find((x) => x.id === DAY);
  ok(r && r.maint === 2100 && !r.maintAuto && r.kg === 69 && r.intake === 1900, "2. recorded: 2,100 as typed, the weight and 1,900 kept", r);
  await p.reload(); await wait(p, 1200);
  s = await look(p);
  ok(s.maint === "2100" && s.under === "wtIntake" && !s.ids.length && !s.words, "2. reloaded: 2,100, nothing under it", { maint: s.maint, under: s.under });

  // 3. kept: 記録's からだの記録を編集 for the day, its この日の記録を削除 there (not pressed); the records as they were
  await p.goto(URL0 + "#records"); await p.reload(); await wait(p, 1200);
  await p.locator('#sumCards .sum-open[data-kind="weight"]').click(); await wait(p, 800);
  await p.locator(`#recList [data-edit="${DAY}"]`).first().click(); await wait(p, 900);
  const sh = await p.evaluate(() => ({ open: !!document.getElementById("daySheet")?.open, del: document.getElementById("recDelete")?.textContent.trim(), shown: !!document.getElementById("recDelete")?.getClientRects().length }));
  ok(sh.open && sh.del === "この日の記録を削除" && sh.shown, "3. 記録's からだの記録を編集: its この日の記録を削除 kept", sh);
  ok((await ls(p, "weights")).length === 21, "3. the records as they were (21)", (await ls(p, "weights")).length);
  ok(!p.errs.length && !p.real.length, "3. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 4. 320 dark: the same
  const z = await device(b, { viewport: { width: 320, height: 760 }, colorScheme: "dark" });
  await check(z, "4. 320 dark:");
  ok(!z.errs.length && !z.real.length, "4. no page errors, the real notification server never asked", { errs: z.errs, real: z.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
