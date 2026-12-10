// カレンダー (the user's call, 2026-12-09: 「カレンダーの設定の「ラベルごとの通知アラーム（…）」機能を削除して」, the
// labels' names left out here): the gear's ラベルごとの通知アラーム — its heading, a row for each label (いつもどおり, なし, or
// a time before), and a new plan with a time taking its label's once the label is picked — taken out, the whole of it. In
// the gear, with labels that had theirs chosen: no heading, no rows, none of its words; 新しい予定の通知アラーム kept as it
// was (時刻のある予定・終日の予定, the times chosen before), 通知 right under its rows, as far as a heading after a card there;
// ラベル and ラベルごとの既定 kept. What was chosen for the labels kept with the calendar's settings as it was. A new plan with a
// time: いつもの (10分前) as it starts, and a label picked (ゼミ, 遊び, なし) leaving it so; saved with its label and いつもの.
// The plans there as they were. After a reload, and dark at 320 wide: the same, nothing of 新しい予定の通知アラーム and 通知
// going out sideways (ラベルごとの既定's cards, with labels at 320 wide, wider than the sheet as on the build before: not looked
// at here). No page errors; the real notification server never asked. (The plans and labels here are made up)
// (ラベルごとの既定: taken out at the user's call, 2026-12-10, tools/REMOVED.md, calnolabeldefs: where this looked for it
// kept, it now finds it gone, ラベル kept)
const { chromium } = require("playwright");
const { P, URL0, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = (x) => JSON.stringify(x);
const today = "2026-12-09";
const LABELS = [{ id: "l1", name: "ゼミ", color: "blue", createdAt: T0 }, { id: "l2", name: "遊び", color: "green", createdAt: T0 + 1 }];
const EVENTS = [
  { id: "e1", title: "研究発表", date: "2026-12-15", time: "10:00", endTime: "11:30", labelId: "l1", alarms: [30], createdAt: T0 },
  { id: "e2", title: "流星群", date: "2026-12-14", time: "21:00", endTime: "22:00", labelId: "l2", alarms: [], createdAt: T0 + 1 },
];
// ゼミ's 30分前 and 遊び's なし, chosen before; いつもの: 10分前 for a plan with a time, 前日 for an all-day one
const LA = { l1: 30, l2: -1 };
const CAL = { id: "calendar", alarmTimed: 10, alarmAllDay: 1440, labelAlarms: LA, updatedAt: T0 };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const cal = async (p) => (await ls(p, "settings")).find((x) => x.id === "calendar") || {};
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const setVal = (p, id, v) => p.evaluate(({ id, v }) => { const t = document.getElementById(id); t.value = v; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); }, { id, v });
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
// the gear: anything of ラベルごとの通知アラーム in it; 新しい予定の通知アラーム, what shows right under its rows and the room there,
// and the room before a heading after a card there (授業の時間割's card before 新しい予定の通知アラーム)
const gear = (p) => p.evaluate(() => {
  const sheet = document.getElementById("daySheet"), shown = (x) => !!x && x.getClientRects().length > 0;
  const heads = [...sheet.querySelectorAll("h3.group-head")], head = (t) => heads.find((x) => x.textContent === t);
  const h = head("新しい予定の通知アラーム"), form = document.getElementById("cal3AlarmForm"), before = h?.previousElementSibling;
  let under = form?.nextElementSibling; while (under && !shown(under)) under = under.nextElementSibling;
  const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  const sr = sheet.getBoundingClientRect(), part = [h, form, ...(form ? form.querySelectorAll("*") : []), under].filter(shown);
  return { open: sheet.open,
    there: [...sheet.querySelectorAll('#cal7LabelAlarmForm, #cal7LabelAlarmHead, [id^="cal7LA-"]')].map((x) => x.id),
    said: (sheet.innerText.match(/[^\n]*ラベルごとの通知アラーム[^\n]*/) || [null])[0], heads: heads.filter(shown).map((x) => x.textContent),
    usual: [...sheet.querySelectorAll("select option")].some((o) => o.textContent === "いつもどおり"),
    rows: form ? [...form.querySelectorAll(".flabel")].map((x) => x.textContent) : null, formAfterHead: !!h && h.nextElementSibling === form && shown(form),
    timed: document.getElementById("cal3AlarmTimed")?.value ?? null, allDay: document.getElementById("cal3AlarmAllDay")?.value ?? null,
    under: under ? (under.matches("h3.group-head") ? "h3:" : "") + under.textContent.trim().slice(0, 20) : null,
    gap: form && under ? gapOf(form, under) : null, ref: before && h && before.matches(".card") ? gapOf(before, h) : null,
    kept: ["ラベル", "ラベルごとの既定"].filter((t) => shown(head(t))),
    wide: document.documentElement.scrollWidth > innerWidth || part.some((x) => { const r = x.getBoundingClientRect(); return r.right > sr.right + 0.5 || r.left < sr.left - 0.5; }) };
});
const gone = (g) => !g.there.length && !g.said && !g.usual && !g.heads.includes("ラベルごとの通知アラーム");
const kept = (g) => g.formAfterHead && J(g.rows.slice(0, 2)) === J(["時刻のある予定", "終日の予定"]) && g.timed === "10" && g.allDay === "1440";
const underOk = (g) => g.under === "h3:通知" && Number.isFinite(g.gap) && Number.isFinite(g.ref) && Math.abs(g.gap - g.ref) <= 1;
const alarm = (p) => p.evaluate(() => ({ text: document.getElementById("planAlarmText")?.textContent.trim() ?? null, value: document.getElementById("planAlarms")?.value ?? null }));
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, labels: LABELS, settings: [CAL] }, "calendar"); await wait(p, 900);
  return p;
}

