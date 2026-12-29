// 家計簿 and バイト: three green-word buttons made light green capsules as 案B (.btn.tint), and 前払いを記録 taken out, at the
// user's calls, 2026-12-20: 家計簿's own 「月の予算を決める」 under the month's spending, バイト's 「給料の内訳」 (the summary of its
// details) and 「収入に入れる」 (「「…」のボタンを薄緑色のボタンに修正して」 each), and 「「前払いを記録」機能を削除して」. The values
// are made up: カフェ (時給 1,000円) paid twice, to the 10th and to the month's end, a 前払い of 2,000 on 12/18 put in before.
// 1. 家計簿, 393 light: 月の予算を決める the same ground and ink as the app's other light green capsules, at least 40px high
// with a 44px reach, as wide as its words at the card's left, inside its card; pressed, 家計簿's settings, the budget ready to
// type in. 2. バイト: each block's 給料の内訳 a light green capsule (inline, no marker), opening the parts as before; 収入に入れる a
// light green capsule; 12px between the capsules. 3. no 前払いを記録 (its button nor its form); the 前払い put in before not
// shown either, nor 給料日に入るのは what is left (taken out at the user's call, 2026-12-29 (「7、8、9をお願い」)), 収入に入れる still puts in
// what is left. 4. 320 wide, dark: the same capsules with their
// own dark ground or ink, nothing out sideways. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const shot = (p, sel, name) => process.env.SHOTS ? p.locator(sel).screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
const T0 = Date.parse("2026-11-01T09:00:00+09:00");
const S = (id, date, start, end) => ({ id, date, start, end, rest: 0, jobId: "j1", createdAt: T0 });
const DATA = {
  shifts: [S("a", "2026-12-05", "17:00", "22:00"), S("c", "2026-12-15", "17:00", "21:00")],
  settings: [{ id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, cutoff: 10, payday: 25, cutoff2: 0, payday2: 10, color: "blue" }], updatedAt: T0 },
    { id: "bt4Adv", items: [{ id: "adv1", jobId: "j1", ym: "2026-12", date: "2026-12-18", amount: 2000, ex: "advx1" }], updatedAt: T0 }],
  expenses: [{ id: "x1", date: "2026-12-03", kind: "out", category: "食費", amount: 1500, memo: "パン", createdAt: T0 },
    { id: "advx1", date: "2026-12-18", kind: "in", category: "給与", amount: 2000, memo: "カフェの前払い（12月分）", createdAt: T0 }],
};
async function device(b, o = {}, part = "") {
  const p = await phone(b, new Date("2026-12-20T07:30:00+09:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "money"); await wait(p, 800);
  if (part) { await p.click(`#moneyParts button[data-part="${part}"]`); await wait(p, 700); }
  return p;
}
// every element in the box by its words (buttons and summaries): classes, ground and ink against a light green capsule of
// the app's own (made beside it and taken away), its box, how much wider than its words, its reach above and below, in
// the card; sideways scroll
const look = (p, box, words) => p.evaluate(({ box, words }) => {
  const c = document.querySelector(box), card = c?.closest(".card") || c;
  if (!c) return [{ missing: true }];
  const ref = document.createElement("button"); ref.className = "btn tint"; ref.textContent = "見本"; c.append(ref);
  const cs = (x) => { const s = getComputedStyle(x); return { bg: s.backgroundColor, ink: s.color, display: s.display, marker: s.listStyleType }; };
  const r = cs(ref); ref.remove();
  const k = card.getBoundingClientRect();
  const all = [...c.querySelectorAll("button, summary")].filter((x) => x.textContent.trim() === words);
  if (!all.length) return [{ missing: true }];
  return all.map((btn) => {
    btn.scrollIntoView({ block: "center" });
    const q = btn.getBoundingClientRect(), k2 = card.getBoundingClientRect(), mid = (q.left + q.right) / 2;
    const w0 = q.width, was = btn.style.width; btn.style.width = "max-content"; const nat = Math.round(w0 - btn.getBoundingClientRect().width); btn.style.width = was;
    const hit = (y) => { const e = document.elementFromPoint(mid, y); return !!e && (e === btn || btn.contains(e)); };
    return { tag: btn.tagName, cls: btn.className, ...cs(btn), ref: r, h: Math.round(q.height), w: Math.round(q.width), cardW: Math.round(k.width), nat,
      reach: hit(q.top - 1.5) && hit(q.bottom + 1.5), top: q.top, bottom: q.bottom, left: q.left, block: btn.closest(".job-block")?.dataset.pay || "",
      inCard: q.left >= k2.left && q.right <= k2.right && q.top >= k2.top && q.bottom <= k2.bottom,
      side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
}, { box, words });
const tint = (v) => !v.missing && /\bbtn\b/.test(v.cls) && /\btint\b/.test(v.cls) && !/\blink-btn\b|\bsm\b/.test(v.cls)
  && v.bg === v.ref.bg && v.ink === v.ref.ink && v.h >= 40 && v.reach && v.nat <= 1 && v.w < v.cardW - 20 && v.inCard && v.side <= 0;
// the room between the capsules in a block, top to bottom: 給料の内訳, 手当・ボーナスを入れる (the month's last part), 収入に入れる
const gaps = (p, key) => p.evaluate((key) => {
  const blk = document.querySelector(`#jobSum .job-block[data-pay="${key}"]`);
  const caps = [...blk.querySelectorAll("summary.btn.tint, button.btn.tint")].filter((x) => x.getClientRects().length).map((x) => [x.textContent.trim(), x.getBoundingClientRect()]);
  return caps.slice(1).map(([w, r], i) => [caps[i][0] + "→" + w, Math.round(r.top - caps[i][1].bottom)]);
}, key);
const clean = (p, m) => ok(!p.errs.length && !p.real.length, `${m}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });

(async () => {
  const b = await chromium.launch();
  // 1. 家計簿's own 月の予算を決める
  let p = await device(b);
  const bud = (await look(p, "#budgetLine", "月の予算を決める"))[0];
  const lineLeft = await p.evaluate(() => Math.round(document.getElementById("budgetLine").getBoundingClientRect().left));
  ok(tint(bud) && /\bbudget-ask\b/.test(bud.cls) && Math.abs(bud.left - lineLeft) <= 1,
    "1. 家計簿's 月の予算を決める: a light green capsule (.btn.tint), the same ground and ink as the others, 40px high with a 44px reach, as wide as its words at the left, inside its card", { bud, lineLeft });
  await shot(p, ".mo-sum-card", "moneybudtint");
  await p.locator("#budgetLine button", { hasText: "月の予算を決める" }).click(); await wait(p, 700);
  ok(await p.evaluate(() => document.getElementById("daySheet").open && document.activeElement?.id === "budgetInput"), "1. pressed: 家計簿's settings, the budget ready to type in, as before");
  clean(p, "1");
  await p.context().close();

  // 2. バイト: 給料の内訳 and 収入に入れる, light green capsules; 12px between them
  p = await device(b, {}, "job");
  const parts = await look(p, "#jobSum", "給料の内訳");
  ok(parts.length === 2 && parts.every((x) => tint(x) && x.tag === "SUMMARY" && x.display === "inline-flex" && x.marker === "none"),
    "2. 給料の内訳 in both blocks (12月前半・後半): a light green capsule summary (inline, no marker), the same ground and ink, 40px high with a 44px reach, as wide as its words", parts);
  const ins = await look(p, "#jobSum", "収入に入れる");
  ok(ins.length === 2 && ins.every((x) => tint(x) && /\bjob-act\b/.test(x.cls)), "2. 収入に入れる in both blocks: a light green capsule (.btn.tint), the same ground and ink, 40px high with a 44px reach, as wide as its words", ins);
  const g1 = await gaps(p, "j1|2026-12"), g2 = await gaps(p, "j1|2026-12|2");
  ok(JSON.stringify(g1.map((x) => x[0])) === JSON.stringify(["給料の内訳→収入に入れる"]) && g1.every((x) => Math.abs(x[1] - 12) <= 1), "2. 12月前半: 12px from 給料の内訳 to 収入に入れる", g1);
  ok(g2.length === 2 && g2[0][0] === "給料の内訳→その月だけの手当・ボーナスを入れる" && Math.abs(g2[0][1] - 12) <= 1 && /→収入に入れる$/.test(g2[1][0]) && g2[1][1] >= 8,
    "2. 12月後半: 12px from 給料の内訳 to 手当・ボーナス, and room before 収入に入れる", g2);
  await shot(p, "#jobSum", "moneybudtint-job");
  // 給料の内訳 pressed: the parts open under it, as before
  await p.locator('#jobSum .job-block[data-pay="j1|2026-12"] summary', { hasText: "給料の内訳" }).click(); await wait(p, 400);
  const open = await p.evaluate(() => { const d = document.querySelector('#jobSum .job-block[data-pay="j1|2026-12"] details.bt9-parts');
    return { open: d.open, rows: [...d.querySelectorAll("li")].map((x) => x.innerText.replace(/\s+/g, " ").trim()) }; });
  ok(open.open && open.rows.some((x) => /^基本（時給 × 時間）\s*5,000\s*円$/.test(x)) && open.rows.some((x) => /^合計\s*5,000\s*円$/.test(x)), "2. 給料の内訳 pressed: the parts open under it, as before", open);
  const still = (await look(p, '#jobSum .job-block[data-pay="j1|2026-12"]', "給料の内訳"))[0];
  ok(tint(still), "2. 給料の内訳, open: still the same light green capsule", still);
  await shot(p, "#jobSum", "moneybudtint-open");

  // 3. 前払いを記録: gone; the 前払い put in before not shown, still kept and taken from what goes in
  const t = await p.evaluate(() => ({ open: !!document.querySelector(".bt4-adv-open"), form: !!document.querySelector("#jobSum .bt4-adv-form"), word: document.body.innerText.includes("前払いを記録"),
    last: document.querySelector('#jobSum .job-block[data-pay="j1|2026-12|2"]').innerText.replace(/\s+/g, " "), x: document.querySelectorAll('#jobSum .job-block[data-pay="j1|2026-12|2"] .bt4-adv-x').length }));
  ok(!t.open && !t.form && !t.word, "3. 前払いを記録 (its button and its form): gone", t);
  const kept = await p.evaluate(() => JSON.parse(localStorage.getItem("tsumikasane:settings") || "[]").find((x) => x.id === "bt4Adv")?.items?.length);
  ok(!/前払い|に入るのは/.test(t.last) && t.x === 0 && kept === 1, "3. the 前払い put in before: not shown, no ×, no 給料日（…）に入るのは; kept", { t, kept });
  await p.locator('#jobSum .job-block[data-pay="j1|2026-12|2"] button', { hasText: "収入に入れる" }).click(); await wait(p, 600);
  ok((await p.inputValue("#exAmount")) === "2000", "3. 12月後半's 収入に入れる: what is left after the 前払い (2,000) in the amount, as before", await p.inputValue("#exAmount"));
  await p.click('#moneyParts button[data-part="job"]').catch(() => {}); await wait(p, 600);
  clean(p, "2-3");
  await p.context().close();
  p = await device(b, {}, "job");
  await p.locator('#jobSum .job-block[data-pay="j1|2026-12"] button', { hasText: "収入に入れる" }).click(); await wait(p, 600);
  ok((await p.inputValue("#exAmount")) === "5000", "3. 12月前半's 収入に入れる: 5,000 in the amount, as before", await p.inputValue("#exAmount"));
  clean(p, "3");
  await p.context().close();

  // 4. 320 wide, dark
  p = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const bd = (await look(p, "#budgetLine", "月の予算を決める"))[0];
  ok(tint(bd), "4. 320 wide, dark: 月の予算を決める the same light green capsule, inside its card, nothing out sideways", bd);
  ok(bd.bg !== bud.bg || bd.ink !== bud.ink, "4. dark: its own ground or ink, as the app's other light green capsules", { light: [bud.bg, bud.ink], dark: [bd.bg, bd.ink] });
  await shot(p, ".mo-sum-card", "moneybudtint-dark");
  await p.click('#moneyParts button[data-part="job"]'); await wait(p, 700);
  const pd = await look(p, "#jobSum", "給料の内訳"), id = await look(p, "#jobSum", "収入に入れる");
  ok(pd.length === 2 && pd.every(tint) && id.length === 2 && id.every(tint), "4. 320 wide, dark: 給料の内訳 and 収入に入れる the same light green capsules, in the card, nothing out sideways", { pd, id });
  ok(pd[0].bg !== parts[0].bg || pd[0].ink !== parts[0].ink, "4. dark: their own ground or ink", { light: [parts[0].bg, parts[0].ink], dark: [pd[0].bg, pd[0].ink] });
  await shot(p, "#jobSum", "moneybudtint-job-dark");
  clean(p, "4");

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
