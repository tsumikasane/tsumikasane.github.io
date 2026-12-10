// 運動 (the user's call, 2026-12-08, asked twice: 運動ページの「この日の運動を文字でコピー / 運動で 約 ○ kcal 消費。食事を記録
// すると、差し引きが出ます。」の機能文言を削除して, tools/REMOVED.md; its number as ○ here): under the day's records, no
// 「この日の運動を文字でコピー」 (nor what it did, the day's 運動 put on the clipboard as words) and, on a day with no 食事 nor
// からだ's 摂取カロリー, no 「運動で 約 ○ kcal 消費。」「食事を記録すると、差し引きが出ます。」: whichever day (today, a run
// alone; other days picked on the wheels; a day with no records), and no room left (the next thing as far under the records
// as one thing is under another). Kept: 「食事 ○ kcal − 運動 （約）○ kcal = ○ kcal」 on a day with 食事 or からだ's
// 摂取カロリー, straight under the records; each row's 「消費 約 ○ kcal（体重から計算）」; からだ's 週のまとめ's 「文字でコピー」
// (pressed, the week's words copied); the records as they were. No sideways scroll at 320 wide; no errors, the real
// notification server never asked. (The values here are made up. The day's records listed under the form, each row's
// 「消費 約 ○ kcal（体重から計算）」 with them, taken out at the user's call, 2026-12-10, wolistgone: "under the records" is
// under the form since (under すきま運動, when it shows, straight after the form))
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const DAY = "2026-12-08", NOW = new Date(`${DAY}T19:00:00+09:00`), D3 = "2026-12-03", D5 = "2026-12-05", D6 = "2026-12-06";
const T = (d, h = 18) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
// today a run (3 km, 20 分) with no 食事 nor 摂取カロリー; the 5th a run (5 km, 30 分) with からだ's 摂取カロリー 1,500 kcal; the
// 3rd a run with its 150 kcal put in, and 夕食 700 kcal; the 6th nothing. 60 kg (so a run's kcal is worked out: 60 × km)
const WO = [
  { id: "w1", date: DAY, type: "ランニング", km: 3, minutes: 20, createdAt: T(DAY, 7) },
  { id: "w2", date: D5, type: "ランニング", km: 5, minutes: 30, createdAt: T(D5, 7) },
  { id: "w3", date: D3, type: "ランニング", km: 2, minutes: 15, kcal: 150, createdAt: T(D3, 7) },
];
const WT = [{ id: "2026-12-01", date: "2026-12-01", kg: 60, createdAt: T("2026-12-01", 7) }, { id: D5, date: D5, kg: 60, intake: 1500, createdAt: T(D5, 21) }];
const MEALS = [{ id: "m1", date: D3, slot: "夕食", text: "定食", kcal: 700, createdAt: T(D3, 19) }];
// the words gone, in any of their states (約 or not)
const GONE = /この日の運動を文字でコピー|運動で (約 )?[\d,]+ kcal 消費|食事を記録すると、差し引きが出ます/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
async function part(p, k) { await p.evaluate(({ P, k }) => localStorage.setItem(P + "dietPart", k), { P, k }); await p.reload(); await p.waitForTimeout(1200); }
// the copy button (its place, or a button with its words), the words anywhere on the page, 食事 − 運動 (shown, its words), the
// next thing shown after the records (any shown with no height on the way), how far under them it is and how far it would be
// with nothing between, the rows, how far the page sticks out
const look = (p) => p.evaluate((src) => {
  const t = (e) => e?.innerText.replace(/\s+/g, " ").trim() ?? null, r = (e) => e.getBoundingClientRect(), cs = (e) => getComputedStyle(e);
  const list = ((q) => (q && q.offsetHeight ? q : document.getElementById("workoutForm")))(document.getElementById("dt13Quick")), bal = document.getElementById("woBalance"), flat = [];
  let nx = list.nextElementSibling;
  while (nx && (cs(nx).display === "none" || !nx.offsetHeight)) { if (cs(nx).display !== "none") flat.push(nx.id || nx.className); nx = nx.nextElementSibling; }
  const gap = nx ? r(nx).top - r(list).bottom : null, want = nx ? (parseFloat(cs(list.parentElement).rowGap) || 0) + parseFloat(cs(list).marginBottom) + parseFloat(cs(nx).marginTop) : null;
  return { copy: !!document.getElementById("dt7WoCopy") || [...document.querySelectorAll("button")].some((b) => b.textContent.includes("この日の運動を文字でコピー")),
    said: document.body.innerText.replace(/\s+/g, " ").match(new RegExp(src))?.[0] ?? null,
    bal: { shown: cs(bal).display !== "none" && bal.offsetHeight > 0, text: bal.textContent.replace(/\s+/g, " ").trim() },
    next: nx?.id ?? null, flat, gap: gap === null ? null : Math.round(gap * 10) / 10, want, snug: nx ? Math.abs(gap - want) < 0.6 : false,
    rows: !!document.getElementById("workoutList"), side: document.documentElement.scrollWidth - innerWidth };
}, GONE.source);
const none = (s) => !s.copy && !s.said && !s.bal.shown && s.bal.text === "";
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, NOW, { deviceScaleFactor: 1, permissions: ["clipboard-read", "clipboard-write"] });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [], workouts: WO, weights: WT, meals: MEALS }, "diet");
  await part(p, "workout");

  // 1. today, a run alone (no 食事 nor 摂取カロリー): no copy button, no 「運動で 約 ○ kcal 消費。」「食事を記録すると、…」;
  // nothing left in their place
  let s = await look(p);
  ok(!s.rows && none(s), "1. today: no 「この日の運動を文字でコピー」, no 「運動で 約 ○ kcal 消費。食事を記録すると、差し引きが出ます。」", { copy: s.copy, said: s.said, bal: s.bal });
  ok(s.snug && !s.flat.length, "1. no room left: the next thing as far under the records as one thing is under another", { next: s.next, gap: s.gap, want: s.want, flat: s.flat });

  // 2. the 3rd (its 150 kcal put in, 夕食 700 kcal): 食事 − 運動 as before, straight under the records
  await goDay(p, D3, "#sec-diet");
  s = await look(p);
  ok(s.bal.shown && s.bal.text === "食事 700 kcal − 運動 150 kcal = 550 kcal" && s.next === "woBalance" && s.snug && !s.copy && !s.said,
    "2. the 3rd, with 食事: 「食事 700 kcal − 運動 150 kcal = 550 kcal」 as before, straight under the records", { bal: s.bal, next: s.next, gap: s.gap, want: s.want, copy: s.copy, said: s.said });

  // 3. the 5th (からだ's 摂取カロリー 1,500 kcal, no 食事): 食事 − 運動 as before
  await goDay(p, D5, "#sec-diet");
  s = await look(p);
  ok(s.bal.shown && s.bal.text === "食事 1,500 kcal − 運動 約 300 kcal = 1,200 kcal" && s.next === "woBalance" && s.snug && !s.copy && !s.said,
    "3. the 5th, with からだ's 摂取カロリー: 「食事 1,500 kcal − 運動 約 300 kcal = 1,200 kcal」 as before", { bal: s.bal, next: s.next, copy: s.copy, said: s.said });

  // 4. the 6th (no records): none of it, no room left
  await goDay(p, D6, "#sec-diet");
  s = await look(p);
  ok(!s.rows && none(s) && s.snug && !s.flat.length, "4. the 6th, no records: none of it, no room left", { rows: s.rows, bal: s.bal, said: s.said, gap: s.gap, want: s.want, flat: s.flat });

  // 5. 320 wide (back on today): none of it, no room left, nothing out sideways
  await goDay(p, DAY, "#sec-diet");
  await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(400);
  s = await look(p);
  ok(!s.rows && none(s) && s.snug && s.side <= 0, "5. 320 wide: none of it, nothing out sideways", { side: s.side, bal: s.bal, said: s.said, gap: s.gap, want: s.want });
  await p.setViewportSize({ width: 393, height: 852 }); await p.waitForTimeout(300);

  // 6. kept: からだ's 週のまとめ's 「文字でコピー」; pressed, the week's words copied, and said so
  await part(p, "weight");
  const wk = p.locator('#dt8Week button:has-text("文字でコピー")');
  ok(await wk.count() === 1 && await wk.isEnabled(), "6. からだ's 週のまとめ's 「文字でコピー」 kept", await txt(p, "#dt8Week"));
  await wk.click(); await p.waitForTimeout(400);
  const clip = await p.evaluate(() => navigator.clipboard.readText()).catch(() => ""), told = await txt(p, "#status");
  ok(/のダイエット\n/.test(clip) && /\n運動 \d 日/.test(clip) && told?.includes("週のまとめを文字でコピーしました"), "6. pressed: the week's words copied, and said so", { clip, told });

  // 7. the records kept as they were; no errors, the real notification server never asked
  const kept = { workouts: await ls(p, "workouts"), meals: await ls(p, "meals"), weights: await ls(p, "weights") };
  ok(J(kept.workouts) === J(WO) && J(kept.meals) === J(MEALS) && J(kept.weights) === J(WT), "7. the records kept as they were", kept);
  ok(!p.errs.length && !p.real.length, "7. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
