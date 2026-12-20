// ToDo (the user's call, 2026-12-11: 「毎日-毎年までの()と()の中の文字を削除してほしい」): the 繰り返し menu of a new ToDo and
// of a ToDo's sheet says しない・毎日・平日・毎週・隔週・毎月・毎月・毎年 with no （） (平日（月〜金）, 毎週（土曜日）, 毎月（12日）,
// 毎月（第2土曜日）, 毎年（12月12日） before), a 期限 picked or not; 完了した日から数える as before. The one picked saved as
// before, and a row's repeat as before. 320 wide and dark: the same, no sideways scroll. No errors; the real notification
// server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-11", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const DATA = () => ({ todos: [
  { id: "y", text: "例の目標", done: false, due: "2026-12-15", repeat: "yearly", createdAt: T0 },
  { id: "n", text: "例の基準", done: false, due: "2026-12-12", repeat: "monthlyNth", createdAt: T0 + 1 },
] });
const BARE = ["しない", "毎日", "平日", "毎週", "隔週", "毎月", "毎月", "毎年"];
const AFTER = ["完了から1週間後", "完了から2週間後", "完了から1か月後", "完了から1年後"];
const ls = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "todos") || "[]"), P);
// the menu: its first eight (the calendar's repeats) and those under 完了した日から数える, and the one picked
const menu = (p, sel) => p.evaluate((sel) => {
  const r = document.querySelector(sel), top = [...r.children].filter((o) => o.tagName === "OPTION").slice(0, 8);
  const g = [...r.querySelectorAll("optgroup")].find((x) => x.label === "完了した日から数える");
  return { vals: top.map((o) => o.value), names: top.map((o) => o.textContent), after: g ? [...g.children].map((o) => o.textContent).slice(0, 4) : null,
    picked: r.selectedOptions[0]?.textContent, paren: [...r.options].some((o) => /[（(]/.test(o.textContent) && /^(毎日|平日|毎週|隔週|毎月|毎年)/.test(o.textContent)),
    side: document.documentElement.scrollWidth - innerWidth };
}, sel);
const bare = (m) => JSON.stringify(m.vals) === JSON.stringify(["", "daily", "weekdays", "weekly", "biweekly", "monthly", "monthlyNth", "yearly"]) &&
  JSON.stringify(m.names) === JSON.stringify(BARE) && JSON.stringify(m.after) === JSON.stringify(AFTER) && !m.paren && m.side <= 0;
const rowRep = (p, id) => p.evaluate((id) => document.querySelector(`#todoList [data-check="${id}"]`)?.closest("li")?.querySelector(".due-rep")?.textContent.trim() ?? null, id);
async function device(b, o = {}) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA(), "todo"); await wait(p, 800);
  return p;
}
const shut = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
(async () => {
  const b = await chromium.launch(), all = [];
  const p = await device(b); all.push(p);

  // 1. a new ToDo, no 期限 yet: bare names
  await p.click("#td23Fab:visible, #todoAdd:visible"); await wait(p, 800);
  let m = await menu(p, "#todoRepeat");
  ok(bare(m) && m.picked === "しない", "1. a new ToDo, no 期限: しない・毎日・平日・毎週・隔週・毎月・毎月・毎年, no （）; 完了した日から数える as before", m);
  // 2. あした (a Saturday) picked: still bare (毎週（土曜日）… before)
  await p.fill("#todoText", "例のメモ"); await p.dispatchEvent("#todoText", "input");
  await p.locator("#todoQuick button", { hasText: "あした" }).click(); await wait(p, 400);
  m = await menu(p, "#todoRepeat");
  ok(bare(m), "2. 期限 2026/12/12 picked: the same, no day in （）", m);
  // 3. the second 毎月 (on its weekday) picked and saved: monthlyNth as before; the row as before (毎月第2土曜)
  await p.selectOption("#todoRepeat", "monthlyNth"); await wait(p, 300);
  m = await menu(p, "#todoRepeat");
  ok(m.picked === "毎月" && bare(m), "3. the second 毎月 picked: 毎月 in the box", m);
  await p.click("#todoSave"); await wait(p, 800);
  await shut(p);
  const nw = (await ls(p)).find((t) => t.text === "例のメモ");
  ok(nw?.repeat === "monthlyNth" && nw?.due === "2026-12-12", "3. saved as before (monthlyNth, 2026-12-12)", nw);
  const rr = nw ? await rowRep(p, nw.id) : null;
  ok(rr === "毎月第2土曜", "3. its row's repeat as before", rr);

  // 4. a ToDo's sheet (毎年): 毎年 in the box, the menu bare; 毎週 picked, the weekday picker as before
  await p.click('#todoList [data-edit="y"]'); await wait(p, 800);
  m = await menu(p, "#reRepeat");
  ok(m.picked === "毎年" && bare(m), "4. a ToDo's sheet: 毎年 in the box, the menu bare", m);
  await p.selectOption("#reRepeat", "weekly"); await wait(p, 300);
  m = await menu(p, "#reRepeat");
  const days = await p.evaluate(() => { const d = document.getElementById("reDays"); return d ? { shown: !d.hidden && !!d.offsetParent, on: [...d.querySelectorAll("input:checked")].map((x) => Number(x.value)) } : null; });
  ok(m.picked === "毎週" && bare(m) && days?.shown && JSON.stringify(days.on) === "[2]", "4. 毎週 picked: 毎週 in the box, its days under it as before (火)", { m, days });
  await shut(p);
  ok(JSON.stringify((await ls(p)).filter((t) => t.id === "y" || t.id === "n").map((t) => [t.id, t.repeat, t.due])) === JSON.stringify([["y", "yearly", "2026-12-15"], ["n", "monthlyNth", "2026-12-12"]]), "4. the ToDos kept (nothing saved from the sheet)");

  // 5. 320 wide and dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(q);
  await q.click("#td23Fab:visible, #todoAdd:visible"); await wait(q, 800);
  await q.locator("#todoQuick button", { hasText: "あした" }).click(); await wait(q, 400);
  await q.selectOption("#todoRepeat", "biweekly"); await wait(q, 300);
  m = await menu(q, "#todoRepeat");
  ok(m.picked === "隔週" && bare(m), "5. 320 wide and dark: 隔週 in the box, the menu bare, no sideways scroll", m);
  await shut(q);

  for (const x of all) {
    ok(!x.errs.length, "no page errors", x.errs);
    ok(!x.real.length, "the real notification server never asked", x.real);
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
