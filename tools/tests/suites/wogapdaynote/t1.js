// 運動's すきま運動 (the user's call, 2026-12-08: きょうのすきま運動の「きょうのすきま運動：○ ○回」の文言を削除して,
// tools/REMOVED.md; its numbers as ○ here): with すきま運動 put in that day, the line under the moves, 「きょうのすきま運動：○ ○回
// ・…」 (「この日のすきま運動：…」 for a day before), said nowhere on the page: today, after a move put in, a day before picked on
// the wheels, 320 wide. No room left: the card ends at the moves. Kept: its head, 「すきま運動 きょう」 (the day for a day
// before), the 8 moves, each its capsule of 回数 and 記録 (「○○ ○回を記録しました」 when one is put in: taken out, 2026-12-17); the records as they
// were. No sideways scroll at 320 wide; no errors, the real notification server never asked. (The values here are made up)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
// a count picked on a move's wheel: its capsule pressed (unless its wheel is open), the wheel turned by the keys from its first
// row (Home, then 5 rows at a time, then one) (as in wogapcount)
const pickQuick = async (p, name, n) => {
  const pill = `#dt13Quick .dt13-quick-pill[aria-label^="${name}の回数、"]`;
  if ((await p.getAttribute(pill, "aria-expanded")) !== "true") await p.click(pill);
  await p.focus(`#${await p.getAttribute(pill, "aria-controls")} .wheel-col`); await p.keyboard.press("Home");
  for (let k = 0; k < Math.floor((n - 1) / 5); k++) await p.keyboard.press("PageDown");
  for (let k = 0; k < (n - 1) % 5; k++) await p.keyboard.press("ArrowDown");
};
const DAY = "2026-12-08", NOW = new Date(`${DAY}T20:00:00+09:00`), D5 = "2026-12-05";
const T = (d, h = 19) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const MOVES = ["スクワット", "腕立て伏せ", "クランチ", "ランジ", "バックエクステンション", "レッグレイズ", "カーフレイズ", "ヒップリフト"];
// すきま運動 put in (× 1 セット): スクワット 15 回 and 腕立て伏せ 8 回 today, クランチ 12 回 the 5th
const OLD = [
  { id: "q1", date: DAY, type: "筋トレ", exercise: "スクワット", reps: 15, sets: 1, createdAt: T(DAY, 7) },
  { id: "q2", date: DAY, type: "筋トレ", exercise: "腕立て伏せ", reps: 8, sets: 1, createdAt: T(DAY, 8) },
  { id: "q3", date: D5, type: "筋トレ", exercise: "クランチ", reps: 12, sets: 1, createdAt: T(D5) },
];
// the line's words, in either form, anywhere on the page
const GONE = /すきま運動：/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// the card (shown, its words, its head and day), a line under the moves, what is shown after the moves, whether they are the
// last thing in it, how far the card goes on past them, the words anywhere on the page, the moves (name, capsule, its words to
// a screen reader, 記録), how far the page sticks out
const look = (p) => p.evaluate((src) => {
  const box = document.getElementById("dt13Quick");
  if (!box) return null;
  const cs = (e) => getComputedStyle(e), r = (e) => e.getBoundingClientRect(), t = (e) => e.innerText.replace(/\s+/g, " ").trim();
  const kids = [...box.children].filter((e) => cs(e).display !== "none"), last = kids[kids.length - 1], list = box.querySelector(".dt13-quick-list");
  const after = []; for (let n = list.nextElementSibling; n; n = n.nextElementSibling) if (cs(n).display !== "none") after.push(t(n) || n.className);
  return { shown: !box.hidden && cs(box).display !== "none" && box.offsetHeight > 0, card: t(box), head: t(box.querySelector(".card-head")),
    line: box.querySelector(":scope > p")?.textContent ?? null, after, lastIsList: last === list,
    tail: Math.round((r(box).bottom - parseFloat(cs(box).paddingBottom) - parseFloat(cs(box).borderBottomWidth) - r(last).bottom - parseFloat(cs(last).marginBottom)) * 10) / 10,
    said: document.body.innerText.replace(/\s+/g, " ").match(new RegExp(src))?.[0] ?? null,
    moves: [...list.querySelectorAll(":scope > li")].map((li) => [[...(li.querySelector(".dt13-quick-name")?.childNodes || [])].filter((n) => !n.classList?.contains("dt13-quick-way")).map((n) => n.textContent).join(""), li.querySelector(".dt13-quick-pill")?.getAttribute("aria-label")?.replace(/、.*$/, ""),
      li.querySelector(".dt13-quick-pick")?.textContent, li.querySelector(".dt13-quick-pick")?.getAttribute("aria-label")]),
    side: document.documentElement.scrollWidth - innerWidth };
}, GONE.source);
const none = (s) => !!s && s.shown && s.line === null && !s.said && !GONE.test(s.card);
const snug = (s) => !!s && s.lastIsList && !s.after.length && Math.abs(s.tail) < 0.6;
const MOVE_ROWS = MOVES.map((n) => [n, `${n}の回数`, "記録", `${n}を記録する`]);
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, NOW, { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { workouts: OLD, settings: [] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await p.waitForTimeout(1200);
  await p.evaluate(() => document.getElementById("dt13Quick")?.scrollIntoView({ block: "start" })); await p.waitForTimeout(300);

  // 1. today (スクワット and 腕立て伏せ put in): no 「きょうのすきま運動：○ ○回・…」; the card ends at the moves
  let s = await look(p);
  ok(none(s), "1. today: no 「きょうのすきま運動：○ ○回・…」", s && { line: s.line, said: s.said });
  ok(snug(s), "1. no room left: the card ends at the moves", s && { lastIsList: s.lastIsList, after: s.after, tail: s.tail });
  // 2. kept: the head 「すきま運動 きょう」, the 8 moves, each its capsule of 回数 and 記録
  ok(s?.head === "すきま運動 きょう" && J(s.moves) === J(MOVE_ROWS), "2. the head 「すきま運動 きょう」 and the 8 moves (each its 回数 and 記録) as before", s && { head: s.head, moves: s.moves });

  // 3. ランジ 6 picked, 記録: the day's 筋トレ, 6 × 1 セット, said; none of it, no room left
  await pickQuick(p, "ランジ", 6); await p.click('#dt13Quick button[aria-label="ランジを記録する"]'); await p.waitForTimeout(600);
  const ws = await ls(p, "workouts"), w = ws.find((x) => !OLD.some((o) => o.id === x.id));
  ok(ws.length === 4 && w && w.date === DAY && w.type === "筋トレ" && w.exercise === "ランジ" && w.reps === 6 && w.sets === 1, "3. ランジ 6 picked: the day's 筋トレ, ランジ 6 回 × 1 セット", ws);
  ok(!/を記録しました/.test((await p.textContent("#status")) || ""), "3. no 「ランジ 6回を記録しました」 (taken out at the user's call, 2026-12-17)", await p.textContent("#status"));
  s = await look(p);
  ok(none(s) && snug(s), "3. put in: still no 「きょうのすきま運動：…」, no room left", s && { line: s.line, said: s.said, after: s.after, tail: s.tail });

  // 4. the 5th, picked on the wheels (クランチ put in): its day in the head, no 「この日のすきま運動：…」, no room left
  await goDay(p, D5, "#sec-diet");
  s = await look(p);
  ok(/^すきま運動 12\/5/.test(s?.head) && none(s) && snug(s), "4. the 5th (picked on the wheels): no 「この日のすきま運動：…」, no room left", s && { head: s.head, line: s.line, said: s.said, after: s.after, tail: s.tail });

  // 5. back on today, 320 wide: none of it, no room left, nothing out sideways
  await goDay(p, DAY, "#sec-diet");
  await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(400);
  s = await look(p);
  ok(s?.head === "すきま運動 きょう" && none(s) && snug(s) && s.side <= 0, "5. 320 wide (back on today): none of it, no room left, nothing out sideways", s && { head: s.head, side: s.side, line: s.line, said: s.said, tail: s.tail });

  // 6. the records kept as they were (and the one put in); no errors, the real notification server never asked
  const kept = await ls(p, "workouts");
  ok(J(OLD.map((o) => kept.find((x) => x.id === o.id))) === J(OLD) && kept.length === 4, "6. the records kept as they were", kept);
  ok(!p.errs.length && !p.real.length, "6. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
