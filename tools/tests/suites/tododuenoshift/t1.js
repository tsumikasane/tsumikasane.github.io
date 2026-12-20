// ToDo (the user's call, 2026-12-13: 「「きょうは バイト ○:○○〜○:○○」の文言を削除して」): under 期限 of a new ToDo and of a
// ToDo's sheet, a day with バイト alone shows nothing (「○○は バイト ○:○○〜○:○○」 before) and leaves no gap; a day with a
// shift and another ToDo shows the ToDo as before (「○○は ToDo 1 件」), no shift's times. The shifts and ToDos kept; no
// errors; the real notification server never asked. The ToDos and shifts are made up
// (2026-12-17, the user's call: the whole line under 期限 (「○○は ToDo ○ 件（○分）・予定 ○ 件」) taken out, tools/REMOVED.md.
// So a day with other ToDos shows nothing there now either, and still no shift's times; checked so)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-13", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const SHIFTS = [
  { id: "h1", date: DAY, start: "17:00", end: "22:00", rest: 0, createdAt: 1 },
  { id: "h2", date: "2026-12-15", start: "17:00", end: "22:00", rest: 0, createdAt: 2 },
];
const TODOS = [
  { id: "b", text: "例の目標", done: false, due: "2026-12-15", createdAt: T0 + 1 },
  { id: "c", text: "例の基準", done: false, due: "2026-12-15", createdAt: T0 + 2 },
];
const look = (p, sel) => p.evaluate((sel) => {
  const due = document.querySelector(sel), f = due?.closest(".ffield"), line = f?.querySelector(".td10-load");
  const job = /バイト\s*\d/.test(f?.innerText || "") || /17:00/.test(f?.innerText || ""), side = document.documentElement.scrollWidth - innerWidth;
  if (!line) return { none: true, due: due?.value, job, side, count: /ToDo\s*\d+\s*件/.test(f?.innerText || "") };
  const h1 = f.getBoundingClientRect().height, next = line.nextSibling, par = line.parentNode;
  line.remove(); const h2 = f.getBoundingClientRect().height; par.insertBefore(line, next);
  return { due: due.value, shown: !line.hidden && getComputedStyle(line).display !== "none", text: line.textContent, gap: h1 - h2,
    job: /バイト\s*\d/.test(f.innerText) || /17:00/.test(f.innerText), side: document.documentElement.scrollWidth - innerWidth };
}, sel);
const blank = (s) => (s.none ? !s.count : !s.shown && s.text === "" && s.gap === 0) && !s.job && s.side <= 0;
async function device(b, o = {}) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { todos: TODOS, shifts: SHIFTS }, "todo"); await wait(p, 800);
  return p;
}
const quick = async (p, scope, w) => { await p.locator(`${scope} button`, { hasText: w }).first().click(); await wait(p, 500); };
const shut = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. a new ToDo, きょう (バイト alone that day): nothing under 期限, no gap, no shift's times
  await p.click("#td23Fab:visible, #todoAdd:visible"); await wait(p, 800);
  await quick(p, "#todoQuick", "きょう");
  let s = await look(p, "#todoDue");
  ok(s.due === DAY && blank(s), "1. a new ToDo, きょう with バイト alone: nothing under 期限 (no 「きょうは バイト …」), no gap", s);
  // 2. the day with バイト and two ToDos: nothing now (「○○は ToDo 2 件」 taken out, 2026-12-17), no shift's times
  await p.fill("#todoDue", "2026-12-15"); await p.dispatchEvent("#todoDue", "change"); await wait(p, 500);
  s = await look(p, "#todoDue");
  ok(s.due === "2026-12-15" && s.none && blank(s), "2. a day with バイト and ToDos: nothing under 期限 now (taken out, 2026-12-17), no バイト", s);
  await shut(p);

  // 3. a ToDo's sheet: its day (バイト and another ToDo) shows the ToDo alone; きょう (バイト alone) nothing, no gap
  await p.click('#todoList [data-edit="b"]'); await wait(p, 800);
  s = await look(p, "#recForm input[type=date]");
  ok(s.due === "2026-12-15" && s.none && blank(s), "3. a ToDo's sheet: nothing under 期限 now (taken out, 2026-12-17), no バイト", s);
  await quick(p, "#recForm .quick-days", "きょう");
  s = await look(p, "#recForm input[type=date]");
  ok(s.due === DAY && blank(s), "3. its きょう with バイト alone: nothing, no gap", s);
  await shut(p);

  // 4. the shifts and ToDos kept
  ok(JSON.stringify((await ls(p, "shifts")).map((x) => [x.id, x.date, x.start, x.end])) === JSON.stringify(SHIFTS.map((x) => [x.id, x.date, x.start, x.end])), "4. the shifts kept", await ls(p, "shifts"));
  ok(JSON.stringify((await ls(p, "todos")).map((t) => [t.id, t.due])) === JSON.stringify([["b", "2026-12-15"], ["c", "2026-12-15"]]), "4. the ToDos kept (nothing saved)", await ls(p, "todos"));
  ok(!p.errs.length, "no page errors", p.errs);
  ok(!p.real.length, "the real notification server never asked", p.real);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
