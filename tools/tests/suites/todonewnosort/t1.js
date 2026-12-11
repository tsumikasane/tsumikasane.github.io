// ToDo (the user's call, 2026-12-09: 「Todoのサブタスクの追加の「並べ替える」機能を削除して」, on 新しいToDo): その10 ⑨'s
// 並べ替える taken out of the new ToDo's form, all of it: the button by サブタスク's head (並べ替える, pressed
// 並べ替えを終える), the ↑↓ on each row while it was on, and Alt+↑↓ in a name; サブタスク's head as with none (no room left
// for the button). Kept: the rows (check, name, day, ×), サブタスクを追加, Enter for the next, saved in the order written;
// in the ToDo's own form, 並べ替える as it was (↑↓ in place of the day and ×, 並べ替えを終える, Alt+↑↓, saved in the new
// order). No errors
process.env.URL0 = process.env.URL0 || "http://localhost:8765/";
const { chromium } = require("playwright");
const { phone, seed, P } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const TODOS = [{ id: "a", text: "レポートを出す", done: false, due: "2026-12-10", createdAt: T("2026-12-01") }];
const STEPS = ["宿を予約する", "切符を買う", "荷物をまとめる"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const byText = async (p, text) => (await ls(p, "todos")).filter((t) => t.text === text);
// a form's steps: their names in order, its head (words, height), the sort's parts there, the parts of each row shown
const steps = (p, sel) => p.evaluate((sel) => {
  const box = document.querySelector(sel);
  if (!box) return null;
  const shown = (x) => !!x && !x.hidden && getComputedStyle(x).display !== "none" && x.getClientRects().length > 0;
  const head = box.querySelector(".td10-steps-head"), sort = box.querySelector(".td10-steps-sort"), rows = [...box.querySelectorAll("ul > li")];
  const n = (q) => rows.filter((li) => [...li.querySelectorAll(q)].some(shown)).length;
  return {
    names: rows.map((li) => li.querySelector(".td-step-name")?.value), head: head ? head.innerText.replace(/\s+/g, "") : null,
    headH: head ? Math.round(head.getBoundingClientRect().height) : null, sort: !!sort, sortShown: shown(sort), sortText: sort?.textContent || "",
    moves: box.querySelectorAll(".td10-step-move").length, movesShown: n(".td10-step-move"), sorting: box.classList.contains("td10-sorting"),
    checks: n(".td-step-check"), cals: n(".td9-step-cal"), dels: n(".td-step-del"), words: box.innerText.replace(/\s+/g, ""),
  };
}, sel);
const altKey = async (p, sel, i, key) => { await p.locator(`${sel} .td-step-name`).nth(i).focus(); await p.keyboard.press(`Alt+${key}`); await p.waitForTimeout(250); };
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date("2026-12-09T21:00:00+09:00"), { deviceScaleFactor: 1 });
  await seed(p, { todos: TODOS }, "todo"); await p.waitForTimeout(900);

  // ① 新しいToDo: three steps written; no 並べ替える, no ↑↓; the head as with none
  await p.click("#todoAdd"); await p.waitForTimeout(700);
  let s = await steps(p, "#todoSteps");
  const h0 = s.headH;
  ok(!!s && s.head === "サブタスク" && s.names.length === 0 && !s.sort, "① none yet: the head サブタスク alone", s);
  await p.fill("#todoText", "旅行の準備");
  await p.locator("#todoSteps button", { hasText: "サブタスクを追加" }).click(); // (a light green button since 2026-12-11, todoformtint)
  for (const [i, w] of STEPS.entries()) {
    await p.locator("#todoSteps .td-step-name").last().fill(w);
    if (i < STEPS.length - 1) await p.locator("#todoSteps .td-step-name").last().press("Enter");
  }
  await p.waitForTimeout(300);
  s = await steps(p, "#todoSteps");
  ok(s.names.join() === STEPS.join() && !s.sort && !s.sortShown && s.moves === 0 && s.head === "サブタスク", "① three steps: no 並べ替える by the head, no ↑↓ on the rows", s);
  ok(s.headH === h0, "① no room left: the head as high as with none", { h0, now: s.headH });
  ok(s.checks === 3 && s.cals === 3 && s.dels === 3, "① each row: its check, its name, its day, its ×, as they were", s);
  const form = await p.evaluate(() => document.getElementById("todoForm")?.innerText || "");
  ok(!form.includes("並べ替え"), "① 並べ替える, 並べ替えを終える not anywhere in the form");

  // ② Alt+↑↓ in a name: nothing moves
  await altKey(p, "#todoSteps", 2, "ArrowUp");
  await altKey(p, "#todoSteps", 0, "ArrowDown");
  s = await steps(p, "#todoSteps");
  ok(s.names.join() === STEPS.join() && s.moves === 0, "② Alt+↑ and Alt+↓ in a name: the steps stay as written", s.names);

  // ③ 追加: saved, its steps in the order written
  await p.click("#todoSave"); await p.waitForTimeout(700);
  const t = (await byText(p, "旅行の準備"))[0];
  ok(!!t && (t.steps || []).map((x) => x.text).join() === STEPS.join() && t.steps.every((x) => !x.done), "③ saved with its steps, in the order written", t);
  await p.click("#sheetCancel"); await p.waitForTimeout(600);

  // ④ the ToDo's own form: 並べ替える kept, as it was
  await p.click(`#todoList [data-edit="${t.id}"]`); await p.waitForTimeout(800);
  s = await steps(p, "#reSteps");
  ok(!!s && s.names.join() === STEPS.join() && s.sortShown && s.sortText === "並べ替える" && !s.sorting && s.movesShown === 0 && s.dels === 3, "④ the ToDo's own form: 並べ替える by the head, kept", s);
  await p.locator("#reSteps .td10-steps-sort").click(); await p.waitForTimeout(300);
  s = await steps(p, "#reSteps");
  ok(s.sorting && s.sortText === "並べ替えを終える" && s.movesShown === 3 && s.dels === 0 && s.cals === 0, "④ pressed: ↑↓ on each row in place of its day and ×", s);
  await p.locator("#reSteps .td10-step-down").first().click(); await p.waitForTimeout(300);
  s = await steps(p, "#reSteps");
  ok(s.names.join() === "切符を買う,宿を予約する,荷物をまとめる", "④ ↓ on the first: it goes second", s.names);
  await p.locator("#reSteps .td10-steps-sort").click(); await p.waitForTimeout(300);
  s = await steps(p, "#reSteps");
  ok(!s.sorting && s.sortText === "並べ替える" && s.movesShown === 0 && s.dels === 3, "④ 並べ替えを終える: the rows as ever", s);
  await altKey(p, "#reSteps", 2, "ArrowUp");
  s = await steps(p, "#reSteps");
  ok(s.names.join() === "切符を買う,荷物をまとめる,宿を予約する", "④ Alt+↑ in the last name: it goes up one", s.names);
  await p.click("#recSave"); await p.waitForTimeout(700);
  const t2 = (await ls(p, "todos")).find((x) => x.id === t.id);
  ok((t2?.steps || []).map((x) => x.text).join() === "切符を買う,荷物をまとめる,宿を予約する", "④ saved in the new order", t2?.steps);
  ok(p.errs.length === 0, "no errors on the page", p.errs);

  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
