// カレンダー (the user's call, 2026-12-03, asked twice): the words under the gear's 新しい予定の通知アラーム taken out, the
// words alone — 「新しく作る予定に、はじめから入る通知アラームです。予定ごとに変えられます。」. Not in the gear, no line under
// its rows: ラベルごとの通知アラーム right under them, as far from them as a heading is from the card before it there; the
// alarms kept from before shown, a change kept with the calendar's settings, a new plan's form starting with it;
// ラベルごとの通知アラーム's own words under it gone too (taken out, 2026-12-03); the plan there as it was; no sideways
// scroll; no errors; the real notification server never asked. (ラベルごとの通知アラーム, right under them till then: taken
// out at the user's call, 2026-12-09, tools/REMOVED.md, calnolabelalarm, the whole of it — 通知 right under them now, as far
// from them as a heading is from the card before it there)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03";
const EVENTS = [{ id: "e1", title: "ゼミ", date: today, time: "10:00", endTime: "11:30", labelId: "l1", createdAt: 1 }];
const LABELS = [{ id: "l1", name: "ゼミ", color: "blue", createdAt: 1 }];
// (「予定ごとに変えられます。」 with its 。: ラベルごとの通知アラーム's own has 「（予定ごとに変えられます）。」)
const GONE = /新しく作る予定に|はじめから入る通知アラーム|予定ごとに変えられます。/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const cal = async (p) => (await ls(p, "settings")).find((x) => x.id === "calendar") || {};
const wait = (p, ms) => p.waitForTimeout(ms);
const sheetText = (p) => p.evaluate(() => document.getElementById("daySheet").innerText);
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
// the gear's 新しい予定の通知アラーム: what is right under its rows, the room there, and the room before a heading after a card there
const look = (p) => p.evaluate(() => {
  const heads = [...document.querySelectorAll("#daySheet h3.group-head")];
  const h = heads.find((x) => x.textContent === "新しい予定の通知アラーム"), form = document.getElementById("cal3AlarmForm"), next = form?.nextElementSibling;
  const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  const before = h?.previousElementSibling; // (授業の時間割's card: a heading right after a card, as 通知 is now)
  const sheet = document.getElementById("daySheet");
  return { formAfterHead: !!h && h.nextElementSibling === form,
    next: next ? (next.id || next.className || next.tagName) : null, nextText: next?.textContent || null, nextIsHead: !!next && next.matches("h3.group-head"),
    rows: form ? [...form.querySelectorAll(".flabel")].map((x) => x.textContent) : null,
    timed: document.getElementById("cal3AlarmTimed")?.value ?? null, allDay: document.getElementById("cal3AlarmAllDay")?.value ?? null,
    gap: form && next ? gapOf(form, next) : null, ref: before && h && before.matches(".card") ? gapOf(before, h) : null, refOf: before ? (before.className || before.tagName) : null,
    labelHead: !!document.querySelector('#cal7LabelAlarmHead, #cal7LabelAlarmForm, [id^="cal7LA-"]'),
    labelFoot: (() => { const f = document.getElementById("cal7LabelAlarmFoot"); return f ? { text: f.textContent, shown: f.getClientRects().length > 0 } : null; })(),
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  // the alarms chosen before: 10分前 for a plan with a time, 前日 for an all-day one
  await seed(p, { events: EVENTS, labels: LABELS, settings: [{ id: "calendar", alarmTimed: 10, alarmAllDay: 1440, updatedAt: T0 }] }, "calendar"); await wait(p, 900);

  // 1–5. the gear
  await p.click("#calSettings"); await wait(p, 900);
  let g = await look(p);
  ok(!GONE.test(await sheetText(p)), "1. the words under 新しい予定の通知アラーム: not in the gear", (await sheetText(p)).match(GONE)?.[0]);
  ok(g.formAfterHead && g.nextIsHead && g.nextText === "通知" && JSON.stringify(g.rows.slice(0, 2)) === JSON.stringify(["時刻のある予定", "終日の予定"]),
    "2. no line under its rows: 通知 right under them (ラベルごとの通知アラーム taken out, 2026-12-09); 時刻のある予定・終日の予定 kept", { next: g.next, nextText: g.nextText, rows: g.rows });
  ok(Number.isFinite(g.gap) && Number.isFinite(g.ref) && Math.abs(g.gap - g.ref) <= 1, "3. the room above 通知 as above a heading after a card there", { gap: g.gap, ref: g.ref, refOf: g.refOf });
  ok(g.timed === "10" && g.allDay === "1440", "4. the alarms kept from before: 10分前, 前日", { timed: g.timed, allDay: g.allDay });
  ok(g.labelFoot === null && !g.labelHead && !(await sheetText(p)).includes("ラベルごとの通知アラーム"), "5. ラベルごとの通知アラーム: no words under it (taken out, 2026-12-03), nor itself (taken out, 2026-12-09)", { labelFoot: g.labelFoot, labelHead: g.labelHead });
  ok(!g.wide, "6. no sideways scroll");
  await p.locator("#cal3AlarmForm").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calnoalarmfoot.png" });

  // 7. changed there: kept with the calendar's settings, the words not back
  await p.selectOption("#cal3AlarmTimed", "15"); await wait(p, 400);
  await p.selectOption("#cal3AlarmAllDay", "2880"); await wait(p, 400);
  let c = await cal(p);
  ok(c.alarmTimed === 15 && c.alarmAllDay === 2880, "7. changed to 15分前 and 2日前: kept", { alarmTimed: c.alarmTimed, alarmAllDay: c.alarmAllDay });
  ok(!GONE.test(await sheetText(p)), "8. still no words after the change");
  await closeSheet(p);

  // 9. a new plan's form starts with it
  await p.click("#calAdd"); await wait(p, 800);
  const f = await p.evaluate(() => ({ time: document.getElementById("planTime").value, alarms: document.getElementById("planAlarms").value, text: document.getElementById("planAlarmText").textContent }));
  ok(f.time ? f.alarms === "15" && f.text === "15分前" : f.alarms === "2880" && f.text.startsWith("2日前"), "9. a new plan's form starts with it", f);
  await closeSheet(p);

  // 10. after a reload: the same, and no words
  await p.reload(); await wait(p, 1200);
  await p.click("#calSettings"); await wait(p, 900);
  g = await look(p);
  ok(g.timed === "15" && g.allDay === "2880" && !GONE.test(await sheetText(p)) && g.nextText === "通知", "10. after a reload: 15分前 and 2日前 there, no words", { timed: g.timed, allDay: g.allDay, next: g.nextText });

  // 11. the plan there, as it was
  const evs = await ls(p, "events");
  ok(evs.length === 1 && JSON.stringify(evs[0]) === JSON.stringify(EVENTS[0]), "11. the plan there kept as it was", evs);
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
