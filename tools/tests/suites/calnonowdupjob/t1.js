// カレンダー (the user's call, 2026-12-16: 「25、26、27やって」, the pending 修正案 25–27, tools/REMOVED.md):
// ㉕ 新しい予定's 「○月○日（○）には、もう「○○」（○○）があります」 under the name, for a name already a plan's on its day:
// gone; such a plan added as before. ㉖ バイトとつなぐ's words: 「保存すると、家計簿のバイト（○○）の勤務になります」 and
// 「始まりと終わりの時刻を入れると、家計簿のバイトの勤務になります」 under ラベル, and 「つなぎました。…」「○○の勤務にしました
// （○回分）。…」 when linked or when a plan is made a shift: gone; linking and the shifts as before. ㉗ today's plans in a
// day's list: no いま, no 終わり, no room left for them (a row as tall as the same plan's on another day), nor once a plan's
// time comes with the list open; 予定を探す the same. The other plans as they were; dark, 320 wide, no sideways scroll; no
// errors; the real notification server never asked. (The labels, the job and the plans here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-16", next = "2026-12-17";
const LABELS = [{ id: "l1", name: "遊び", color: "orange", createdAt: 1 }, { id: "l2", name: "ゼミ", color: "blue", createdAt: 2 }];
const EVENTS = [
  { id: "e1", title: "例の予定A", date: today, time: "09:00", endTime: "09:30", labelId: "l2", createdAt: 1 },
  { id: "e2", title: "例の予定B", date: today, time: "10:00", endTime: "11:00", labelId: "l2", createdAt: 2 },
  { id: "e3", title: "例の予定C", date: today, time: "15:00", endTime: "16:00", createdAt: 3 },
  { id: "e4", title: "例の予定A", date: next, time: "09:00", endTime: "09:30", labelId: "l2", createdAt: 4 },
  { id: "e5", title: "例の予定D", date: "2026-12-19", time: "17:00", endTime: "21:00", labelId: "l1", createdAt: 5 },
];
const GONE = /には、もう「|勤務になります|始まりと終わりの時刻を入れると|つなぎました。|勤務にしました|給料の見込みに入ります/;
const wait = (p, ms) => p.waitForTimeout(ms);
const nos = (s) => String(s || "").replace(/\s+/g, "");
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id) || {};
const setVal = (p, id, v) => p.evaluate(({ id, v }) => { const t = document.getElementById(id); t.value = v; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); }, { id, v });
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
const openDay = async (p, md) => { await p.click(`#calGrid .cal-day[aria-label^="${md}"]`); await wait(p, 800); };
// a day's rows: the words, the row's height, any いま・終わり badge
const rows = (p) => p.evaluate(() => [...document.querySelectorAll("#calDayList li")].map((li) => ({
  t: li.innerText.replace(/\s+/g, ""), h: Math.round(li.getBoundingClientRect().height * 10) / 10, badge: !!li.querySelector(".cal6-now, .cal6-row") })));
