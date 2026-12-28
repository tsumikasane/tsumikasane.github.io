// 運動 (the user's call, 2026-12-29: 「ヒップリフトを「脚」に数えるように直して」): 部位ごとのセット数, the 7 days' and the 8 weeks',
// count すきま運動's ヒップリフト, each way of it (ハーフ, ふつう, 片足), in 脚: before it was in その他 of the one and in none of
// the other. In a menu that has it in another 部位, that one. The other moves as they were: クランチ, not in the menu, その他 of
// the 7 days and 体幹 of the 8 weeks. One put in from the card is counted at once. No errors; the real notification server
// never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const w = (id, date, exercise, sets) => ({ id, date, type: "筋トレ", exercise, reps: 15, sets, createdAt: T(date, 7) });
// this week ヒップリフト 2, ハーフ 1, 片足 3, クランチ 1; the week before ヒップリフト 4
const WORKOUTS = [w("a", "2026-12-01", "ヒップリフト", 2), w("b", "2026-12-02", "ハーフヒップリフト", 1), w("c", "2026-12-03", "片足ヒップリフト", 3), w("d", "2026-12-04", "クランチ", 1), w("e", "2026-11-25", "ヒップリフト", 4)];
const menu = (moves) => ({ id: "woMenu", updatedAt: T("2026-12-01", 7), days: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ theme: "", km: 0, run: "", moves: d === 1 ? moves : [] })), notes: [] });
const open = async (b, moves) => {
  const p = await phone(b, at("10:00", "2026-12-05"), { deviceScaleFactor: 1 });
  p.setDefaultTimeout(8000); p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [menu(moves)], workouts: WORKOUTS }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await p.waitForTimeout(900);
  return p;
};
// the 7 days': 部位 → its words; the 8 weeks': 部位 → [last week's, this week's]
const seven = (p) => p.$$eval("#woPartsList .wo-part", (l) => Object.fromEntries(l.map((x) => [x.querySelector(".wo-part-name").textContent, x.querySelector(".num").textContent])));
const eight = (p) => p.$$eval("#dt16Parts tbody tr", (l) => Object.fromEntries(l.map((x) => [x.querySelector("th").textContent, [...x.querySelectorAll("td")].slice(-2).map((c) => Number(c.textContent) || 0)])));
(async () => {
  const b = await chromium.launch();
  // 1. a menu without it: 脚 every way of it, 6 of the menu's 3; クランチ as it was
  let p = await open(b, [["脚", "スクワット", 3, "15回"]]);
  let a = await seven(p), c = await eight(p);
  ok(a["脚"] === "6 / 3 セット" && a["その他"] === "1 セット" && a["体幹"] === "0 セット", "1. the 7 days: ヒップリフト, ハーフ and 片足 in 脚, クランチ in その他 as before", a);
  ok(c["脚"]?.join() === "4,6" && c["体幹"]?.join() === "0,1", "1. the 8 weeks: in 脚, last week's too, クランチ in 体幹 as before", c);
  // 2. one put in from すきま運動: 脚 one more in both, at once
  await p.click("#dt13QuickPill7"); await p.waitForTimeout(400);
  await p.click("#dt13Quick .dt13-quick-list > li:nth-child(8) .dt13-quick-pick"); await p.waitForTimeout(700);
  a = await seven(p); c = await eight(p);
  ok(a["脚"] === "7 / 3 セット" && c["脚"]?.join() === "4,7", "2. one put in: 脚 one more, in both", [a, c]);
  ok(!p.errs.length && !p.real.length, "2. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 3. a menu with it in 体幹: 体幹, every way of it
  p = await open(b, [["脚", "スクワット", 3, "15回"], ["体幹", "ヒップリフト", 2, "15回"]]);
  a = await seven(p); c = await eight(p);
  ok(a["体幹"] === "6 / 2 セット" && a["脚"] === "0 / 3 セット" && c["体幹"]?.join() === "4,7" && c["脚"]?.join() === "0,0", "3. in 体幹 in the menu: counted there", [a, c]);
  ok(!p.errs.length && !p.real.length, "3. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
