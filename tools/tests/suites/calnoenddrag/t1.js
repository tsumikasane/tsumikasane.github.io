// カレンダー: in 週 and 日, a plan's end dragged by the line at its foot (カレンダー その2 ⑥), taken out at the user's call
// (2026-12-03: 「カレンダーにある予定の下らへんをひっぱると予定の長さを変更することができる機能を削除して」). No line at a
// plan's foot in 7日 or 1日, nothing there to grab; a finger drawn down from its foot changes nothing (its end, a repeat's
// turn; nothing said, nothing opened); a press there opens the plan as a press anywhere on it does (its 終了 there, to be
// changed); held there, it is lifted and moved as before (④, kept: its length kept too). カレンダーでできること's 週の表示
// without 「下の端で長さを変える」, the rest of its words kept. The plans as they were. No page errors; the real
// notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DATA = {
  labels: [{ id: "l1", name: "ゼミ", color: "blue", createdAt: 1 }],
  events: [
    { id: "e1", title: "ゼミ", date: "2026-11-10", time: "10:00", endTime: "11:30", labelId: "l1", createdAt: T0 },
    { id: "e2", title: "英会話", date: "2026-11-02", time: "18:00", endTime: "19:00", repeat: "weekly", createdAt: T0 },
    { id: "e3", title: "歯医者", date: "2026-11-11", time: "14:00", endTime: "14:30", createdAt: T0 },
    { id: "e4", title: "飲み会", date: "2026-11-12", time: "19:00", endTime: "21:00", ten: true, cands: [{ date: "2026-11-13", time: "19:00", endTime: "21:00" }], createdAt: T0 },
  ],
};
const evs = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "events") || "[]"), P);
const ev = async (p, id) => (await evs(p)).find((e) => e.id === id);
const said = (p) => p.evaluate(() => [...document.querySelectorAll(".toast.show, #status.show, #sheetStatus.show")].map((x) => x.innerText.replace(/\s+/g, " ")).join(" / "));
const sheetOpen = (p) => p.evaluate(() => document.getElementById("daySheet").open);
// every plan's block in the hours: what is in it, anything drawn at its foot, anything to grab
const blocks = (p) => p.evaluate(() => [...document.querySelectorAll("#tgBody .tg-ev[data-ev]")].map((b) => ({
  ev: b.dataset.ev, kids: [...b.children].map((c) => c.className), after: getComputedStyle(b, "::after").content, clash: b.classList.contains("clash"),
  grab: [b, ...b.querySelectorAll("*")].some((c) => /resize/.test(getComputedStyle(c).cursor)), h: Math.round(b.getBoundingClientRect().height) })));
