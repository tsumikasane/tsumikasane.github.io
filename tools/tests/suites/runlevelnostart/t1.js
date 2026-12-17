// 運動's ランレベル (the user's call, 2026-12-04: 「運動ページのランレベルのスタート、5km、10kmを削除して」): its milestones
// ハーフマラソン to 地球一周, the ten; none of スタート, 5km and 10km (nor their medals, nor ここから走りはじめ). Under the half,
// none reached yet: on 運動's card no name, the half's medal faded, a bar in its colour and あと ○ km でハーフマラソン
// （21.0975 km）; on its page no large medal, the bar, what is left and the distance so far, every milestone faded, none
// いまのレベル nor reached. A run past 5 km or 10 km says nothing; one past the half says 走った距離がハーフマラソン
// （21.0975 km）に届きました, the card and the page on it (the day it was reached). The runs as they were. 320 wide, no
// sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const NAMES = ["ハーフマラソン", "フルマラソン", "ウルトラマラソン", "箱根駅伝", "東海道五十三次", "四国八十八か所", "おくのほそ道", "日本列島", "万里の長城", "地球一周"];
const GONE = ["スタート", "ここから走りはじめ", "5km", "10km"];
const day = (i) => new Date(Date.UTC(2026, 11, 3) - i * 864e5).toISOString().slice(0, 10);
const runs = (n, km) => Array.from({ length: n }, (_, i) => ({ id: "w" + i, date: day(i), type: "ランニング", km, minutes: 40, createdAt: Date.parse(`${day(i)}T07:00:00+09:00`) + i }));
// (ランニング's 距離 and 時間 on wheels: put in as a turn of them does)
const runIn = (p, km, min) => p.evaluate(([km, min]) => { for (const [id, v] of [["woDist", km], ["woMin", min]]) { const x = document.getElementById(id); x.value = v; for (const t of ["input", "change"]) x.dispatchEvent(new Event(t, { bubbles: true })); } }, [String(km), String(min)]);
async function open(b, workouts, o = {}) {
  const p = await phone(b, new Date("2026-12-04T18:00:00+09:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { workouts }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await p.waitForTimeout(900);
  return p;
}
// 運動's card: its name, what is said under the bar, its medal (faded, lit), the bar's width and colour
const card = (p) => p.evaluate(() => {
  const c = document.getElementById("runLevelCard"), f = c.querySelector(".rl-fill"), bd = c.querySelector(".rl-badge");
  return { name: c.querySelector(".rl-card-title strong")?.textContent ?? null, sub: c.querySelector(".rl-card-sub")?.textContent.replace(/ /g, " "), medal: bd?.dataset.medal,
    ahead: !!bd?.classList.contains("ahead"), lit: !!bd?.classList.contains("lit"), width: f?.style.width, color: f && getComputedStyle(f).backgroundColor, text: c.innerText };
});
// its page: the large medal (if any), the next one at the bar's end, what is said, the distance so far, the milestones
const page = (p) => p.evaluate(() => {
  const hero = document.getElementById("runLevelHero"), rows = [...document.querySelectorAll("#runLevelList li")];
  return { shown: !document.getElementById("sec-runlevel").hidden, stage: hero.querySelector('[role="img"]')?.getAttribute("aria-label") ?? null, next: hero.querySelector(".rl-next .rl-badge")?.dataset.medal,
    said: hero.querySelector(".rl-said")?.textContent.replace(/ /g, " "), total: hero.querySelector(".rl-total")?.textContent, width: hero.querySelector(".rl-fill")?.style.width,
    names: rows.map((r) => r.querySelector(".rl-name")?.firstChild?.textContent), keys: rows.map((r) => r.querySelector(".rl-badge")?.dataset.medal),
    now: rows.map((r) => r.getAttribute("aria-current") === "true" || !!r.querySelector(".rl-now")), ahead: rows.map((r) => r.classList.contains("ahead")),
    whens: rows.map((r) => r.querySelector(".rl-when")?.textContent ?? null), lit: rows.map((r) => !!r.querySelector(".rl-badge.lit")), text: document.getElementById("sec-runlevel").innerText };
});
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const back = async (p) => { await p.click("#backBtn"); await p.waitForTimeout(800); };
async function addRun(p, km, min) {
  await p.evaluate(() => { const s = document.getElementById("status"); if (s) s.textContent = ""; });
  await p.selectOption("#woType", "ランニング"); await p.waitForTimeout(200);
  await runIn(p, km, min);
  await p.locator("#workoutForm button[type=submit]").click(); await p.waitForTimeout(600);
  return p.evaluate(() => document.getElementById("status")?.textContent || "");
}
(async () => {
  const b = await chromium.launch();

  // 1. no run yet: none reached; the card without a name, the half's medal faded, its bar empty, 21.10 km to it
  let p = await open(b, []);
  let c = await card(p);
  ok(c.name === null && c.medal === "half" && c.ahead && !c.lit && c.width === "0%" && c.color === "rgb(242, 144, 63)" && c.sub === "あと 21.10 km でハーフマラソン（21.0975 km）",
    "1. 0 km: no name, the half's medal faded, あと 21.10 km でハーフマラソン（21.0975 km）", c);
  ok(!GONE.some((w) => c.text.includes(w)), "1. the card: no スタート・5km・10km", c.text);
  // its page: no large medal; the bar, what is left, the distance so far; the ten, all faded, none reached
  await p.click("#runLevelCard"); await p.waitForTimeout(800);
  let pg = await page(p);
  ok(pg.shown && pg.stage === null && pg.next === "half" && pg.said === undefined && pg.total === undefined && pg.width === "0%",
    "1. the page: no large medal; the bar to the half (what is left and the distance so far: taken out, 2026-12-17)", pg);
  ok(J(pg.names) === J(NAMES) && !pg.keys.some((k) => ["start", "5k", "10k"].includes(k)), "1. the page: the ten, ハーフマラソン to 地球一周", pg.names);
  ok(pg.ahead.every(Boolean) && !pg.now.some(Boolean) && pg.whens.every((w) => w === null) && !pg.lit.some(Boolean), "1. the page: all faded, none いまのレベル nor reached", pg);
  ok(!GONE.some((w) => pg.text.includes(w)), "1. the page: no スタート・5km・10km・ここから走りはじめ", pg.text);
  ok((await side(p)) <= 0, "1. no sideways scroll", await side(p));
  await back(p);
  ok(await p.isVisible("#runLevelCard"), "1. back on 運動");

  // 2. runs past 5 km and 10 km: nothing said; past the half: said, the card and the page on it
  let said = await addRun(p, 6, 36);
  ok(!said.includes("に届きました") && !said.includes("5km"), "2. a run to 6 km: nothing said of 5km", said);
  said = await addRun(p, 5, 30);
  ok(!said.includes("に届きました") && !said.includes("10km"), "2. a run to 11 km: nothing said of 10km", said);
  c = await card(p);
  ok(c.name === null && c.medal === "half" && c.ahead && c.width === "52.1%" && c.sub === "あと 10.10 km でハーフマラソン（21.0975 km）", "2. 11 km: none reached, あと 10.10 km, the bar 52.1%", c);
  said = await addRun(p, 6, 36);
  ok(!said.includes("に届きました"), "2. a run to 17 km: nothing said", said);
  said = await addRun(p, 5, 30);
  ok(said.includes("走った距離がハーフマラソン（21.0975 km）に届きました"), "2. a run to 22 km: 走った距離がハーフマラソン（21.0975 km）に届きました", said);
  c = await card(p);
  ok(c.name === "ハーフマラソン" && c.medal === "half" && !c.ahead && c.lit && c.color === "rgb(242, 144, 63)" && c.sub.includes("でフルマラソン（42.195 km）"), "2. the card: ハーフマラソン, its medal lit, on to フルマラソン", c);
  await p.click("#runLevelCard"); await p.waitForTimeout(800);
  pg = await page(p);
  ok(pg.stage === "いまのランレベルはハーフマラソン（21.0975 km）" && pg.next === "full" && pg.total === undefined, "2. the page: ハーフマラソン large, フルマラソン next", pg);
  ok(J(pg.now) === J([true, ...Array(9).fill(false)]) && pg.whens[0] === "12月4日（金）に到達" && pg.whens.slice(1).every((w) => w === null) && J(pg.ahead) === J([false, ...Array(9).fill(true)]) && pg.lit[0],
    "2. the page: ハーフマラソン いまのレベル, reached 12月4日（金）, the nine ahead faded", pg);
  const ws = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "workouts") || "[]"), P);
  ok(ws.length === 4 && J(ws.map((w) => [w.type, w.km, w.date]).sort()) === J([["ランニング", 5, "2026-12-04"], ["ランニング", 5, "2026-12-04"], ["ランニング", 6, "2026-12-04"], ["ランニング", 6, "2026-12-04"]]), "2. the runs as put in", ws);
  ok(!p.errs.length && !p.real.length, "2. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.close();

  // 3. runs from before (12 km): as they were; none reached, あと 9.10 km
  const before = runs(2, 6);
  p = await open(b, before);
  c = await card(p);
  ok(c.name === null && c.ahead && c.width === "56.9%" && c.sub === "あと 9.10 km でハーフマラソン（21.0975 km）", "3. 12 km from before: none reached, あと 9.10 km, the bar 56.9%", c);
  ok(J(await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "workouts") || "[]"), P)) === J(before), "3. the runs from before as they were");
  ok(!p.errs.length && !p.real.length, "3. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.close();

  // 4. 320 wide: the card and the page, none reached, no sideways scroll
  p = await open(b, before, { viewport: { width: 320, height: 700 } });
  const s1 = await side(p);
  await p.click("#runLevelCard"); await p.waitForTimeout(800);
  pg = await page(p);
  ok(s1 <= 0 && (await side(p)) <= 0 && pg.stage === null && J(pg.names) === J(NAMES), "4. 320 wide: no sideways scroll, the ten", { s1, s2: await side(p) });
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
