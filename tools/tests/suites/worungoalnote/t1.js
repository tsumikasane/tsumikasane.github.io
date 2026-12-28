// 運動's gear (the user's call, 2026-12-08: 「運動ページの設定の「毎月のランニングの距離の目標です。空にすると、目標なしに
// なります。」の文言を削除して」, tools/REMOVED.md): under 月の距離目標 the words are not said, and their line takes no room
// (from the goal's field to 歩数's head as from any other part's words to the next head). The heads, ランの目標, its km and
// 保存 as they were, the goal kept (50 km) in its field; 40 saved is the goal, emptied and saved there is none (月の目標を
// 決める). 歩数's and 週の目標's words taken out after (2026-12-08: their fields then straight before the next heads, as
// far). At 320px nothing out sideways; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const today = "2026-12-08", NOW = new Date(`${today}T19:00:00+09:00`);
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GOAL = { id: "runGoal", km: 50, updatedAt: T("2026-11-20") };
const RUN = { id: "r1", date: "2026-12-05", type: "ランニング", km: 5.2, minutes: 30, createdAt: T("2026-12-05", 7) };
const GONE = /毎月のランニングの距離の目標です|空にすると、目標なしになります/;
const HEADS = ["始める日", "月の距離目標", "歩数", "ヘルスケアから自動で入れる（iPhone）", "週の目標", "運動のお知らせ"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const goal = async (p) => (await ls(p, "settings")).find((x) => x.id === "runGoal") || null;
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
// the gear's parts: its heads, its words, what follows the goal's field, 1日の目標's and 週の目標's, and the room between a
// part's last line and the next head (after the goal's field, after 1日の目標's field, after 週の目標's field)
const gear = (p) => p.evaluate(() => {
  const v = document.getElementById("woSetGroup"), heads = [...v.querySelectorAll(".group-head")];
  const head = (t) => heads.find((h) => h.textContent.trim() === t), r = (e) => e.getBoundingClientRect();
  const form = document.getElementById("runGoalForm"), stepForm = document.getElementById("dt4StepForm"), days = document.getElementById("dt5WoDaysForm");
  const save = form.querySelector('button[type="submit"]');
  return { shown: !v.hidden && r(v).height > 0, heads: heads.map((h) => h.textContent.trim()), text: v.textContent.replace(/\s+/g, " "),
    next: `${form.nextElementSibling?.tagName}:${form.nextElementSibling?.textContent.trim()}`,
    label: form.querySelector("label")?.textContent.trim(), unit: form.querySelector(".unit")?.textContent.trim(), ph: document.getElementById("runGoal").placeholder,
    save: save ? { text: save.textContent.trim(), shown: r(save).height > 0 } : null,
    stepNext: `${stepForm.nextElementSibling?.tagName}:${stepForm.nextElementSibling?.textContent.trim()}`, daysNext: `${days.nextElementSibling?.tagName}:${days.nextElementSibling?.textContent.trim()}`,
    gaps: [r(head("歩数")).top - r(form).bottom, r(head("ヘルスケアから自動で入れる（iPhone）")).top - r(stepForm).bottom, r(head("運動のお知らせ")).top - r(days).bottom].map((x) => Math.round(x * 10) / 10) };
});
const open = async (p) => { await p.click("#wtSettings"); await p.waitForTimeout(700); };
const close = async (p) => { await p.click("#sheetDone").catch(() => {}); await p.waitForTimeout(500); };
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, NOW, { deviceScaleFactor: 1 });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  const real = [];
  await p.context().route("https://push.example.test/**", (route) => route.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (route) => { real.push(route.request().url()); return route.abort(); });
  await seed(p, { settings: [GOAL], workouts: [RUN] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P);
  await p.reload(); await p.waitForTimeout(1200);
  ok(/^12月のラン 5\.2 \/ 50 km/.test(await txt(p, "#runMonthCard") || ""), "0. 運動: 12月のラン 5.2 / 50 km", await txt(p, "#runMonthCard"));

  // 1. the gear: the words not said, anywhere
  await open(p);
  let g = await gear(p);
  ok(g.shown && !GONE.test(g.text) && !GONE.test(await p.evaluate(() => document.body.innerText)), "1. 「毎月のランニングの距離の目標です。空にすると、目標なしになります。」: not said", g.text.slice(0, 120));
  // 2. the rest as it was: the heads, ランの目標 with its km and 保存, the goal in its field
  ok(J(g.heads) === J(HEADS), "2. the heads as they were", g.heads);
  ok(g.label === "ランの目標（km）" && g.unit === "km" && g.ph === "未設定" && g.save?.text === "保存" && g.save.shown, "2. ランの目標, km, 保存", g);
  ok((await p.inputValue("#runGoal")) === "50", "2. the goal in its field: 50", await p.inputValue("#runGoal"));
  // 3. no room left: 歩数's head next after the field, as far under it as each head under the words before it
  ok(g.next === "H3:歩数", "3. next after the goal's field: 歩数's head", g.next);
  ok(g.gaps[0] > 0 && g.gaps.every((x) => Math.abs(x - g.gaps[0]) < 0.6), "3. no room left where the words were", g.gaps);
  ok(g.stepNext === "H3:ヘルスケアから自動で入れる（iPhone）" && g.daysNext === "H3:運動のお知らせ", "3. 歩数's and 週の目標's words taken out after: the next heads straight after their fields", [g.stepNext, g.daysNext]);

  // 4. 40 saved: the goal 40 km
  await p.fill("#runGoal", "40"); await p.click('#runGoalForm button[type="submit"]'); await p.waitForTimeout(500);
  ok((await goal(p))?.km === 40, "4. 40 saved: the goal 40 km", await goal(p));
  await close(p);
  ok(/^12月のラン 5\.2 \/ 40 km/.test(await txt(p, "#runMonthCard") || ""), "4. 運動: 5.2 / 40 km", await txt(p, "#runMonthCard"));
  // 5. emptied and saved: no goal (月の目標を決める)
  await open(p);
  await p.fill("#runGoal", ""); await p.click('#runGoalForm button[type="submit"]'); await p.waitForTimeout(500);
  ok((await goal(p)) === null, "5. emptied: no goal", await goal(p));
  await close(p);
  const card = await txt(p, "#runMonthCard");
  ok(/^12月のラン 5\.2 km/.test(card || "") && card.includes("月の目標を決める") && !card.includes(" / "), "5. 運動: 5.2 km, 月の目標を決める", card);
  ok((await ls(p, "workouts")).length === 1, "5. the run kept");

  // 6. at 320px: nothing out sideways, the words still not said
  await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(400);
  await open(p);
  g = await gear(p);
  const w = await p.evaluate(() => { const f = document.getElementById("runGoalForm"), s = f.querySelector('button[type="submit"]'); return { page: document.documentElement.scrollWidth, form: f.scrollWidth - f.clientWidth, save: Math.round(s.getBoundingClientRect().right) }; });
  ok(w.page <= 320 && w.form <= 0 && w.save <= 320, "6. 320px: nothing out sideways", w);
  ok(!GONE.test(g.text) && g.gaps.every((x) => Math.abs(x - g.gaps[0]) < 0.6), "6. 320px: not said, no room left", g.gaps);
  await close(p);

  ok(!p.errs.length && !real.length, "no page errors, the real notification server never asked", { errs: p.errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
