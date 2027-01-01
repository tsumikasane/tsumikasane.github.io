// カレンダー, linked with バイト: a 仮 one drawn dashed (the user's call, 2027-01-01: 「バイトをカレンダーと連携させた時に仮の予定
// ボタンをオンにしてもカレンダー上では枠線が変更されないって言うバグ」). A plan put in with 仮の予定 on that the link makes a
// shift is a 仮のシフト, dashed in the month and in 週 as a 仮 plan is; 勤務を編集's 仮のシフト off, plain again, and on,
// dashed; a 仮 plan over days dashed in the month too. One not 仮 plain as before, and a 仮のシフト still moves as it is
// held and dragged in 週. Light and dark. The plans, labels and the job are made up
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x).slice(0, 600) : "")); if (!c) fails++; };
const wait = (p, ms = 400) => p.waitForTimeout(ms);
const DATA = {
  labels: [{ id: "l1", name: "遊び", color: "orange", createdAt: 1 }, { id: "l2", name: "ゼミ", color: "blue", createdAt: 2 }],
  settings: [{ id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, fare: 0, cutoff: 0, payday: 25 }], updatedAt: T0 }, { id: "calendar", jobLink: { by: "label", label: "l1", job: "j1", at: 1 }, updatedAt: T0 }],
  shifts: [{ id: "s1", date: "2026-12-15", start: "10:00", end: "15:00", rest: 0, jobId: "j1", createdAt: 1 }],
  events: [{ id: "e1", title: "例の予定A", date: "2026-12-17", time: "10:00", endTime: "12:00", labelId: "l2", ten: true, createdAt: 2 }, { id: "e2", title: "例の予定B", date: "2026-12-17", time: "14:00", endTime: "15:00", labelId: "l2", createdAt: 3 },
    { id: "e3", title: "例の旅行A", date: "2026-12-22", endDate: "2026-12-24", labelId: "l2", ten: true, createdAt: 4 }, { id: "e4", title: "例の旅行B", date: "2026-12-29", endDate: "2026-12-30", labelId: "l2", createdAt: 5 }],
};
const setVal = (p, id, v) => p.evaluate(([id, v]) => { const x = document.getElementById(id); x.value = v; x.dispatchEvent(new Event("input", { bubbles: true })); x.dispatchEvent(new Event("change", { bubbles: true })); }, [id, v]);
const shifts = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "shifts") || "[]"), P);
// each bar whose words hold w: its line round it
const line = (p, sel, w) => p.evaluate(([sel, w]) => [...document.querySelectorAll(sel)].filter((x) => x.textContent.includes(w) && x.getClientRects().length).map((x) => { const s = getComputedStyle(x); return s.outlineStyle + " " + s.outlineWidth; }), [sel, w]);
const dashed = (l) => l.length > 0 && l.every((x) => x === "dashed 1.5px" || x === "dashed 1px"), plain = (l) => l.length > 0 && l.every((x) => x.startsWith("none"));
const day = (md) => `#calGrid .cal-day[aria-label^="${md}"] .bar`;
const view = async (p, v) => { await p.evaluate(() => document.getElementById("daySheet").open && document.getElementById("daySheet").close()); await wait(p, 300); await p.locator(`#calViews [data-view="${v}"]`).tap(); await wait(p, 600); };
async function run(b, tag, o) {
  const p = await phone(b, at("10:30", "2026-12-14"), { deviceScaleFactor: 1, ...o });
  p.setDefaultTimeout(8000); p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "calendar"); await wait(p, 1000);
  // 1. a plan of the linked label put in with 仮の予定 on
  await p.click("#calAdd"); await wait(p, 700);
  await p.fill("#planTitle", "バイト"); await setVal(p, "planDate", "2026-12-16"); await setVal(p, "planTime", "13:00"); await setVal(p, "planEndTime", "15:00");
  await p.evaluate(() => document.querySelector('input[name="planLabel"][value="l1"]').click()); await p.evaluate(() => document.getElementById("planTen").click()); await wait(p, 300);
  await p.click("#planSave"); await wait(p, 1200);
  let x = (await shifts(p)).find((s) => s.date === "2026-12-16");
  ok(x && x.start === "13:00" && x.end === "15:00" && x.tentative === true && x.cj, `${tag} 1. 仮の予定 on, the label of バイト: a 仮のシフト`, x);
  await view(p, "month");
  let l = await line(p, day("12月16日"), "カフェ");
  ok(dashed(l), `${tag} 1. the month: dashed`, l);
  ok(plain(await line(p, day("12月15日"), "カフェ")), `${tag} 1. the month: a shift not 仮, plain`);
  ok(dashed(await line(p, day("12月17日"), "例の予定A")) && plain(await line(p, day("12月17日"), "例の予定B")), `${tag} 1. the month: the plans as before`);
  const r = [await line(p, "#calGrid .cal-runs .run", "例の旅行A"), await line(p, "#calGrid .cal-runs .run", "例の旅行B")];
  ok(dashed(r[0]) && plain(r[1]), `${tag} 1. the month: a 仮 plan over days dashed, one not 仮 plain`, r);
  await view(p, "week");
  const w = async () => [await line(p, '#tgBody .tg-col[data-day="2026-12-16"] .tg-ev', "カフェ"), await line(p, '#tgBody .tg-col[data-day="2026-12-15"] .tg-ev', "カフェ"), await line(p, '#tgBody .tg-col[data-day="2026-12-17"] .tg-ev', "例の")];
  let k = await w();
  ok(dashed(k[0]) && plain(k[1]) && k[2].length === 2 && dashed([k[2][0]]) && plain([k[2][1]]), `${tag} 2. 週: dashed, the other plain, the plans as before`, k);
  // 3. 勤務を編集: 仮のシフト off and on
  const edit = async (v) => { await p.locator(`#tgBody [data-shift="${x.id}"]`).tap(); await wait(p, 700); const c = await p.isChecked("#reShiftTent"); await p.click("#reShiftTent"); await p.click("#recSave"); await wait(p, 900); await view(p, v); return c; };
  let was = await edit("month"); x = (await shifts(p)).find((s) => s.id === x.id); l = await line(p, day("12月16日"), "カフェ");
  ok(was && !x.tentative && plain(l), `${tag} 3. 仮のシフト off: plain in the month`, [was, x, l]);
  await view(p, "week"); k = await w(); ok(plain(k[0]), `${tag} 3. and in 週`, k);
  was = await edit("month"); x = (await shifts(p)).find((s) => s.id === x.id); l = await line(p, day("12月16日"), "カフェ");
  ok(!was && x.tentative === true && dashed(l), `${tag} 3. on again: dashed in the month`, [was, x, l]);
  await view(p, "week"); k = await w(); ok(dashed(k[0]), `${tag} 3. and in 週`, k);
  // 4. held and dragged an hour down: still moves
  const q = await p.evaluate((id) => { const e = document.querySelector(`#tgBody [data-shift="${id}"]`); e.scrollIntoView({ block: "center" }); const c = e.getBoundingClientRect(); return { x: c.left + c.width / 2, y: c.top + 8, h: e.closest(".tg-col").getBoundingClientRect().height / 24 }; }, x.id);
  await p.mouse.move(q.x, q.y); await p.mouse.down(); await wait(p, 700); await p.mouse.move(q.x, q.y + q.h / 2, { steps: 4 }); await p.mouse.move(q.x, q.y + q.h, { steps: 4 }); await wait(p, 200); await p.mouse.up(); await wait(p, 700);
  const y = (await shifts(p)).find((s) => s.id === x.id);
  ok(y && y.start === "14:00" && y.end === "16:00" && y.tentative === true, `${tag} 4. 週: a 仮のシフト held and dragged moves, still 仮`, y);
  ok(!p.errs.length && !p.real.length, `${tag} no errors, the real server never asked`, [p.errs, p.real]);
  if (process.env.SHOT) { for (const v of ["month", "week"]) { await view(p, v); if (v === "week") await p.evaluate(() => document.querySelector("#tgBody .tg-ev").scrollIntoView({ block: "center" })); await wait(p, 300); await p.screenshot({ path: `${process.env.SHOT}-${tag.slice(0, 3)}-${v}.png` }); } }
  await p.context().close();
}
(async () => {
  const b = await chromium.launch();
  await Promise.all([["393", {}], ["320 dark", { viewport: { width: 320, height: 700 }, colorScheme: "dark" }]].map(([t, o]) => run(b, t, o).catch((e) => ok(false, `${t} stopped: ` + e.message.split("\n")[0]))));
  await b.close();
  console.log(fails ? "FAIL " + fails : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + e.message.split("\n")[0]); process.exit(1); });
