// つみあげる (the user's call, 2026-12-22: 「つみあげるページのダイエットタイルと今日の運動タイルを合体させたい。」, 「Aで」, 案A):
// one tile, ダイエット: からだ and 食事 side by side, 運動 the whole row under them, its name and how many of the day's menu
// are done (0 / 4; 休み with no menu), and the menu's rows, each pressed opening 運動を記録 filled from it, checked once
// done; the rest of 運動 opens 運動's page. No きょうの運動 in まだ, 完了, the gear's list, 記録をしっかり or ぜんぶ. A saved
// order, hidden list, fold list or 完了 with its key (move) passed over, ダイエット's place and showing as they were. Back on
// the row after its sheet from a keyboard. Light, dark and 320 wide: nothing sticking out, no sideways scroll. Made-up
// 種目 and numbers. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { toTile, allTiles } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify, wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-21", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`); // (a 月曜: getDay() 1)
const TILE = '#homeTiles > .tile[data-tile="diet"]', LONG = "例のとても長い名前の種目（左右それぞれ）";
const REST = { theme: "", km: 0, run: "", moves: [] };
const MENU = { id: "woMenu", updatedAt: T("2026-12-01"), days: [REST, { theme: "", km: 3, run: "", moves: [["脚", "例の種目A", 2, "15回"], ["胸", "例の種目B", 3, "10回"], ["補助", LONG, 1, "12回"]] }, REST, REST, REST, REST, REST], notes: [] };
const ROWS = [["", "ラン 3 km"], ["脚", "例の種目A"], ["胸", "例の種目B"], ["補助", LONG]];
const DATA = {
  settings: [MENU],
  weights: [{ id: "2026-12-14", date: "2026-12-14", kg: 60.8, createdAt: T("2026-12-14") }, { id: DAY, date: DAY, kg: 60.2, createdAt: T(DAY) }],
  meals: [{ id: "m1", date: DAY, slot: "朝食", text: "例の朝食", kcal: 1180, createdAt: T(DAY) }],
};
const withSet = (...more) => ({ ...DATA, settings: [...DATA.settings, ...more] });
const pages = [];
async function device(b, data = DATA, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "home"); await wait(p, 900);
  pages.push(p);
  return p;
}
const look = (p) => p.evaluate((TILE) => {
  const t = document.querySelector(TILE);
  if (!t) return null;
  const box = (e) => { const r = e.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width) }; };
  const cells = [...t.querySelectorAll(".dt-cols > *")], wo = t.querySelector(".dt-wo"), text = (e) => e.innerText.replace(/\s+/g, " ").trim(), me = box(t);
  return {
    cells: cells.map((c) => ({ ...box(c), text: text(c.querySelector(".dt-wo-head") || c), tag: c.tagName })), nest: t.querySelectorAll("button button").length,
    rows: wo ? [...wo.querySelectorAll(".mv-row")].map((b) => { const n = b.querySelector(".mv-name"); return { part: b.querySelector(".chip")?.textContent ?? "", name: n.textContent, done: !!b.closest("li.done"), h: Math.round(b.getBoundingClientRect().height), cut: n.scrollWidth > n.clientWidth + 1 }; }) : [],
    under: !!wo && [...wo.querySelectorAll(".mv-row")].every((b) => b.getBoundingClientRect().top >= wo.querySelector(".dt-wo-head").getBoundingClientRect().bottom - 1),
    out: [...t.querySelectorAll("*")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > me.r + 1 || r.left < me.l - 1); }).length,
    side: document.documentElement.scrollWidth - innerWidth, me,
  };
}, TILE);
const where = (p) => p.evaluate(() => document.documentElement.dataset.tab);
const back = async (p) => { await p.click('.menu button[data-tab="home"]'); await wait(p, 2500); };
const store = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
(async () => {
  const b = await chromium.launch();

  // 1. the one tile: two side by side, 運動 the whole row under them with 0 / 4 and the four rows
  const p = await device(b);
  let s = await look(p);
  ok(!!s && J(s.cells.map((c) => c.text)) === J(["からだ 60.2kg 1週間前から −0.6 kg", "食事 記録済み 1,180 / 2,500 kcal", "睡眠 未記録", "運動 0/ 4"]), "1. からだ, 食事, 睡眠 (2026-12-28), 運動 0 / 4", s?.cells);
  const [a, m, z, w] = s?.cells || [];
  ok(!!w && a.t === m.t && z.t === m.t && m.l > a.r && z.l > m.r && Math.abs(a.w - m.w) <= 1 && Math.abs(z.w - m.w) <= 1 && w.t > Math.max(a.b, m.b, z.b) && w.l === a.l && w.r === z.r, "1. からだ, 食事 and 睡眠 side by side, the same width; 運動 the whole row under them", s?.cells);
  ok(!!s && J(s.rows.map((r) => [r.part, r.name])) === J(ROWS) && s.under && s.rows.every((r) => !r.done && r.h >= 40 && r.h <= 44), "1. the day's menu under it, a row each, tall enough to press", s?.rows);
  ok(!!s && !s.nest && !s.out && s.side <= 0, "1. no button in a button; nothing sticking out; no sideways scroll", s && { nest: s.nest, out: s.out, side: s.side });

  // 2. no きょうの運動: まだ, 完了, the gear's list, the words
  const all = await allTiles(p);
  await p.click("#homeSettings"); await wait(p, 700);
  const gear = await p.evaluate(() => ({ list: [...document.querySelectorAll("#tileList > li")].map((li) => li.dataset.key), text: document.querySelector("dialog[open], .sheet[open]")?.innerText || document.body.innerText, rec: document.querySelector('#h5Set [data-set="rec"]')?.innerText.replace(/\s+/g, "") }));
  ok(!all.includes("move") && all.includes("diet") && !gear.list.includes("move") && gear.list.includes("diet") && !/きょうの運動/.test(gear.text), "2. no きょうの運動 in まだ, 完了 or the gear's list", { all, list: gear.list });
  ok(gear.rec === "記録をしっかりToDo・日記・勉強・ダイエット・ルーティーン・お金・睡眠", "2. 記録をしっかり: its words without きょうの運動", gear.rec);
  await p.keyboard.press("Escape"); await wait(p, 500);
  ok(!/きょうの運動/.test(await p.evaluate(() => document.getElementById("homeTiles").innerText)), "2. nor its name on the page");

  // 3. a row pressed: 運動を記録 filled; recorded: 1 / 4, its row checked, the others not; the tile still in まだ
  await p.locator('.mv-row[data-mv="m0"]').click(); await wait(p, 600);
  let sh = await p.evaluate(() => ({ title: sheetTitle.textContent, type: reType.value, ex: reExercise.value, reps: reReps.value, sets: reSets.value, focus: document.activeElement?.id, tab: document.documentElement.dataset.tab }));
  ok(J(sh) === J({ title: "運動を記録", type: "筋トレ", ex: "例の種目A", reps: "15", sets: "2", focus: "reWeight", tab: "home" }), "3. a row pressed: 運動を記録, filled from the menu, つみあげる still under it", sh);
  await p.keyboard.type("20"); await p.locator("#recSave").click(); await wait(p, 900);
  const ws = await store(p, "workouts");
  ok(ws.length === 1 && ws[0].exercise === "例の種目A" && ws[0].kg === 20 && ws[0].sets === 2 && ws[0].date === DAY, "3. recorded as before", ws);
  s = await look(p);
  ok(s?.cells[3].text === "運動 1/ 4" && J(s.rows.map((r) => r.done)) === J([false, true, false, false]), "3. 1 / 4, its row alone checked", s);
  await wait(p, 2500);
  ok((await toTile(p, "diet")) === "todo", "3. some of the menu left: ダイエット still in まだ");

  // 4. 運動's name, and beside a row: 運動's page; からだ: からだ's; from a keyboard, back on the row its sheet was opened from
  await p.locator(`${TILE} .dt-wo-head .dt-lbl`).click(); await wait(p, 700);
  const kept = await p.evaluate((P) => localStorage.getItem(P + "dietPart"), P);
  ok((await where(p)) === "diet" && kept === "workout", "4. 運動 pressed: ダイエット's page at 運動", { tab: await where(p), kept });
  await back(p); await toTile(p, "diet");
  await p.locator(`${TILE} .dt-col`).first().click(); await wait(p, 700);
  ok((await where(p)) === "diet" && (await p.evaluate((P) => localStorage.getItem(P + "dietPart"), P)) === "weight", "4. からだ pressed: at からだ");
  await back(p); await toTile(p, "diet");
  await p.locator('.mv-row[data-mv="m1"]').focus(); await p.keyboard.press("Enter"); await wait(p, 600);
  const opened = await p.evaluate(() => reExercise.value);
  await p.keyboard.press("Escape"); await wait(p, 700);
  const foc = await p.evaluate(() => document.activeElement?.dataset?.mv || document.activeElement?.id || document.activeElement?.tagName);
  ok(opened === "例の種目B" && foc === "m1", "4. from a keyboard: the row's sheet, and back on the row", { opened, foc });

  // 5. all of it done, with 体重, 食事 and 睡眠: 4 / 4, in 完了 with its ✓
  await p.evaluate(({ P, DAY, LONG }) => { const l = JSON.parse(localStorage.getItem(P + "workouts") || "[]"), at = Date.now(); l.push({ id: "r1", date: DAY, type: "ランニング", km: 3, minutes: 18, createdAt: at }, { id: "r2", date: DAY, type: "筋トレ", exercise: "例の種目B", sets: 3, reps: 10, kg: 20, createdAt: at }, { id: "r3", date: DAY, type: "筋トレ", exercise: LONG, sets: 1, reps: 12, kg: 5, createdAt: at }); localStorage.setItem(P + "workouts", JSON.stringify(l)); localStorage.setItem(P + "bodyDays", JSON.stringify([{ id: DAY, date: DAY, bed: "23:30", wake: "07:00", createdAt: at }])); }, { P, DAY, LONG });
  await p.reload(); await wait(p, 1000);
  const part = await toTile(p, "diet"); s = await look(p);
  ok(part === "done" && s?.cells[3].text === "運動 4/ 4" && s.rows.every((r) => r.done) && (await p.$(`${TILE}.h2-done`)), "5. the four done: 4 / 4, every row checked, in 完了 with its ✓", { part, s });

  // 6. a day with no menu: 休み, no rows, no gap under it
  const q = await device(b, { ...DATA, settings: [{ ...MENU, days: Array.from({ length: 7 }, () => REST) }], meals: [] });
  s = await look(q);
  ok(s?.cells[3].text === "運動 休み" && !s.rows.length && !(await q.$(`${TILE} .mv-tile`)) && s.cells[3].b - s.cells[3].t < 48, "6. no menu: 休み, nothing under it", s?.cells);
  ok(s?.cells[1].text === "食事 未記録", "6. 食事 as before", s?.cells);

  // 7. a saved order with move before ダイエット, move hidden and folded, opened today: ダイエット where it was, showing, in まだ
  const r = await device(b, withSet({ id: "home", order: ["move", "todo", "journal", "study", "routine", "okane", "diet", "h4sleep"], hidden: ["move"], fold: ["move"], size: { move: "half" }, updatedAt: T(DAY) }, { id: "homeDone", day: DAY, keys: ["move"], updatedAt: T(DAY) }));
  const rp = await toTile(r, "diet"), list = await allTiles(r);
  ok(rp === "todo" && list.indexOf("diet") > list.indexOf("okane") && !list.includes("move") && !(await r.$(`${TILE}.h5-fold`)), "7. a saved move passed over: ダイエット after お金 as saved, showing, not folded, in まだ", { rp, list });

  // 8. 記録をしっかり and ぜんぶ pressed: ダイエット there, no きょうの運動 kept in what is hidden
  await r.click("#homeSettings"); await wait(r, 700);
  await r.click('#h5Set [data-set="simple"]'); await wait(r, 400);
  const hs = (await store(r, "settings")).find((x) => x.id === "home").hidden;
  await r.click('#h5Set [data-set="rec"]'); await wait(r, 400);
  await r.keyboard.press("Escape"); await wait(r, 600);
  const rec = await allTiles(r);
  ok(hs.includes("diet") && !hs.includes("move") && rec.includes("diet") && !rec.includes("move"), "8. シンプル hides ダイエット, 記録をしっかり shows it; no move", { hs, rec });

  // 9. dark; 320 wide; large text: nothing sticking out, no sideways scroll, a long name cut with … on its one line
  for (const [n, o] of [["dark", { colorScheme: "dark" }], ["320", { viewport: { width: 320, height: 700 } }], ["768", { viewport: { width: 768, height: 1024 } }]]) {
    const d = await device(b, DATA, o); s = await look(d);
    ok(!!s && s.cells.length === 4 && s.cells[0].t === s.cells[1].t && (n === "320" ? s.cells[2].t > s.cells[1].b : s.cells[2].t === s.cells[1].t) && s.cells[3].t > Math.max(s.cells[1].b, s.cells[2].b) && !s.out && s.side <= 0 && new Set(s.rows.map((x) => x.h)).size === 1 && (n !== "320" || s.rows[3].cut), `9. ${n}: からだ and 食事 side by side, 睡眠 beside them (320: under), 運動 under them, every row one line, nothing sticking out`, s);
  }
  ok(pages.every((x) => !x.errs.length && !x.real.length), "10. no page errors, the real notification server never asked", pages.map((x) => [x.errs, x.real]));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
