// からだ, サイズ's plot (the user's call, 2026-12-08: 「からだページのグラフのウエスト ○ cm（きょう）の文言を削除して」,
// 数字は○にしています, tools/REMOVED.md): the latest size and its day under the plot, 「ウエスト ○ cm（きょう）」, gone; with
// nothing else to say (one record and no goal, or none in the period) the line hidden, the card ending under the plot, no
// room left. Kept: the change over the period (「1か月で −○ cm」) and the goal (「目標 ○ cm まで、あと ○ cm」), with 二の腕
// and with 1週間 as well; the plot, its points and a point's 「○ cm」; ストーリー's 「ウエスト ○ cm（はじめから −○ cm）」; the
// records and the goal as they were. No sideways scroll at 320 wide; no errors, the real notification server never asked.
// (The values here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-08", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const rec = (d, o) => ({ id: d, date: d, ...o, createdAt: T(d, "07:30") });
const ONE = { weights: [rec(DAY, { kg: 65, waist: 82.5 })] };
const GOALS = { id: "sizeGoals", waist: 75, updatedAt: T("2026-11-01", "09:00") };
const MANY = { weights: [rec("2026-11-12", { kg: 66, waist: 84, arm: 28 }), rec("2026-11-26", { kg: 65.6, waist: 83.2 }), rec("2026-12-01", { kg: 65.4, waist: 82.9, arm: 27.6 }),
  rec(DAY, { kg: 65, waist: 82.5 })], settings: [GOALS] };