const row = (rs, title) => rs.find((r) => r.t.includes(title));
const said = (p) => p.evaluate(() => window.__said.slice());
const wide = (p) => p.evaluate(() => { const s = document.getElementById("daySheet"); return Math.max(document.documentElement.scrollWidth - innerWidth, s && s.open ? s.scrollWidth - s.clientWidth : 0); });
async function device(b, o = {}) {
  const p = await phone(b, at("10:30", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => {
    window.__pushServer = "https://push.example.test";
    // every message shown at the foot (the page's and a sheet's), as it is put there
    window.__said = [];
    addEventListener("DOMContentLoaded", () => {
      for (const id of ["status", "sheetStatus"]) {
        const t = document.getElementById(id);
        if (t) new MutationObserver(() => { const w = t.textContent.trim(); if (w) window.__said.push(w); }).observe(t, { childList: true, characterData: true, subtree: true });
      }
    });
  });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, labels: LABELS, settings: [{ id: "calendar", updatedAt: T0 }] }, "calendar"); await wait(p, 900);
  return p;
}

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // ㉗ 1. today's sheet at 10:30: A over, B going on, C to come: no 終わり, no いま, no badge; A as tall as tomorrow's A
  await openDay(p, "12月16日");
  let r = await rows(p);
  const A = row(r, "例の予定A"), B = row(r, "例の予定B"), C = row(r, "例の予定C");
  ok(A && B && C && r.every((x) => !x.badge && !/いま|終わり|あと/.test(x.t)), "㉗ 1. today's plans: no いま, no 終わり (taken out), no badge", r);
  await closeSheet(p);
  await openDay(p, "12月17日");
  const A2 = row(await rows(p), "例の予定A");
  ok(A2 && A2.h > 0 && A2.h === A.h, "㉗ 2. no room left: today's 例の予定A as tall as tomorrow's", { today: A.h, next: A2?.h });
  await closeSheet(p);
  // ㉗ 3. C's time comes with the list open (15:01, past the half minute the list was kept up by): still nothing
  await openDay(p, "12月16日");
  await p.clock.setFixedTime(at("15:01", today));
  await wait(p, 31500);
  r = await rows(p);
  ok(r.length === 3 && r.every((x) => !x.badge && !/いま|終わり/.test(x.t)), "㉗ 3. 例の予定C's time come, the list open: still no いま", r);
  await closeSheet(p);
  await p.clock.setFixedTime(at("10:30", today));
  // ㉗ 4. 予定を探す: none there either
  await p.click("#calFind"); await wait(p, 800);
  await p.fill("#findText", "例の予定"); await wait(p, 600);
  const found = await p.evaluate(() => document.getElementById("findList")?.innerText || "");
  ok(/例の予定B/.test(found) && !/いま|終わり/.test(found) && !(await p.$("#findList .cal6-now")), "㉗ 4. 予定を探す: the plans found, no いま・終わり", nos(found));
  await p.keyboard.press("Escape"); await wait(p, 600); await closeSheet(p);

  // ㉕ 5. 新しい予定 named 例の予定C on 12/16 (one already there): nothing said under the name; 追加 puts it as before
  await p.click("#calAdd"); await wait(p, 800);
  await p.fill("#planTitle", "例の予定C"); await setVal(p, "planDate", today); await wait(p, 400);
  let form = await p.evaluate(() => document.getElementById("planForm").innerText);
  ok(!(await p.$("#planDup")) && !GONE.test(form) && !/には、もう/.test(form), "㉕ 5. the same name on its day: no 「…には、もう「例の予定C」（…）があります」 (taken out)", nos(form).slice(0, 200));
  await setVal(p, "planTime", "18:00"); await setVal(p, "planEndTime", "19:00"); await wait(p, 300);
  await p.click("#planSave"); await wait(p, 1000);
  let evs = await ls(p, "events");
  ok(evs.filter((e) => e.title === "例の予定C" && e.date === today).length === 2, "㉕ 6. 追加: the second 例の予定C on 12/16, as before", evs.map((e) => e.title + e.date));
  await closeSheet(p);

  // ㉖ 7. the gear: カフェ made (1000 円), linked to 遊び: 例の予定D a shift; no 「つなぎました」「…の勤務にしました」 said
  await p.evaluate(() => { window.__said.length = 0; });
  await p.click("#calSettings"); await wait(p, 900);
  await p.fill("#cjNewName", "カフェ"); await p.fill("#cjNewWage", "1000"); await p.click("#cjNewMake"); await wait(p, 700);
  await p.selectOption("#cjBy", "label:l1"); await wait(p, 500);
  await p.click("#cjOn"); await wait(p, 1000);
  const job = ((await setting(p, "jobs")).items || []).find((j) => j.name === "カフェ");
  let l = (await setting(p, "calendar")).jobLink, shifts = await ls(p, "shifts"), s1 = await said(p);
  ok(!!job && l && l.by === "label" && l.label === "l1" && shifts.some((s) => s.date === "2026-12-19" && s.start === "17:00" && s.end === "21:00" && s.jobId === job.id),
    "㉖ 7. つなぐ: linked to 遊び, 例の予定D a shift of カフェ, as before", { l, shifts });
  ok(!s1.some((w) => GONE.test(w)), "㉖ 8. つないだとき: no 「カフェの勤務にしました（1回分）。…」 said (taken out)", s1);
  const box = await p.evaluate(() => document.getElementById("cjBox")?.innerText.replace(/\s+/g, "") || "");
  ok(!/の勤務になります/.test(box) && !!(await p.$("#cjOff")), "㉖ 9. the box: no 「ラベル「遊び」の予定は、カフェの勤務になります。」 (taken out 2026-12-18); つなぐのをやめる kept", box);
  await closeSheet(p);

  // ㉖ 10. 新しい予定 of 遊び: no line under ラベル, with times or without; 追加 makes a shift, nothing said of it
  await p.evaluate(() => { window.__said.length = 0; });
  await p.click("#calAdd"); await wait(p, 800);
  await p.fill("#planTitle", "例の予定E"); await setVal(p, "planDate", "2026-12-18"); await wait(p, 300);
  await p.locator("#planLabels label", { hasText: "遊び" }).click(); await wait(p, 400);
  await setVal(p, "planTime", "17:00"); await setVal(p, "planEndTime", "22:00"); await wait(p, 400);
  form = await p.evaluate(() => document.getElementById("planForm").innerText);
  ok(!(await p.$("#cjHint")) && !GONE.test(form), "㉖ 10. times in: no 「保存すると、家計簿のバイト（カフェ）の勤務になります」 (taken out)", nos(form).slice(0, 200));
  await p.click("#planSave"); await wait(p, 1200);
  shifts = await ls(p, "shifts"); evs = await ls(p, "events");
  const s2 = await said(p);
  ok(shifts.some((s) => s.date === "2026-12-18" && s.start === "17:00" && s.end === "22:00" && s.jobId === job.id) && !evs.some((e) => e.title === "例の予定E"),
    "㉖ 11. 追加: a shift of カフェ on 12/18, 17:00–22:00, as before", shifts);
  ok(!s2.some((w) => GONE.test(w)), "㉖ 12. made a shift: no 「カフェの勤務にしました（1回分）。…」 said (taken out)", s2);
  await closeSheet(p);
  await p.click("#calAdd"); await wait(p, 800);
  await p.fill("#planTitle", "例の予定F"); await setVal(p, "planDate", "2026-12-20"); await wait(p, 300);
  await p.locator("#planLabels label", { hasText: "遊び" }).click(); await wait(p, 400);
  form = await p.evaluate(() => document.getElementById("planForm").innerText);
  ok(!(await p.$("#cjHint")) && !GONE.test(form), "㉖ 13. no times: no 「始まりと終わりの時刻を入れると、…」 (taken out)", nos(form).slice(0, 200));
  await closeSheet(p);

  // 14. the other plans as they were
  evs = await ls(p, "events");
  const keep = (e) => [e.id, e.title, e.date, e.time, e.endTime, e.labelId || ""].join("|");
  ok(["e1", "e2", "e3", "e4"].every((id) => { const e = evs.find((x) => x.id === id), w = EVENTS.find((x) => x.id === id); return e && keep(e) === keep(w); }), "14. the other plans as they were", evs.map(keep));
  ok(!p.errs.length && !p.real.length, "14. no page errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 15. dark, 320 wide: today's sheet, no いま・終わり, no sideways scroll; 新しい予定 with the same name: nothing said
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  await openDay(q, "12月16日");
  r = await rows(q);
  ok(r.length === 3 && r.every((x) => !x.badge && !/いま|終わり/.test(x.t)) && (await wide(q)) <= 0, "15. dark, 320 wide: no いま・終わり, no sideways scroll", { r, wide: await wide(q) });
  await closeSheet(q);
  await q.click("#calAdd"); await wait(q, 800);
  await q.fill("#planTitle", "例の予定B"); await setVal(q, "planDate", today); await wait(q, 400);
  form = await q.evaluate(() => document.getElementById("planForm").innerText);
  ok(!GONE.test(form) && (await wide(q)) <= 0, "15a. dark, 320 wide: the same name, nothing said; no sideways scroll", nos(form).slice(0, 160));
  await closeSheet(q);
  ok(!q.errs.length && !q.real.length, "15b. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await q.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
