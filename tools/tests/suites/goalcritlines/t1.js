// 目標 (the user's call, 2026-12-04: 「目標ページの達成基準について、改行できるように修正して欲しい」): 達成基準 on as many
// lines as wanted. In the ＋ sheet (新しい目標) and under the chart (目標の内容), 改行 makes a new line in it, the field
// growing with it: nothing added, the typing not moved on. Lines pasted in stay. The goal added has them, and the goal
// changed has them once the field is left. (Its block in the list had them too, until the user's call of 2026-12-28,
// tools/REMOVED.md.) The goal's name as before: one line, 改行 on to the next empty field. (A goal read from a file,
// 「ファイルから目標を読み込む」, was taken out at the user's call, 2026-12-04, tools/REMOVED.md.)
// 320 wide, no sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-04";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GOALS = [{ id: "g1", title: "英検2級に合格する", criterion: "合格する", deadline: "2027-02-28", depth: 2, done: false, createdAt: T("2026-11-01", 9), mandala: Array(8).fill(null) }];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const focused = (p) => p.evaluate(() => document.activeElement?.id || "");
const field = (p, id) => p.evaluate((id) => { const t = document.getElementById(id); return { v: t.value, h: Math.round(t.getBoundingClientRect().height), shown: t.getClientRects().length > 0, hint: t.getAttribute("enterkeyhint") }; }, id);
// lines put in as a paste does: the field's value, then its input
const paste = (p, id, v) => p.evaluate(([id, v]) => { const t = document.getElementById(id); t.focus(); t.value = v; t.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertFromPaste" })); }, [id, v]);
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
// (達成基準 in a goal's block in the list, a line each as written: taken out at the user's call, 2026-12-28, tools/REMOVED.md)
const block = (p, name) => p.evaluate((name) => [...document.querySelectorAll("#goalList .goal-open")].find((x) => x.querySelector(".title")?.textContent.includes(name))?.textContent ?? null, name);
const side = (p) => p.evaluate(() => { const d = document.getElementById("daySheet"); return Math.max(document.documentElement.scrollWidth - innerWidth, d.open ? d.scrollWidth - d.clientWidth : 0); });
async function device(b, o = {}) {
  const p = await phone(b, at("18:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { goals: GOALS }, "goal"); await wait(p, 600);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 新しい目標 (＋): 改行 in 達成基準 makes a new line, the field growing; nothing added, the typing still there
  await p.click("#goalAdd"); await wait(p, 800);
  await p.fill("#goalTitle", "TOEIC 800点");
  await p.click("#goalCriterion"); await p.keyboard.type("毎日30分");
  const one = await field(p, "goalCriterion");
  await p.keyboard.press("Enter"); await p.keyboard.type("模試で750点"); await wait(p, 200);
  let f = await field(p, "goalCriterion");
  ok(f.v === "毎日30分\n模試で750点" && (await focused(p)) === "goalCriterion", "1. ＋: 改行 makes a new line, the typing still in 達成基準", { f, at: await focused(p) });
  ok(f.h >= one.h + 15, "1. ＋: the field grown to two lines", { one: one.h, two: f.h });
  ok((await ls(p, "goals")).length === 1 && (await p.evaluate(() => !document.getElementById("goalSave").hidden)), "1. ＋: nothing added, the sheet still the new goal's");

  // 2. lines pasted in stay, a line each
  await paste(p, "goalCriterion", "毎日30分\n模試で750点\n公式問題集を3周");
  f = await field(p, "goalCriterion");
  ok(f.v === "毎日30分\n模試で750点\n公式問題集を3周" && f.h >= one.h + 30, "2. ＋: three lines pasted in, kept, the field grown with them", f);
  const lab = await p.evaluate(() => { const l = document.querySelector('label[for="goalCriterion"]').getBoundingClientRect(), t = document.getElementById("goalCriterion").getBoundingClientRect(); return Math.round(l.top - t.top); });
  ok(lab >= 0 && lab <= 14, "2. ＋: its name 達成基準 level with its first line", lab);

  // 3. added: the goal with its three lines
  await p.fill("#goalDeadline", "2027-03-31"); await wait(p, 200);
  await p.click("#goalSave"); await wait(p, 1200);
  let gs = await ls(p, "goals"), ng = gs.find((g) => g.title === "TOEIC 800点");
  ok(gs.length === 2 && ng?.criterion === "毎日30分\n模試で750点\n公式問題集を3周", "3. added: 達成基準 with its three lines", ng);

  // 4. 目標の内容 under the new goal's chart: the three lines; 改行 makes a fourth (the key no 完了); saved as it is left
  f = await field(p, "mCriterion");
  ok(f.shown && f.v === "毎日30分\n模試で750点\n公式問題集を3周" && f.h >= one.h + 30 && f.hint === null, "4. under the chart: its three lines, the field as tall, the key a 改行", f);
  await p.focus("#mCriterion"); await p.evaluate(() => { const t = document.getElementById("mCriterion"); t.setSelectionRange(t.value.length, t.value.length); });
  await p.keyboard.press("Enter"); await p.keyboard.type("過去問を5年分"); await wait(p, 200);
  f = await field(p, "mCriterion");
  ok(f.v === "毎日30分\n模試で750点\n公式問題集を3周\n過去問を5年分" && (await focused(p)) === "mCriterion", "4. under the chart: 改行 makes a new line, the typing still there", { f, at: await focused(p) });
  await p.keyboard.press("Tab"); await wait(p, 600);
  ng = (await ls(p, "goals")).find((g) => g.title === "TOEIC 800点");
  ok(ng?.criterion === "毎日30分\n模試で750点\n公式問題集を3周\n過去問を5年分", "4. left: saved with its four lines", ng?.criterion);

  // 5. the list: the block with its name alone, its 達成基準 not on it (the user's call, 2026-12-28)
  await closeSheet(p); await wait(p, 400);
  let bl = await block(p, "TOEIC 800点");
  ok(bl && !/達成基準|毎日30分|模試/.test(bl), "5. the block: 達成基準 not on it", bl);

  // 6. the goal's name as before: one line; 改行 moves on to the next empty field, lines pasted in run into one
  await p.click("#goalAdd"); await wait(p, 800);
  await p.click("#goalTitle"); await p.keyboard.type("読書"); await p.keyboard.press("Enter"); await wait(p, 200);
  ok((await p.inputValue("#goalTitle")) === "読書" && (await focused(p)) === "goalCriterion", "6. the name: 改行 on to 達成基準", { v: await p.inputValue("#goalTitle"), at: await focused(p) });
  await paste(p, "goalTitle", "読書\n月に4冊");
  ok((await p.inputValue("#goalTitle")) === "読書 月に4冊" && (await p.getAttribute("#mTitle", "enterkeyhint")) === "done", "6. the name: lines pasted in run into one; under the chart its key 完了 as before");
  await paste(p, "goalTitle", "");

  // 7. (a goal read from a file, 「ファイルから目標を読み込む」: taken out at the user's call, 2026-12-04, tools/REMOVED.md)
  await closeSheet(p);
  gs = await ls(p, "goals");
  ok(J(gs.find((g) => g.id === "g1")) === J(GOALS[0]), "7. the goal from before as it was");
  ok(!p.errs.length && !p.real.length, "7. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 8. 320 wide: three lines in 達成基準, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await q.click("#goalAdd"); await wait(q, 800);
  await q.click("#goalCriterion"); await q.keyboard.type("毎日30分"); await q.keyboard.press("Enter"); await q.keyboard.type("模試で750点"); await q.keyboard.press("Enter"); await q.keyboard.type("公式問題集を3周"); await wait(q, 200);
  f = await field(q, "goalCriterion");
  ok(f.v === "毎日30分\n模試で750点\n公式問題集を3周" && (await side(q)) <= 0, "8. 320 wide: three lines typed, no sideways scroll", { f, side: await side(q) });
  await q.fill("#goalTitle", "TOEIC 800点"); await q.fill("#goalDeadline", "2027-03-31"); await wait(q, 200);
  await q.click("#goalSave"); await wait(q, 1200); await closeSheet(q); await wait(q, 400);
  bl = await block(q, "TOEIC 800点");
  ok(bl && !/達成基準|毎日30分/.test(bl) && (await side(q)) <= 0, "8. 320 wide: the block without 達成基準, no sideways scroll", bl);
  ok(!q.errs.length && !q.real.length, "8. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
