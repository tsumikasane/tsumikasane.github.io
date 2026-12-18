// 目標 (the user's call, 2026-12-18: 「36、37、38をお願い」, the pending proposals 36–38, tools/REMOVED.md): taken out —
// この目標の予定's 「これからの予定はありません。」 when every plan is past; 達成 with none done, 「達成した目標はまだありません。」
// and its card; 始める日's はずす. Kept: the plans to come and 「これから ○件・すんだ予定 ○件」, 進行中's 「進行中の目標はありません。」,
// 始める日's field and the words under it, the field emptied taking the day off, a 始める日 set before. Dark at 320 wide,
// nothing out sideways; no errors; the real notification server never asked. Goals and plans made up
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-18", T0 = Date.parse(`${DAY}T08:00:00+09:00`);
const N8 = (a) => [...a, ...Array(8 - a.length).fill(null)];
const GOAL = (o = {}) => ({ id: "g1", title: "例の目標", criterion: "例の目標", deadline: "2027-03-31", depth: 2, done: false, createdAt: T0,
  mandala: N8([{ t: "例の要素", c: N8([{ t: "例のマス", ev: ["e0"] }, { t: "例のマス2", ev: ["e1"] }]) }]), ...o });
const PAST = { id: "e0", date: "2026-12-05", time: "19:00", endTime: "20:00", title: "例の予定A", createdAt: T0 };
const NEXT = { id: "e1", date: "2026-12-22", time: "18:00", endTime: "19:00", title: "例の予定B", createdAt: T0 };
const GONE = ["これからの予定はありません", "達成した目標はまだありません"];
const page = (p) => p.evaluate(() => document.body.innerText);
const gone = (s) => GONE.every((w) => !s.includes(w));
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const listState = (p) => p.evaluate(() => { const l = document.getElementById("goalList"); return { empties: l.querySelectorAll(".card.empty").length, kids: l.children.length, text: l.innerText.trim() }; });
const plans = (p) => p.evaluate(() => { const b = document.getElementById("mPlans"); return { shown: !b.hidden && !document.getElementById("mPlansHead").hidden, rows: b.querySelectorAll(".row-btn").length, ps: [...b.querySelectorAll("p")].map((x) => x.innerText.trim()), text: b.innerText.replace(/\s+/g, " ").trim() }; });
const start = (p) => p.evaluate(() => { const f = document.getElementById("mStart"); return { shown: !f.hidden && !document.getElementById("mStartHead").hidden, clear: !!document.getElementById("mStartClear"), btns: [...f.querySelectorAll("button")].map((x) => x.textContent.trim()), hazusu: f.innerText.includes("はずす"), day: document.getElementById("mStartDay").value, foot: document.getElementById("mStartFoot").textContent.trim() }; });
const openGoal = async (p) => { await p.locator(".goal-open", { hasText: "例の目標" }).first().click(); await wait(p, 1000); };
async function device(b, data, width = 393, dark = false) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width, height: 852 }, colorScheme: dark ? "dark" : "light" });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "goal"); await wait(p, 1000);
  return p;
}
(async () => {
  const b = await chromium.launch();
  // 1. every plan past: no 「これからの予定はありません。」; the count line kept
  let p = await device(b, { goals: [GOAL({ mandala: N8([{ t: "例の要素", c: N8([{ t: "例のマス", ev: ["e0"] }]) }]) })], events: [PAST] });
  await openGoal(p);
  let pl = await plans(p);
  ok(pl.shown && pl.rows === 0 && pl.ps.length === 1 && pl.ps[0] === "これから 0件・すんだ予定 1件" && gone(await page(p)), "1. every plan past: no 「これからの予定はありません。」, 「これから 0件・すんだ予定 1件」 kept", pl);
  ok(!p.errs.length && !p.real.length, "1. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 2. a plan to come: its row and the count line kept
  p = await device(b, { goals: [GOAL()], events: [PAST, NEXT] });
  await openGoal(p);
  pl = await plans(p);
  ok(pl.shown && pl.rows === 1 && pl.text.includes("例の予定B") && pl.text.endsWith("これから 1件・すんだ予定 1件") && gone(await page(p)), "2. a plan to come: its row and 「これから 1件・すんだ予定 1件」 kept", pl);

  // 3. 始める日: set in the field, no はずす; the words under it kept
  await p.fill("#mStartDay", "2026-12-25"); await p.dispatchEvent("#mStartDay", "change"); await wait(p, 500);
  let st = await start(p);
  ok((await ls(p, "goals"))[0].startOn === "2026-12-25" && st.shown && !st.clear && !st.btns.length && !st.hazusu && st.foot.startsWith("あと 7 日で始まります"), "3. 始める日 set: no はずす, the words under it kept", st);
  // 4. the field emptied: the day comes off (kept)
  await p.fill("#mStartDay", ""); await p.dispatchEvent("#mStartDay", "change"); await wait(p, 500);
  st = await start(p);
  ok(!(await ls(p, "goals"))[0].startOn && st.day === "" && !st.clear, "4. the field emptied: 始める日 comes off, still no はずす", st);
  ok(!p.errs.length && !p.real.length, "2–4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. a 始める日 set before: kept, shown in the field, no はずす
  p = await device(b, { goals: [GOAL({ startOn: "2026-12-25" })], events: [PAST, NEXT] });
  await openGoal(p);
  st = await start(p);
  ok((await ls(p, "goals"))[0].startOn === "2026-12-25" && st.day === "2026-12-25" && !st.clear && !st.hazusu, "5. a 始める日 set before: kept and shown, no はずす", st);
  await p.context().close();

  // 6. a goal under way, 達成 chosen: no card, no words, the list empty; 進行中 again shows the goal
  p = await device(b, { goals: [GOAL()], events: [PAST, NEXT] });
  await p.click('#goalFilters button[data-filter="done"]'); await wait(p, 500);
  let s = await listState(p);
  ok(s.empties === 0 && s.kids === 0 && gone(await page(p)), "6. 達成 with none done: no card, no 「達成した目標はまだありません。」", s);
  await p.click('#goalFilters button[data-filter="active"]'); await wait(p, 500);
  s = await listState(p);
  ok(s.text.includes("例の目標"), "6. 進行中 again: the goal shown", s);
  await p.context().close();

  // 7. only a goal achieved, 進行中: 「進行中の目標はありません。」 kept; 達成 shows it
  p = await device(b, { goals: [GOAL({ done: true, doneAt: T0 })], events: [] });
  s = await listState(p);
  ok(s.empties === 1 && s.text === "進行中の目標はありません。", "7. 進行中 with none under way: 「進行中の目標はありません。」 kept", s);
  await p.click('#goalFilters button[data-filter="done"]'); await wait(p, 500);
  s = await listState(p);
  ok(s.empties === 0 && s.text.includes("例の目標"), "7. 達成: the achieved goal shown", s);
  ok(!p.errs.length && !p.real.length, "5–7. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 8. dark, 320 wide: the list with 達成 and a goal's sheet, nothing out sideways
  p = await device(b, { goals: [GOAL({ startOn: "2026-12-25" })], events: [PAST] }, 320, true);
  await p.click('#goalFilters button[data-filter="done"]'); await wait(p, 500);
  s = await listState(p);
  ok(s.empties === 0 && (await side(p)) <= 0, "8. dark 320: 達成 empty, nothing out sideways", { s, side: await side(p) });
  await p.click('#goalFilters button[data-filter="active"]'); await wait(p, 500);
  await openGoal(p);
  st = await start(p); pl = await plans(p);
  const over = await p.evaluate(() => [...document.querySelectorAll("#mStart, #mPlans")].map((e) => Math.round(e.getBoundingClientRect().right - innerWidth)));
  ok(!st.clear && pl.ps.length === 1 && over.every((x) => x <= 0) && (await side(p)) <= 0, "8. dark 320: the sheet's 始める日 and 予定, nothing out sideways", { st, pl, over });
  ok(!p.errs.length && !p.real.length, "8. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
