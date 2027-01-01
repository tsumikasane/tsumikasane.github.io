// ToDo: きょうやる's card at the page's foot (the user's call, 2026-12-09: 「この今日やるのタイルをToDoページの一番下に移して」;
// over the search till then), right under the list (under its swipe hint till that was taken out, the user's call,
// 2026-12-09: todonoswipehint), in all it shows: the offer to pick, how far, and under きょうやるだけ the same under
// today's. Driven by presses on a phone; a narrow one in the dark; a computer's window
process.env.URL0 = process.env.URL0 || "http://localhost:8765/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const TODOS = [
  { id: "a", text: "レポートを出す", done: false, due: "2026-12-08", createdAt: T("2026-12-01"), mins: 60 },
  { id: "b", text: "洗濯", done: false, due: "2026-12-09", createdAt: T("2026-12-05") },
  { id: "c", text: "英単語 50語", done: false, due: "2026-12-10", createdAt: T("2026-12-06"), mins: 30 },
  { id: "d", text: "母に電話", done: false, createdAt: T("2026-12-07") },
];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const card = (p) => p.evaluate(() => { const c = document.getElementById("tdFocusCard"); return !c || c.hidden || getComputedStyle(c).display === "none" ? null : c.innerText.replace(/\s+/g, " ").trim(); });
const rows = (p) => p.evaluate(() => [...document.querySelectorAll("#todoList > li [data-check]")].map((b) => b.dataset.check));
// where things are: the page's parts shown, in order (its head left out), and the boxes of those that matter
const geo = (p) => p.evaluate(() => {
  const shown = (x) => !!x && !x.hidden && getComputedStyle(x).display !== "none" && x.getClientRects().length > 0;
  const r = (id) => { const x = document.getElementById(id); if (!shown(x)) return null; const b = x.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right) }; };
  const sec = document.getElementById("sec-todo");
  const order = [...sec.children].filter((x) => shown(x) && !x.matches(".sec-head, .rec-skip-foot")).map((x) => x.id || x.className);
  return { order, last: sec.lastElementChild.id, card: r("tdFocusCard"), list: r("todoList"), foot: [...sec.querySelectorAll(":scope > .rec-skip-foot")].filter(shown).map((x) => ({ bottom: Math.round(x.getBoundingClientRect().bottom) }))[0], search: r("todoSearchBox"), parts: r("todoParts"), fab: r("td23Fab"), ih: innerHeight, y: Math.round(scrollY) };
});
const FOOT = "todoList,tdFocusCard";
const toEnd = async (p) => { await p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(500); };
// wholly in sight, over the bar at the foot and the ＋ (those there)
const clear = (g) => !!g.card && g.card.top >= 0 && g.card.bottom <= Math.min(g.ih, ...[g.parts, g.fab].filter(Boolean).map((x) => x.top));
const lum = (s) => { let m = s.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)/); if (m) return (0.2126 * m[1] + 0.7152 * m[2] + 0.0722 * m[3]) / 255; m = s.match(/color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)/); return m ? 0.2126 * m[1] + 0.7152 * m[2] + 0.0722 * m[3] : NaN; };
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date("2026-12-09T18:30:00+09:00"), { deviceScaleFactor: 1 });
  await seed(p, { todos: TODOS }, "todo"); await p.waitForTimeout(900);

  // ① none picked: the offer, at the page's foot right under the list; the search first under the head
  let c = await card(p), g = await geo(p);
  // (its words past the morning, 「きょうやるToDoを選ぶと、それだけを表示して集中できます。」: taken out at the user's call,
  // 2026-12-09, todofocusnowords)
  ok(!!c && c.startsWith("きょうやる") && !c.includes("きょうやるToDoを選ぶと、それだけを表示して集中できます。") && c.includes("きょうやるを選ぶ") && !c.includes("きょうは選ばない"), "① the offer to pick (its words past the morning taken out; きょうは選ばない beside it till 2026-12-09)", c);
  ok(g.last === "tdFocusCard" && g.order[0] === "todoSearchBox" && g.order.slice(-2).join() === FOOT, "① at the page's foot, right under the list; the search first under the head", g.order);
  ok(!!g.card && !!g.list && g.card.top - (g.foot || g.list).bottom >= 28 && g.card.top - (g.foot || g.list).bottom <= 36, "① room over it (as it had under it, over the search)", g);
  ok(!!g.search && !!g.list && g.search.top < g.list.top && g.list.bottom <= g.card.top, "① the list over it", g);
  await toEnd(p); g = await geo(p);
  ok(clear(g) && !!g.parts && !!g.fab, "① at the end of the page: wholly in sight, over the bar at the foot and the ＋", g);

  // ② きょうやるを選ぶ pressed there: the sheet; two picked in it
  await p.locator("#tdFocusCard button", { hasText: "きょうやるを選ぶ" }).click(); await p.waitForTimeout(700);
  ok((await p.evaluate(() => document.getElementById("sheetTitle").textContent)) === "きょうやるを選ぶ", "② pressed at the foot: the sheet to pick");
  for (const id of ["b", "c"]) { await p.click(`[data-pick="${id}"]`); await p.waitForTimeout(300); }
  await p.evaluate(() => { const s = document.getElementById("daySheet"); if (s.open) s.close(); }); await p.waitForTimeout(600);
  c = await card(p); g = await geo(p);
  ok(!!c && c.startsWith("きょうやる 0/2") && c.includes("きょうやるだけ表示") && !c.includes("選び直す"), "② picked: how far, its button (選び直す beside it: taken out, 2026-12-21)", c);
  ok(g.last === "tdFocusCard" && g.order[0] === "todoSearchBox" && g.order.slice(-2).join() === FOOT, "② still at the foot", g.order);
  let r = await rows(p);
  ok(!r.includes("b") && !r.includes("c") && r.includes("a") && r.includes("d"), "② today's out of the list, as before", r);
  await toEnd(p); g = await geo(p);
  ok(clear(g), "② at the end: wholly in sight", g);

  // ③ きょうやるだけ表示 pressed there: today's alone, from the top; the card over them, at the page's top (the user's call,
  // 2026-12-21; under them till then) (how far as a bar, すべてのToDoに戻る; its line of the day and how many done taken out
  // at the user's call, 2026-12-21)
  await p.locator("#tdFocusCard button", { hasText: "きょうやるだけ表示" }).click(); await p.waitForTimeout(1200);
  c = await card(p); g = await geo(p); r = await rows(p);
  ok(r.sort().join() === "b,c", "③ today's alone", r);
  ok(!!c && c.includes("すべてのToDoに戻る") && !c.includes("12月9日") && !c.includes("件中") && c.includes("選び直す") && !c.includes("きょうの時間割"), "③ the card: its buttons (the day and how many done: taken out, 2026-12-21; きょうの時間割: taken out, 2026-12-18)", c);
  ok(g.y === 0 && g.order[0] === "tdFocusCard" && g.order[g.order.length - 1] === "todoList" && !!g.list && !!g.card && g.card.bottom <= g.list.top, "③ from the top: the card first, today's under it (under them till 2026-12-21)", g);
  ok(clear(g) && !g.parts, "③ (two of them) the card in sight as it opens, the bar at the foot put away", g);

  // ④ すべてのToDoに戻る pressed there: the list as it was, the card at the foot again
  await p.locator("#tdFocusCard button", { hasText: "すべてのToDoに戻る" }).click(); await p.waitForTimeout(1000);
  c = await card(p); g = await geo(p);
  ok(!!c && c.startsWith("きょうやる 0/2") && g.order[0] === "todoSearchBox" && g.last === "tdFocusCard" && g.order.slice(-2).join() === FOOT, "④ back: the card at the foot again", { c, o: g.order });

  // ⑤ 完了 (the bar at the foot): no card, as before; すべて: there again
  await p.locator("#todoParts button", { hasText: "完了" }).click(); await p.waitForTimeout(700);
  ok((await card(p)) === null, "⑤ 完了: no card");
  await p.locator("#todoParts button", { hasText: "すべて" }).click(); await p.waitForTimeout(700);
  g = await geo(p);
  ok((await card(p))?.startsWith("きょうやる 0/2") && g.order.slice(-2).join() === FOOT, "⑤ すべて: at the foot again", g.order);

  // ⑥ words looked for: no card, as before; cleared, there again
  await p.fill("#todoSearch", "母"); await p.waitForTimeout(500);
  ok((await card(p)) === null, "⑥ looking: no card");
  await p.fill("#todoSearch", ""); await p.waitForTimeout(500);
  g = await geo(p);
  ok(g.order.slice(-2).join() === FOOT, "⑥ cleared: at the foot again", g.order);
  const ts = await ls(p, "todos");
  ok(ts.length === 4 && ts.filter((t) => t.today === "2026-12-09").map((t) => t.id).sort().join() === "b,c" && !ts.some((t) => t.done), "the two picked kept; nothing else changed", ts.map((t) => [t.id, t.today, t.done]));

  // ⑦ none picked again: the offer at the foot again (its きょうは選ばない, the card gone for the day, nothing left in its place:
  // taken out at the user's call, 2026-12-09, todopicknoskip)
  await p.evaluate(({ P }) => { const ts = JSON.parse(localStorage.getItem(P + "todos")); for (const t of ts) delete t.today; localStorage.setItem(P + "todos", JSON.stringify(ts)); localStorage.removeItem(P + "tdFocus"); }, { P });
  await p.reload(); await p.waitForTimeout(900);
  c = await card(p); g = await geo(p);
  ok(!!c && c.includes("きょうやるを選ぶ") && !c.includes("きょうは選ばない") && g.order.slice(-2).join() === FOOT, "⑦ none picked: the offer again at the foot, no きょうは選ばない", { c, o: g.order });
  ok(p.errs.length === 0, "no errors", p.errs);
  await p.context().close();

  // ⑧ a narrow phone in the dark, in the morning: at the foot, inside the page, its buttons inside it, its colour dark, in
  // sight at the end (its words, 「おはようございます。…」: taken out at the user's call, 2026-12-09, todonomorning)
  const q = await phone(b, new Date("2026-12-09T08:30:00+09:00"), { deviceScaleFactor: 1, viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  await seed(q, { todos: TODOS }, "todo"); await q.waitForTimeout(900);
  c = await card(q); g = await geo(q);
  ok(!!c && c.includes("きょうやるを選ぶ") && !c.includes("おはようございます") && g.last === "tdFocusCard" && g.order[0] === "todoSearchBox" && g.order.slice(-2).join() === FOOT, "⑧ 320, dark, in the morning (its words: taken out, 2026-12-09): at the foot", { c, o: g.order });
  const fit = await q.evaluate(() => {
    const box = document.getElementById("tdFocusCard"), c = box.getBoundingClientRect();
    const inside = [...box.querySelectorAll("button")].every((x) => { const b = x.getBoundingClientRect(); return b.left >= c.left - 0.5 && b.right <= c.right + 0.5 && b.top >= c.top - 0.5 && b.bottom <= c.bottom + 0.5; });
    return { l: Math.round(c.left), r: Math.round(c.right), inside, bg: getComputedStyle(box).backgroundColor, sw: document.documentElement.scrollWidth, iw: innerWidth };
  });
  ok(fit.l >= 16 && fit.r <= 304 && fit.inside && fit.sw <= fit.iw, "⑧ inside the page, its buttons inside it", fit);
  ok(lum(fit.bg) < 0.3, "⑧ its colour: dark", fit.bg);
  await toEnd(q); g = await geo(q);
  ok(clear(g) && !!g.parts && !!g.fab, "⑧ at the end: wholly in sight, over the bar at the foot and the ＋", g);
  ok(q.errs.length === 0, "⑧ no errors", q.errs);
  await q.context().close();

  // ⑨ a computer's window (no ＋ at the foot): right under the list, with the room over it
  const w = await phone(b, new Date("2026-12-09T18:30:00+09:00"), { deviceScaleFactor: 1, viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false });
  await seed(w, { todos: TODOS }, "todo"); await w.waitForTimeout(900);
  g = await geo(w);
  ok(!!g.card && !g.fab && g.last === "tdFocusCard" && g.order[0] === "todoSearchBox" && g.order.slice(-2).join() === "todoList,tdFocusCard", "⑨ a computer: under the list", g.order);
  ok(!!g.card && !!g.list && g.card.top - (g.foot || g.list).bottom >= 28 && g.card.top - (g.foot || g.list).bottom <= 36, "⑨ with the room over it", g);
  ok(w.errs.length === 0, "⑨ no errors", w.errs);
  await w.context().close();

  await b.close();
  console.log(fails ? `FAILED ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
