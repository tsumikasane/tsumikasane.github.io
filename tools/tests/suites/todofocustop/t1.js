// ToDo's きょうやる card under きょうやるだけ (the user's calls, 2026-12-21): at the page's top, right under its head, over
// today's (IMG_1530: 「…をページの上に持ってきて」; under them till then), wholly in sight as it opens; in the list, at the
// foot still. Its line of the day and how many done gone (IMG_1531: 「「12月21日（月）・10 件中 0 件完了」の文言を削除して。」),
// its bar (how far, said for a reader), すべてのToDoに戻る and 選び直す kept. A phone and 320 wide in dark alike. No page
// errors; the real notification server never asked. (The ToDos are made up)
const { chromium } = require("playwright");
const { phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const shot = (p, name) => process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
const DAY = "2026-12-21";
const T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const TODOS = [
  { id: "a", text: "例のToDo1", done: false, due: DAY, createdAt: T("2026-12-10"), today: DAY, mins: 30 },
  { id: "b", text: "例のToDo2", done: false, createdAt: T("2026-12-11"), today: DAY },
  { id: "c", text: "例のToDo3", done: false, createdAt: T("2026-12-12") },
  { id: "d", text: "例のToDo4", done: false, createdAt: T("2026-12-13") },
];
const wait = (p, ms) => p.waitForTimeout(ms);
// where the card is: the page's parts shown, in order (its head left out), the boxes, its words and buttons, its bar
const look = (p) => p.evaluate(() => {
  const shown = (x) => !!x && !x.hidden && getComputedStyle(x).display !== "none" && x.getClientRects().length > 0;
  const r = (x) => { if (!shown(x)) return null; const b = x.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right) }; };
  const sec = document.getElementById("sec-todo"), box = document.getElementById("tdFocusCard"), head = sec.querySelector(":scope > .sec-head");
  const bar = box?.querySelector(".td-fc-bar");
  return {
    focus: sec.classList.contains("td-focus"), order: [...sec.children].filter((x) => shown(x) && !x.matches(".sec-head, .rec-skip-foot")).map((x) => x.id || x.className),
    afterHead: head?.nextElementSibling?.id || "", last: sec.lastElementChild?.id || "",
    card: r(box), list: r(document.getElementById("todoList")), head: r(head), parts: r(document.getElementById("todoParts")),
    text: shown(box) ? box.innerText.replace(/\s+/g, " ").trim() : "", lines: box ? box.querySelectorAll(".td-fc-text").length : -1,
    buttons: [...(box?.querySelectorAll("button") || [])].map((x) => x.textContent.trim()),
    bar: bar ? bar.getAttribute("aria-label") + "|" + (bar.querySelector("i")?.style.width || "") : null,
    rows: [...document.querySelectorAll("#todoList > li [data-check]")].map((x) => x.dataset.check).sort().join(),
    ih: innerHeight, iw: innerWidth, y: Math.round(scrollY), side: document.documentElement.scrollWidth - innerWidth,
  };
});
async function device(b, o = {}) {
  const p = await phone(b, new Date(`${DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = []; p.errs = [];
  p.on("pageerror", (e) => p.errs.push(e.message));
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { todos: TODOS }, "todo"); await wait(p, 1000);
  return p;
}
const clean = (p, m) => ok(!p.errs.length && !p.real.length, m + ": no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
const atTop = (g) => g.focus && g.afterHead === "tdFocusCard" && g.order[0] === "tdFocusCard" && g.order[g.order.length - 1] === "todoList" && !!g.card && !!g.list && !!g.head
  && g.card.top >= g.head.bottom && g.card.bottom <= g.list.top;
const atFoot = (g) => !g.focus && g.last === "tdFocusCard" && g.order.slice(-2).join() === "todoList,tdFocusCard" && !!g.card && !!g.list && g.list.bottom <= g.card.top;
const noLine = (g) => g.lines === 0 && !/12月21日|件中|のこり|月）|（月/.test(g.text);
async function run(p, m) {
  // ① in the list: the card at the foot, under the list
  let g = await look(p);
  ok(atFoot(g), `${m} ①: in the list, the card at the page's foot, under the list (as before)`, g);
  await p.locator("#tdFocusCard").scrollIntoViewIfNeeded(); await wait(p, 300);
  // ② きょうやるだけ表示: today's alone, the card at the page's top over them, wholly in sight from the top
  await p.locator("#tdFocusCard button", { hasText: "きょうやるだけ表示" }).click(); await wait(p, 1200);
  g = await look(p);
  ok(g.rows === "a,b", `${m} ②: today's alone`, g.rows);
  ok(atTop(g), `${m} ②: the card at the page's top, right under its head, over today's`, g);
  ok(g.y === 0 && !!g.card && g.card.top >= 0 && g.card.bottom <= g.ih && g.card.top <= 200, `${m} ②: from the top, the card wholly in sight as it opens`, g);
  ok(!!g.card && !!g.list && g.list.top - g.card.bottom >= 8 && g.list.top - g.card.bottom <= 40, `${m} ②: some room between it and today's`, { card: g.card, list: g.list });
  ok(noLine(g), `${m} ②: no line of the day and how many done (taken out, 2026-12-21)`, g.text);
  ok(g.text.startsWith("きょうやる") && g.buttons.join() === "すべてのToDoに戻る,選び直す", `${m} ②: its head, すべてのToDoに戻る and 選び直す kept`, { t: g.text, b: g.buttons });
  ok(g.bar === "2 件中 0 件完了|0%", `${m} ②: its bar kept, how far said for a reader`, g.bar);
  ok(g.side <= 0 && !!g.card && g.card.left >= 0 && g.card.right <= g.iw, `${m} ②: nothing out sideways`, { side: g.side, card: g.card });
  await shot(p, `todofocustop-${m.replace(/\W+/g, "-")}-focus`);
  // ③ one checked off: its bar moves, the card stays at the top, still without the line
  await p.click('#todoList [data-check="a"]'); await wait(p, 700);
  g = await look(p);
  ok(atTop(g) && g.bar === "2 件中 1 件完了|50%" && noLine(g), `${m} ③: one done: its bar half, at the top still, no line`, g);
  // ④ opened again (kept for the day): at the top again
  await p.reload(); await wait(p, 1200);
  g = await look(p);
  ok(atTop(g) && noLine(g), `${m} ④: opened again under きょうやるだけ: at the top`, g);
  // ⑤ すべてのToDoに戻る: the list as it was, the card at the foot again
  await p.locator("#tdFocusCard button", { hasText: "すべてのToDoに戻る" }).click(); await wait(p, 1000);
  g = await look(p);
  ok(atFoot(g) && g.text.startsWith("きょうやる 1/2") && g.buttons.join() === "きょうやるだけ表示", `${m} ⑤: back in the list, the card at the foot again`, g);
  // ⑥ under きょうやるだけ again, then back: no card left twice, the page's parts in their order
  await p.locator("#tdFocusCard").scrollIntoViewIfNeeded(); await wait(p, 300);
  await p.locator("#tdFocusCard button", { hasText: "きょうやるだけ表示" }).click(); await wait(p, 1000);
  g = await look(p);
  const one = await p.evaluate(() => document.querySelectorAll("#tdFocusCard").length);
  ok(atTop(g) && one === 1, `${m} ⑥: again: at the top, one card`, { g, one });
}
(async () => {
  const b = await chromium.launch();
  let p = await device(b);
  await run(p, "1. phone");
  clean(p, "1");
  await p.context().close();
  p = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await run(p, "2. 320 dark");
  clean(p, "2");
  await p.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
