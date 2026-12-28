// ダイエット: 睡眠 a part of its own, the fourth beside からだ・食事・運動 (the user's call, 2026-12-28: 「からだページにある
// 「睡眠」をダイエットタイルにからだ食事運動に加えて4つ目の分類として独立させて」), on its page and in つみあげる's tile. Out of
// からだ's with its cards and settings; the records as they were. Values made up
const fs = require("fs");
const { chromium } = require("playwright");
const { P, phone, seed, at } = require("./lib");
const { toTile } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify, wait = (p, ms) => p.waitForTimeout(ms), OUT = process.env.SHOTS, DAY = "2026-12-28";
const T = (d, h = 8) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const day = (n) => new Date(Date.parse(DAY + "T12:00:00+09:00") + n * 864e5).toISOString().slice(0, 10);
const REST = { theme: "", km: 0, run: "", moves: [] }, MON = { theme: "", km: 3, run: "", moves: [["脚", "例の種目A", 2, "15回"]] }; // (12/28: a 月曜)
const MENU = { id: "woMenu", updatedAt: T("2026-12-01"), days: [REST, MON, REST, REST, REST, REST, REST], notes: [] };
const BEDS = ["23:40", "00:10", "23:20", "00:30", "23:50", "23:15", "02:30"], WAKES = ["07:00", "07:10", "06:40", "07:30", "06:50", "07:20", "08:10"];
const NIGHTS = Array.from({ length: 40 }, (_, i) => ({ id: day(-i), date: day(-i), bed: BEDS[i % 7], wake: WAKES[i % 7], createdAt: T(day(-i)), updatedAt: T(day(-i)) }));
const WEIGHTS = Array.from({ length: 40 }, (_, i) => ({ id: day(-i), date: day(-i), kg: Math.round((60 + i * 0.05 + (i % 3) * 0.2) * 10) / 10, createdAt: T(day(-i)), updatedAt: T(day(-i)) }));
const MEAL = { id: "m1", date: DAY, slot: "朝食", text: "例のごはん", kcal: 520, createdAt: T(DAY) };
const RUN = { id: "w1", date: DAY, type: "ランニング", km: 3, minutes: 20, createdAt: T(DAY, 7) }, MOVE = { id: "w2", date: DAY, type: "筋トレ", exercise: "例の種目A", sets: 2, reps: 15, kg: 20, createdAt: T(DAY, 7) };
const DATA = { settings: [MENU], weights: WEIGHTS, bodyDays: NIGHTS, meals: [MEAL] };
const ls = (p, k) => p.evaluate(([P, k]) => JSON.parse(localStorage.getItem(P + k) || "[]"), [P, k]);
const side = (p) => p.evaluate(() => { const d = document.querySelector("dialog[open]"); return Math.max(document.documentElement.scrollWidth - innerWidth, d ? d.scrollWidth - d.clientWidth : 0); });
const TILE = '#homeTiles > .tile[data-tile="diet"]', part = (k) => `#dietParts button[data-part="${k}"]`;
const shot = async (p, n) => { if (OUT) { fs.mkdirSync(OUT, { recursive: true }); await p.screenshot({ path: `${OUT}/${n}.png` }); } };
async function open(b, data, hash, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: OUT ? 2 : 1, ...o }); p.real = 0;
  p.setDefaultTimeout(8000);
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real++; r.abort(); });
  await seed(p, data, hash); await wait(p, 600);
  return p;
}
// the part showing, its cards and からだ's in order, the bar's buttons, the gear's name
const page = (p) => p.evaluate(() => {
  const ids = (k) => [...document.querySelectorAll(`#part-${k} > *`)].filter((x) => x.id && x.getClientRects().length).map((x) => x.id);
  return { on: [...document.querySelectorAll(".diet-part")].filter((x) => !x.hidden).map((x) => x.id), sleep: document.getElementById("part-sleep") ? ids("sleep") : null, weight: ids("weight"),
    body: ["bd2Daily", "dt13Debt", "dt15Bed", "dt11Sleep", "dt6Sleep"].filter((i) => document.querySelector(`#part-weight #${i}`)),
    bar: [...document.querySelectorAll("#dietParts button")].map((x) => ({ w: x.innerText.trim(), on: x.getAttribute("aria-pressed") === "true", h: Math.round(x.getBoundingClientRect().height), cut: x.scrollWidth > x.clientWidth, icon: x.querySelector("use")?.getAttribute("href") })),
    gear: document.getElementById("wtSettings").getAttribute("aria-label") };
});
const heads = (p) => p.evaluate(() => [...document.querySelectorAll("#daySheet .group-head")].filter((x) => x.getClientRects().length).map((x) => x.textContent.trim()));
const shut = async (p) => { await p.click("#sheetDone"); await wait(p, 600); };
// つみあげる's tile: its columns as they read and where they are
const tile = (p) => p.evaluate((q) => {
  const t = document.querySelector(q); if (!t) return null;
  const l = [...t.querySelectorAll(".dt-cols > *")].map((c) => { const r = c.getBoundingClientRect(); return { k: (c.querySelector(".dt-lbl")?.innerText || "").trim(), t: (c.querySelector(".dt-wo-head") || c).innerText.replace(/\s+/g, ""), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), cut: c.scrollWidth > c.clientWidth + 1 }; });
  return { l, done: t.classList.contains("h2-done"), w: Math.round(t.querySelector(".dt-cols").getBoundingClientRect().width) };
}, TILE);
(async () => {
  const b = await chromium.launch();
  // 1. the page: four in the bar; 睡眠 pressed: its part alone, its cards in it, none left on からだ's
  let p = await open(b, DATA, "weight");
  let s = await page(p);
  ok(J(s.bar.map((x) => x.w)) === J(["からだ", "食事", "運動", "睡眠"]) && s.bar[3].icon === "#i-moon" && s.bar.every((x) => !x.cut && x.h >= 44), "1. the bar: からだ・食事・運動・睡眠, none cut", s.bar);
  ok(J(s.on) === J(["part-weight"]) && !s.body.length, "1. からだ: 睡眠 and its cards not on it", s);
  const order = ["wtForm", "wtKcalForm", "wtStats", "dt4Since", "dt5Ago", "dt9Badges", "dt10Ch", "wtPlan", "wtReview", "bd2Cal", "wtPhotos"], pos = order.map((i) => s.weight.indexOf(i));
  ok(pos.every((x, i) => x >= 0 && (!i || x > pos[i - 1])), "1. からだ: its other cards in the order they were", s.weight);
  await p.click(part("sleep")); await wait(p, 700);
  s = await page(p);
  ok(J(s.on) === J(["part-sleep"]) && s.bar[3].on && !s.bar[0].on, "1. 睡眠 pressed: its part alone", s);
  ok(J(s.sleep) === J(["bd2Daily", "dt13Debt", "dt15Bed", "dt11Sleep", "dt6Sleep"]), "1. 寝た・起きた, 睡眠負債, 寝る時刻の目標, 睡眠のリズム, 睡眠と次の日の体重, in that order", s.sleep);
  ok(s.gear === "睡眠の設定" && (await side(p)) <= 0, "1. the gear: 睡眠の設定; no sideways scroll", s.gear);
  await shot(p, "sleep");
  // the times put in here kept as before, on the same record
  await p.fill("#bd2Bed", "23:00"); await p.dispatchEvent("#bd2Bed", "change"); await wait(p, 500);
  const rec = (await ls(p, "bodyDays")).find((x) => x.date === DAY);
  ok(rec?.bed === "23:00" && rec.wake === "07:00" && /8\s*時間/.test(await p.innerText("#bd2Daily .bd2-sleep-v")), "1. 寝た 23:00 put in: kept in the day's record, 8時間", rec);
  // 2. its gear: 始める日 and 寝る時刻のお知らせ; からだ's without them
  await p.click("#wtSettings"); await wait(p, 800);
  ok(J(await heads(p)) === J(["始める日", "寝る時刻のお知らせ"]) && (await side(p)) <= 0, "2. 睡眠's 設定: 始める日, 寝る時刻のお知らせ", await heads(p));
  await shot(p, "set");
  await p.click("#bd3BedOn"); await wait(p, 400);
  ok((await ls(p, "settings")).find((x) => x.id === "bd3Bed")?.on === true, "2. the reminder on: kept as before");
  await shut(p);
  await p.click(part("weight")); await wait(p, 500); await p.click("#wtSettings"); await wait(p, 800);
  let h = await heads(p);
  ok(h.includes("からだを始める日") && !h.some((x) => /睡眠|寝る時刻/.test(x)) && h.includes("サイズと体型写真のお知らせ"), "2. からだ's 設定: no 睡眠を始める日 nor 寝る時刻のお知らせ, the rest there", h);
  await shut(p);
  // 寝る時刻の目標's 「目標の時刻を変える」: to 睡眠's 設定, at the field
  await p.click(part("sleep")); await wait(p, 500);
  await p.locator("#dt15Bed .link-btn").click(); await wait(p, 900);
  ok(J(await heads(p)) === J(["始める日", "寝る時刻のお知らせ"]), "2. 寝る時刻の目標's 目標の時刻を変える: 睡眠's 設定", await heads(p));
  await shut(p);
  // 3. kept for the next time; #sleep opens it, #weight からだ's
  await p.reload(); await wait(p, 900);
  ok(J((await page(p)).on) === J(["part-sleep"]), "3. opened again: 睡眠 still", (await page(p)).on);
  await p.click(part("meal")); await wait(p, 400);
  await p.evaluate(() => { location.hash = "sleep"; }); await p.reload(); await wait(p, 900);
  ok(J((await page(p)).on) === J(["part-sleep"]), "3. opened at #sleep (寝る時刻のお知らせ's): 睡眠", (await page(p)).on);
  await p.evaluate(() => { location.hash = "weight"; }); await p.reload(); await wait(p, 900);
  ok(J((await page(p)).on) === J(["part-weight"]), "3. opened at #weight: からだ", (await page(p)).on);
  ok(!p.errs.length && !p.real, "3. no errors; the real server never asked", p.errs);
  await p.context().close();
  // 4. つみあげる's tile: 睡眠 beside からだ and 食事, 運動 under the three with its menu
  p = await open(b, DATA, "home");
  ok((await toTile(p, "diet")) === "todo", "4. ダイエット's tile in まだ");
  await p.evaluate((q) => document.querySelector(q).scrollIntoView({ block: "center" }), TILE); await wait(p, 300);
  let t = await tile(p);
  ok(J(t.l.map((x) => x.k)) === J(["からだ", "食事", "睡眠", "運動"]) && t.l[2].t === "睡眠7時間20分", "4. からだ・食事・睡眠・運動; 睡眠 7時間20分", t.l);
  ok(t.l[0].y === t.l[1].y && t.l[1].y === t.l[2].y && t.l[3].y > t.l[0].y && t.l[3].w === t.w && t.l.every((x) => !x.cut), "4. three side by side, 運動 the whole row under them", t);
  await shot(p, "home");
  await p.locator(`${TILE} .dt-col[data-part="sleep"]`).click(); await wait(p, 800);
  ok(J((await page(p)).on) === J(["part-sleep"]), "4. 睡眠 pressed: its page", (await page(p)).on);
  await p.click('.menu button[data-tab="home"]'); await wait(p, 900);
  await toTile(p, "h4sleep"); await p.click('.tile[data-tile="h4sleep"] .tile-head'); await wait(p, 800);
  ok(J((await page(p)).on) === J(["part-sleep"]), "4. つみあげる's 睡眠 tile: its page too", (await page(p)).on);
  ok(!p.errs.length && !p.real, "4. no errors", p.errs);
  await p.context().close();
  // 5. to 完了 once the four are in, 睡眠 among them; one still to begin not waited for
  const three = { ...DATA, workouts: [RUN, MOVE] }, none = NIGHTS.filter((x) => x.date !== DAY);
  p = await open(b, { ...three, bodyDays: none }, "home");
  ok((await toTile(p, "diet")) === "todo", "5. からだ・食事・運動 in, 睡眠 not: まだ"); t = await tile(p);
  ok(!t.done && t.l[2].t === "睡眠未記録", "5. 睡眠 未記録, no ✓", t);
  await seed(p, { ...three, bodyDays: [...none, { id: DAY, date: DAY, bed: "23:40", createdAt: T(DAY), updatedAt: T(DAY) }] }, "home"); await wait(p, 500);
  ok((await toTile(p, "diet")) === "todo", "5. 寝た alone: まだ");
  await seed(p, three, "home"); await wait(p, 500);
  ok((await toTile(p, "diet")) === "done" && (await tile(p)).done, "5. all four in: 完了, its ✓");
  await seed(p, { ...three, bodyDays: none, settings: [MENU, { id: "recStart:sleep", spans: [{ from: DAY, on: "2027-01-05" }], updatedAt: T(DAY) }] }, "home"); await wait(p, 500);
  ok((await toTile(p, "diet")) === "done" && (await tile(p)).l[2].t === "睡眠1/5から", "5. 睡眠 to begin on 1/5: not waited for, 1/5から", await tile(p));
  ok(!p.errs.length && !p.real, "5. no errors", p.errs);
  await p.context().close();
  // 6. 320 wide, dark: the bar's words whole, 睡眠 a row under からだ and 食事, no sideways scroll
  p = await open(b, DATA, "home", { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  await toTile(p, "diet"); await p.evaluate((q) => document.querySelector(q).scrollIntoView({ block: "center" }), TILE); await wait(p, 300);
  t = await tile(p);
  ok(t.l[0].y === t.l[1].y && t.l[2].y > t.l[0].y && t.l[2].w === t.w && t.l[3].y > t.l[2].y && t.l.every((x) => !x.cut) && (await side(p)) <= 0, "6. 320: からだ・食事, then 睡眠, then 運動, none cut", { t, side: await side(p) });
  await shot(p, "home-320");
  await p.locator(`${TILE} .dt-col[data-part="sleep"]`).click(); await wait(p, 800);
  s = await page(p);
  ok(s.bar.every((x) => !x.cut && x.h >= 44) && (await side(p)) <= 0, "6. 320: the bar's four whole, no sideways scroll", { bar: s.bar, side: await side(p) });
  await shot(p, "sleep-320");
  await p.click("#wtSettings"); await wait(p, 800);
  ok((await side(p)) <= 0, "6. 320: the 設定 too", await side(p));
  ok(!p.errs.length && !p.real, "6. no errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
