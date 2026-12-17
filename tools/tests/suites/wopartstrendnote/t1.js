// 運動's 「部位ごとのセット数の推移」 (the user's call, 2026-12-08, asked twice: 部位ごとのセット数の推移の「どの部位も、この2週間で
// やっています。」の文言を削除して, tools/REMOVED.md): with every 部位 done these 2 weeks, 「どの部位も、この2週間でやっています。」 is
// said nowhere on the page and its line is not there: today, a day picked on the wheels, 320 wide. No room left: the card
// ends at the table, the room under the table as under the line (12px). Kept: the table (each 部位's sets by week); the
// records as they were. With a 部位 not done these 2 weeks, 「○は、この2週間やっていません。」 said under the table till it was
// taken out too (the user's call, 2026-12-17, 保留中の修正案の108, tools/REMOVED.md): nowhere on the page now, no line, the
// card ending at the table the same, 393 and 320 wide. No sideways scroll at 320 wide; no errors, the real notification
// server never asked. (The values here are made up)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const DAY = "2026-12-08", NOW = new Date(`${DAY}T20:00:00+09:00`), D1 = "2026-12-01";
const T = (d, h = 19) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const L = (id, date, exercise, sets) => ({ id, date, type: "筋トレ", exercise, kg: 40, reps: 10, sets, createdAt: T(date) });
// every 部位 done these 2 weeks (胸 today and the 24th, 脚 the 3rd and the 10th of November, 背中 the 2nd); so too on the 1st
const ALL = [L("w1", DAY, "ベンチプレス", 3), L("w2", "2026-12-03", "スクワット", 4), L("w3", "2026-12-02", "ラットプルダウン", 3),
  L("w4", "2026-11-24", "ベンチプレス", 3), L("w5", "2026-11-10", "スクワット", 2)];
// 脚 not done these 2 weeks (the 10th of November alone)
const SOME = [L("w1", DAY, "ベンチプレス", 3), L("w5", "2026-11-10", "スクワット", 2)];
const GONE = /どの部位も、この2週間でやっています|この2週間やっていません/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
async function open(p, data) {
  await seed(p, data, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await p.waitForTimeout(1200);
}
// the card (shown, its words), the words anywhere on the page, the line under the table (its words, when shown), what is shown
// after the table, the room under the last thing (the table, or the line's words) to the card's bottom, how far the card goes
// on past the table (or the line), the table's rows, how far the page sticks out
const look = (p) => p.evaluate((src) => {
  const box = document.getElementById("dt16Parts");
  if (!box) return null;
  const cs = (e) => getComputedStyle(e), r = (e) => e.getBoundingClientRect();
  const wrap = box.querySelector(".dt13-t-wrap"), table = wrap.querySelector("table"), foot = box.querySelector(".dt12-card-foot");
  const shownFoot = !!foot && cs(foot).display !== "none" && foot.offsetHeight > 0;
  const inner = r(box).bottom - parseFloat(cs(box).borderBottomWidth) - parseFloat(cs(box).paddingBottom);
  const after = []; for (let n = wrap.nextElementSibling; n; n = n.nextElementSibling) if (cs(n).display !== "none") after.push(n.className || n.tagName);
  const r1 = (v) => Math.round(v * 10) / 10;
  return { shown: !box.hidden && cs(box).display !== "none" && box.offsetHeight > 0, card: box.innerText.replace(/\s+/g, " ").trim(),
    said: document.body.innerText.replace(/\s+/g, " ").match(new RegExp(src))?.[0] ?? null, foot: shownFoot ? foot.textContent : null, after,
    room: r1(inner - (shownFoot ? r(foot).bottom - parseFloat(cs(foot).paddingBottom) : r(table).bottom)), end: r1(inner - r(shownFoot ? foot : wrap).bottom),
    rows: [...table.querySelectorAll("tbody tr")].map((tr) => [...tr.children].map((c) => c.textContent)), side: document.documentElement.scrollWidth - innerWidth };
}, GONE.source);
const none = (s) => !!s && s.shown && !s.said && s.foot === null;
const snug = (s) => !!s && !s.after.length && Math.abs(s.room - 12) < 0.6 && Math.abs(s.end) < 0.6;
const ROWS = [["脚", "", "", "", "2", "", "", "4", ""], ["胸", "", "", "", "", "", "3", "", "3"], ["背中", "", "", "", "", "", "", "3", ""],
  ["肩", "", "", "", "", "", "", "", ""], ["腕", "", "", "", "", "", "", "", ""], ["体幹", "", "", "", "", "", "", "", ""]];
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, NOW, { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await open(p, { workouts: ALL, settings: [] });

  // 1. today, every 部位 done these 2 weeks: no 「どの部位も、この2週間でやっています。」, no line
  let s = await look(p);
  ok(none(s), "1. today: no 「どの部位も、この2週間でやっています。」, no line under the table", s && { shown: s.shown, said: s.said, foot: s.foot });
  // 2. no room left: the card ends at the table, the room under it as under the line (12px)
  ok(snug(s), "2. no room left: the card ends at the table, 12px under it", s && { after: s.after, room: s.room, end: s.end });
  // 3. kept: the card's head and the table as before
  ok(/^部位ごとのセット数の推移 8週/.test(s?.card) && J(s?.rows) === J(ROWS), "3. the head and the table (each 部位's sets by week) as before", s && { card: s.card, rows: s.rows });

  // 4. the 1st, picked on the wheels (every 部位 done its 2 weeks): none of it, no room left
  await goDay(p, D1, "#sec-diet");
  s = await look(p);
  ok(none(s) && snug(s) && s.rows.length === 6, "4. the 1st: none of it, no room left", s && { said: s.said, foot: s.foot, after: s.after, room: s.room, end: s.end });

  // 5. 320 wide (back on today): none of it, nothing out sideways
  await goDay(p, DAY, "#sec-diet");
  await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(400);
  s = await look(p);
  ok(none(s) && snug(s) && s.side <= 0, "5. 320 wide: none of it, no room left, nothing out sideways", s && { side: s.side, said: s.said, after: s.after, room: s.room, end: s.end });
  await p.setViewportSize({ width: 393, height: 852 }); await p.waitForTimeout(300);

  // 6. the records kept as they were
  ok(J(await ls(p, "workouts")) === J(ALL), "6. the records kept as they were", await ls(p, "workouts"));

  // 7. 脚 not done these 2 weeks: 「脚は、この2週間やっていません。」 taken out too (2026-12-17): nowhere, no line, the card
  // ending at the table, 12px under it; the table as before (脚 the 10th of November's week, 胸 this week)
  await open(p, { workouts: SOME, settings: [] });
  s = await look(p);
  ok(none(s) && snug(s), "7. a 部位 not done: no 「脚は、この2週間やっていません。」, no line, the card ending at the table", s && { said: s.said, foot: s.foot, after: s.after, room: s.room, end: s.end });
  ok(s?.rows.find((r) => r[0] === "脚")?.includes("2") && s.rows.find((r) => r[0] === "胸")?.[8] === "3" && s.rows.length === 6, "7. the table as before", s?.rows);
  await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(400);
  s = await look(p);
  ok(none(s) && snug(s) && s.side <= 0, "7. 320 wide: none of it, the card ending at the table, nothing out sideways", s && { side: s.side, said: s.said, after: s.after, room: s.room, end: s.end });
  ok(J(await ls(p, "workouts")) === J(SOME), "7. the records kept as they were", await ls(p, "workouts"));

  // 8. no errors; the real notification server never asked
  ok(!p.errs.length && !p.real.length, "8. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
