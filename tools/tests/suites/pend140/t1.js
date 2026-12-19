// ToDo (the user's call, 2026-12-19: 「140は今日の締めくくりのみ削除して。141,142もお願い」, the pending 修正案 140–142,
// tools/REMOVED.md):
// 140 きょうのしめくくり taken out, only it: its card (from 19:00, with today's left), 残りをあしたに回す and 1件ずつ見直す,
//     and its switch in ページに出すもの. Kept: 今週やる where it was; the other switches; a saved "close" in td9Show's off
//     and the day kept under td7Close, as they were saved; the ToDos as they were.
// 141 a ToDo's own sheet: 時刻なしにする a light green capsule (案B), on a line of its own under the time; hidden with no
//     time; pressing it empties the time (as before).
// 142 the same sheet's 予定 row: 選びなおす and 前日にする (当日にする) light green capsules; はずす a text link as before.
//     Each does as before: 前日にする puts the 期限 the day before the plan, saved so; 当日にする puts it back; はずす.
// Dark, 320 wide: nothing over the sheet's edge, no sideways scroll. No page errors; the real notification server never
// asked. (The ToDos and the plan are made up)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-16";
const T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const DATA = (more = {}) => ({
  todos: [
    { id: "a", text: "例のToDo1", done: false, due: DAY, time: "10:00", createdAt: T("2026-12-10") },
    { id: "b", text: "例のToDo2", done: false, due: DAY, createdAt: T("2026-12-11") },
    { id: "c", text: "例のToDo3", done: false, due: "2026-12-18", createdAt: T("2026-12-12") },
  ],
  events: [{ id: "e1", title: "例の予定A", date: "2026-12-20", time: "10:00", endTime: "11:00", createdAt: T("2026-12-01") }],
  td7Close: { day: "2026-12-15" },
  ...more,
});
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "null"), { P, k });
const shut = async (p) => { for (let i = 0; i < 3; i++) { if (!(await p.evaluate(() => !!document.querySelector("dialog[open]")))) break; await p.keyboard.press("Escape"); await wait(p, 500); } };
async function device(b, hm, data, o = {}) {
  const p = await phone(b, new Date(`${DAY}T${hm}:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "todo"); await wait(p, 1000);
  return p;
}
// the evening card and its words anywhere on ToDo's page
const close = (p) => p.evaluate(() => ({
  card: !!document.getElementById("td7CloseCard"), rows: document.querySelectorAll(".td7-close-row").length,
  btns: [...document.querySelectorAll("#sec-todo button")].map((x) => x.textContent.trim()).filter((t) => /残りをあしたに回す|1件ずつ見直す/.test(t)),
  words: document.getElementById("sec-todo").innerText.includes("きょうのしめくくり"), week: !!document.getElementById("td6WeekCard"),
}));
// a ToDo's own sheet: the time, 時刻なしにする, and the 予定 row's buttons
const form = (p) => p.evaluate(() => {
  const d = document.querySelector("dialog[open]"), time = document.getElementById("reTime");
  const clr = [...(d?.querySelectorAll("button:not(#todoTimeClear)") || [])].find((x) => x.textContent.trim() === "時刻なしにする"); // (not the new ToDo's, kept hidden in the same sheet)
  const shown = (x) => !!x && !x.hidden && getComputedStyle(x).display !== "none" && x.getClientRects().length > 0;
  const tr = time?.getBoundingClientRect(), cr = clr?.getBoundingClientRect(), dr = d?.getBoundingClientRect();
  const by = [...(document.querySelectorAll("#reByBox button") || [])].map((x) => ({ t: x.textContent.trim(), tint: x.classList.contains("btn") && x.classList.contains("tint"), link: x.classList.contains("link-btn"), shown: shown(x), right: x.getBoundingClientRect().right }));
  const box = document.getElementById("reByBox")?.getBoundingClientRect();
  return { time: time?.value ?? null, clear: clr ? { shown: shown(clr), tint: clr.classList.contains("btn") && clr.classList.contains("tint"), link: clr.classList.contains("link-btn"),
      below: shown(clr) ? Math.round(cr.top - tr.bottom) : null, left: shown(clr) ? Math.round(cr.left - tr.left) : null, h: shown(clr) ? Math.round(cr.height) : null,
      bg: getComputedStyle(clr).backgroundColor, past: shown(clr) ? cr.right > dr.right + 0.5 : null } : null,
    by, boxRight: box ? box.right : null, due: document.getElementById("reDue")?.value ?? null, now: document.querySelector("#reByBox .td5-by-now")?.textContent || "",
    wide: document.documentElement.scrollWidth > innerWidth };
});
const pressBy = async (p, words) => { await p.locator("#reByBox button", { hasText: words }).first().click(); await wait(p, 400); };
(async () => {
  const b = await chromium.launch();
  const errs = [], real = [];

  // 1–3. 140: 20:30, two left for today: no きょうのしめくくり anywhere; 今週やる kept; the ToDos and the saved day as they were
  let p = await device(b, "20:30", DATA());
  let c = await close(p);
  ok(!c.card && !c.rows && !c.btns.length && !c.words, "1. 20:30 with two left: no きょうのしめくくり card, no 残りをあしたに回す・1件ずつ見直す", c);
  ok(c.week, "2. 今週やる kept where it was (its card there)");
  await wait(p, 600);
  const xs = await ls(p, "todos");
  ok(xs.map((t) => `${t.id}:${t.due}:${!!t.done}`).join() === `a:${DAY}:false,b:${DAY}:false,c:2026-12-18:false` && JSON.stringify(await ls(p, "td7Close")) === JSON.stringify({ day: "2026-12-15" }), "3. the ToDos as they were; the day kept under td7Close as saved", xs.map((t) => [t.id, t.due, t.done]));

  // 4–7. 141: a ToDo's own sheet: 時刻なしにする a light green capsule on a line of its own under the time
  await p.click('#todoList [data-edit="a"]'); await wait(p, 900);
  let f = await form(p);
  ok(f.time === "10:00" && f.clear?.shown && f.clear.tint && !f.clear.link, "4. 時刻なしにする: a light green capsule (btn tint, no link)", f.clear);
  ok(f.clear?.below >= 0 && f.clear.below <= 16 && Math.abs(f.clear.left) <= 2 && f.clear.h >= 36, "5. under the time, at its left, on a line of its own; a capsule's height", f.clear);
  ok(!!f.clear && f.clear.bg !== "rgba(0, 0, 0, 0)", "6. its light green ground", f.clear?.bg);
  await p.locator("dialog[open] button:not(#todoTimeClear)", { hasText: "時刻なしにする" }).click(); await wait(p, 400);
  f = await form(p);
  ok(f.time === "" && !f.clear?.shown, "7. pressed: the time emptied, the capsule hidden (as before)", f);

  // 8–13. 142: the 予定 row: 予定から選ぶ, then 選びなおす and 前日にする capsules, はずす a link; each as before
  await pressBy(p, "予定から選ぶ");
  await p.locator("#reByList .td5-by-opt", { hasText: "例の予定A" }).click(); await wait(p, 400);
  f = await form(p);
  const get = (t) => f.by.find((x) => x.t === t);
  ok(get("選びなおす")?.tint && !get("選びなおす").link && get("前日にする")?.tint && !get("前日にする").link, "8. one picked: 選びなおす and 前日にする light green capsules", f.by);
  ok(get("はずす")?.link && !get("はずす").tint, "9. はずす a text link as before", f.by);
  ok(f.due === "2026-12-20" && f.by.every((x) => x.right <= f.boxRight + 0.5), "10. its day the 期限; the buttons within the row", { due: f.due, by: f.by, r: f.boxRight });
  await pressBy(p, "前日にする");
  f = await form(p);
  ok(f.due === "2026-12-19" && f.by.find((x) => x.t === "当日にする")?.tint, "11. 前日にする: the day before; then 当日にする, a capsule too", f);
  await p.click("#recSave"); await wait(p, 800);
  const a = (await ls(p, "todos")).find((t) => t.id === "a");
  ok(a.due === "2026-12-19" && a.by?.pre === 1 && a.by?.n === "例の予定A" && !a.time, "12. saved so: the day before, the plan with it, no time", a);
  await p.click('#todoList [data-edit="a"]'); await wait(p, 900);
  f = await form(p);
  ok(f.by.find((x) => x.t === "当日にする")?.tint && f.by.find((x) => x.t === "選びなおす")?.tint && f.by.find((x) => x.t === "はずす")?.link, "13. opened again: 当日にする and 選びなおす capsules, はずす a link", f.by);
  await pressBy(p, "当日にする");
  f = await form(p);
  ok(f.due === "2026-12-20", "14. 当日にする: back on the plan's day", f.due);
  await pressBy(p, "はずす");
  f = await form(p);
  ok(!f.by.some((x) => x.t === "選びなおす" || x.t === "前日にする") && f.by.find((x) => x.t === "予定から選ぶ")?.tint, "15. はずす: 予定から選ぶ alone again", f.by);
  await shut(p);
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  // 16–19. dark, 320 wide, a saved "close" in td9Show's off: ページに出すもの with the five others; "close" kept; the sheet
  p = await device(b, "20:30", DATA({ settings: [{ id: "td9Show", off: ["close"], updatedAt: T("2026-12-10") }] }), { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  c = await close(p);
  ok(!c.card && !c.btns.length && !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), "16. dark 320: no card, no sideways scroll", c);
  await p.click("#todoSettings"); await wait(p, 900);
  const g = await p.evaluate(() => { const l = document.getElementById("td9ShowList"); return { rows: [...(l?.querySelectorAll("li") || [])].map((li) => li.querySelector("label")?.textContent.trim()), close: !!document.getElementById("td9Show_close") }; });
  ok(g.rows.join() === "きょうやる,今週やる,繰り返しの提案,リストの期限,いつかやるの見直し" && !g.close, "17. ページに出すもの: no きょうのしめくくり, the five others", g);
  await p.locator("#td9Show_some").click({ force: true }); await wait(p, 400);
  await p.locator("#td9Show_some").click({ force: true }); await wait(p, 400);
  const off = (await ls(p, "settings")).find((x) => x.id === "td9Show")?.off || [];
  ok(off.join() === "close", "18. one switched off and on again: the saved \"close\" kept as it was", off);
  await shut(p);
  await p.click('#todoList [data-edit="a"]'); await wait(p, 900);
  f = await form(p);
  ok(f.clear?.shown && f.clear.tint && !f.clear.past && !f.wide, "19. dark 320: 時刻なしにする within the sheet, no sideways scroll", f.clear);
  await pressBy(p, "予定から選ぶ");
  await p.locator("#reByList .td5-by-opt", { hasText: "例の予定A" }).click(); await wait(p, 400);
  f = await form(p);
  ok(f.by.length === 3 && f.by.every((x) => x.shown && x.right <= f.boxRight + 0.5) && !f.wide, "20. dark 320: 選びなおす・前日にする・はずす within the row", f.by);
  await shut(p);
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  ok(!errs.length, "21. no page errors", errs);
  ok(!real.length, "22. the real notification server never asked", real);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
