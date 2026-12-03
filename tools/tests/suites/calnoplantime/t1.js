// カレンダー (the user's call, 2026-12-02, asked twice): 予定 (the magnifier) with nothing typed, its 「予定の時間」 (the week's
// or the month's span and 合計, 今週・今月, each label's hours and bar, the shifts as バイト, the hours against その8 ⑤'s 目安,
// その15 ⑧'s 移動の時間 under them) taken out, the whole of it. With plans with a time this week and this month, labels,
// a shift, a plan's 移動時間 and a 目安: no heading, no span or 合計, no 今週・今月, no rows, no 移動の時間, nor once words
// typed are cleared again; 期限切れの ToDo still there; words typed still find. In the gear, ラベルごとの1週間の目安 taken
// out too (the user's call, 2026-12-03: 「全部やって」 to the offers; it was kept here till then), its words with no labels
// with it, the 目安 put in kept with the calendar's settings as they were, another of them changed there;
// カレンダーでできること without 予定の時間; the rows' look (a name, a bar, a number), which ToDo's ふりかえり uses, kept;
// the plans, labels, shifts and ToDos as they were; no sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-02"; // a Wednesday
const DATA = {
  labels: [{ id: "l1", name: "ゼミ", color: "blue", createdAt: 1 }, { id: "l2", name: "遊び", color: "orange", createdAt: 2 }],
  events: [
    { id: "e1", title: "ゼミ発表", date: "2026-12-02", time: "10:00", endTime: "11:30", labelId: "l1", place: "研究棟", travel: 30, travelBack: 20, createdAt: 1 },
    { id: "e2", title: "映画", date: "2026-12-03", time: "18:00", endTime: "20:00", labelId: "l2", createdAt: 2 },
    { id: "e3", title: "買い物", date: "2026-12-10", time: "13:00", endTime: "14:00", createdAt: 3 },
  ],
  shifts: [{ id: "s1", date: "2026-12-04", start: "17:00", end: "22:00", createdAt: 1 }],
  todos: [{ id: "t1", text: "レポートを出す", done: false, due: "2026-11-30", createdAt: 1 }],
  settings: [{ id: "calendar", labelGoals: { l1: 5 } }],
};
const KEYS = ["events", "labels", "shifts", "todos"];
const kept = (p) => p.evaluate(({ P, KEYS }) => KEYS.map((k) => localStorage.getItem(P + k)), { P, KEYS });
const goals = (p) => p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "calendar") || {}).labelGoals || null, P);
const GONE = /予定の時間|合計|移動の時間|時間のある予定はありません|\/ ?5時間/;
const wait = (p, ms) => p.waitForTimeout(ms);
const sheetOpen = (p) => p.evaluate(() => document.getElementById("daySheet").open);
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await sheetOpen(p)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
// 予定 (the magnifier): what is there
const find = (p) => p.evaluate(() => {
  const f = document.getElementById("findView"), list = document.getElementById("findList");
  return { shown: !!f && !f.hidden, heads: [...f.querySelectorAll("h3.group-head")].map((h) => h.textContent), text: list.innerText.replace(/\s+/g, " ").trim(),
    els: [...f.querySelectorAll('.cal-sum, .sum-rows, .cal15-travel, [aria-label="集計の期間"]')].map((x) => x.className || x.getAttribute("aria-label")),
    seg: [...f.querySelectorAll("button")].map((x) => x.textContent.trim()).filter((t) => t === "今週" || t === "今月"),
    wide: document.documentElement.scrollWidth > innerWidth || f.scrollWidth > f.clientWidth };
});
const route = async (p) => {
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
};
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1 });
  await route(p);
  await seed(p, DATA, "calendar"); await wait(p, 900);
  const kept0 = await kept(p);

  // 1–3. 予定, nothing typed: no 予定の時間; 期限切れの ToDo there
  await p.click("#calFind"); await wait(p, 800);
  let v = await find(p);
  ok(v.shown && !v.heads.includes("予定の時間") && !v.els.length && !v.seg.length && !GONE.test(v.text),
    "1. 予定, nothing typed: no 予定の時間 (no heading, span or 合計, 今週・今月, rows or 移動の時間)", { heads: v.heads, els: v.els, seg: v.seg, said: (v.text.match(GONE) || [])[0] });
  ok(v.heads.includes("期限切れの ToDo") && v.text.includes("レポートを出す"), "2. 期限切れの ToDo there", v.heads);
  ok(!v.wide, "3. no sideways scroll");
  await p.locator("#findView").screenshot({ path: out + "/calnoplantime-find.png" }).catch(() => {});
  // 4. words typed: found; 5. cleared again: still no 予定の時間
  await p.fill("#findText", "ゼミ"); await wait(p, 500);
  v = await find(p);
  ok(v.text.includes("ゼミ発表") && !v.text.includes("映画"), "4. ゼミ typed: ゼミ発表 found", v.text.slice(0, 120));
  await p.fill("#findText", ""); await wait(p, 500);
  v = await find(p);
  ok(!v.heads.includes("予定の時間") && !v.els.length && !v.seg.length && !GONE.test(v.text) && v.heads.includes("期限切れの ToDo"), "5. cleared again: still no 予定の時間, 期限切れの ToDo there", { heads: v.heads, els: v.els });
  await closeSheet(p);

  // 6–7. the gear: no ラベルごとの1週間の目安 (taken out, 2026-12-03), nor words pointing to 予定の時間; the 目安 put in kept
  // as they were, another of the calendar's settings changed there (ゼミ's 通知アラーム)
  await p.click("#calSettings"); await wait(p, 800);
  const g = await p.evaluate(() => { const sheet = document.getElementById("daySheet");
    return { head: [...sheet.querySelectorAll("h3.group-head")].some((h) => h.textContent === "ラベルごとの1週間の目安"), form: !!document.getElementById("cal8GoalForm"),
      foot: !!document.getElementById("cal8GoalFoot"), input: !!document.querySelector('[id^="cal8Goal-"]'), words: /1週間の目安|1週間の時間の目安/.test(sheet.innerText), said: sheet.innerText.includes("予定の時間") }; });
  ok(!g.head && !g.form && !g.foot && !g.input && !g.words && !g.said, "6. the gear: no ラベルごとの1週間の目安 (heading, rows, words), no words pointing to 予定の時間", g);
  await p.selectOption("#cal7LA-l1", "15"); await wait(p, 500);
  ok(JSON.stringify(await goals(p)) === JSON.stringify({ l1: 5 }), "7. another setting changed there (ゼミ's 通知アラーム): the 目安 put in kept as they were", await goals(p));
  // 8. カレンダーでできること: no 予定の時間 (探す kept)
  await p.click("#cal18HelpOpen"); await wait(p, 400);
  const help = await p.evaluate(() => [...document.querySelectorAll("#cal18HelpList dt")].map((dt) => [dt.textContent, dt.nextElementSibling?.matches("dd") ? dt.nextElementSibling.textContent : ""])); // (a name alone, its words taken out: no dd)
  ok(help.length > 5 && !help.some(([n, h]) => n.includes("予定の時間") || h.includes("予定の時間") || h.includes("移動の時間")) && help.some(([n]) => n === "探す"),
    "8. カレンダーでできること: no 予定の時間 (探す there)", help.filter(([n]) => /予定|探す/.test(n)));
  await closeSheet(p);

  // 9. the rows' look (a name, a bar, a number: ToDo's ふりかえり), kept
  const look = await p.evaluate(() => {
    const ul = document.createElement("ul"); ul.className = "sum-rows"; ul.innerHTML = '<li><span class="sum-name">x</span><span class="sum-bar"><i style="width: 50%"></i></span><span class="num">1</span></li>';
    document.body.append(ul); const li = ul.firstChild, bar = li.children[1];
    const r = { li: getComputedStyle(li).display, cols: getComputedStyle(li).gridTemplateColumns.split(" ").length, bar: getComputedStyle(bar).height };
    ul.remove(); return r;
  });
  ok(look.li === "grid" && look.cols === 3 && look.bar === "8px", "9. the rows' look (ToDo's ふりかえり) kept", look);

  // 10. the plans, labels, shifts and ToDos as they were
  ok(JSON.stringify(await kept(p)) === JSON.stringify(kept0), "10. the plans, labels, shifts and ToDos kept as they were", await kept(p));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 11. no labels: no ラベルごとの1週間の目安, nor its words then (「ラベルを作ると…」, taken out with it, 2026-12-03)
  const q = await phone(b, at("10:00", today), { deviceScaleFactor: 1 });
  await route(q);
  await seed(q, { events: DATA.events.map((e) => ({ ...e, labelId: undefined })) }, "calendar"); await wait(q, 900);
  await q.click("#calSettings"); await wait(q, 800);
  const g2 = await q.evaluate(() => { const sheet = document.getElementById("daySheet");
    return { form: !!document.getElementById("cal8GoalForm"), foot: !!document.getElementById("cal8GoalFoot"), head: [...sheet.querySelectorAll("h3.group-head")].some((h) => h.textContent === "ラベルごとの1週間の目安"),
      words: sheet.innerText.includes("ラベルを作ると、ラベルごとに1週間の時間の目安を決められます。") }; });
  ok(!g2.form && !g2.foot && !g2.head && !g2.words, "11. no labels: no ラベルごとの1週間の目安, no 「ラベルを作ると…」", g2);
  ok(!q.errs.length && !q.real.length, "no page errors (no labels), the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
