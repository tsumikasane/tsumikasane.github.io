// 食事 (the user's call, 2026-12-06, asked twice: 「食事ページの設定の「表示している日の食事を、区分ごとにひとまとめにします。
// 食事のページの「いつもの」を押すと、選んでいる区分にまとめて入ります。」の文言を削除して」): under 設定's いつもの組み合わせ, on
// a day with 食事, the words gone: the line hidden, the group ending at its fields (no gap left), one made too. Kept: いつもの
// 組み合わせ (もとにする食事, 名前, つくる, the list of those made, and on 食事's 記録 screen, いつもの組み合わせ's buttons
// putting one in under the 区分 picked). On a day without 食事, 「食事を記録した日を表示しているときに、その日の食事を区分
// ごとにひとまとめにできます。」 taken out too (2026-12-06, the line with it; mealnowords has it). No sideways scroll at 320
// wide; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-06", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const GONE = ["表示している日の食事を、区分ごとにひとまとめにします", "選んでいる区分にまとめて入ります"]; // (against the sheet's words, their spaces taken out)
const NOMEAL = "食事を記録した日を表示しているときに、その日の食事を区分ごとにひとまとめにできます。";
// 12/6: 朝食 two (トースト, ヨーグルト), 昼食 one; 12/4: none
const M = (id, slot, text, kcal, hm) => ({ id, date: DAY, slot, text, kcal, at: hm, createdAt: T(DAY, hm) });
const MEALS = [M("m1", "朝食", "トースト", 200, "07:30"), M("m2", "朝食", "ヨーグルト", 60, "07:31"), M("m3", "昼食", "カレー", 700, "12:30")];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// 設定's いつもの組み合わせ: its head, もとにする食事's choices, the line under it, what's shown last in the group and how far
// the group goes past it, those made, the sheet's words, sideways
const look = (p) => p.evaluate(() => {
  const shown = (n) => !!n && !n.hidden && getComputedStyle(n).display !== "none";
  const g = document.getElementById("mealSetGroup"), f = document.getElementById("dt4SetFoot"), form = document.getElementById("dt4SetForm");
  const kids = [...g.children].filter(shown), last = kids[kids.length - 1];
  return { shown: g.offsetHeight > 0, head: document.getElementById("dt4SetHead").textContent.trim(), form: shown(form), from: [...document.getElementById("dt4SetFrom").options].map((o) => o.textContent),
    foot: f ? { hidden: f.hidden, shown: shown(f), text: f.textContent } : null, last: last?.id || null, end: last ? Math.round(g.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom) : null,
    made: shown(document.getElementById("dt4SetList")) ? [...document.querySelectorAll("#dt4SetList li .body > span:first-child")].map((x) => x.textContent) : [],
    sheet: document.getElementById("daySheet").innerText.replace(/\s+/g, ""), side: document.documentElement.scrollWidth - innerWidth };
});
const said = (s) => GONE.filter((w) => s.sheet.includes(w));
const gone = (s) => !s.foot || (s.foot.hidden && !s.foot.shown && s.foot.text === ""); // (the line under it: no more, 2026-12-06)
const status = (p) => p.evaluate(() => document.querySelector("#sheetStatus.show, #status.show")?.textContent.trim() ?? null);
async function device(b, o = {}) {
  const p = await phone(b, at("20:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { meals: MEALS }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "meal"), P); await p.reload(); await wait(p, 1200);
  return p;
}
async function settings(p) { await p.click("#wtSettings"); await wait(p, 900); await p.locator("#dt4SetHead").scrollIntoViewIfNeeded(); await wait(p, 300); }
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 12/6 (its 食事 there), 設定: いつもの組み合わせ, もとにする食事 12/6's 朝食 (2品) and 昼食 (1品), as before; no 「表示している
  // 日の食事を、区分ごとにひとまとめにします。食事のページの「いつもの」を押すと、選んでいる区分にまとめて入ります。」, the line
  // hidden; the fields the last in the group, the group ending at them (no gap left)
  await settings(p);
  let s = await look(p);
  ok(s.shown && s.head === "いつもの組み合わせ" && s.form && s.from.length === 2 && /朝食（2品）/.test(s.from[0]) && /昼食（1品）/.test(s.from[1]), "1. いつもの組み合わせ: もとにする食事, 朝食（2品）・昼食（1品）, as before", { head: s.head, form: s.form, from: s.from });
  ok(gone(s) && !said(s).length, "1. no 「表示している日の食事を、区分ごとにひとまとめにします。…」, the line hidden", { foot: s.foot, said: said(s) });
  ok(s.last === "dt4SetForm" && s.end === 0, "1. the fields the last in the group, nothing left under them (no gap)", { last: s.last, end: s.end });

  // 2. one made from 朝食, named 朝ごはん: kept (its 2 foods with their kcal), listed, said; still no words, no gap
  await p.selectOption("#dt4SetFrom", "朝食"); await p.fill("#dt4SetName", "朝ごはん"); await p.click('#dt4SetForm button[type="submit"]'); await wait(p, 300);
  const said2 = await status(p);
  await wait(p, 400);
  const sets = (await ls(p, "settings")).find((x) => x.id === "mealSets")?.list || [];
  s = await look(p);
  ok(sets.length === 1 && sets[0].name === "朝ごはん" && sets[0].slot === "朝食" && J(sets[0].items) === J([{ text: "トースト", kcal: 200 }, { text: "ヨーグルト", kcal: 60 }]), "2. 朝ごはん made from 朝食: kept, its 2 foods", sets);
  ok(J(s.made) === J(["朝ごはん"]) && said2 === "いつもの「朝ごはん」をつくりました（2品）", "2. listed, said as before", { made: s.made, said: said2 });
  ok(gone(s) && !said(s).length && s.last === "dt4SetForm" && s.end === 0, "2. still no words, no gap", { foot: s.foot, last: s.last, end: s.end });

  // 3. on 食事, 昼食's 記録 screen, いつもの組み合わせ: 朝ごはん there; pressed, トースト and ヨーグルト put in under 昼食 (12/6)
  await p.click("#sheetDone"); await wait(p, 600);
  await p.click('#mealSlots button[data-slot="昼食"]'); await wait(p, 400);
  await p.click('#mealRecTiles button[data-tile="sets"]'); await wait(p, 300);
  const chip = p.locator("#dt4Sets button.often:not(.dt4-set-make)", { hasText: "朝ごはん" });
  ok(await chip.count() === 1 && await chip.isVisible(), "3. 記録 screen's いつもの組み合わせ: 朝ごはん there");
  await chip.click(); await wait(p, 600);
  const lunch = (await ls(p, "meals")).filter((m) => m.date === DAY && m.slot === "昼食").map((m) => `${m.text}:${m.kcal}`).sort();
  ok(J(lunch) === J(["カレー:700", "トースト:200", "ヨーグルト:60"]), "3. pressed: トースト and ヨーグルト put in under 昼食, as before", lunch);
  if (await p.evaluate(() => document.getElementById("mealRec").open)) { await p.click("#mealRecClose"); await wait(p, 300); }

  // 4. 12/4 (no 食事) picked on the wheels, 設定: the fields hidden, 朝ごはん still listed under いつもの組み合わせ; no 「食事を
  // 記録した日を表示しているときに、…できます。」 (taken out, 2026-12-06), no line left; no words
  await goDay(p, "2026-12-04", "#sec-diet"); await wait(p, 500);
  await settings(p);
  s = await look(p);
  ok(!s.form && gone(s) && !s.sheet.includes(NOMEAL) && s.head === "いつもの組み合わせ" && J(s.made) === J(["朝ごはん"]) && !said(s).length, "4. a day without 食事: 朝ごはん listed under いつもの組み合わせ, no 「食事を記録した日を表示しているときに、…」", { form: s.form, foot: s.foot, made: s.made });
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 5. 320 wide, 12/6, 設定: no words, the line hidden, no gap; no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await settings(q);
  s = await look(q);
  ok(s.form && gone(s) && !said(s).length && s.last === "dt4SetForm" && s.end === 0 && s.side <= 0, "5. 320 wide: no words, the line hidden, no gap, no sideways scroll", { foot: s.foot, last: s.last, end: s.end, side: s.side });
  ok(!q.errs.length && !q.real.length, "5. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
