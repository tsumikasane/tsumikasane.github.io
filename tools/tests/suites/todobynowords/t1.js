// ToDo (the user's call, 2026-12-09: on 新しいToDo, 「…「30日先までに、授業や予定がありません。カレンダーの「授業の時間割」
// や予定を入れると、ここから選べます。」の文言を削除して」): those words, under 予定から選ぶ with no class nor plan in the next
// 30 days, off the new ToDo's form; nothing opens there then (no grey box, no room left). Kept: 予定から選ぶ with a plan to
// pick (its day put in as the 期限, saved with it), and the words in the ToDo's own form. No errors
process.env.URL0 = process.env.URL0 || "http://localhost:8765/";
const { chromium } = require("playwright");
const { phone, seed, P } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = "30日先までに、授業や予定がありません。";
const TODOS = [{ id: "a", text: "レポートを出す", done: false, due: "2026-12-10", createdAt: T("2026-12-01") }];
const EVENTS = [{ id: "ev1", title: "歯医者", date: "2026-12-12", time: "10:00", endTime: "11:00", createdAt: T("2026-12-01") }];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// the picker in a form: its list (shown, words), the button's aria-expanded, and the room from its row to the next one
const picker = (p, box, list) => p.evaluate(({ box, list }) => {
  const b = document.getElementById(box), l = document.getElementById(list);
  if (!b || !l) return null;
  const btn = [...b.querySelectorAll("button")].find((x) => /予定から選ぶ|選びなおす/.test(x.textContent));
  let next = l.nextElementSibling;
  while (next && (next.hidden || getComputedStyle(next).display === "none")) next = next.nextElementSibling;
  while (next && getComputedStyle(next).display === "contents") next = next.firstElementChild; // (繰り返し's .form-rows: its parts in the form's grid)
  return {
    shown: !l.hidden && getComputedStyle(l).display !== "none" && l.getClientRects().length > 0, words: l.innerText.replace(/\s+/g, ""),
    kids: l.children.length, expanded: btn?.getAttribute("aria-expanded") ?? null, now: b.querySelector(".td5-by-now")?.textContent || "",
    room: next ? Math.round(next.getBoundingClientRect().top - b.getBoundingClientRect().bottom) : null,
  };
}, { box, list });
const press = async (p, box) => { await p.locator(`#${box} button`, { hasText: /予定から選ぶ|選びなおす/ }).click(); await p.waitForTimeout(300); };
const page = (p) => p.evaluate(() => document.body.innerText.replace(/\s+/g, ""));
(async () => {
  const b = await chromium.launch();
  const when = new Date("2026-12-09T21:00:00+09:00");

  // ① 新しいToDo, no class nor plan to pick: 予定から選ぶ opens nothing, no words, no room
  const p = await phone(b, when, { deviceScaleFactor: 1 });
  await seed(p, { todos: TODOS }, "todo"); await p.waitForTimeout(900);
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(700);
  const s0 = await picker(p, "todoByBox", "todoByList");
  ok(!!s0 && !s0.shown && s0.expanded === "false", "① 予定から選ぶ there, shut", s0);
  await press(p, "todoByBox");
  let s = await picker(p, "todoByBox", "todoByList");
  ok(!s.shown && s.kids === 0 && s.words === "" && s.expanded === "false", "① pressed with nothing to pick: nothing opens (no grey box), said shut", s);
  ok(!(await page(p)).includes(GONE.replace(/\s+/g, "")), "① 「30日先までに、授業や予定がありません。…」 not anywhere");
  ok(s.room === s0.room && s.room !== null, "① no room left: 予定 to 繰り返し as before pressing", { before: s0.room, after: s.room });
  await press(p, "todoByBox");
  s = await picker(p, "todoByBox", "todoByList");
  ok(!s.shown && s.room === s0.room && !(await page(p)).includes(GONE), "① pressed again: still nothing", s);
  ok(p.errs.length === 0, "① no errors on the page", p.errs);

  // ② the ToDo's own form: the words taken out there too at the user's call (2026-12-17, todopickbynowords); nothing opens
  const q = await phone(b, when, { deviceScaleFactor: 1 });
  await seed(q, { todos: TODOS }, "todo"); await q.waitForTimeout(900);
  await q.click('#todoList [data-edit="a"]'); await q.waitForTimeout(700);
  await press(q, "reByBox");
  s = await picker(q, "reByBox", "reByList");
  ok(!s.shown && s.kids === 0 && s.words === "" && s.expanded === "false" && !(await page(q)).includes(GONE.replace(/\s+/g, "")), "② the ToDo's own form: nothing opens, no words (2026-12-17)", s);
  await press(q, "reByBox");
  s = await picker(q, "reByBox", "reByList");
  ok(!s.shown && s.expanded === "false", "② shut again", s);
  ok(q.errs.length === 0, "② no errors on the page", q.errs);

  // ③ 新しいToDo with a plan: 予定から選ぶ as it was (opens, one picked is the 期限, saved with it)
  const r = await phone(b, when, { deviceScaleFactor: 1 });
  await seed(r, { todos: TODOS, events: EVENTS }, "todo"); await r.waitForTimeout(900);
  await r.click("#td23Fab:visible, #todoAdd:visible"); await r.waitForTimeout(700);
  await press(r, "todoByBox");
  s = await picker(r, "todoByBox", "todoByList");
  ok(s.shown && s.words.includes("予定（30日先まで）") && s.words.includes("歯医者") && !s.words.includes(GONE) && s.expanded === "true", "③ a plan to pick: the list opens with it", s);
  await r.locator("#todoByList .td5-by-opt", { hasText: "歯医者" }).click(); await r.waitForTimeout(300);
  s = await picker(r, "todoByBox", "todoByList");
  ok((await r.inputValue("#todoDue")) === "2026-12-12" && s.now.startsWith("予定「歯医者」") && !s.shown, "③ picked: its day the 期限, said by the row", { due: await r.inputValue("#todoDue"), s });
  await r.fill("#todoText", "保険証を用意する");
  await r.click("#todoSave"); await r.waitForTimeout(700);
  const t = (await ls(r, "todos")).find((x) => x.text === "保険証を用意する");
  ok(t && t.due === "2026-12-12" && t.by?.n === "歯医者" && t.by?.k === "ev", "③ saved with it", t);
  ok(r.errs.length === 0, "③ no errors on the page", r.errs);

  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
