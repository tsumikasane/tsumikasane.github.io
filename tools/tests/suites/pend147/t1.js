// 食事 (the user's call, 2026-12-19: 「147,148,149,150をお願い」, the pending 修正案 147, tools/REMOVED.md): きょうの食事's bar
// red past the 目安 (it had stayed the meal colour, orange: the card's own colour won over .over). Past it (2,300 / 2,000
// kcal): the bar full and red (the warn colour), still 「目安の 100%」 to a screen reader, the ○ / ○ kcal kept, no words
// added. Up to it (1,200 / 2,000, and 2,000 / 2,000 exactly): the meal colour as before, its width the share. A meal put
// in through the page that takes the day past it: red at once; taken out again, the meal colour again. Dark: the dark red and the dark orange. 320 wide: nothing out sideways. No page errors; the real
// notification server never asked. (The meals and the 目安 are made up)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-19", T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const M = (id, date, slot, kcal, h) => ({ id, date, slot, text: "例のごはん", kcal, createdAt: T(date, h) });
const GOAL = { id: "kcalGoal", target: 2000, updatedAt: 1 };
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, meals, o = {}) {
  const p = await phone(b, new Date(`${DAY}T13:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { meals, settings: [GOAL] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "meal"), P); await p.reload(); await wait(p, 900);
  return p;
}
// the bar: its class, its colour against the warn and the meal colours (each read off an element painted with it), its
// width's share of the track, what it says, the card's words
const look = (p) => p.evaluate(() => {
  const card = document.getElementById("mealGoalCard"), track = card.querySelector(".bar-track"), i = track.querySelector("i");
  const paint = (v) => { const s = document.createElement("span"); s.style.background = `var(${v})`; card.append(s); const c = getComputedStyle(s).backgroundColor; s.remove(); return c; };
  return { cls: i.className, bg: getComputedStyle(i).backgroundColor, warn: paint("--warn"), meal: paint("--c-meal"),
    pct: Math.round((i.getBoundingClientRect().width / track.getBoundingClientRect().width) * 100), aria: track.getAttribute("aria-label"),
    text: card.innerText.replace(/\s+/g, " ").trim(), side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
});
const red = (s) => s.cls === "over" && s.bg === s.warn && s.warn !== s.meal && s.pct === 100 && s.aria === "目安の 100%" && !/超えて|オーバー/.test(s.text) && s.side <= 0;
const orange = (s, pct) => s.cls === "" && s.bg === s.meal && Math.abs(s.pct - pct) <= 1 && s.aria === `目安の ${pct}%` && s.side <= 0;
async function rec(p) {
  if (!(await p.evaluate(() => document.getElementById("mealRec").open))) {
    const s = await p.evaluate(() => document.querySelector('input[name="mealSlot"]:checked')?.value || "朝食");
    await p.click(`#mealSlots button[data-slot="${s}"]`); await wait(p, 300);
  }
}
async function unrec(p) { if (await p.evaluate(() => document.getElementById("mealRec").open)) { await p.click("#mealRecClose"); await wait(p, 300); } }
(async () => {
  const b = await chromium.launch(), all = [];
  // 1. past the 目安: red, full; the kcal kept, no words added
  let p = await device(b, [M("m1", DAY, "朝食", 900, 7), M("m2", DAY, "昼食", 1400, 12)]); all.push(p);
  let s = await look(p);
  ok(red(s) && s.text.includes("2,300 / 2,000 kcal"), "1. 2,300 / 2,000 kcal: the bar full and red (the warn colour), 目安の 100%, no words added", s);
  // 2. up to it: the meal colour, its width the share
  p = await device(b, [M("m1", DAY, "朝食", 400, 7), M("m2", DAY, "昼食", 800, 12)]); all.push(p);
  s = await look(p);
  ok(orange(s, 60) && s.text.includes("1,200 / 2,000 kcal"), "2. 1,200 / 2,000 kcal: the meal colour, 60%", s);
  // 3. a meal put in through the page takes it past: red at once
  await rec(p); await p.fill("#mealText", "例のごはん"); await p.fill("#mealKcal", "900"); await p.click("#mealRecAdd"); await wait(p, 1000); await unrec(p);
  s = await look(p);
  ok(red(s) && s.text.includes("2,100 / 2,000 kcal"), "3. a 900 kcal meal put in: 2,100 / 2,000, red at once", s);
  // 4. that meal taken out again (in the store, as a delete does): the meal colour again
  await p.evaluate((P) => { const k = P + "meals", a = JSON.parse(localStorage.getItem(k) || "[]").filter((m) => m.kcal !== 900); localStorage.setItem(k, JSON.stringify(a)); }, P);
  await p.reload(); await wait(p, 900);
  s = await look(p);
  ok(orange(s, 60), "4. it taken out: 1,200 / 2,000, the meal colour again", s);
  // 5. exactly at the 目安: not past it, the meal colour
  p = await device(b, [M("m1", DAY, "朝食", 800, 7), M("m2", DAY, "夕食", 1200, 19)]); all.push(p);
  s = await look(p);
  ok(orange(s, 100), "5. 2,000 / 2,000 kcal exactly: the meal colour, full", s);
  // 6. dark: the dark red past it, the dark orange up to it
  p = await device(b, [M("m1", DAY, "昼食", 2300, 12)], { colorScheme: "dark" }); all.push(p);
  s = await look(p);
  ok(red(s) && s.warn === "rgb(255, 97, 101)", "6. dark, past it: the dark red", s);
  p = await device(b, [M("m1", DAY, "昼食", 1000, 12)], { colorScheme: "dark" }); all.push(p);
  s = await look(p);
  ok(orange(s, 50) && s.meal === "rgb(255, 146, 48)", "6. dark, up to it: the dark orange, 50%", s);
  // 7. 320 wide, past it: red, nothing out sideways
  p = await device(b, [M("m1", DAY, "昼食", 2300, 12)], { viewport: { width: 320, height: 700 } }); all.push(p);
  s = await look(p);
  ok(red(s), "7. 320 wide: red, nothing out sideways", s);
  for (const x of all) ok(!x.errs.length && !x.real.length, "no page errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + (e.stack || e)); process.exit(1); });