// the latest and its day, as it was said under the plot (not ストーリー's 「ウエスト ○ cm（はじめから −○ cm）」, kept)
const GONE = /(ウエスト|胸囲|ヒップ|二の腕|太もも)\s?\d+\.\d\s?cm（(?!はじめから)/;
const said = (s) => /cm（/.test(s.plotText) || GONE.test(s.body);
const M = "−";
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const sizes = (ws) => J(ws.map((r) => [r.id, r.kg, r.waist ?? null, r.arm ?? null]));
// サイズ's plot: shown, its picks (the one pressed), its points, the line under it (hidden, shown, its words), how far the card
// goes on under the plot's box (less its own padding and border), the page's words, how far the page sticks out
const look = (p) => p.evaluate(() => {
  const $ = (id) => document.getElementById(id), r = (e) => e.getBoundingClientRect();
  const plot = $("sizePlot"), note = $("sizeNote"), card = plot.closest(".card"), cs = getComputedStyle(card);
  return { shown: !plot.hidden && !!plot.offsetParent, picks: [...document.querySelectorAll("#sizePick button")].map((b) => b.textContent.trim()),
    pressed: document.querySelector('#sizePick button[aria-pressed="true"]')?.textContent.trim() ?? null,
    dots: document.querySelectorAll('#sizeChart circle.dot:not([visibility="hidden"])').length,
    note: { hidden: note.hidden, shown: getComputedStyle(note).display !== "none", text: note.textContent, words: note.innerText.replace(/\s+/g, "") },
    tail: Math.round((r(card).bottom - parseFloat(cs.paddingBottom) - parseFloat(cs.borderBottomWidth) - r($("sizeChartWrap")).bottom) * 10) / 10,
    plotText: plot.innerText, body: document.body.innerText, side: document.documentElement.scrollWidth - innerWidth };
});
const bare = (s) => s.note.hidden && !s.note.shown && s.note.text === "" && Math.abs(s.tail) < 0.6;
async function device(b, data, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);
  await p.evaluate(() => document.getElementById("sizePlot").scrollIntoView({ block: "center" })); await wait(p, 300);
  return p;
}
(async () => {
  const b = await chromium.launch();

  // 1. one ウエスト (82.5, today), no goal: the plot and its point; under it no 「ウエスト 82.5 cm（きょう）」 and nothing else to
  // say: the line hidden, the card ending under the plot, no room left; not said anywhere on the page
  const p = await device(b, ONE);
  let s = await look(p);
  ok(s.shown && J(s.picks) === J(["ウエスト"]) && s.pressed === "ウエスト" && s.dots === 1, "1. the plot: ウエスト, its point", { shown: s.shown, picks: s.picks, dots: s.dots });
  ok(bare(s), "1. under it: no 「ウエスト 82.5 cm（きょう）」, the line hidden, no room left", { note: s.note, tail: s.tail });
  ok(!said(s), "1. not said anywhere on the page", (s.body.match(GONE) || s.plotText.match(/.{0,12}cm（.{0,6}/) || [])[0]);

  // 2. its point (End on the plot): 「82.5 cm」 and its day on it, kept; the record kept as it was
  await p.focus("#sizeChart"); await p.keyboard.press("End"); await wait(p, 200);
  const tip = await p.evaluate(() => { const t = document.getElementById("sizeTip"); return { hidden: t.hidden, text: t.textContent }; });
  ok(!tip.hidden && tip.text.startsWith("82.5 cm"), "2. its point: 「82.5 cm」 on it, kept", tip);
  ok(sizes(await ls(p, "weights")) === sizes(ONE.weights), "2. the record kept as it was", await ls(p, "weights"));
  ok(!p.errs.length && !p.real.length, "2. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 3. (320 wide) ウエスト over 1か月 (84.0 → 82.5) and its goal (75.0): 「1か月で −1.5 cm・目標 75.0 cm まで、あと 7.5 cm」
  // kept, nothing before them
  const q = await device(b, MANY, { viewport: { width: 320, height: 700 } });
  s = await look(q);
  ok(s.shown && J(s.picks) === J(["ウエスト", "二の腕"]) && s.pressed === "ウエスト" && s.dots === 4, "3. the plot: ウエスト and 二の腕 to pick, ウエスト's 4 points", { picks: s.picks, pressed: s.pressed, dots: s.dots });
  ok(s.note.shown && s.note.words === `1か月で${M}1.5cm・目標75.0cmまで、あと7.5cm` && !said(s), "3. under it: 「1か月で −1.5 cm・目標 75.0 cm まで、あと 7.5 cm」 alone", s.note);
  // (the story card, これまでのあゆみ, was taken out at the user's call on 2026-12-23, tools/REMOVED.md: its ウエスト line is
  //  not on the page now)
  ok(!s.body.replace(/\s+/g, "").includes("（はじめから"), "3. ストーリー's 「ウエスト 82.9 cm（はじめから −1.1 cm）」: gone with its card", s.body.match(/.{0,20}はじめから.{0,12}/g));

  // 4. 二の腕 (28.0 → 27.6, no goal): 「1か月で −0.4 cm」 alone, kept
  await q.locator('#sizePick button:has-text("二の腕")').click(); await wait(q, 300);
  s = await look(q);
  ok(s.pressed === "二の腕" && s.dots === 2 && s.note.shown && s.note.words === `1か月で${M}0.4cm` && !said(s), "4. 二の腕: 「1か月で −0.4 cm」 alone", { pressed: s.pressed, dots: s.dots, note: s.note });

  // 5. 1週間 (12/2〜12/8): 二の腕, none in it: nothing to say, the line hidden, no room left; ウエスト (12/8 alone in it): its
  // goal alone, kept
  await q.locator('#wtRanges button[data-range="7"]').click(); await wait(q, 400);
  s = await look(q);
  ok(s.pressed === "二の腕" && bare(s), "5. 1週間, 二の腕 (none in it): the line hidden, no room left", { pressed: s.pressed, note: s.note, tail: s.tail });
  await q.locator('#sizePick button:has-text("ウエスト")').click(); await wait(q, 300);
  s = await look(q);
  ok(s.pressed === "ウエスト" && s.note.shown && s.note.words === "目標75.0cmまで、あと7.5cm" && !said(s), "5. 1週間, ウエスト (12/8 alone in it): 「目標 75.0 cm まで、あと 7.5 cm」 alone", s.note);

  // 6. 1か月 again: as in 3; no sideways scroll at 320 wide; the records and the goal kept as they were
  await q.locator('#wtRanges button[data-range="30"]').click(); await wait(q, 400);
  s = await look(q);
  ok(s.note.shown && s.note.words === `1か月で${M}1.5cm・目標75.0cmまで、あと7.5cm` && s.side <= 0, "6. 1か月 again: as in 3; no sideways scroll at 320 wide", { note: s.note, side: s.side });
  const g = (await ls(q, "settings")).find((x) => x.id === "sizeGoals");
  ok(sizes(await ls(q, "weights")) === sizes(MANY.weights) && g?.waist === 75, "6. the records and the goal kept as they were", { weights: await ls(q, "weights"), goal: g });
  ok(!q.errs.length && !q.real.length, "6. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
