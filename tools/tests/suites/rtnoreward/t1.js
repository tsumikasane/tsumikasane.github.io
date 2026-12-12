// ルーティーン (the user's call, 2026-12-12: 「「ごほうび ぜんぶできた日 始める ぜんぶできた日が決めた」機能を削除して」):
// ごほうび in the gear (ごほうび・ぜんぶできた日・始める・やめる and the words under them), its card over the list and what was
// said once the days all done reached it, taken out. One set before (ケーキ at 3 days, 2 done): none of it shown or said, what
// was set kept as it was; the gear's お休みの予定 kept, nothing left after it. After a reload, 320 wide and dark the same;
// no errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed, P } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-12", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-12-01") }, { id: "r2", name: "読書", order: 1, createdAt: T("2026-12-01") }];
const DAYS = ["2026-12-10", "2026-12-11"].map((d) => ({ id: d, date: d, done: ["r1", "r2"], at: { r1: T(d, "07:10"), r2: T(d, "21:30") }, updatedAt: T(d, "21:30") }));
const WAS = { id: "rtReward", name: "ケーキ", n: 3, from: "2026-12-10", got: [], updatedAt: 1 };
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { routines: ITEMS, routineDays: DAYS, settings: [WAS] }, "routine"); await wait(p, 900);
  return p;
}
const WORDS = /ごほうび|ケーキ|ぜんぶできた日が決めた/;
const page = (p) => p.evaluate(() => ({ card: !!document.getElementById("rt5RewardCard") || !!document.querySelector(".rt5-reward, .rt5-reward-card"), text: document.getElementById("sec-routine").innerText, wide: document.documentElement.scrollWidth > innerWidth }));
const kept = (p, P) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "rtReward") || null, P);
const same = (w) => !!w && w.name === "ケーキ" && w.n === 3 && w.from === "2026-12-10" && Array.isArray(w.got) && !w.got.length;
// the gear: no ごほうび; お休みの予定 there with its words, nothing after them but what was there before (no empty heading, no gap)
async function gear(p) {
  await p.click("#rtSettings"); await wait(p, 500);
  const g = await p.evaluate(() => {
    // (お休みの予定's list and the words under it: taken out, 2026-12-12; its form the last of it now)
    const grp = document.getElementById("rtGroup"), rest = document.getElementById("rt3RestForm"), after = rest?.nextElementSibling;
    return { text: grp.innerText, form: !!document.getElementById("rt5RewardForm") || !!document.getElementById("rt5RewardName") || !!document.getElementById("rt5RewardN") || !!document.getElementById("rt5RewardGo") || !!document.getElementById("rt5RewardFoot"),
      heads: [...grp.querySelectorAll("h3.group-head")].map((h) => h.textContent.trim()), rest: !!rest && !rest.closest("[hidden]"),
      after: after ? { tag: after.tagName, cls: after.className, text: after.textContent.trim().slice(0, 20), h: Math.round(after.getBoundingClientRect().height) } : null,
      empty: [...grp.children].filter((k) => !k.hidden && k.getClientRects().length && k.getBoundingClientRect().height > 0 && !k.textContent.trim() && !k.querySelector("input,select,button,svg,img,li")).map((k) => k.tagName + "." + k.className),
      wide: document.documentElement.scrollWidth > innerWidth };
  });
  await p.keyboard.press("Escape"); await wait(p, 400);
  return g;
}
const gearGood = (g) => !WORDS.test(g.text) && !g.form && !g.heads.includes("ごほうび") && g.heads.includes("お休みの予定") && g.rest && !(g.after && g.after.tag === "H3" && /ごほうび/.test(g.after.text)) && !g.empty.length && !g.wide;

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  // 1. the page: no ごほうび card over the list, no ケーキ
  const a1 = await page(p);
  ok(!a1.card && !WORDS.test(a1.text), "1. no ごほうび card over the list (one set before: ケーキ, 2 / 3)", a1);
  // 2. the days all done come to 3: nothing said of a ごほうび; the day checked as before
  await p.locator('#rtList li[data-rt="r1"] .check').click(); await wait(p, 250);
  await p.locator('#rtList li[data-rt="r2"] .check').click(); await wait(p, 400);
  const said = await p.evaluate(() => document.getElementById("status")?.innerText || "");
  const day = await p.evaluate(({ P, d }) => (JSON.parse(localStorage.getItem(P + "routineDays") || "[]").find((x) => x.id === d) || {}).done || [], { P, d: today });
  ok(!/ごほうび|ケーキ/.test(said) && day.length === 2 && !(await page(p)).card, "2. the days all done reaching 3: nothing said of it (no card either), the day checked", { said, day });
  // 3. what was set: kept as it was
  ok(same(await kept(p, P)), "3. what was set (rtReward): kept as it was", await kept(p, P));
  // 4. the gear: no ごほうび・ぜんぶできた日・始める nor the words under them; お休みの予定 kept, no empty place after it
  const g4 = await gear(p);
  ok(gearGood(g4), "4. the gear: no ごほうび (nor ぜんぶできた日・始める, the words under them); お休みの予定 kept, no gap", g4);
  // 5. after a reload: the same
  await p.reload(); await wait(p, 900);
  const a5 = await page(p), g5 = await gear(p);
  ok(!a5.card && !WORDS.test(a5.text) && gearGood(g5) && same(await kept(p, P)), "5. after a reload: the same", { a5, g5 });
  ok(!p.errs.length && !p.real.length, "5. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 6. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const a6 = await page(q), g6 = await gear(q);
  ok(!a6.card && !WORDS.test(a6.text) && !a6.wide && gearGood(g6) && same(await kept(q, P)), "6. 320 wide, dark: the same, no sideways scroll", { a6, g6 });
  ok(!q.errs.length && !q.real.length, "6. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
