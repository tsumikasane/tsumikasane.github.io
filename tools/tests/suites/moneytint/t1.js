// 家計簿 まとめ's four green-word buttons made light green capsules as 案B (.btn.tint), at the user's calls, 2026-12-20:
// 予算を守れた月's 「月の予算を決める」, 貯金の目標's 「貯金の目標を決める」, 毎月の固定費's 「固定費を決める」 and 月ごとの推移's
// 「数字で見る」 (「「…」のボタンを薄緑色のボタンに修正して」 each). Each: the same ground and ink as the app's other light green
// capsules, at least 40px high, inside its card; pressed, what it did before (家計簿's settings at the budget, ready to type
// in; at 貯金の目標; at 毎月の固定費; 数字で見る the table unfolded). 家計簿's own 月の予算を決める, under the month's spending
// on its first part, green words till it too was made a light green capsule the same day (2026-12-20, moneybudtint). 320 wide and dark: the same, nothing out sideways. No errors; the real
// notification server never asked. The records are made up
const { chromium } = require("playwright");
const { phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const shot = (p, sel, name) => process.env.SHOTS ? p.locator(sel).screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
const DAY = "2026-12-20";
const X = (id, date, category, amount, memo) => ({ id, date, kind: "out", category, amount, memo, createdAt: T0 });
const DATA = { expenses: [X("a1", "2026-11-12", "食費", 1500, "パン"), X("a2", "2026-12-03", "日用品", 800, "例のメモ")] };
const BTNS = [["#mo3Bud button", "#mo3BudCard", "月の予算を決める"], ["#saveList button", "#saveList", "貯金の目標を決める"],
  ["#fixedList button", "#fixedList", "固定費を決める"], ["#trendTableBtn", "#trendCard", "数字で見る"]];
async function device(b, o = {}, stats = true) {
  const p = await phone(b, new Date(`${DAY}T07:30:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "money"); await wait(p, 800);
  if (stats) { await p.click('#moneyParts button[data-part="stats"]'); await wait(p, 600); }
  return p;
}
// each button: its words, classes, ground and ink, height, its edges against its card's; a light green capsule of the app's
// own (.btn.tint, made beside it and taken away) to hold it to; sideways scroll
const look = (p) => p.evaluate((BTNS) => BTNS.map(([sel, card, words]) => {
  const btn = document.querySelector(sel), c = document.querySelector(card)?.closest(".card") || document.querySelector(card);
  if (!btn) return { sel, missing: true };
  const ref = document.createElement("button"); ref.className = "btn tint"; ref.textContent = "見本"; c.append(ref);
  const cs = (x) => { const s = getComputedStyle(x); return { bg: s.backgroundColor, ink: s.color }; };
  const r = cs(ref); ref.remove();
  const q = btn.getBoundingClientRect(), k = c.getBoundingClientRect();
  return { sel, words: btn.textContent.trim(), want: words, cls: btn.className, ...cs(btn), ref: r, h: Math.round(q.height), w: Math.round(q.width),
    inCard: q.left >= k.left && q.right <= k.right && q.top >= k.top && q.bottom <= k.bottom, cardW: Math.round(k.width),
    side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
}), BTNS);
const tint = (v) => !v.missing && v.words === v.want && /\bbtn\b/.test(v.cls) && /\btint\b/.test(v.cls) && !/\blink-btn\b/.test(v.cls)
  && v.bg === v.ref.bg && v.ink === v.ref.ink && v.h >= 40 && v.w < v.cardW - 40 && v.inCard && v.side <= 0;
const clean = (p, m) => ok(!p.errs.length && !p.real.length, `${m}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
const shown = (p, id) => p.evaluate((id) => { const x = document.getElementById(id); return !!x && x.getClientRects().length > 0; }, id);

(async () => {
  const b = await chromium.launch();
  // 1. まとめ, 393 wide: the four light green capsules
  let p = await device(b);
  const v = await look(p);
  for (const x of v) ok(tint(x), `1. ${x.want}: a light green capsule (.btn.tint), the same ground and ink as the others, inside its card`, x);
  for (const [, card, w] of BTNS) await shot(p, card.startsWith("#mo3") || card === "#trendCard" ? card : `${card}`, "moneytint-" + w);

  // 2. pressed: what each did before
  await p.click("#mo3Bud button"); await wait(p, 700);
  ok(await p.evaluate(() => document.getElementById("daySheet").open && document.activeElement?.id === "budgetInput"), "2. 月の予算を決める pressed: 家計簿's settings, the budget ready to type in");
  clean(p, "1-2");
  await p.context().close();
  p = await device(b);
  await p.click("#saveList button"); await wait(p, 700);
  ok(await shown(p, "saveAdd"), "2. 貯金の目標を決める pressed: 家計簿's settings at 貯金の目標");
  await p.context().close();
  p = await device(b);
  await p.click("#fixedList button"); await wait(p, 700);
  ok(await shown(p, "fixedAdd"), "2. 固定費を決める pressed: 家計簿's settings at 毎月の固定費");
  await p.context().close();
  p = await device(b);
  ok(await p.isHidden("#trendTable") && !(await p.evaluate(() => document.querySelector("#trendTableBtn").parentElement.open)), "2. 数字で見る: the table folded away at first");
  await p.click("#trendTableBtn"); await wait(p, 400);
  const open = await p.evaluate(() => ({ open: document.querySelector("#trendTableBtn").parentElement.open, rows: document.querySelectorAll("#trendTable tbody tr").length }));
  ok(open.open && open.rows === 6 && await p.isVisible("#trendTable"), "2. 数字で見る pressed: the table unfolded, as before", open);
  const still = await look(p);
  ok(tint(still[3]), "2. 数字で見る, the table open: still the same light green capsule", still[3]);
  await shot(p, "#trendCard", "moneytint-open");
  clean(p, "2");
  await p.context().close();

  // 3. 家計簿's first part: its own 月の予算を決める a light green capsule too (the user's call, 2026-12-20; moneybudtint)
  p = await device(b, {}, false);
  const own = await p.evaluate(() => { const x = document.querySelector("#budgetLine button"); return x ? { words: x.textContent.trim(), cls: x.className, bg: getComputedStyle(x).backgroundColor } : null; });
  ok(!!own && own.words === "月の予算を決める" && own.cls === "btn tint budget-ask" && own.bg !== "rgba(0, 0, 0, 0)", "3. 家計簿's own 月の予算を決める: a light green capsule too", own);
  clean(p, "3");
  await p.context().close();

  // 4. 320 wide, dark: the same capsules, their own dark ground or ink, nothing out sideways
  p = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const w = await look(p);
  for (const x of w) ok(tint(x), `4. 320 wide, dark: ${x.want} the same light green capsule, inside its card, nothing out sideways`, x);
  ok(w[0].bg !== v[0].bg || w[0].ink !== v[0].ink, "4. dark: its own ground or ink, as the app's other light green capsules", { light: v[0], dark: w[0] });
  await shot(p, "#mo3BudCard", "moneytint-dark");
  clean(p, "4");

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
