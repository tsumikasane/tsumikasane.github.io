// ToDo (the user's call, 2026-12-17: 保留中の修正案の58・59・60): taken out, each with what it did —
// ⑤⑧ ページに出すもの's スワイプの案内 switch (it turned nothing on or off since its line went, 2026-12-09);
// ⑤⑨ サブタスク's 並べ替える in the ToDo's own sheet (the button by the head, the ↑↓ on each row while on, Alt+↑↓ in a name);
// ⑥⓪ きょうのしめくくり's × (「きょうは出さない」 till tomorrow).
// Kept: the other switches (one off and on again, saved with the kept "hint"); a step row's check, day and ×, the steps saved
// in the order they were; the evening card with 残りをあしたに回す and 1件ずつ見直す; the saved values as they were (td9Show's
// off "hint", the day × was last pressed). 320 wide and dark: no sideways scroll. No page errors, no real push
// (2026-12-19: きょうのしめくくり itself taken out, its card, its 1件ずつ見直す and its switch here, at the user's call
// 「140は今日の締めくくりのみ削除して」, tools/REMOVED.md: ① sees five switches, ③④ no card at 20:30; the day saved kept)
process.env.URL0 = process.env.URL0 || "http://localhost:8765/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-17";
const T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const STEPS = ["例のサブタスク1", "例のサブタスク2", "例のサブタスク3"];
const TODOS = [
  { id: "a", text: "例のレポート", done: false, due: DAY, createdAt: T("2026-12-01"), steps: STEPS.map((text, i) => ({ id: "s" + i, text, done: false })) },
  { id: "b", text: "例のToDo1", done: false, due: DAY, createdAt: T("2026-12-02") },
  { id: "c", text: "例のToDo2", done: true, due: DAY, doneAt: T(DAY, "15:00"), createdAt: T("2026-12-03") },
  { id: "d", text: "例のToDo3", done: false, createdAt: T("2026-12-04") },
];
const SET = [{ id: "td9Show", off: ["hint"], updatedAt: T("2026-12-10") }];
const DATA = { todos: TODOS, settings: SET, td7Close: { day: DAY } };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "null"), { P, k });
const shut = async (p) => { for (let i = 0; i < 3; i++) { if (!(await p.evaluate(() => !!document.querySelector("dialog[open]")))) break; await p.keyboard.press("Escape"); await p.waitForTimeout(400); } };
async function open(b, hm, opts = {}) {
  const p = await phone(b, new Date(`${DAY}T${hm}:00+09:00`), { deviceScaleFactor: 1, ...opts });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "todo"); await p.waitForTimeout(900);
  return p;
}
const steps = (p) => p.evaluate(() => {
  const box = document.getElementById("reSteps");
  if (!box) return null;
  const shown = (x) => !!x && !x.hidden && getComputedStyle(x).display !== "none" && x.getClientRects().length > 0;
  const rows = [...box.querySelectorAll("ul > li")], n = (q) => rows.filter((li) => [...li.querySelectorAll(q)].some(shown)).length;
  return { names: rows.map((li) => li.querySelector(".td-step-name")?.value), head: box.querySelector(".td10-steps-head")?.innerText.replace(/\s+/g, "") || null,
    sort: box.querySelectorAll(".td10-steps-sort").length, moves: box.querySelectorAll(".td10-step-move, .td10-step-up, .td10-step-down").length,
    sorting: box.classList.contains("td10-sorting"), checks: n(".td-step-check"), days: n(".td9-step-cal, .td-step-due"), dels: n(".td-step-del"),
    words: box.innerText.replace(/\s+/g, ""), btns: [...box.querySelectorAll("button")].filter(shown).map((x) => x.innerText.trim() || x.getAttribute("aria-label")) };
});
const card = (p) => p.evaluate(() => {
  const c = document.getElementById("td7CloseCard");
  const shown = !!c && !c.hidden && c.getClientRects().length > 0;
  return { shown, text: shown ? c.innerText.replace(/\s+/g, " ") : "", x: c ? c.querySelectorAll('button[aria-label="きょうは出さない"], .td5-x').length : -1,
    btns: c ? [...c.querySelectorAll("button")].map((x) => x.innerText.trim() || x.getAttribute("aria-label")) : [],
    wide: document.documentElement.scrollWidth - window.innerWidth };
});
(async () => {
  const b = await chromium.launch();
  const errs = [], real = [];

  // ① 58: the gear's ページに出すもの, no スワイプの案内
  let p = await open(b, "10:00");
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  const g = await p.evaluate(() => {
    const list = document.getElementById("td9ShowList"), box = list?.closest("dialog") || document.body;
    return { rows: [...(list?.querySelectorAll("li") || [])].map((li) => [li.querySelector("label")?.textContent.trim(), !!li.querySelector("input")?.checked]),
      hint: !!document.getElementById("td9Show_hint"), words: box.innerText.includes("スワイプの案内"), head: list?.previousElementSibling?.textContent || "" };
  });
  ok(g.head === "ページに出すもの" && g.rows.map((r) => r[0]).join() === "きょうやる,今週やる,繰り返しの提案,リストの期限,いつかやるの見直し" && g.rows.every((r) => r[1]), "① ページに出すもの: the five other switches, all on (きょうのしめくくり's gone with it, 2026-12-19)", g);
  ok(!g.hint && !g.words, "① no スワイプの案内 switch, nor its words in the sheet", g);
  await p.locator("#td9Show_some").click({ force: true }); await p.waitForTimeout(400);
  let off = (await ls(p, "settings")).find((x) => x.id === "td9Show")?.off || [];
  const hid = await p.evaluate(() => document.getElementById("sec-todo").classList.contains("h9-some"));
  ok(hid && off.includes("some") && off.includes("hint"), "① いつかやるの見直し off: kept off, the saved \"hint\" kept with it", { off, hid });
  await p.locator("#td9Show_some").click({ force: true }); await p.waitForTimeout(400);
  off = (await ls(p, "settings")).find((x) => x.id === "td9Show")?.off || [];
  ok(off.join() === "hint" && !(await p.evaluate(() => document.getElementById("sec-todo").classList.contains("h9-some"))), "① on again: back; \"hint\" still saved", off);
  await shut(p);

  // ② 59: the ToDo's own sheet, three steps: no 並べ替える, no ↑↓, Alt+↑↓ moving nothing
  await p.click('#todoList [data-edit="a"]'); await p.waitForTimeout(900);
  let s = await steps(p);
  ok(!!s && s.names.join() === STEPS.join() && s.head === "サブタスク" && s.sort === 0 && s.moves === 0 && !s.sorting, "② サブタスク: its head alone, no 並べ替える, no ↑↓", s);
  ok(!!s && !s.words.includes("並べ替え") && !s.btns.some((x) => /並べ替え|上へ|下へ/.test(x || "")), "② no 並べ替える, 並べ替えを終える, 上へ・下へ anywhere in the steps", s && s.btns);
  ok(!!s && s.checks === 3 && s.days === 3 && s.dels === 3 && s.btns.includes("サブタスクを追加"), "② each row's check, day and × kept; サブタスクを追加 kept", s);
  await p.locator("#reSteps .td-step-name").nth(0).focus(); await p.keyboard.press("Alt+ArrowDown"); await p.waitForTimeout(250);
  await p.locator("#reSteps .td-step-name").nth(2).focus(); await p.keyboard.press("Alt+ArrowUp"); await p.waitForTimeout(250);
  s = await steps(p);
  ok(s.names.join() === STEPS.join(), "② Alt+↓ and Alt+↑ in a name: the steps stay as they were", s.names);
  await p.click("#recSave"); await p.waitForTimeout(700);
  const a = (await ls(p, "todos")).find((x) => x.id === "a");
  ok((a?.steps || []).map((x) => x.text).join() === STEPS.join() && a.steps.every((x) => !x.done), "② saved: the steps in the order they were", a?.steps);
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  // ③ 60, and since 2026-12-19 the card itself: no きょうのしめくくり at 20:30; the day × was last pressed kept, unread
  p = await open(b, "20:30");
  let c = await card(p);
  ok(!c.shown && !(await p.$("#td7CloseCard")) && !(await p.evaluate(() => [...document.querySelectorAll("#sec-todo button")].some((x) => /残りをあしたに回す|1件ずつ見直す|きょうは出さない/.test(x.textContent)))), "③ no きょうのしめくくり card nor its buttons (2026-12-19)", c);
  ok(JSON.stringify(await ls(p, "td7Close")) === JSON.stringify({ day: DAY }), "③ the day × was last pressed, kept as it was saved", await ls(p, "td7Close"));
  const st = await p.evaluate(() => document.body.innerText);
  ok(!st.includes("「きょうのしめくくり」は、きょうは出しません") && !(await p.$(".td7-close-row")), "③ nothing said of it, no 1件ずつ見直す rows");
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  // ④ 320 wide, dark: the card with no ×, no sideways scroll; the ToDo's sheet the same
  p = await open(b, "20:30", { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  c = await card(p);
  ok(!c.shown && c.wide <= 0, "④ 320 dark: no card (2026-12-19), no sideways scroll", c);
  await p.click('#todoList [data-edit="a"]'); await p.waitForTimeout(900);
  s = await steps(p);
  // (the steps' own box measured: the sheet's 経過メモ part is wider than 320 already, before this change)
  const wide = await p.evaluate(() => { const d = document.querySelector("dialog[open]"), box = document.getElementById("reSteps"), r = d.getBoundingClientRect().right;
    return { doc: document.documentElement.scrollWidth - window.innerWidth, steps: box.scrollWidth - box.clientWidth, past: [...box.querySelectorAll("li > *, .td10-steps-head")].filter((x) => x.getClientRects().length && x.getBoundingClientRect().right > r + 1).length }; });
  ok(s && s.sort === 0 && s.moves === 0 && s.dels === 3 && wide.doc <= 0 && wide.steps <= 0 && wide.past === 0, "④ 320 dark: the steps with no 並べ替える, none past the sheet's edge", { s, wide });
  await shut(p);
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  ok(!errs.length, "no page errors", errs);
  ok(!real.length, "no real push server", real);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
