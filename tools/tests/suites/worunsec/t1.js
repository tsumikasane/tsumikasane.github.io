// 運動 (the user's call, 2026-12-05: 「運動ページのランニングの時間を秒数単位で記録できるよう修正してほしい」): a run's 時間 to
// the second. Its wheels 時間, 分 and 秒 (0〜59); turned, the capsule says 25分30秒, 30秒, 1時間5秒, all at 0 なし. Added,
// the run keeps its time to the second (sec) and the nearest whole minute (at least 1, what adds them up reads), its row
// 25 分 30 秒 or 45 秒, its pace from the seconds (5 km in 24 分 45 秒: 4:57/km, the fastest best by it too); whole minutes
// as before, minutes alone. The 目安 of 消費カロリー from the seconds; a draft put back to the second (前回と同じ: taken out
// at the user's call, 2026-12-10, tools/REMOVED.md). The edit
// form: 秒 beside 分 for ランニング (分 0 under a minute); its seconds changed and saved, 0 gives minutes alone, ウォーキング
// takes 秒 away and keeps the minutes. The other kinds as before, in minutes (the seconds of the wheels not put in). Runs
// from before (minutes alone) as they were; one whose minutes no longer agree with its seconds (changed where the
// seconds aren't known) by its minutes. これまでのあゆみ's best for a distance, to the second (同じコースのラン: taken
// out at the user's call, 2026-12-17, tools/REMOVED.md). 320 wide, no sideways scroll; no errors; the real notification server never asked. (The day's records
// listed under the form, opened from there: taken out at the user's call, 2026-12-10, wolistgone; a run's row read in, and
// its edit form opened from, 記録's 運動 since, today's alone)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-05";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const DATA = {
  weights: [{ id: "2026-11-20", date: "2026-11-20", kg: 61, createdAt: T("2026-11-20", 7) }, { id: "2026-12-01", date: "2026-12-01", kg: 60, createdAt: T("2026-12-01", 7) }],
  workouts: [
    // the course 河川敷 (5 km): 30 分 (from before the seconds), 25 分 30 秒, 26 分 10 秒
    { id: "c1", date: "2026-11-25", type: "ランニング", km: 5, minutes: 30, note: "河川敷", createdAt: T("2026-11-25", 7) },
    { id: "c2", date: "2026-12-01", type: "ランニング", km: 5, minutes: 26, sec: 1530, note: "河川敷", createdAt: T("2026-12-01", 7) },
    { id: "c3", date: "2026-12-03", type: "ランニング", km: 5, minutes: 26, sec: 1570, note: "河川敷", createdAt: T("2026-12-03", 7) },
    // today: one whose minutes were changed where the seconds aren't known (40, its seconds 25:30), and a walk
    { id: "x1", date: today, type: "ランニング", km: 4, minutes: 40, sec: 1530, createdAt: T(today, 7) },
    { id: "k1", date: today, type: "ウォーキング", km: 3, minutes: 40, createdAt: T(today, 8) },
  ],
};
const J = JSON.stringify;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const sp = (s) => (s ?? "").replace(/ /g, " ").replace(/\s+/g, " ").trim();
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText ?? null, sel).then((s) => (s === null ? null : sp(s)));
// 記録's 運動 (つみかさね › 運動's card), and back to ダイエットの運動 (its button there)
const toRec = async (p) => {
  if (await p.evaluate(() => !document.getElementById("recList")?.getClientRects().length)) { await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 900); await p.locator('#sumCards .sum-open[data-kind="workout"]').click(); await wait(p, 800); }
};
const back = async (p) => { await p.click("#recListPage"); await wait(p, 900); };
// today's rows there, as 「its kind what it was」
const recRows = (p) => p.evaluate(({ P, today }) => { const ids = new Set(JSON.parse(localStorage.getItem(P + "workouts") || "[]").filter((w) => w.date === today).map((w) => w.id));
  return [...document.querySelectorAll("#recList .rec-what[data-edit]")].filter((b) => ids.has(b.dataset.edit)).map((b) => [b.querySelector(".rec-tag")?.textContent || "", ...[...b.childNodes].filter((n) => !n.classList?.contains("rec-tag")).map((n) => n.textContent)].join(" ")); }, { P, today });