(async () => {
  const b = await chromium.launch();
  const errs = [], real = [];
  let p = await device(b);

  // 1–3. the gear
  await p.click("#calSettings"); await wait(p, 900);
  let g = await gear(p);
  ok(g.open && gone(g), "1. the gear (ゼミ's and 遊び's chosen before): no ラベルごとの通知アラーム (no heading, no rows, no words)", { there: g.there, said: g.said, usual: g.usual });
  ok(kept(g) && underOk(g), "2. 新しい予定の通知アラーム kept (10分前, 前日), 通知 right under its rows, as far as a heading after a card", { rows: g.rows, timed: g.timed, allDay: g.allDay, under: g.under, gap: g.gap, ref: g.ref });
  ok(J(g.kept) === J(["ラベル"]), "3. ラベル kept (ラベルごとの既定: taken out, 2026-12-10)", g.kept);
  await closeSheet(p);

  // 4. what was chosen for the labels: kept with the calendar's settings as it was
  ok(J((await cal(p)).labelAlarms) === J(LA), "4. ゼミ's 30分前 and 遊び's なし: kept with the calendar's settings", (await cal(p)).labelAlarms);

  // 5–8. a new plan with a time: いつもの, a label picked leaving it so
  await p.click("#calAdd"); await wait(p, 800);
  await p.fill("#planTitle", "打ち合わせ");
  await setVal(p, "planTime", "13:00"); await wait(p, 200);
  const a0 = await alarm(p);
  ok(a0.text === "10分前" && a0.value === "10", "5. a new plan at 13:00: 10分前 (いつもの)", a0);
  await p.locator("#planLabels label", { hasText: "ゼミ" }).click(); await wait(p, 300);
  const a1 = await alarm(p);
  await p.locator("#planLabels label", { hasText: "遊び" }).click(); await wait(p, 300);
  const a2 = await alarm(p);
  ok(J(a1) === J(a0) && J(a2) === J(a0), "6. ゼミ picked, then 遊び: still 10分前 (not 30分前, not なし)", { a1, a2 });
  await p.locator("#planLabels label", { hasText: "なし" }).click(); await wait(p, 300);
  const a3 = await alarm(p);
  ok(J(a3) === J(a0), "7. なし picked: still 10分前", a3);
  await p.locator("#planLabels label", { hasText: "ゼミ" }).click(); await wait(p, 300);
  await p.click("#planSave"); await wait(p, 800);
  await closeSheet(p);
  const made = (await ls(p, "events")).find((e) => e.title === "打ち合わせ");
  ok(made && made.labelId === "l1" && made.time === "13:00" && J(made.alarms) === "[10]", "8. saved with ゼミ and 10分前", made);

  // 9. the plans there as they were
  const evs = await ls(p, "events");
  ok(EVENTS.every((e) => J(evs.find((x) => x.id === e.id)) === J(e)), "9. 研究発表 and 流星群 as they were", evs.filter((x) => x.id === "e1" || x.id === "e2"));

  // 10. after a reload: the same
  await p.goto(URL0 + "#calendar"); await p.reload(); await wait(p, 1000);
  await p.click("#calSettings"); await wait(p, 900);
  g = await gear(p);
  ok(gone(g) && kept(g) && underOk(g) && J((await cal(p)).labelAlarms) === J(LA), "10. after a reload: no ラベルごとの通知アラーム, the rest as it was, the labels' kept", { there: g.there, said: g.said, under: g.under, la: (await cal(p)).labelAlarms });
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  // 11. dark, 320 wide: the same, no sideways scroll
  p = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await p.click("#calSettings"); await wait(p, 900);
  await p.locator("#cal3AlarmForm").scrollIntoViewIfNeeded(); await wait(p, 300);
  g = await gear(p);
  ok(gone(g) && kept(g) && underOk(g) && !g.wide, "11. dark, 320 wide: no ラベルごとの通知アラーム, 通知 right under, nothing there going out sideways", { there: g.there, said: g.said, under: g.under, gap: g.gap, ref: g.ref, wide: g.wide });
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + (e && e.stack || e)); process.exit(1); });
