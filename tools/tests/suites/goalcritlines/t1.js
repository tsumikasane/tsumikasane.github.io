// 目標 (the user's call, 2026-12-04: 「目標ページの達成基準について、改行できるように修正して欲しい」): 達成基準 on as many
// lines as wanted. In the ＋ sheet (新しい目標) and under the chart (目標の内容), 改行 makes a new line in it, the field
// growing with it: nothing added, the typing not moved on. Lines pasted in stay. The goal added has them, and the goal
// changed has them once the field is left. Its block in the list shows them a line each (two lines at most, as before). A
// goal read from a file (ファイルで送る) keeps them too. The goal's name as before: one line, 改行 on to the next empty field.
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
// 達成基準 in a goal's block: how it is set (white-space), how many lines it takes, and where the first letter of each line
// written sits (from the span's own top left)
const block = (p, name, chars) => p.evaluate(([name, chars]) => {
  const b = [...document.querySelectorAll(".goal-open")].find((x) => x.querySelector(".title")?.textContent.includes(name));
  const s = b && [...b.querySelectorAll(".goal-meta span")].find((x) => x.textContent.startsWith("達成基準："));
  if (!s) return null;
  const tn = s.firstChild, text = tn.textContent, sr = s.getBoundingClientRect(), cs = getComputedStyle(s), lh = parseFloat(cs.lineHeight);
  const pos = (ch) => { const i = text.indexOf(ch); if (i < 0) return null; const r = document.createRange(); r.setStart(tn, i); r.setEnd(tn, i + 1); const q = r.getClientRects()[0]; return q ? { x: Math.round(q.left - sr.left), y: Math.round(q.top - sr.top) } : null; };
  return { ws: cs.whiteSpace, lines: Math.round(sr.height / lh), at: chars.map(pos), text };
}, [name, chars]);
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

  // 5. the list: the block's 達成基準 a line each as written, two at most (as before); one of a line, one line
  await closeSheet(p); await wait(p, 400);
  let bl = await block(p, "TOEIC 800点", ["毎", "模", "公"]);
  ok(bl && bl.ws === "pre-line" && bl.lines === 2 && bl.at[1]?.x <= 1 && bl.at[1].y > bl.at[0].y && bl.at[2]?.y > bl.at[1].y, "5. the block: 毎日30分 on the first line, 模試で750点 at the start of the next, no more than two lines", bl);
  const g1 = await block(p, "英検2級に合格する", ["合"]);
  ok(g1 && g1.lines === 1 && g1.text === "達成基準：合格する", "5. one of a line: a line, as before", g1);

  // 6. the goal's name as before: one line; 改行 moves on to the next empty field, lines pasted in run into one
  await p.click("#goalAdd"); await wait(p, 800);
  await p.click("#goalTitle"); await p.keyboard.type("読書"); await p.keyboard.press("Enter"); await wait(p, 200);
  ok((await p.inputValue("#goalTitle")) === "読書" && (await focused(p)) === "goalCriterion", "6. the name: 改行 on to 達成基準", { v: await p.inputValue("#goalTitle"), at: await focused(p) });
  await paste(p, "goalTitle", "読書\n月に4冊");
  ok((await p.inputValue("#goalTitle")) === "読書 月に4冊" && (await p.getAttribute("#mTitle", "enterkeyhint")) === "done", "6. the name: lines pasted in run into one; under the chart its key 完了 as before");
  await paste(p, "goalTitle", "");

  // 7. a goal read from a file (ファイルで送る): its 達成基準's lines kept (CR LF made LF)
  const file = { app: "tsumikasane", kind: "goal", v: 1, at: T(today, 9), goal: { title: "毎朝走る", criterion: "週に3回\r\n1回5km", deadline: "2027-06-30", depth: 2, mandala: [] } };
  await p.setInputFiles("#goalFileIn", { name: "tsumikasane-goal-2026-12-04.json", mimeType: "application/json", buffer: Buffer.from(J(file)) }); await wait(p, 500);
  await p.evaluate(() => document.getElementById("goalFromFileGo").click()); await wait(p, 1200);
  gs = await ls(p, "goals");
  const fg = gs.find((g) => g.title === "毎朝走る");
  ok(fg?.criterion === "週に3回\n1回5km" && (await field(p, "mCriterion")).v === "週に3回\n1回5km", "7. from a file: 達成基準 on its two lines", fg);
  await closeSheet(p);
  ok(J(gs.find((g) => g.id === "g1")) === J(GOALS[0]), "7. the goal from before as it was");
  ok(!p.errs.length && !p.real.length, "7. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 8. 320 wide: three lines in 達成基準, no sideways scroll; the block's lines as written
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await q.click("#goalAdd"); await wait(q, 800);
  await q.click("#goalCriterion"); await q.keyboard.type("毎日30分"); await q.keyboard.press("Enter"); await q.keyboard.type("模試で750点"); await q.keyboard.press("Enter"); await q.keyboard.type("公式問題集を3周"); await wait(q, 200);
  f = await field(q, "goalCriterion");
  ok(f.v === "毎日30分\n模試で750点\n公式問題集を3周" && (await side(q)) <= 0, "8. 320 wide: three lines typed, no sideways scroll", { f, side: await side(q) });
  await q.fill("#goalTitle", "TOEIC 800点"); await q.fill("#goalDeadline", "2027-03-31"); await wait(q, 200);
  await q.click("#goalSave"); await wait(q, 1200); await closeSheet(q); await wait(q, 400);
  bl = await block(q, "TOEIC 800点", ["毎", "模"]);
  ok(bl && bl.lines === 2 && bl.at[1]?.x <= 1 && bl.at[1].y > bl.at[0].y && (await side(q)) <= 0, "8. 320 wide: the block's lines as written, no sideways scroll", bl);
  ok(!q.errs.length && !q.real.length, "8. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
