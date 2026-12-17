// 運動's 「休養日」 (the user's call, 2026-12-17, 保留中の修正案の107, tools/REMOVED.md): the words under the card, 「色のついた日が
// 運動した日です（この14日）。」, taken out. Here 14 days with rests (a run every other day, none yet today), a day picked on the
// wheels, and 8 days of runs in a row (the 「○ 日続けて運動しています。…」 said): on none of them the words, anywhere on the
// page; the card ends at the line under the 14 days. Kept: its head (○ 日続けて運動), the 14 days and the runs coloured, the
// line under them; the records as they were. 393 light and 320 dark: no sideways scroll; no errors; the real notification
// server never asked. (All here made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-17", D12 = "2026-12-12";
const T = (d, hm = "07:00") => Date.parse(`${d}T${hm}:00+09:00`);
const R = (d) => ({ id: "w" + d.slice(5).replace("-", ""), date: d, type: "ランニング", km: 3, minutes: 20, createdAt: T(d) });
// a run every other day to yesterday (the 8th to the 16th), none yet today
const SOME = ["2026-12-08", "2026-12-10", "2026-12-12", "2026-12-14", "2026-12-16"].map(R);
// a run each day, the 10th to today (8 in a row)
const ROW = ["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", DAY].map(R);
const WORDS = /色のついた日が運動した日|色のついた日が/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const errs = [], real = [];
async function device(b, workouts, o = {}) {
  const p = await phone(b, at("19:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [], workouts }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1500);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
// the card (shown), its head, its days (all, coloured), its lines' words, what it ends at and how far its inside goes on past
// that, the page's words, how far the page sticks out
const look = (p) => p.evaluate(() => {
  const box = document.getElementById("dt12Rest");
  if (!box) return null;
  const cs = (e) => getComputedStyle(e), r = (e) => e.getBoundingClientRect(), last = box.lastElementChild;
  const inner = r(box).bottom - parseFloat(cs(box).borderBottomWidth) - parseFloat(cs(box).paddingBottom);
  return { shown: !box.hidden && cs(box).display !== "none" && box.offsetHeight > 0, head: box.querySelector(".card-head")?.innerText.replace(/\s+/g, " ").trim(),
    days: box.querySelectorAll(".dt12-rest-days i").length, wo: box.querySelectorAll(".dt12-rest-days i.wo").length,
    ps: [...box.querySelectorAll(":scope > p")].map((e) => e.innerText.replace(/\s+/g, " ").trim()), last: last?.className ?? null,
    end: last ? Math.round((inner - r(last).bottom) * 10) / 10 : null, text: document.body.innerText.replace(/\s+/g, " "), side: document.documentElement.scrollWidth - innerWidth };
});
const ends = (s, cls) => !!s && s.ps.length === 1 && s.last === cls && Math.abs(s.end) < 0.6;

async function run(b, tag, o) {
  // 1. rests in the 14 days, today
  let p = await device(b, SOME, o);
  let s = await look(p);
  ok(s?.shown && !WORDS.test(s.text), `${tag}: today: no 「色のついた日が運動した日です（この14日）。」 anywhere`, s && (s.text.match(WORDS) || [])[0]);
  ok(ends(s, "sub") && /^この7日の休み 3 日・前の休みは 2 日前$/.test(s.ps[0]), `${tag}: today: the card ends at the line under the 14 days, as before`, s && { ps: s.ps, last: s.last, end: s.end });
  ok(s?.head === "休養日 1 日続けて運動" && s.days === 14 && s.wo === 5 && s.side <= 0, `${tag}: today: the head and the 14 days (5 of runs) as before; nothing out sideways`, s && { head: s.head, days: s.days, wo: s.wo, side: s.side });
  // 2. the 12th, picked on the wheels: none of it, the card ending at its line
  await goDay(p, D12, "#sec-diet");
  s = await look(p);
  ok(s?.shown && !WORDS.test(s.text) && ends(s, "sub") && /^この7日の休み 4 日・前の休みは、きのう$/.test(s.ps[0]) && s.days === 14,
    `${tag}: the 12th: none of it, the card ending at its line`, s && { ps: s.ps, last: s.last, end: s.end, said: (s.text.match(WORDS) || [])[0] });
  ok(J(await ls(p, "workouts")) === J(SOME), `${tag}: the runs as they were`);
  await done(p);
  // 3. 8 days of runs in a row: none of it; the card ends at 「8 日続けて運動しています。…」
  p = await device(b, ROW, o);
  s = await look(p);
  ok(s?.shown && !WORDS.test(s.text) && ends(s, "sub warn") && /^8 日続けて運動しています。週に1〜2日は休むと/.test(s.ps[0]) && s.head === "休養日 8 日続けて運動" && s.wo === 8,
    `${tag}: 8 in a row: none of it, the card ending at 「8 日続けて運動しています。…」`, s && { head: s.head, ps: s.ps, last: s.last, end: s.end, wo: s.wo, said: (s.text.match(WORDS) || [])[0] });
  await done(p);
}

(async () => {
  const b = await chromium.launch();
  await run(b, "393");
  await run(b, "320 dark", { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
