// カレンダー (the user's call, 2026-12-03, asked twice): the words under the gear's ラベルごとの通知アラーム, with labels,
// taken out, the words alone — 「時刻のある新しい予定でラベルを選ぶと、そのラベルの通知アラームになります（予定ごとに変えら
// れます）。」. Not in the gear, no line under the labels' rows: the next heading right under them (通知 since ラベルごとの1週間
// の目安 was taken out, 2026-12-03), as far from them as a heading is from the card before it there; the labels' alarms
// kept from before shown, a change kept with the calendar's settings, a new plan with a time taking its label's when the
// label is picked; with no labels, the words then (「ラベルを作ると、ラベルごとに新しい予定の通知アラームを決められます。」)
// taken out too (2026-12-03, 「全部やって」 to the offers), and the line with them; then the heading, there alone with no
// labels, taken out too (the user's call, 2026-12-03): with no labels, no ラベルごとの通知アラーム at all, 通知 right under
// 新しい予定の通知アラーム's rows, as far as a heading after a card; a label made there, the heading and its row back; the
// plan there as it was; no sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03";
const LABELS = [{ id: "l1", name: "ゼミ", color: "blue", createdAt: 1 }, { id: "l2", name: "遊び", color: "green", createdAt: 2 }];
const EVENTS = [{ id: "e1", title: "ゼミ", date: today, time: "10:00", endTime: "11:30", labelId: "l1", createdAt: 1 }];
const GONE = /時刻のある新しい予定でラベルを選ぶと|そのラベルの通知アラームになります/;
const NONE_WORDS = "ラベルを作ると、ラベルごとに新しい予定の通知アラームを決められます。";
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const cal = async (p) => (await ls(p, "settings")).find((x) => x.id === "calendar") || {};
const wait = (p, ms) => p.waitForTimeout(ms);
const sheetText = (p) => p.evaluate(() => document.getElementById("daySheet").innerText);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const setVal = (p, id, v) => p.evaluate(({ id, v }) => { const t = document.getElementById(id); t.value = v; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); }, { id, v });
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
// the gear's ラベルごとの通知アラーム: its rows, its line under them, what shows right under them, the room there, and the room
// before a heading after a card there (授業の時間割's card before 新しい予定の通知アラーム)
const look = (p) => p.evaluate(() => {
  const sheet = document.getElementById("daySheet"), form = document.getElementById("cal7LabelAlarmForm"), foot = document.getElementById("cal7LabelAlarmFoot");
  const shown = (x) => !!x && x.getClientRects().length > 0;
  let next = form?.nextElementSibling; while (next && !shown(next)) next = next.nextElementSibling;
  const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  const h = [...sheet.querySelectorAll("h3.group-head")].find((x) => x.textContent === "新しい予定の通知アラーム"), before = h?.previousElementSibling;
  const head = [...sheet.querySelectorAll("h3.group-head")].find((x) => x.textContent === "ラベルごとの通知アラーム"), alarm = document.getElementById("cal3AlarmForm");
  let under = alarm?.nextElementSibling; while (under && !shown(under)) under = under.nextElementSibling;
  return { head: form?.previousElementSibling?.textContent || null, formShown: shown(form), headShown: shown(head), headIsBefore: !!head && head.nextElementSibling === form,
    under: under ? under.textContent : null, underGap: alarm && under ? gapOf(alarm, under) : null,
    rows: form ? [...form.querySelectorAll(".flabel")].map((x) => x.textContent) : null,
    l1: document.getElementById("cal7LA-l1")?.value ?? null, l2: document.getElementById("cal7LA-l2")?.value ?? null,
    footShown: shown(foot), foot: foot ? foot.textContent : null, next: next ? next.textContent : null, nextIsHead: !!next && next.matches("h3.group-head"),
    gap: shown(form) && next ? gapOf(form, next) : null, ref: before && before.matches(".card") ? gapOf(before, h) : null,
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
});
async function open(b, data) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "calendar"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  // ゼミ's alarm 30分前 chosen before, 遊び's left to いつもどおり
  const p = await open(b, { events: EVENTS, labels: LABELS, settings: [{ id: "calendar", labelAlarms: { l1: 30 }, updatedAt: T0 }] });

  // 1–5. the gear
  await p.click("#calSettings"); await wait(p, 900);
  let g = await look(p);
  ok(!GONE.test(await sheetText(p)), "1. the words under ラベルごとの通知アラーム: not in the gear", (await sheetText(p)).match(GONE)?.[0]);
  ok(g.head === "ラベルごとの通知アラーム" && g.formShown && JSON.stringify(g.rows) === JSON.stringify(["ゼミ", "遊び"]) && !g.footShown && g.nextIsHead && g.next === "通知",
    "2. no line under the labels' rows: the next heading (通知) right under them", g);
  ok(Number.isFinite(g.gap) && Number.isFinite(g.ref) && Math.abs(g.gap - g.ref) <= 1, "3. the room above it as above a heading after a card there", { gap: g.gap, ref: g.ref });
  ok(g.l1 === "30" && g.l2 === "", "4. the labels' alarms kept from before: ゼミ 30分前, 遊び いつもどおり", { l1: g.l1, l2: g.l2 });
  ok(!g.wide, "5. no sideways scroll");
  await p.locator("#cal7LabelAlarmForm").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calnolabelalarmfoot.png" });

  // 6. 遊び changed there: kept, the words not back
  await p.selectOption("#cal7LA-l2", "15"); await wait(p, 500);
  const la = (await cal(p)).labelAlarms || {};
  g = await look(p);
  ok(la.l1 === 30 && la.l2 === 15 && !GONE.test(await sheetText(p)) && !g.footShown, "6. 遊び changed to 15分前: kept; still no words", { la, foot: g.foot });
  await closeSheet(p);

  // 7. a new plan with a time takes its label's when the label is picked
  await p.click("#calAdd"); await wait(p, 700);
  await p.fill("#planTitle", "ゼミの発表");
  await setVal(p, "planTime", "13:00"); await wait(p, 150);
  await p.locator("#planLabels label", { hasText: "ゼミ" }).click(); await wait(p, 300);
  const a1 = await txt(p, "#planAlarmText");
  await p.locator("#planLabels label", { hasText: "遊び" }).click(); await wait(p, 300);
  const a2 = await txt(p, "#planAlarmText");
  ok(a1 === "30分前" && a2 === "15分前", "7. a new plan: ゼミ picked, 30分前; 遊び picked, 15分前", { a1, a2 });
  await closeSheet(p);
  const evs = await ls(p, "events");
  ok(evs.length === 1 && JSON.stringify(evs[0]) === JSON.stringify(EVENTS[0]), "8. the plan there kept as it was (the new one not added)", evs.map((e) => e.title));
  ok(!p.errs.length && !p.real.length, "9. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 10. no labels: the words then taken out too (2026-12-03), and the heading left alone then (taken out, 2026-12-03): no
  // ラベルごとの通知アラーム at all; 通知 right under 新しい予定の通知アラーム's rows, as far as a heading after a card there
  const q = await open(b, { events: [], labels: [], settings: [{ id: "calendar", updatedAt: T0 }] });
  await q.click("#calSettings"); await wait(q, 900);
  const n = await look(q);
  ok(!n.formShown && !n.footShown && n.foot === null && !(await sheetText(q)).includes(NONE_WORDS) && !GONE.test(await sheetText(q)), "10a. no labels: no 「ラベルを作ると、…決められます。」, no line, the rows hidden", n);
  ok(!n.headShown && !(await sheetText(q)).includes("ラベルごとの通知アラーム"), "10b. no labels: no ラベルごとの通知アラーム heading (taken out, 2026-12-03)", { headShown: n.headShown });
  ok(n.under === "通知" && Number.isFinite(n.underGap) && Number.isFinite(n.ref) && Math.abs(n.underGap - n.ref) <= 1, "10c. 通知 right under 新しい予定の通知アラーム's rows, as far as a heading after a card", { under: n.under, gap: n.underGap, ref: n.ref });
  ok(!n.wide, "10d. no sideways scroll");
  await q.locator("#cal3AlarmForm").scrollIntoViewIfNeeded();
  await q.screenshot({ path: out + "/calnolabelalarmfoot-none.png" });
  // 11. a label made there: the heading back, with its row, right above it
  await q.locator("#labelAdd").scrollIntoViewIfNeeded(); await q.click("#labelAdd"); await wait(q, 800);
  await q.evaluate(() => document.activeElement?.blur()); await wait(q, 500);
  const m = await look(q);
  ok((await ls(q, "labels")).length === 1 && m.headShown && m.headIsBefore && m.formShown && m.rows.length === 1, "11. a label made: ラベルごとの通知アラーム back, its row under it", { head: m.headShown, form: m.formShown, rows: m.rows });
  ok(!q.errs.length && !q.real.length, "12. no page errors there either", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
