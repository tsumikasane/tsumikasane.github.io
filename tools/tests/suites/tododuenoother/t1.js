// ToDo (the user's call, 2026-12-11: 「「あしたは、ほかのToDoも予定もありません」の文言を削除して」): under 期限 of a new ToDo
// and of a ToDo's sheet, a day with no other ToDo nor plan shows nothing (「○○は、ほかのToDoも予定もありません」 before) and
// leaves no gap; a day with other ToDos still shows them (「きょうは ToDo 1 件（30 分）」) as before. 320 wide and dark: the
// same, no sideways scroll. The ToDos kept; no errors; the real notification server never asked
// (2026-12-17, the user's call: the whole line under 期限 (「○○は ToDo ○ 件（○分）・予定 ○ 件」) taken out, tools/REMOVED.md.
// So a day with other ToDos shows nothing there now either; checked so)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-11", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const DATA = () => ({ todos: [
  { id: "a", text: "例のメモ", done: false, due: DAY, mins: 30, createdAt: T0 },
  { id: "b", text: "例の目標", done: false, due: "2026-12-15", createdAt: T0 + 1 },
  { id: "c", text: "例の基準", done: false, due: "2026-12-15", createdAt: T0 + 2 },
] });
// the line under 期限 (in the new ToDo's form or in a ToDo's sheet): shown or not, its words, and the row's height with it
// against the row's height without it (no gap when they match)
const look = (p, sel) => p.evaluate((sel) => {
  const due = document.querySelector(sel), f = due?.closest(".ffield"), line = f?.querySelector(".td10-load");
  const words = (document.getElementById("daySheet")?.innerText || "").includes("予定もありません"), side = document.documentElement.scrollWidth - innerWidth;
  if (!line) return { none: true, due: due?.value, words, side, count: /ToDo\s*\d+\s*件/.test(f?.innerText || "") };
  const h1 = f.getBoundingClientRect().height, next = line.nextSibling, par = line.parentNode;
  line.remove(); const h2 = f.getBoundingClientRect().height; par.insertBefore(line, next);
  return { due: due.value, shown: !line.hidden && getComputedStyle(line).display !== "none", text: line.textContent, gap: h1 - h2,
    words: (document.getElementById("daySheet")?.innerText || "").includes("予定もありません"), side: document.documentElement.scrollWidth - innerWidth };
}, sel);
const blank = (s) => (s.none ? !s.count : !s.shown && s.text === "" && s.gap === 0) && !s.words && s.side <= 0;
async function device(b, o = {}) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA(), "todo"); await wait(p, 800);
  return p;
}
const quick = async (p, scope, w) => { await p.locator(`${scope} button`, { hasText: w }).first().click(); await wait(p, 500); };
const shut = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
(async () => {
  const b = await chromium.launch(), all = [];
  const p = await device(b); all.push(p);

  // 1. a new ToDo, あした (nothing else that day): nothing under 期限, no gap
  await p.click("#td23Fab:visible, #todoAdd:visible"); await wait(p, 800);
  await quick(p, "#todoQuick", "あした");
  let s = await look(p, "#todoDue");
  ok(s.due === "2026-12-12" && blank(s), "1. a new ToDo, あした with nothing else: no words under 期限, no gap", s);
  // 2. きょう (a ToDo of 30 minutes that day): shown as before
  await quick(p, "#todoQuick", "きょう");
  s = await look(p, "#todoDue");
  ok(s.due === DAY && s.none && blank(s), "2. きょう with a ToDo that day: nothing under 期限 now either (the line taken out, 2026-12-17)", s);
  // 3. あした again: gone again
  await quick(p, "#todoQuick", "あした");
  s = await look(p, "#todoDue");
  ok(s.due === "2026-12-12" && blank(s), "3. あした again: nothing, no gap", s);
  await shut(p);

  // 4. a ToDo's sheet: its day with another ToDo shows it; あした (nothing else) shows nothing, no gap
  await p.click('#todoList [data-edit="b"]'); await wait(p, 800);
  s = await look(p, "#recForm input[type=date]");
  ok(s.due === "2026-12-15" && s.none && blank(s), "4. a ToDo's sheet: another ToDo that day, nothing under 期限 now (taken out, 2026-12-17)", s);
  await quick(p, "#recForm .quick-days", "あした");
  s = await look(p, "#recForm input[type=date]");
  ok(s.due === "2026-12-12" && blank(s), "4. its あした with nothing else: no words, no gap", s);
  await shut(p);
  ok(JSON.stringify((await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "todos") || "[]"), P)).map((t) => [t.id, t.due])) === JSON.stringify([["a", DAY], ["b", "2026-12-15"], ["c", "2026-12-15"]]), "4. the ToDos kept (nothing saved)");

  // 5. 320 wide and dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(q);
  await q.click("#td23Fab:visible, #todoAdd:visible"); await wait(q, 800);
  await quick(q, "#todoQuick", "あした");
  s = await look(q, "#todoDue");
  ok(s.due === "2026-12-12" && blank(s), "5. 320 wide and dark, あした: nothing, no gap, no sideways scroll", s);
  await quick(q, "#todoQuick", "きょう");
  s = await look(q, "#todoDue");
  ok(s.due === DAY && s.none && blank(s), "5. きょう: nothing now either (taken out, 2026-12-17), no sideways scroll", s);
  await shut(q);

  for (const x of all) {
    ok(!x.errs.length, "no page errors", x.errs);
    ok(!x.real.length, "the real notification server never asked", x.real);
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