const clean = (xs) => xs.every((x) => !x.kids.includes("tg-end") && (x.clash || x.after === "none") && !x.grab);
// a plan's foot, 3px up from its bottom edge (where the line was), on screen
async function foot(p, sel) {
  await p.locator(sel).scrollIntoViewIfNeeded(); await wait(p, 200);
  const g = await p.locator(sel).boundingBox(), hour = await p.locator(sel).evaluate((b) => b.closest(".tg-col").getBoundingClientRect().height / 24);
  return { x: g.x + g.width / 2, y: g.y + g.height - 3, h: g.height, hour };
}
// a finger as a phone's: down, held for hold ms, drawn down dy in steps, lifted
async function finger(p, x, y, { hold = 0, dy = 0, steps = 6 } = {}) {
  const t = (type, pts) => p.cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts });
  await t("touchStart", [{ x, y }]);
  if (hold) await wait(p, hold);
  for (let k = 1; dy && k <= steps; k++) { await t("touchMove", [{ x, y: y + (dy * k) / steps }]); await wait(p, 25); }
  await t("touchEnd", []);
  await wait(p, 700);
}
async function closeSheet(p) { for (let i = 0; i < 3 && (await sheetOpen(p)); i++) { await p.keyboard.press("Escape"); await wait(p, 500); } }
async function device(b, data, hash = "calendar", o = {}) {
  const p = await phone(b, at("10:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => { p.real.push(x.request().url()); return x.abort(); });
  await seed(p, data, hash); await wait(p, 600);
  p.cdp = await p.context().newCDPSession(p);
  return p;
}
const errs = [], real = [];
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
(async () => {
  const b = await chromium.launch();
  let p = await device(b, DATA);
  ok(same(await evs(p), DATA.events), "0. the plans as they were kept");
  // 1. 7日: no line at a plan's foot, nothing to grab
  await p.click('#calViews button[data-view="week"]'); await wait(p, 600);
  let xs = await blocks(p);
  ok(xs.length >= 4 && xs.some((x) => x.ev === "e1|2026-11-10") && xs.some((x) => x.ev === "e2|2026-11-09"), "1. 7日: the plans' blocks there", xs.map((x) => x.ev));
  ok(clean(xs), "1. 7日: no line at any plan's foot, nothing to grab", xs.filter((x) => !(!x.kids.includes("tg-end") && (x.clash || x.after === "none") && !x.grab)));
  await p.screenshot({ path: out + "/week-393.png" });
  // 2. a finger drawn down an hour from ゼミ's foot: nothing changes, nothing said, nothing opened
  const z = '#tgBody .tg-ev[data-ev="e1|2026-11-10"]';
  let f = await foot(p, z);
  await finger(p, f.x, f.y, { dy: f.hour });
  let e1 = await ev(p, "e1"), w = await said(p);
  ok(e1.time === "10:00" && e1.endTime === "11:30", "2. a finger drawn down from ゼミ's foot: its end as it was", e1);
  ok(!/にしました|移しました/.test(w) && !(await sheetOpen(p)) && !(await p.$("#tgBody .resizing, #tgBody .tg-ghost")), "2. nothing said, nothing opened", w);
  ok(Math.abs((await foot(p, z)).h - f.h) < 1, "2. its block as tall as before", [f.h, (await foot(p, z)).h]);
  // 3. a press on its foot opens it, as a press anywhere on it (its 終了 there)
  f = await foot(p, z);
  await p.touchscreen.tap(f.x, f.y); await wait(p, 800);
  const form = await p.evaluate(() => ({ open: document.getElementById("daySheet").open, title: document.getElementById("edTitle")?.value,
    end: document.querySelector('#edWhen .when-pill[data-key="EndTime"]')?.textContent, endShown: !!document.querySelector('#edWhen .when-pill[data-key="EndTime"]')?.getClientRects().length }));
  ok(form.open && form.title === "ゼミ" && form.end === "11:30" && form.endShown, "3. a press on ゼミ's foot opens it, its 終了 11:30 there", form);
  await closeSheet(p);
  ok(!(await sheetOpen(p)) && (await ev(p, "e1")).endTime === "11:30", "3. closed, ゼミ as it was");
  // 4. held at its foot and moved down an hour: ゼミ moved, its length kept (その2 ④, kept)
  f = await foot(p, z);
  await finger(p, f.x, f.y, { hold: 650, dy: f.hour });
  e1 = await ev(p, "e1"); w = await said(p);
  ok(e1.date === "2026-11-10" && e1.time === "11:00" && e1.endTime === "12:30", "4. held at its foot and moved: ゼミ to 11:00〜12:30, its length kept", e1);
  ok(w.includes("「ゼミ」を11月10日（火） 11:00に移しました") && !(await sheetOpen(p)), "4. said so, nothing opened", w);
  // 5. a finger drawn down from 英会話's foot (a repeat's turn, 11/9): the repeat as it was, no plan made
  const y2 = '#tgBody .tg-ev[data-ev="e2|2026-11-09"]';
  f = await foot(p, y2);
  await finger(p, f.x, f.y, { dy: f.hour / 2 });
  let all = await evs(p);
  ok(same(all.find((e) => e.id === "e2"), DATA.events[1]) && all.length === 4 && !/にしました/.test(await said(p)) && !(await sheetOpen(p)), "5. a finger drawn down from a repeat's turn: the repeat as it was, no plan made", all.map((e) => [e.id, e.time, e.endTime, e.skip]));
  // 6. 1日 (the day opened last, 11/10): no line at ゼミ's foot either; a finger drawn down from it changes nothing
  await p.click('#calDays [data-days="1"]'); await wait(p, 600);
  xs = await blocks(p);
  ok(xs.length === 1 && xs[0].ev === "e1|2026-11-10" && clean(xs), "6. 1日: no line at ゼミ's foot, nothing to grab", xs);
  await p.screenshot({ path: out + "/day-393.png" });
  f = await foot(p, z);
  await finger(p, f.x, f.y, { dy: f.hour });
  e1 = await ev(p, "e1");
  ok(e1.time === "11:00" && e1.endTime === "12:30" && !(await sheetOpen(p)) && Math.abs((await foot(p, z)).h - f.h) < 1, "6. 1日: a finger drawn down from its foot: its end as it was", e1);
  // 7. the plans not moved: as they were
  all = await evs(p);
  ok(same(all.filter((e) => e.id !== "e1"), DATA.events.slice(1)), "7. the other plans as they were", all);
  await done(p);
  // 8. カレンダーでできること: 週の表示 without 「下の端で長さを変える」, the rest kept
  p = await device(b, DATA);
  await p.click("#calSettings"); await wait(p, 900);
  await p.evaluate(() => document.getElementById("cal18Help").scrollIntoView()); await wait(p, 200);
  await p.click("#cal18HelpOpen"); await wait(p, 400);
  const rows = () => p.evaluate(() => [...document.querySelectorAll("#cal18HelpList section")].flatMap((s) => [...s.querySelectorAll("dt")].map((dt) => [s.querySelector("h4")?.textContent, dt.textContent, dt.nextElementSibling?.matches("dd") ? dt.nextElementSibling.textContent : null])));
  const listText = () => p.evaluate(() => (document.getElementById("cal18HelpList")?.innerText || "").replace(/\s+/g, ""));
  const allRows = await rows();
  const week = allRows.find((r) => r[1] === "週の表示");
  ok(week && week[0] === "月・週" && week[2] === "時間の流れで見ます。予定を長押しで動かす、空いているところを押して予定を入れる。", "8. 週の表示: 長押しで動かす and 空いているところを押して予定を入れる, no 下の端", week);
  ok(!allRows.some((r) => /下の端|長さを変える/.test(r[2] || "")), "8. nothing in it about the foot or changing the length");
  for (const q of ["下の端", "長さを変える"]) {
    await p.fill("#cal18HelpFind", q); await wait(p, 300);
    ok((await listText()).includes(`「${q}」に合うものはありません`), `8. 「${q}」: nothing found`, await listText());
  }
  await p.fill("#cal18HelpFind", "長押し"); await wait(p, 300);
  ok((await rows()).some((r) => r[1] === "週の表示"), "8. 「長押し」 finds 週の表示 still", await rows());
  await done(p);
  ok(!errs.length && !real.length, "9. no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `${fails} FAIL` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