const rows = async (p) => { await toRec(p); const xs = await recRows(p); await back(p); return xs.map(sp); };
// the form as it shows: the fields' numbers (時間's minutes and seconds), the capsule's words and name, the open wheels'
// names and the rows in their band, and the 目安
const st = (p) => p.evaluate(() => {
  const $ = (id) => document.getElementById(id), vis = (x) => !!x && x.getClientRects().length > 0;
  return {
    type: $("woType").value, dist: $("woDist").value, min: $("woMin").value, sec: $("woSec").value,
    pill: vis($("woMinPill")) ? [$("woMinPill").textContent, $("woMinPill").getAttribute("aria-label")] : null,
    pick: vis($("woMinPick")) ? [...$("woMinPick").querySelectorAll(".wheel-col")].map((c) => [c.getAttribute("aria-label"), c.querySelector(".wheel-item.on")?.textContent]) : null,
    hint: vis($("woKcalHint")) ? $("woKcalHint").textContent.replace(/\s+/g, " ") : null,
  };
});
// a wheel turned as a flick does (scrolled to its row, come to rest)
const turn = async (p, pick, c, v) => {
  await p.evaluate(({ pick, c, v }) => { const col = document.querySelectorAll(`#${pick} .wheel-col`)[c], len = col.querySelectorAll('[role="option"]').length; col.scrollTop = ((col.children.length > len ? 2 * len : 0) + v) * 40; }, { pick, c, v });
  await wait(p, 450);
};
const time = async (p, h, m, s) => { await turn(p, "woMinPick", 0, h); await turn(p, "woMinPick", 1, m); await turn(p, "woMinPick", 2, s); };
const add = async (p) => { await p.evaluate(() => document.querySelector('#workoutForm button[type="submit"]').click()); await wait(p, 900); };
const edit = async (p, words) => {
  await toRec(p);
  await p.evaluate(({ P, today, words }) => { const ids = new Set(JSON.parse(localStorage.getItem(P + "workouts") || "[]").filter((w) => w.date === today).map((w) => w.id));
    [...document.querySelectorAll("#recList .rec-what[data-edit]")].find((b) => ids.has(b.dataset.edit) && b.textContent.replace(/ /g, " ").includes(words)).click(); }, { P, today, words });
  await wait(p, 700);
};
const sheet = (p) => p.evaluate(() => { const $ = (id) => document.getElementById(id), vis = (x) => !!x && x.getClientRects().length > 0; return { type: $("reType")?.value, min: $("reMin")?.value, sec: vis($("reSec")) ? $("reSec").value : null, minMin: $("reMin")?.min }; });
async function device(b, o = {}, part = "workout") {
  const p = await phone(b, at("18:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "diet");
  await p.evaluate(({ P, part }) => localStorage.setItem(P + "dietPart", part), { P, part }); await p.reload(); await wait(p, 900);
  if (part === "workout") { await p.evaluate(() => document.getElementById("workoutForm").scrollIntoView({ block: "start" })); await wait(p, 300); }
  return p;
}
(async () => {
  const b = await chromium.launch();

  // 1. これまでのあゆみ (からだ): 5 km's first and its best to the second
  const s0 = await device(b, {}, "weight");
  const story = await s0.evaluate(() => [...document.querySelectorAll("#dt19Story li")].map((li) => li.innerText)).then((xs) => xs.map(sp));
  ok(story.some((x) => x.includes("はじめて 5 km を走った（30:00）")) && story.some((x) => x.includes("5 km の自己ベスト 25:30（−4:30）")) && !story.some((x) => x.includes("26:10")),
    "1. これまでのあゆみ: 5 km first 30:00, its best 25:30 (−4:30)", story);
  ok(!s0.errs.length && !s0.real.length, "1. no page errors, the real notification server never asked", { errs: s0.errs, real: s0.real });
  await s0.context().close();

  const p = await device(b);

  // 2. the runs from before: 同じコースのラン gone (taken out 2026-12-17), ラン 最速 from the seconds (前回 under the form: taken out,
  // 2026-12-10); today's
  // run whose minutes no longer agree with its seconds by its minutes; the walk as before
  const course = await txt(p, "#part-workout");
  ok(!(await p.$("#dt18Course")) && !/同じコースのラン|このコースで記録|ベストより \+/.test(course || "") && (course || "").length > 0,
    "2. 同じコースのラン gone (2026-12-17)", course?.match(/同じコースのラン|このコースで記録|ベストより \+/)?.[0]);
  const best = await txt(p, "#woBestList");
  ok(best?.includes("ラン 最速") && best.includes("5:06/km"), "2. ラン 最速 5:06/km (25 分 30 秒 for 5 km)", best);
  const last = await p.evaluate(() => { const x = document.getElementById("woLast"), f = document.getElementById("workoutForm").innerText; return { hidden: x.hidden, text: x.innerText.trim(), words: /前回 \S+：|前回と同じ/.test(f) }; });
  ok(last.hidden && !last.text && !last.words, "2. no 前回 under the form (taken out 2026-12-10)", last);
  let r = await rows(p);
  ok(r.some((x) => x.includes("4 km・40 分・10:00/km")) && r.some((x) => x.includes("3 km・40 分・13:20/km")), "2. today's: the run by its minutes (40 分), the walk as before", r);

  // 3. 時間's wheels: 時間, 分 and 秒, at 0; 25 分 30 秒: 25 and 30 in the fields, 25分30秒, the 目安 from the seconds
  // (8.3 × 60 kg × 25.5 分 ÷ 60 × 1.05 = 222)
  await p.click("#woMinPill"); await wait(p, 500);
  let s = await st(p);
  const units = await p.evaluate(() => [...document.querySelectorAll("#woMinPick .wheel > span")].map((x) => x.textContent));
  ok(s.type === "ランニング" && J(s.pick) === J([["時間", "0"], ["分", "0"], ["秒", "0"]]) && J(units) === J(["時間", "分", "秒"]), "3. 時間's wheels: 時間 0, 分 0, 秒 0", { s, units });
  const secRows = await p.evaluate(() => document.querySelectorAll('#woMinPick .wheel-col[aria-label="秒"] [role="option"]').length);
  ok(secRows === 60, "3. 秒: 0〜59", secRows);
  await time(p, 0, 25, 30);
  s = await st(p);
  ok(s.min === "25" && s.sec === "30" && J(s.pill) === J(["25分30秒", "時間、25分30秒"]) && J(s.pick) === J([["時間", "0"], ["分", "25"], ["秒", "30"]]) && s.hint === "目安 約 222 kcal を入れる",
    "3. 25 分 30 秒: 25 and 30, 25分30秒, 目安 約 222 kcal", s);
  await time(p, 0, 0, 30);
  s = await st(p);
  ok(s.min === "" && s.sec === "30" && s.pill[0] === "30秒", "3. 0 分 30 秒: 30秒", s);
  await time(p, 1, 0, 5);
  s = await st(p);
  ok(s.min === "60" && s.sec === "5" && s.pill[0] === "1時間5秒", "3. 1 時間 0 分 5 秒: 1時間5秒", s);
  await time(p, 0, 0, 0);
  s = await st(p);
  ok(s.min === "" && s.sec === "" && s.pill[0] === "なし", "3. all at 0: なし", s);

  // 4. 追加 (5.00 km, 24 分 45 秒): sec 1485 and minutes 25; its row 24 分 45 秒・4:57/km; 自己ベスト 最速 4:57/km (in 自己ベスト); the fields
  // emptied (its seconds too)
  await p.click("#woDistPill"); await wait(p, 400);
  await turn(p, "woDistPick", 0, 5);
  await p.click("#woMinPill"); await wait(p, 400);
  await time(p, 0, 24, 45);
  const n0 = (await ls(p, "workouts")).length;
  await add(p);
  let ws = await ls(p, "workouts"), w = ws.find((x) => !DATA.workouts.some((y) => y.id === x.id));
  const said = await p.evaluate(() => document.getElementById("status").textContent);
  r = await rows(p); s = await st(p);
  ok(ws.length === n0 + 1 && w?.type === "ランニング" && w.km === 5 && w.minutes === 25 && w.sec === 1485 && r.some((x) => x.includes("5 km・24 分 45 秒・4:57/km")),
    "4. added: 5 km, sec 1485, minutes 25; its row 24 分 45 秒・4:57/km", { w, r });
  const best4 = await txt(p, "#woBestList"); // (自己ベスト更新：… in the note: taken out at the user's call, 2026-12-17, tools/REMOVED.md)
  ok(!/自己ベスト更新/.test(said) && best4?.includes("4:57/km"), "4. 自己ベスト: 最速 4:57/km (in 自己ベスト; not in the note)", { said, best4 });
  ok(s.min === "" && s.sec === "" && s.pill[0] === "なし", "4. then: the fields emptied, なし", s);
  const id24 = w.id;

  // 5. 45 秒 (no 距離): minutes 1, sec 45, its row 45 秒; 30 分 0 秒: minutes 30 alone, as before
  await p.click("#woMinPill"); await wait(p, 400);
  await time(p, 0, 0, 45);
  await add(p);
  ws = await ls(p, "workouts"); w = ws.find((x) => x.sec === 45);
  r = await rows(p);
  ok(w?.minutes === 1 && !("km" in w) && r.some((x) => x.startsWith("ランニング 45 秒")), "5. 0 分 45 秒: minutes 1, sec 45, its row 45 秒", { w, r });
  const id45 = w?.id;
  await p.click("#woMinPill"); await wait(p, 400);
  await time(p, 0, 30, 0);
  await add(p);
  ws = await ls(p, "workouts"); w = ws.find((x) => x.minutes === 30 && x.date === today && x.type === "ランニング");
  r = await rows(p);
  ok(w && !("sec" in w) && r.some((x) => x.startsWith("ランニング 30 分")), "5. 30 分 0 秒: minutes 30 alone, its row 30 分", { w, r });
  const id30 = w?.id;

  // 6. ウォーキング (the wheels at 25 分 30 秒 first): its field 25, added in minutes alone
  await p.click("#woMinPill"); await wait(p, 400);
  await time(p, 0, 25, 30);
  await p.selectOption("#woType", "ウォーキング"); await wait(p, 300);
  ok((await p.inputValue("#woMin")) === "25", "6. ウォーキング: its field 25");
  await p.fill("#woDist", "2");
  await add(p);
  ws = await ls(p, "workouts"); w = ws.find((x) => x.type === "ウォーキング" && x.km === 2);
  ok(w?.minutes === 25 && !("sec" in w), "6. ウォーキング added: minutes 25, no seconds", w);
  await p.selectOption("#woType", "ランニング"); await wait(p, 300);

  // 7. (前回と同じ, 12/3's 26 分 10 秒 put in: taken out at the user's call, 2026-12-10, tools/REMOVED.md) nothing under the
  // form to press; 26 分 10 秒 turned on 時間's wheels instead, for 8
  await p.click("#woMinPill"); await wait(p, 400);
  ok(!(await p.locator("#woLast .link-btn").count()) && !(await p.evaluate(() => { const x = document.getElementById("woLast"), f = document.getElementById("workoutForm").innerText; return { hidden: x.hidden, text: x.innerText.trim(), words: /前回 \S+：|前回と同じ/.test(f) }; })).words, "7. no 前回と同じ under the form");
  await time(p, 0, 26, 10);
  s = await st(p);
  ok(s.min === "26" && s.sec === "10" && s.pill[0] === "26分10秒" && J(s.pick) === J([["時間", "0"], ["分", "26"], ["秒", "10"]]), "7. 26 分 10 秒 on the wheels", s);

  // 8. a draft: 秒 turned to 20, the app opened again: 26分20秒 put back
  await turn(p, "woMinPick", 2, 20);
  await p.reload(); await wait(p, 1200);
  s = await st(p);
  ok(s.type === "ランニング" && s.min === "26" && s.sec === "20" && s.pill?.[0] === "26分20秒", "8. the draft put back: 26分20秒", s);
  await p.evaluate(() => { for (const id of ["woDist", "woMin", "woSec"]) { const x = document.getElementById(id); x.value = ""; x.dispatchEvent(new Event("input", { bubbles: true })); } });

  // 9. the edit form: 24 分 45 秒's 分 24 and 秒 45; 59 秒 saved: sec 1499, minutes 25, its row 24 分 59 秒・5:00/km
  await edit(p, "24 分 45 秒");
  let e = await sheet(p);
  ok(e.type === "ランニング" && e.min === "24" && e.sec === "45" && e.minMin === "0", "9. edit: 分 24, 秒 45", e);
  await p.fill("#reSec", "59"); await p.click("#recSave"); await wait(p, 700);
  w = (await ls(p, "workouts")).find((x) => x.id === id24); r = await rows(p);
  ok(w?.minutes === 25 && w.sec === 1499 && r.some((x) => x.includes("5 km・24 分 59 秒・5:00/km")), "9. 59 秒 saved: sec 1499, minutes 25, 24 分 59 秒・5:00/km", { w, r });
  // 秒 emptied: minutes 24 alone
  await edit(p, "24 分 59 秒");
  await p.fill("#reSec", ""); await p.click("#recSave"); await wait(p, 700);
  w = (await ls(p, "workouts")).find((x) => x.id === id24); r = await rows(p);
  ok(w?.minutes === 24 && !("sec" in w) && r.some((x) => x.includes("5 km・24 分・4:48/km")), "9. 秒 emptied: minutes 24 alone", { w, r });
  // the run from before (30 分): 秒 empty; 15 秒 put in: sec 1815, minutes 30, 30 分 15 秒
  await edit(p, "30 分");
  e = await sheet(p);
  ok(e.min === "30" && e.sec === "", "9. a run in whole minutes: 分 30, 秒 empty", e);
  await p.fill("#reSec", "15"); await p.click("#recSave"); await wait(p, 700);
  w = (await ls(p, "workouts")).find((x) => x.id === id30); r = await rows(p);
  ok(w?.minutes === 30 && w.sec === 1815 && r.some((x) => x.startsWith("ランニング 30 分 15 秒")), "9. 15 秒 put in: sec 1815, 30 分 15 秒", { w, r });
  // 45 秒: 分 0, 秒 45, saved as it was
  await edit(p, "45 秒");
  e = await sheet(p);
  ok(e.min === "0" && e.sec === "45", "9. 45 秒: 分 0, 秒 45", e);
  await p.click("#recSave"); await wait(p, 700);
  w = (await ls(p, "workouts")).find((x) => x.id === id45);
  ok(w?.minutes === 1 && w.sec === 45, "9. saved as it was: minutes 1, sec 45", w);
  // 30 分 15 秒 made ウォーキング: no 秒, minutes 30 alone
  await edit(p, "30 分 15 秒");
  await p.selectOption("#reType", "ウォーキング"); await wait(p, 200);
  e = await sheet(p);
  ok(e.sec === null && e.min === "30" && e.minMin === "1", "9. ウォーキング: no 秒", e);
  await p.click("#recSave"); await wait(p, 700);
  w = (await ls(p, "workouts")).find((x) => x.id === id30);
  ok(w?.type === "ウォーキング" && w.minutes === 30 && !("sec" in w), "9. saved: ウォーキング, minutes 30 alone", w);
  // the walk's edit form: no 秒
  await edit(p, "3 km・40 分");
  e = await sheet(p);
  ok(e.type === "ウォーキング" && e.sec === null && e.min === "40", "9. the walk: 分 40, no 秒", e);
  await p.keyboard.press("Escape"); await wait(p, 500);

  // 10. the runs from before as they were; no errors; the real notification server never asked
  ws = await ls(p, "workouts");
  ok(DATA.workouts.every((x) => J(ws.find((y) => y.id === x.id)) === J(x)), "10. the runs from before as they were");
  ok(!p.errs.length && !p.real.length, "10. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 11. 320 wide: 時間's wheels inside the form, the edit form's 秒 inside the sheet, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await q.click("#woMinPill"); await wait(q, 500);
  let fit = await q.evaluate(() => { const f = document.getElementById("workoutForm").getBoundingClientRect(), cols = [...document.querySelectorAll("#woMinPick .wheel-col, #woMinPick .wheel > span")];
    return { inside: cols.every((c) => { const r = c.getBoundingClientRect(); return r.left >= f.left && r.right <= f.right; }), one: [...document.querySelectorAll("#woMinPick .wheel > span")].every((u) => u.getClientRects().length === 1 && u.getBoundingClientRect().height < 30), side: document.documentElement.scrollWidth - innerWidth }; });
  ok(fit.inside && fit.one && fit.side <= 0, "11. 320 wide: 時間's wheels inside the form, each unit on one line", fit);
  await edit(q, "4 km・40 分");
  fit = await q.evaluate(() => { const f = document.getElementById("recForm").getBoundingClientRect(), x = document.getElementById("reSec").getBoundingClientRect(), u = document.getElementById("reSec").nextElementSibling.getBoundingClientRect();
    return { inside: x.left >= f.left && u.right <= f.right, row: Math.abs(x.top - document.getElementById("reMin").getBoundingClientRect().top) < 2, side: document.documentElement.scrollWidth - innerWidth }; });
  ok(fit.inside && fit.row && fit.side <= 0, "11. 320 wide: the edit form's 秒 beside 分, inside the sheet", fit);
  ok(!q.errs.length && !q.real.length, "11. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
