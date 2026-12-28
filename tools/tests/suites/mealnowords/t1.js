// 食事 (the user's call, 2026-12-06, asked twice: 「食事ページの設定の「体重を記録すると、目安が出ます。 / いつもの組み合わせ /
// 食事を記録した日を表示しているときに、その日の食事を区分ごとにひとまとめにできます。」の文言を削除して」, the words only):
// 食事's 設定 with no weight, none made and no 食事 on the day shown: none of the three, the group ending at 目安's fields (no
// gap left; 320 wide too). Kept: 目安 (its fields, 未設定 in たんぱく質の目標), and いつもの組み合わせ with something under it:
// on a day with 食事, its head with もとにする食事, 名前 and つくる (one made, listed); 食事's いつもの's つくる opening 設定 at
// that head; on a day without 食事, with one made, the head over the list; that one taken away, the head gone again. No
// sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-06", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const WORDS = ["体重を記録すると、目安が出ます。", "食事を記録した日を表示しているときに、その日の食事を区分ごとにひとまとめにできます。"];
const HEAD = "いつもの組み合わせ";
// 12/6: 朝食 two (トースト, ヨーグルト), 昼食 one; 12/4: none
const M = (id, slot, text, kcal, hm) => ({ id, date: DAY, slot, text, kcal, at: hm, createdAt: T(DAY, hm) });
const MEALS = [M("m1", "朝食", "トースト", 200, "07:30"), M("m2", "朝食", "ヨーグルト", 60, "07:31"), M("m3", "昼食", "カレー", 700, "12:30")];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// 食事's 設定: the heads shown, what's shown last in the group and how far the group goes past it, いつもの組み合わせ's form,
// list and もとにする食事, たんぱく質の目標's placeholder, any line left under the two, the sheet's words, sideways
const look = (p) => p.evaluate(() => {
  const shown = (n) => !!n && !n.hidden && getComputedStyle(n).display !== "none";
  const g = document.getElementById("mealSetGroup"), kids = [...g.children].filter(shown), last = kids[kids.length - 1];
  return { shown: g.offsetHeight > 0, heads: [...g.querySelectorAll(".group-head")].filter(shown).map((x) => x.textContent.trim()),
    last: last?.id || null, end: last ? Math.round(g.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom) : null,
    form: shown(document.getElementById("dt4SetForm")), list: shown(document.getElementById("dt4SetList")),
    made: shown(document.getElementById("dt4SetList")) ? [...document.querySelectorAll("#dt4SetList li .body > span:first-child")].map((x) => x.textContent) : [],
    from: [...document.getElementById("dt4SetFrom").options].map((o) => o.textContent), ph: document.getElementById("proteinGoal").placeholder,
    feet: ["proteinFoot", "dt4SetFoot"].filter((id) => shown(document.getElementById(id))),
    sheet: document.getElementById("daySheet").innerText.replace(/\s+/g, ""), side: document.documentElement.scrollWidth - innerWidth };
});
const said = (s) => WORDS.filter((w) => s.sheet.includes(w));
const status = (p) => p.evaluate(() => document.querySelector("#sheetStatus.show, #status.show")?.textContent.trim() ?? null);
async function device(b, meals, o = {}) {
  const p = await phone(b, at("20:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { meals }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "meal"), P); await p.reload(); await wait(p, 1200);
  return p;
}
async function settings(p) { await p.click("#wtSettings"); await wait(p, 900); }
(async () => {
  const b = await chromium.launch();

  // 1. no weight, none made, no 食事 on 12/6: 設定 says none of the three; 目安 (its fields, 未設定) the last in the group, the
  // group ending at it (no gap left)
  const p = await device(b, []);
  await settings(p);
  let s = await look(p);
  ok(s.shown && J(s.heads) === J(["始める日", "目安"]) && s.ph === "未設定" && s.sheet.includes("摂取カロリーの目安") && s.sheet.includes("たんぱく質の目標"), "1. 目安: its fields, 未設定 in たんぱく質の目標, as before", { heads: s.heads, ph: s.ph });
  ok(!said(s).length && !s.sheet.includes(HEAD) && !s.feet.length && !s.form && !s.list, "1. no 「体重を記録すると、目安が出ます。」, no いつもの組み合わせ, no 「食事を記録した日を…」", { said: said(s), feet: s.feet, form: s.form, list: s.list });
  ok(s.last === "mealGoalForm" && s.end === 0, "1. 目安's fields the last in the group, nothing left under them (no gap)", { last: s.last, end: s.end });
  ok(!p.errs.length && !p.real.length, "1. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 2. 320 wide: the same; no sideways scroll
  const z = await device(b, [], { viewport: { width: 320, height: 700 } });
  await settings(z);
  s = await look(z);
  ok(J(s.heads) === J(["始める日", "目安"]) && !said(s).length && !s.sheet.includes(HEAD) && s.last === "mealGoalForm" && s.end === 0 && s.side <= 0, "2. 320 wide: none of the three, nothing left under 目安, no sideways scroll", { heads: s.heads, said: said(s), last: s.last, end: s.end, side: s.side });
  ok(!z.errs.length && !z.real.length, "2. no page errors, the real notification server never asked", { errs: z.errs, real: z.real });

  // 3. 12/6 with its 食事: いつもの組み合わせ, もとにする食事 朝食 (2品) and 昼食 (1品), 名前, つくる, as before; still neither line.
  // One made from 朝食 (朝ごはん): kept, listed, said
  const q = await device(b, MEALS);
  await settings(q);
  s = await look(q);
  ok(J(s.heads) === J(["始める日", "目安", HEAD]) && s.form && s.from.length === 2 && /朝食（2品）/.test(s.from[0]) && /昼食（1品）/.test(s.from[1]) && s.last === "dt4SetForm", "3. a day with 食事: いつもの組み合わせ, もとにする食事 朝食（2品）・昼食（1品）, as before", { heads: s.heads, form: s.form, from: s.from, last: s.last });
  ok(!said(s).length && !s.feet.length, "3. still no 「体重を記録すると…」 nor 「食事を記録した日を…」", { said: said(s), feet: s.feet });
  await q.selectOption("#dt4SetFrom", "朝食"); await q.fill("#dt4SetName", "朝ごはん"); await q.click('#dt4SetForm button[type="submit"]'); await wait(q, 300);
  const said3 = await status(q);
  await wait(q, 400);
  let sets = (await ls(q, "settings")).find((x) => x.id === "mealSets")?.list || [];
  s = await look(q);
  ok(sets.length === 1 && sets[0].name === "朝ごはん" && J(sets[0].items) === J([{ text: "トースト", kcal: 200 }, { text: "ヨーグルト", kcal: 60 }]) && J(s.made) === J(["朝ごはん"]) && said3 === "いつもの「朝ごはん」をつくりました（2品）", "3. 朝ごはん made from 朝食: kept, listed, said", { sets, made: s.made, said: said3 });

  // 4. 食事's 記録 screen, いつもの: つくる opens 設定 at いつもの組み合わせ's head, shown
  await q.click("#sheetDone"); await wait(q, 600);
  await q.click('#mealSlots button[data-slot="昼食"]'); await wait(q, 400);
  await q.click('#mealRecTiles button[data-tile="sets"]'); await wait(q, 300);
  const make = q.locator("#dt4Sets button.dt4-set-make");
  ok(await make.count() === 1 && await make.isVisible() && (await q.locator("#dt4Sets button.often:not(.dt4-set-make)", { hasText: "朝ごはん" }).count()) === 1, "4. いつもの: 朝ごはん and つくる, as before");
  await make.click(); await wait(q, 900);
  const at4 = await q.evaluate(() => { const h = document.getElementById("dt4SetHead"), r = h.getBoundingClientRect(); return { open: document.getElementById("daySheet").open, active: document.activeElement?.id || null, hidden: h.hidden, inView: r.height > 0 && r.top >= 0 && r.bottom <= innerHeight }; });
  ok(at4.open && at4.active === "dt4SetHead" && !at4.hidden && at4.inView, "4. つくる: 設定 opened at いつもの組み合わせ's head, shown", at4);
  await q.click("#sheetDone"); await wait(q, 600);
  if (await q.evaluate(() => document.getElementById("mealRec").open)) { await q.click("#mealRecClose"); await wait(q, 300); }

  // 5. 12/4 (no 食事), 朝ごはん made: the head over the list (the form hidden), still neither line
  await goDay(q, "2026-12-04", "#sec-diet"); await wait(q, 500);
  await settings(q);
  s = await look(q);
  ok(J(s.heads) === J(["始める日", "目安", HEAD]) && s.list && J(s.made) === J(["朝ごはん"]) && !s.form && s.last === "dt4SetList" && !said(s).length && !s.feet.length, "5. a day without 食事, one made: いつもの組み合わせ over the list, no 「食事を記録した日を…」", { heads: s.heads, list: s.list, made: s.made, form: s.form, last: s.last, said: said(s) });

  // 6. 朝ごはん taken away (× twice): nothing under いつもの組み合わせ, so the head gone too; 目安 the last in the group again
  await q.locator("#dt4SetList li button.del").first().click(); await wait(q, 300);
  await q.locator("#dt4SetList li button.del").first().click(); await wait(q, 700);
  sets = (await ls(q, "settings")).find((x) => x.id === "mealSets")?.list || [];
  s = await look(q);
  ok(!sets.length && J(s.heads) === J(["始める日", "目安"]) && !s.list && !s.form && s.last === "mealGoalForm" && s.end === 0 && !said(s).length && !s.sheet.includes(HEAD), "6. taken away: no いつもの組み合わせ head over nothing, 目安 the last again", { sets, heads: s.heads, last: s.last, end: s.end, said: said(s) });
  ok((await ls(q, "meals")).length === 3, "6. the 食事 as they were", (await ls(q, "meals")).length);
  ok(!q.errs.length && !q.real.length, "6. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
