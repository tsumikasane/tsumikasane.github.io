// 運動's 歩数 card (the user's call, 2026-12-08, asked twice: 運動ページの歩数の「この7日の平均 ○ 歩（記録した ○ 日）・目標に
// 届いた日 ○ 日」「約 ○ km・約 ○ kcal・歩幅 ○ cm で計算」の文言を削除して, tools/REMOVED.md; its numbers as ○ here): neither
// is said, nor, with no 身長, 「身長を入れると、歩いた距離とカロリーの目安が出ます。」 (the km's line, nothing left to say in it),
// anywhere on the page: today with 歩数 in the 7 days, a day picked on the wheels (its 歩数 over the 目標), no 身長. No room
// left: the 7 days straight under the field, the card ending at them. Kept: 「○ / ○ 歩」, the bar, the field, the 7 days (a day
// over the 目標 marked), 「歩数は 0〜100,000 の範囲で入力してください」 for a number out of range; the 歩数, 身長 and 体重 as they
// were. No sideways scroll at 320 wide; no errors, the real notification server never asked. (The values here are made up)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const DAY = "2026-12-08", NOW = new Date(`${DAY}T20:00:00+09:00`), D3 = "2026-12-03", D6 = "2026-12-06";
const T = (d, h = 12) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
// 歩数 today 6,400, the 6th 9,200 (over the 目標, 8,000), the 3rd 4,100; 160 cm, 55 kg
const DAYS = [[DAY, 6400], [D6, 9200], [D3, 4100]].map(([d, steps]) => ({ id: d, date: d, steps, createdAt: T(d, 21), updatedAt: T(d, 21) }));
const WT = [{ id: "2026-12-01", date: "2026-12-01", kg: 55, createdAt: T("2026-12-01", 7) }];
const BODY = { id: "body", height: 160, age: 25, sex: "m", updatedAt: T("2026-11-01") };
// the words gone, in any of their states
const GONE = /この7日の平均 [\d,]+ 歩|記録した \d+ 日|目標に届いた日 \d+ 日|約 [\d.]+ km・|歩幅 \d+ cm|cm で計算|身長を入れると、歩いた距離とカロリーの目安が出ます/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
async function open(p, data) {
  await seed(p, data, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await p.waitForTimeout(1200);
}
// the card: its words, the words anywhere on the page, the km's line, the note (its words, shown), how far the field is under
// the bar and the 7 days under the field (and the 7 days' own margin), what is shown after the 7 days, how far the card goes on
// under them past its padding, the 7 days' cells, how far the page sticks out
const look = (p) => p.evaluate((src) => {
  const box = document.getElementById("dt4Steps"), cs = (e) => getComputedStyle(e), r = (e) => e.getBoundingClientRect();
  const bar = box.querySelector(".dt4-step-bar"), field = box.querySelector(".dt4-step-row"), note = box.querySelector(".dt4-step-note"), week = box.querySelector(".dt4-step-week");
  const after = []; for (let n = week.nextElementSibling; n; n = n.nextElementSibling) if (cs(n).display !== "none") after.push(n.id || n.className);
  return { card: box.innerText.replace(/\s+/g, " ").trim(), said: document.body.innerText.replace(/\s+/g, " ").match(new RegExp(src))?.[0] ?? null, walk: !!document.getElementById("dt6Walk"),
    note: { text: note.textContent, shown: cs(note).display !== "none" }, gap1: r(field).top - r(bar).bottom, gap2: r(week).top - r(field).bottom, weekMt: parseFloat(cs(week).marginTop) || 0,
    after, tail: r(box).bottom - r(week).bottom - parseFloat(cs(week).marginBottom || 0) - parseFloat(cs(box).paddingBottom) - parseFloat(cs(box).borderBottomWidth),
    cells: [...week.querySelectorAll(".bd3-day")].map((c) => [c.querySelector("b")?.textContent, c.classList.contains("ok")]), side: document.documentElement.scrollWidth - innerWidth };
}, GONE.source);
const none = (s) => !s.said && !s.walk && s.note.text === "" && !s.note.shown;
const snug = (s) => Math.abs(s.gap2 - (s.gap1 + s.weekMt)) < 0.6 && !s.after.length && Math.abs(s.tail) < 0.6;
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, NOW, { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await open(p, { bodyDays: DAYS, weights: WT, settings: [BODY] });

  // 1. today (6,400 歩, 160 cm, 55 kg): neither 「この7日の平均 … 目標に届いた日 … 日」 nor 「約 … km・約 … kcal・歩幅 … cm で
  // 計算」; no room left
  let s = await look(p);
  ok(none(s), "1. today: no 「この7日の平均 ○ 歩（記録した ○ 日）・目標に届いた日 ○ 日」, no 「約 ○ km・約 ○ kcal・歩幅 ○ cm で計算」", { said: s.said, walk: s.walk, note: s.note });
  ok(snug(s), "1. no room left: the 7 days straight under the field, the card ending at them", { gap1: s.gap1, gap2: s.gap2, weekMt: s.weekMt, after: s.after, tail: s.tail });
  // 2. kept: 「6,400 / 8,000 歩」, the field, the 7 days (the 6th over the 目標)
  ok(/^歩数 6,400 \/ 8,000 歩/.test(s.card) && (await p.inputValue("#dt4StepIn")) === "6400", "2. 「6,400 / 8,000 歩」 and the field as before", s.card);
  ok(s.cells.length === 7 && J(s.cells[6]) === J(["6,400", false]) && J(s.cells[4]) === J(["9,200", true]) && J(s.cells[1]) === J(["4,100", false]) && s.cells.filter((c) => c[0] === "—").length === 4,
    "2. the 7 days as before (the 6th over the 目標 marked)", s.cells);

  // 3. a number out of range: 「歩数は 0〜100,000 の範囲で入力してください」 as before, nothing kept
  await p.fill("#dt4StepIn", "200000"); await p.$eval("#dt4StepIn", (e) => e.dispatchEvent(new Event("change"))); await p.waitForTimeout(400);
  s = await look(p);
  ok(s.note.text === "歩数は 0〜100,000 の範囲で入力してください" && s.note.shown && !s.said && !s.walk, "3. out of range: 「歩数は 0〜100,000 の範囲で入力してください」 as before", s.note);
  ok((await ls(p, "bodyDays")).find((x) => x.id === DAY)?.steps === 6400, "3. still 6,400");
  await p.fill("#dt4StepIn", "6400"); await p.press("#dt4StepIn", "Tab"); await p.waitForTimeout(600);

  // 4. the 6th picked on the wheels (9,200, over the 目標): none of it, no room left
  await goDay(p, D6, "#sec-diet");
  s = await look(p);
  ok(/^歩数 9,200 \/ 8,000 歩/.test(s.card) && none(s) && snug(s), "4. the 6th (over the 目標): none of it, no room left", { card: s.card, said: s.said, note: s.note, gap2: s.gap2, after: s.after, tail: s.tail });

  // 5. 320 wide (back on today): none of it, nothing out sideways
  await goDay(p, DAY, "#sec-diet");
  await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(400);
  s = await look(p);
  ok(/^歩数 6,400 \/ 8,000 歩/.test(s.card) && none(s) && snug(s) && s.side <= 0, "5. 320 wide: none of it, nothing out sideways", { side: s.side, said: s.said, tail: s.tail });
  await p.setViewportSize({ width: 393, height: 852 }); await p.waitForTimeout(300);

  // 6. the 歩数, 身長 and 体重 kept as they were
  const kept = { days: (await ls(p, "bodyDays")).map((x) => [x.id, x.steps]), body: (await ls(p, "settings")).find((x) => x.id === "body"), weights: await ls(p, "weights") };
  ok(J(kept.days.sort()) === J(DAYS.map((x) => [x.id, x.steps]).sort()) && kept.body?.height === 160 && J(kept.weights) === J(WT), "6. the 歩数, 身長 and 体重 kept as they were", kept);

  // 7. no 身長: no 「身長を入れると、歩いた距離とカロリーの目安が出ます。」 either (the km's line gone), none of it
  await open(p, { bodyDays: DAYS, weights: WT, settings: [] });
  s = await look(p);
  ok(/^歩数 6,400 \/ 8,000 歩/.test(s.card) && none(s) && snug(s), "7. no 身長: no 「身長を入れると、歩いた距離とカロリーの目安が出ます。」, none of it, no room left", { card: s.card, said: s.said, walk: s.walk, tail: s.tail });

  // 8. no errors; the real notification server never asked
  ok(!p.errs.length && !p.real.length, "8. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
