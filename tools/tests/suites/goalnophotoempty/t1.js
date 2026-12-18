// 目標 (the user's call, 2026-12-17: 「74、75をやって」, the pending proposals 74 and 75, tools/REMOVED.md): the words taken
// out — under 写真を付ける with no photo, 「目標の写真は、この端末の中だけに置きます。」; with no goal at all, the list's
// 「まだ目標がありません。」「右上の＋から追加できます。」 and their card. Kept: 写真を付ける and the photo shown, ＋ adding a
// goal, and the list's words when there are goals but none to show (「達成した目標はまだありません。」). Nothing out sideways
// at 320 wide; no errors; the real notification server never asked. The goal is made up
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-17", T0 = Date.parse(`${DAY}T08:00:00+09:00`);
const N8 = (a) => [...a, ...Array(8 - a.length).fill(null)];
const GOAL = () => ({ id: "g1", title: "例の目標", criterion: "例の目標", deadline: "2027-03-31", depth: 2, done: false, createdAt: T0,
  mandala: N8([{ t: "例の要素", c: N8([{ t: "例のマス" }]) }]) });
const GONE = ["まだ目標がありません", "右上の＋から追加できます", "目標の写真は、この端末の中だけに置きます"];
const page = (p) => p.evaluate(() => document.body.innerText);
const gone = (s) => GONE.every((w) => !s.includes(w));
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const listState = (p) => p.evaluate(() => { const l = document.getElementById("goalList"); return { empties: l.querySelectorAll(".card.empty").length, kids: l.children.length, text: l.innerText.trim() }; });
const photo = (p) => p.evaluate(() => { const b = document.getElementById("mPhoto"); return { text: b.innerText.replace(/\s+/g, " ").trim(), ps: b.querySelectorAll("p").length, file: !!b.querySelector("input[type=file]"), imgs: b.querySelectorAll("img").length }; });
const sheetShut = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { if (await p.isVisible("#sheetDone")) await p.click("#sheetDone"); else await p.keyboard.press("Escape"); await wait(p, 700); } };
const img = async (p) => Buffer.from(await p.evaluate(() => { const c = document.createElement("canvas"); c.width = 64; c.height = 36; const g = c.getContext("2d"); g.fillStyle = "#2a8"; g.fillRect(0, 0, 64, 36); return c.toDataURL("image/jpeg").split(",")[1]; }), "base64");
async function device(b, data, width = 393) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width, height: 852 } });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "goal"); await wait(p, 1000);
  return p;
}
(async () => {
  const b = await chromium.launch();
  // 1. no goal at all: the list empty, no card, none of the words; ＋ still there
  let p = await device(b, { goals: [] });
  let s = await listState(p);
  ok(s.empties === 0 && s.kids === 0 && gone(await page(p)), "1. no goal: no card, none of the words", s);
  ok(await p.isVisible("#goalAdd"), "1. ＋ (目標を追加) kept");

  // 2. ＋ still adds a goal; the list shows it
  await p.click("#goalAdd"); await wait(p, 700);
  await p.fill("#goalTitle", "例の目標"); await p.fill("#goalCriterion", "例の目標"); await p.fill("#goalDeadline", "2027-03-31"); await p.dispatchEvent("#goalDeadline", "change");
  await p.click("#goalSave"); await wait(p, 1000);
  await sheetShut(p);
  const gs = await ls(p, "goals");
  s = await listState(p);
  ok(gs.length === 1 && gs[0].title === "例の目標" && s.text.includes("例の目標") && s.empties === 0, "2. ＋ adds a goal; in the list", { n: gs.length, s });

  // 3. its sheet: 写真を付ける alone, no words under it
  await p.locator(".goal-open", { hasText: "例の目標" }).first().click(); await wait(p, 1000);
  let ph = await photo(p);
  ok(ph.file && ph.text === "写真を付ける" && ph.ps === 0 && gone(await page(p)), "3. 写真: 写真を付ける alone, no words under it", ph);

  // 4. a photo put on still shows (kept)
  await p.setInputFiles("#mPhoto input[type=file]", { name: "a.jpg", mimeType: "image/jpeg", buffer: await img(p) }); await wait(p, 1000);
  ph = await photo(p);
  ok(ph.imgs === 1 && ph.text.includes("写真を変える"), "4. a photo put on: shown, 写真を変える", ph);
  await sheetShut(p);
  ok(!p.errs.length && !p.real.length, "1–4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. a goal under way, 達成 chosen: its empty words and their card taken out too (the user's call, 2026-12-18:
  // 「36、37、38をお願い」, tools/REMOVED.md); the list just stays empty
  p = await device(b, { goals: [GOAL()] });
  await p.click('#goalFilters button[data-filter="done"]'); await wait(p, 500);
  s = await listState(p);
  ok(s.empties === 0 && s.kids === 0 && !s.text.includes("達成した目標はまだありません"), "5. 達成 with none done: no card, no 「達成した目標はまだありません。」 (2026-12-18)", s);
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 6. 320 wide: no goal — nothing out sideways, no words; a goal's sheet the same
  const q = await device(b, { goals: [] }, 320);
  s = await listState(q);
  ok(s.empties === 0 && gone(await page(q)) && (await side(q)) <= 0, "6. 320 wide, no goal: no card or words, nothing out sideways", { s, side: await side(q) });
  await q.context().close();
  const r = await device(b, { goals: [GOAL()] }, 320);
  await r.locator(".goal-open", { hasText: "例の目標" }).first().click(); await wait(r, 1000);
  ph = await photo(r);
  ok(ph.file && ph.ps === 0 && gone(await page(r)) && (await side(r)) <= 0, "6. 320 wide, the goal's sheet: 写真を付ける alone, nothing out sideways", { ph, side: await side(r) });
  ok(!r.errs.length && !r.real.length, "6. no page errors, the real notification server never asked", { errs: r.errs, real: r.real });
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
