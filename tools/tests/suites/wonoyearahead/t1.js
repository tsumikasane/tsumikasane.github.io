// 運動's 「○年のラン」 card (the user's call, 2026-12-17, 保留中の修正案の114, tools/REMOVED.md): with a 1年の目標, the words
// 「予定より ○ km 先」・「予定より ○ km おくれ」, taken out. Here runs from 1/2 every 3rd day to 12/17: 4 km each (behind the
// 500 km goal's plan) and 6.7 km each (ahead of the 800 km goal's): neither says 予定より, nor 先・おくれ. Kept: the head 「2026年のラン ○ / 500 km」,
// the bar with its mark where the plan is, 「このペースなら年末に ○ km・あと 1か月 ○ km」, the goal reached saying 「目標の 300 km
// に届きました。」, with no goal no words of its own (「…目標を決めると、予定とくらべられます。」: taken out 2026-12-23), the 1年の目標 choice (500 → 目標なし kept in
// settings). 393 light and 320 dark: no sideways scroll; no errors; the real notification server never asked. (All here made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-17";
const T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const add = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const runs = (km) => { const w = []; for (let d = "2026-01-02"; d <= DAY; d = add(d, 3)) w.push({ id: `r${d}`, date: d, type: "ランニング", km, minutes: km * 6, createdAt: T(d, "07:00") }); return w; };
const SLOW = runs(4), FAST = runs(6.7);
const goal = (km) => ({ id: "yearKm", km, updatedAt: T("2026-01-01") });
const total = (w) => Math.round(w.reduce((a, x) => a + x.km, 0) * 10) / 10;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const errs = [], real = [];
async function device(b, data, o = {}) {
  const p = await phone(b, at("19:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [], ...data }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1500);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
// the card: its words, its head, the bar (its fill and the mark's left), the choice, how far the page sticks out
const look = (p) => p.evaluate(() => {
  const box = document.getElementById("dt16Year"), bar = box && box.querySelector(".dt16-y-bar"), b = bar && bar.querySelector("b"), i = bar && bar.querySelector("i"), sel = box && box.querySelector("select");
  return { shown: !!box && !box.hidden && box.offsetHeight > 0, text: box ? box.innerText.replace(/\s+/g, " ").trim() : "",
    head: box ? box.querySelector(".card-head")?.innerText.replace(/\s+/g, " ").trim() : "", sub: box ? [...box.querySelectorAll("p.sub")].map((x) => x.innerText.replace(/\s+/g, " ").trim()) : [],
    bar: !!bar, mark: b ? parseFloat(b.style.left) : null, markH: b ? b.offsetHeight : 0, fill: i ? parseFloat(i.style.width) : null, sel: sel ? sel.value : null,
    side: document.documentElement.scrollWidth - innerWidth };
});
const NO = /予定より|km 先|おくれ/;

async function run(b, tag, o) {
  // 1. behind the plan (4 km every 3rd day): no 予定より … おくれ; the bar, its mark, the pace and あと 1か月 kept
  let p = await device(b, { workouts: SLOW, settings: [goal(500)] }, o);
  let s = await look(p);
  const slow = total(SLOW);
  ok(s.shown && s.head === `2026年のラン ${slow} / 500 km` && !NO.test(s.text), `${tag}: behind (${slow} km): no 予定より ○ km おくれ`, s);
  ok(s.bar && s.mark > s.fill && s.markH > 0, `${tag}: behind: the bar's mark (the plan) ahead of its fill, kept`, { mark: s.mark, fill: s.fill });
  ok(s.sub.length === 1 && /^このペースなら年末に \d+ km・あと 1か月 [\d.]+ km$/.test(s.sub[0]) && s.sel === "500", `${tag}: behind: 「このペースなら年末に ○ km・あと 1か月 ○ km」 and the choice kept`, s.sub);
  ok(s.side <= 0, `${tag}: behind: nothing out sideways`, s.side);
  // the choice still sets the goal: 目標なし → the words of none, settings without yearKm; 500 again
  await p.selectOption("#dt16Year select", "0"); await wait(p, 400);
  s = await look(p);
  ok(!s.bar && s.head === `2026年のラン ${slow} km` && s.sub.length === 0 && !(await ls(p, "settings")).some((x) => x.id === "yearKm"), `${tag}: 目標なし: the km and the choice alone (このペースなら年末に…: taken out, 2026-12-23)`, s);
  await p.selectOption("#dt16Year select", "500"); await wait(p, 400);
  s = await look(p);
  ok(s.bar && !NO.test(s.text) && (await ls(p, "settings")).find((x) => x.id === "yearKm")?.km === 500, `${tag}: 500 again: the bar, no 予定より`, s);
  ok(J(await ls(p, "workouts")) === J(SLOW), `${tag}: the records as they were`);
  await done(p);

  // 2. ahead of the plan (6.7 km every 3rd day): no 予定より ○ km 先
  p = await device(b, { workouts: FAST, settings: [goal(800)] }, o);
  s = await look(p);
  const fast = total(FAST);
  ok(s.shown && s.head === `2026年のラン ${fast} / 800 km` && !NO.test(s.text) && s.bar && s.mark < s.fill, `${tag}: ahead (${fast} km of 800): no 予定より ○ km 先, the mark behind the fill`, s);
  ok(s.sub.length === 1 && /^このペースなら年末に \d+ km・あと 1か月 [\d.]+ km$/.test(s.sub[0]), `${tag}: ahead: the pace and あと 1か月 kept`, s.sub);
  await done(p);

  // 3. the goal reached (300 km): 「目標の 300 km に届きました。」 kept
  p = await device(b, { workouts: FAST, settings: [goal(300)] }, o);
  s = await look(p);
  ok(s.shown && s.sub.length === 1 && s.sub[0] === "目標の 300 km に届きました。" && !NO.test(s.text) && s.fill === 100 && s.side <= 0, `${tag}: reached: 「目標の 300 km に届きました。」`, s);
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
