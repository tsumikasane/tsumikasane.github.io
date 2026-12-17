// 運動's page (the user's call, 2026-12-17, 保留中の修正案の123, tools/REMOVED.md): 「歩数の目標の見直し」 (the 4 weeks to
// yesterday: 平均 ○ 歩・目標（○ 歩）に届いた日 ○%, and the goal one up or down asked, with its 「○ 歩にする」) taken out, card and
// all. Here the goal 8,000 歩 and 28 days of 歩数: well over it (it asked up), or well under (it asked down): no card, nor its
// words, on 運動, either way. The day's 歩数 put in by hand (12,345): in, still no card. Kept: the 歩数 card (its ○ / 8,000 歩),
// the goal as it was (8,000), the days' 歩数 as they were. After a reload the same. 393 light and 320 dark: no sideways scroll;
// no errors; the real notification server never asked. (All here made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-17";
const T = (d, hm = "22:00") => Date.parse(`${d}T${hm}:00+09:00`);
const addDays = (d, k) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + k); return x.toISOString().slice(0, 10); };
const days = (steps) => Array.from({ length: 28 }, (_, i) => { const d = addDays(DAY, -28 + i), wd = new Date(d + "T12:00:00Z").getUTCDay(); return { id: d, date: d, steps: steps[wd], createdAt: T(d) }; });
const HIGH = days([8600, 9200, 9800, 8400, 10100, 9500, 11000]), LOW = days([3000, 3600, 4200, 3900, 4100, 3500, 4400]);
const GOAL = { id: "stepGoal", steps: 8000, updatedAt: T("2026-11-01", "09:00") };
const GONE = /歩数の目標の見直し|この4週|目標に届いた日|上げてみませんか|下げて|届かない日が多め|よく届いています|\d+ 歩にする/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const errs = [], real = [];
async function device(b, bd, o = {}) {
  const p = await phone(b, at("21:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [GOAL], bodyDays: bd }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1500);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
// 運動's page: its words, the card (by id or class), the 歩数 card's head, how far it sticks out
const look = (p) => p.evaluate(() => {
  const part = document.getElementById("part-workout"), steps = document.getElementById("dt4Steps");
  return { shown: !!part && !part.hidden, text: part ? part.innerText.replace(/\s+/g, " ") : "", card: !!document.querySelector("#dt14Steps, .dt14-steps, .dt14-steps-say"),
    steps: steps && !steps.hidden ? steps.querySelector(".row-between")?.textContent.replace(/\s+/g, " ").trim() : null, side: document.documentElement.scrollWidth - innerWidth };
});
const gone = (s) => s.shown && !s.card && !GONE.test(s.text) && s.text.length > 0 && s.side <= 0;

async function check(p, tag, v) {
  const s = await look(p);
  ok(gone(s), `${tag}: no 歩数の目標の見直し on 運動, nor its words`, { card: s.card, m: (s.text.match(GONE) || [])[0], side: s.side });
  ok(s.steps === `歩数${v} / 8,000 歩`, `${tag}: the 歩数 card kept (${v} / 8,000 歩)`, s.steps);
  const g = (await ls(p, "settings")).find((x) => x.id === "stepGoal");
  ok(J(g) === J(GOAL), `${tag}: the goal as it was (8,000 歩)`, g);
}

async function run(b, tag, bd, o) {
  const p = await device(b, bd, o);
  await check(p, tag, "0");

  // the day's 歩数 put in by hand (12,345): in; still no card
  await p.fill("#dt4StepIn", "12345"); await p.dispatchEvent("#dt4StepIn", "change"); await p.evaluate(() => document.activeElement?.blur()); await wait(p, 600);
  const all = await ls(p, "bodyDays"), today = all.find((x) => (x.date || x.id) === DAY);
  ok(today?.steps === 12345 && J(all.filter((x) => (x.date || x.id) !== DAY)) === J(bd), `${tag}: the day's 歩数 put in (12,345), the days before as they were`, today);
  await check(p, `${tag} (put in)`, "12,345");

  // after a reload: the same
  await p.reload(); await wait(p, 1500);
  await check(p, `${tag} (reload)`, "12,345");
  await done(p);
}

(async () => {
  const b = await chromium.launch();
  await run(b, "393, well over the goal", HIGH);
  await run(b, "393, well under the goal", LOW);
  await run(b, "320 dark, well over the goal", HIGH, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
