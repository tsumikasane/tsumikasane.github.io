// 運動's gear, 週の目標 (the user's call, 2026-12-08, asked twice: 「運動ページの設定の「運動のページの「今週の運動」で、運動した日
// を数えます。」の文言を削除して」, tools/REMOVED.md): the words not said, and their line takes no room (運動のお知らせ's head next
// after 運動する日's field, as far under it as 歩数's head under 月の距離目標's field). The heads, 運動する日 and its 8 choices as
// they were. 「週の目標を決める」 (「週に何日運動するか、目標を決める」 until 2026-12-12) on 運動's page opens the gear; 週 3 日 picked is the goal, and 運動's 今週の運動
// counts the days as before (2 / 3 日, あと 1 日); kept as the gear opens again. At 320px nothing out sideways; no errors; the
// real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const today = "2026-12-08", NOW = new Date(`${today}T19:00:00+09:00`);
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const T = (d, h = 18) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = /運動のページの「今週の運動」で|運動した日を数えます/;
const HEADS = ["始める日", "月の距離目標", "歩数", "ヘルスケアから自動で入れる（iPhone）", "週の目標", "運動のお知らせ"];
const CHOICES = ["目標なし", "週 1 日", "週 2 日", "週 3 日", "週 4 日", "週 5 日", "週 6 日", "毎日"];
// 運動 yesterday and today: 2 days this week, as the week starts on Sunday or Monday
const Y = addDays(today, -1);
const WO = [{ id: "w1", date: Y, type: "ランニング", km: 5, minutes: 30, createdAt: T(Y) }, { id: "w2", date: today, type: "ランニング", km: 3, minutes: 20, createdAt: T(today, 7) }];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const goal = async (p) => (await ls(p, "settings")).find((x) => x.id === "woDaysGoal") || null;
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
// the gear: its heads, its words, 運動する日's form (what is before and after it, its label, its choices, how far it sticks
// out), and how far 運動のお知らせ's head is under it against how far 歩数's head is under 月の距離目標's field
const gear = (p) => p.evaluate(() => {
  const v = document.getElementById("woSetGroup"), heads = [...v.querySelectorAll(".group-head")];
  const head = (t) => heads.find((h) => h.textContent.trim() === t), r = (e) => e.getBoundingClientRect();
  const form = document.getElementById("dt5WoDaysForm"), sel = document.getElementById("dt5WoDays");
  return { shown: !v.hidden && r(v).height > 0, heads: heads.map((h) => h.textContent.trim()), text: v.textContent.replace(/\s+/g, " "),
    prev: `${form.previousElementSibling?.tagName}:${form.previousElementSibling?.textContent.trim()}`, next: `${form.nextElementSibling?.tagName}:${form.nextElementSibling?.textContent.trim()}`,
    label: form.querySelector("label")?.textContent.trim(), choices: [...sel.options].map((o) => o.textContent.trim()), selShown: r(sel).height > 0,
    over: Math.max(form.scrollWidth - form.clientWidth, Math.round(r(sel).right - r(form).right)),
    gaps: [r(head("歩数")).top - r(document.getElementById("runGoalForm")).bottom, r(head("運動のお知らせ")).top - r(form).bottom].map((x) => Math.round(x * 10) / 10) };
});
// no room left: 運動のお知らせ's head next after 運動する日's field, as far under it as 歩数's head under the field before it
const snug = (g) => g.next === "H3:運動のお知らせ" && g.gaps[0] > 0 && Math.abs(g.gaps[1] - g.gaps[0]) < 0.6;
const open = async (p) => { await p.click("#wtSettings"); await p.waitForTimeout(700); };
const close = async (p) => { await p.click("#sheetDone").catch(() => {}); await p.waitForTimeout(500); };
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, NOW, { deviceScaleFactor: 1 });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  const real = [];
  await p.context().route("https://push.example.test/**", (route) => route.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (route) => { real.push(route.request().url()); return route.abort(); });
  await seed(p, { workouts: WO, settings: [] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P);
  await p.reload(); await p.waitForTimeout(1200);
  const card0 = await txt(p, "#dt5WoGoal") || "";
  ok(/^今週の運動 2 日/.test(card0) && card0.includes("週の目標を決める"), "0. 運動's 今週の運動: 2 日, no goal yet", card0);

  // 1. 「週の目標を決める」: the gear, the words not said, anywhere
  await p.click('#dt5WoGoal button:has-text("週の目標を決める")'); await p.waitForTimeout(700);
  let g = await gear(p);
  ok(g.shown && await p.isVisible("#dt5WoDays"), "1. 目標を決める: the gear, 運動する日 in it", g.shown);
  ok(!GONE.test(g.text) && !GONE.test(await p.evaluate(() => document.body.innerText)), "1. 「運動のページの「今週の運動」で、運動した日を数えます。」: not said", g.text.slice(-200));
  // 2. the rest as it was: the heads, 運動する日 and its 8 choices, no goal in it
  ok(J(g.heads) === J(HEADS), "2. the heads as they were", g.heads);
  ok(g.prev === "H3:週の目標" && g.label === "運動する日" && J(g.choices) === J(CHOICES) && g.selShown && (await p.inputValue("#dt5WoDays")) === "0", "2. 運動する日 and its 8 choices; 目標なし", g);
  // 3. no room left where the words were
  ok(snug(g), "3. no room left: 運動のお知らせ's head next, as far as the other heads", { next: g.next, gaps: g.gaps });

  // 4. 週 3 日 picked: the goal; 運動's 今週の運動 counts the days as before
  await p.selectOption("#dt5WoDays", "3"); await p.waitForTimeout(500);
  ok((await goal(p))?.days === 3, "4. 週 3 日 picked: the goal 3 days", await goal(p));
  await close(p);
  const card = await txt(p, "#dt5WoGoal") || "";
  ok(/^今週の運動 2 \/ 3 日/.test(card) && card.includes("あと 1 日") && !GONE.test(card), "4. 運動's 今週の運動: 2 / 3 日, あと 1 日", card);

  // 5. the gear again: 週 3 日 kept, still not said, no room left
  await open(p);
  g = await gear(p);
  ok((await p.inputValue("#dt5WoDays")) === "3" && !GONE.test(g.text) && snug(g), "5. the gear again: 週 3 日 kept, not said, no room left", { next: g.next, gaps: g.gaps });

  // 6. at 320px: nothing out sideways, still not said, no room left
  await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(400);
  g = await gear(p);
  const wide = await p.evaluate(() => document.documentElement.scrollWidth);
  ok(wide <= 320 && g.over <= 0, "6. 320px: nothing out sideways", { wide, over: g.over });
  ok(!GONE.test(g.text) && snug(g), "6. 320px: not said, no room left", { next: g.next, gaps: g.gaps });
  await close(p);

  ok(!p.errs.length && !real.length, "no page errors, the real notification server never asked", { errs: p.errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
