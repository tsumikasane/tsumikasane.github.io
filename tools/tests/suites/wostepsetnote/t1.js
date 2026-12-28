// 運動's gear (the user's call, 2026-12-08, asked twice: 「運動ページの設定の「運動のページで、その日の歩数を入れられます。」の
// 文言を削除して」, tools/REMOVED.md): under 歩数 the words are not said, and their line takes no room (from 1日の目標's field
// to ヘルスケア's head as from 月の距離目標's field to 歩数's head, and from 週の目標's field to the next head). The heads,
// 1日の目標 and its 9 choices as they were, the goal kept (10,000 歩) in it; 6,000 picked is the goal (運動's 歩数: 0 / 6,000
// 歩). The day's 歩数 still put in on 運動's page (5,000 kept: 5,000 / 6,000 歩). 週の目標's 運動する日 and
// ヘルスケア's 連携をはじめる kept (the words of both taken out after, 2026-12-08). At 320px nothing out sideways; no errors; the real notification
// server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const today = "2026-12-08", NOW = new Date(`${today}T19:00:00+09:00`);
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GOAL = { id: "stepGoal", steps: 10000, updatedAt: T("2026-11-20") };
const GONE = /運動のページで、その日の歩数を|その日の歩数を入れられます/;
const HEADS = ["始める日", "月の距離目標", "歩数", "ヘルスケアから自動で入れる（iPhone）", "週の目標", "運動のお知らせ"];
const CHOICES = ["3,000 歩", "5,000 歩", "6,000 歩", "7,000 歩", "8,000 歩", "9,000 歩", "10,000 歩", "12,000 歩", "15,000 歩"];
const HEALTH = "H3:ヘルスケアから自動で入れる（iPhone）";
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const goal = async (p) => (await ls(p, "settings")).find((x) => x.id === "stepGoal") || null;
const day = async (p, d) => (await ls(p, "bodyDays")).find((x) => (x.date || x.id) === d) || null;
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
// the gear's parts: its heads, its words, 歩数's form (what is before and after it, its label, its choices, how far it sticks
// out), what is next after 週の目標's field, and the room between a part's last line and the next head (after 月の距離目標's
// field, after 1日の目標's field, after 週の目標's field)
const gear = (p) => p.evaluate(() => {
  const v = document.getElementById("woSetGroup"), heads = [...v.querySelectorAll(".group-head")];
  const head = (t) => heads.find((h) => h.textContent.trim() === t), r = (e) => e.getBoundingClientRect();
  const run = document.getElementById("runGoalForm"), form = document.getElementById("dt4StepForm"), sel = document.getElementById("dt4StepGoal"), days = document.getElementById("dt5WoDaysForm");
  return { shown: !v.hidden && r(v).height > 0, heads: heads.map((h) => h.textContent.trim()), text: v.textContent.replace(/\s+/g, " "),
    prev: `${form.previousElementSibling?.tagName}:${form.previousElementSibling?.textContent.trim()}`, next: `${form.nextElementSibling?.tagName}:${form.nextElementSibling?.textContent.trim()}`,
    label: form.querySelector("label")?.textContent.trim(), choices: [...sel.options].map((o) => o.textContent.trim()), selShown: r(sel).height > 0,
    over: Math.max(form.scrollWidth - form.clientWidth, Math.round(r(sel).right - r(form).right)), daysNext: `${days.nextElementSibling?.tagName}:${days.nextElementSibling?.textContent.trim()}`,
    gaps: [r(head("歩数")).top - r(run).bottom, r(head("ヘルスケアから自動で入れる（iPhone）")).top - r(form).bottom, r(head("運動のお知らせ")).top - r(days).bottom].map((x) => Math.round(x * 10) / 10) };
});
const even = (g) => g.gaps[0] > 0 && g.gaps.every((x) => Math.abs(x - g.gaps[0]) < 0.6);
const open = async (p) => { await p.click("#wtSettings"); await p.waitForTimeout(700); };
const close = async (p) => { await p.click("#sheetDone").catch(() => {}); await p.waitForTimeout(500); };
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, NOW, { deviceScaleFactor: 1 });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  const real = [];
  await p.context().route("https://push.example.test/**", (route) => route.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (route) => { real.push(route.request().url()); return route.abort(); });
  await seed(p, { settings: [GOAL] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P);
  await p.reload(); await p.waitForTimeout(1200);
  ok(/^歩数 0 \/ 10,000 歩/.test(await txt(p, "#dt4Steps") || ""), "0. 運動's 歩数: 0 / 10,000 歩", await txt(p, "#dt4Steps"));

  // 1. the gear: the words not said, anywhere
  await open(p);
  let g = await gear(p);
  ok(g.shown && !GONE.test(g.text) && !GONE.test(await p.evaluate(() => document.body.innerText)), "1. 「運動のページで、その日の歩数を入れられます。」: not said", g.text.slice(0, 160));
  // 2. the rest as it was: the heads, 1日の目標 with its 9 choices, the goal in it
  ok(J(g.heads) === J(HEADS), "2. the heads as they were", g.heads);
  ok(g.prev === "H3:歩数" && g.label === "1日の目標" && J(g.choices) === J(CHOICES) && g.selShown, "2. 歩数: 1日の目標 and its 9 choices", g);
  ok((await p.inputValue("#dt4StepGoal")) === "10000", "2. the goal in it: 10,000 歩", await p.inputValue("#dt4StepGoal"));
  // 3. no room left: ヘルスケア's head next after 1日の目標's field, as far under it as each head under the line before it
  ok(g.next === HEALTH, "3. next after 1日の目標: ヘルスケア's head", g.next);
  ok(even(g), "3. no room left where the words were", g.gaps);
  ok(g.text.includes("連携をはじめる") && g.text.includes("運動する日") && g.daysNext === "H3:運動のお知らせ" && !/運動した日を数えます/.test(g.text), "3. the other parts kept: ヘルスケア's 連携をはじめる, 週の目標's 運動する日 (the words of both taken out after: 運動のお知らせ's head next)", g.daysNext);

  // 4. 6,000 picked: the goal 6,000 歩; 運動's 歩数 0 / 6,000 歩
  await p.selectOption("#dt4StepGoal", "6000"); await p.waitForTimeout(500);
  ok((await goal(p))?.steps === 6000, "4. 6,000 picked: the goal 6,000 歩", await goal(p));
  await close(p);
  ok(/^歩数 0 \/ 6,000 歩/.test(await txt(p, "#dt4Steps") || ""), "4. 運動's 歩数: 0 / 6,000 歩", await txt(p, "#dt4Steps"));
  // 5. the day's 歩数 put in on 運動's page, as before: 5,000 kept, 5,000 / 6,000 歩
  await p.fill("#dt4StepIn", "5000"); await p.press("#dt4StepIn", "Tab"); await p.waitForTimeout(600);
  ok((await day(p, today))?.steps === 5000, "5. 5,000 kept for today", await day(p, today));
  ok(/^歩数 5,000 \/ 6,000 歩/.test(await txt(p, "#dt4Steps") || ""), "5. 運動's 歩数: 5,000 / 6,000 歩", await txt(p, "#dt4Steps"));

  // 6. at 320px: nothing out sideways, the words still not said, no room left, the goal kept
  await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(400);
  await open(p);
  g = await gear(p);
  const wide = await p.evaluate(() => document.documentElement.scrollWidth);
  ok(wide <= 320 && g.over <= 0, "6. 320px: nothing out sideways", { wide, over: g.over });
  ok(!GONE.test(g.text) && g.next === HEALTH && even(g), "6. 320px: not said, no room left", { next: g.next, gaps: g.gaps });
  ok((await p.inputValue("#dt4StepGoal")) === "6000", "6. the goal kept: 6,000 歩", await p.inputValue("#dt4StepGoal"));
  await close(p);

  ok(!p.errs.length && !real.length, "no page errors, the real notification server never asked", { errs: p.errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
