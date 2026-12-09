// ToDo (the user's call, 2026-12-09: 「Todoのその他の「並べ替える」のボタンを削除し、長押しすれば並べ替えれるような機能を
// 実装して」): その他 has no 並べ替える (the others kept). A row still to do, held down, is lifted (no menu yet); moved up
// or down and let go, it takes its place under its heading (kept as rank, and after a reload), 順番を変えました said,
// nothing else changed, no menu nor sheet; held still and let go, its menu as the hold gave it before. A row alone under
// its heading, or while words are looked for: its menu at once, as before. A long list: a flick scrolls the page, a row
// held and moved doesn't. The mouse: held and moved, the same; held still, its click (the sheet); the right button, the
// menu. A quick tap opens the sheet as before; できることの一覧's 並べ替え 「長押しして上下に動かす」. No sideways scroll at
// 320 wide; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-09", T = (d) => Date.parse(`${d}T09:00:00+09:00`);
const DATA = () => ({
  todos: [
    { id: "a", text: "レポートを出す", done: false, due: DAY, createdAt: T("2026-12-01") },
    { id: "b", text: "洗濯", done: false, createdAt: T("2026-12-02") },
    { id: "c", text: "英単語 50語", done: false, memo: "週末に", createdAt: T("2026-12-03") },
    { id: "d", text: "母に電話", done: false, memo: "週末", createdAt: T("2026-12-04") },
    { id: "e", text: "図書館の本を返す", done: false, createdAt: T("2026-12-05") },
  ],
});
const LONG = () => ({ todos: Array.from({ length: 16 }, (_, i) => ({ id: "f" + i, text: "宿題 " + (i + 1), done: false, createdAt: T("2026-12-01") + i * 1000 })) });
// the ToDos in the list, top to bottom; a row's middle on the screen
const ids = (p) => p.evaluate(() => [...document.querySelectorAll("#todoList [data-check]")].map((c) => c.dataset.check).join(" "));
const box = (p, id) => p.locator(`#todoList [data-check="${id}"]`).evaluate((c) => { const r = c.closest("li").getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; });
// the row lifted (its shadow), the menu (its head), the sheet, rows moved aside, the old ≡ and its head
const state = (p) => p.evaluate(() => {
  const up = document.querySelector("#todoList li.lifted");
  return { lifted: up?.querySelector("[data-check]")?.dataset.check ?? null, shadow: up ? getComputedStyle(up).boxShadow : "none",
    menu: document.getElementById("todoMenu").open, head: document.getElementById("todoMenuMsg")?.textContent ?? "", sheet: document.getElementById("daySheet").open,
    moved: [...document.querySelectorAll("#todoList > li")].filter((li) => li.style.transform).length, dragging: document.getElementById("todoList").classList.contains("dragging"),
    grips: document.querySelectorAll("#todoList .td-grip").length, sortHead: !!document.getElementById("tdSortHead")?.checkVisibility?.() };
});
const msg = (p) => p.evaluate(() => document.querySelector("#status.show, #sheetStatus.show")?.textContent ?? "");
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const sheetShut = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
const menuShut = async (p) => { if (await p.evaluate(() => document.getElementById("todoMenu").open)) { await p.keyboard.press("Escape"); await wait(p, 400); } };
const look = (p, q) => p.evaluate((q) => { const i = document.getElementById("todoSearch"); i.value = q; i.dispatchEvent(new Event("input", { bubbles: true })); }, q).then(() => wait(p, 500));
// その他's items: the menu opened, then closed
async function more(p) {
  await p.click("#todoMore"); await wait(p, 400);
  const items = await p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim()));
  await menuShut(p);
  return items;
}
// a finger on the screen (touch as the phone has it)
async function finger(p) {
  const c = await p.context().newCDPSession(p);
  const t = (type, pts) => c.send("Input.dispatchTouchEvent", { type, touchPoints: pts });
  return {
    t,
    hold: async (at, ms = 650) => { await t("touchStart", [{ x: at.x, y: at.y }]); await wait(p, ms); },
    move: async (at, dy, steps = 8) => { for (let k = 1; k <= steps; k++) { await t("touchMove", [{ x: at.x, y: at.y + (dy * k) / steps }]); await wait(p, 30); } },
    up: async (ms = 700) => { await t("touchEnd", []); await wait(p, ms); },
    tap: async (at) => { await t("touchStart", [{ x: at.x, y: at.y }]); await wait(p, 60); await t("touchEnd", []); await wait(p, 800); },
    flick: async (at, dy) => { await t("touchStart", [{ x: at.x, y: at.y }]); for (let k = 1; k <= 10; k++) { await t("touchMove", [{ x: at.x, y: at.y + (dy * k) / 10 }]); await wait(p, 20); } await t("touchEnd", []); await wait(p, 800); },
  };
}
async function device(b, o = {}) {
  const p = await phone(b, new Date(`${DAY}T18:30:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
const clean = (p) => !p.errs.length && !p.real.length;
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  await seed(p, DATA(), "todo"); await wait(p, 800);

  // 1. その他: no 並べ替える; the others kept
  const m = await more(p);
  ok(m.length > 3 && !m.some((w) => w.includes("並べ替え")), "1. その他: no 並べ替える", m);
  ok(["きょうの時間割を作る", "完了のふりかえり", "できることの一覧"].every((w) => m.includes(w)), "1. the others kept", m);

  // 2. b held down: lifted, no menu yet; no ≡ nor its head
  let f = await finger(p);
  ok((await ids(p)) === "a b c d e", "2. as they were: a (きょう), then b c d e (期限なし)", await ids(p));
  const B = await box(p, "b"), D = await box(p, "d");
  await f.hold(B);
  let s = await state(p);
  ok(s.lifted === "b" && s.shadow !== "none" && !s.menu && !s.sheet, "2. b held down: lifted (its shadow), no menu yet", s);
  ok(!s.grips && !s.sortHead, "2. no ≡ nor 並べ替え's head (終わる)", s);

  // 3. moved down below d and let go: c d b e, kept as ranks; nothing else changed; no menu nor sheet
  await f.move(B, D.y - B.y + 10);
  s = await state(p);
  ok(s.dragging && s.lifted === "b" && s.moved >= 2, "3. moved down: it goes with the finger, those it passes make room", s);
  await f.up();
  s = await state(p);
  ok((await ids(p)) === "a c d b e", "3. let go below d: c d b e", await ids(p));
  const td = await ls(p, "todos"), ranks = (xs) => xs.map((t) => t.id + ":" + (t.rank ?? "-")).join(" "), rest = (xs) => J(xs.map((t) => [t.id, t.text, !!t.done, t.due || "", t.memo || "", t.createdAt]));
  ok(ranks(td) === "a:- b:3 c:1 d:2 e:4", "3. kept as their ranks under 期限なし (a, under きょう, as it was)", ranks(td));
  ok(rest(td) === rest(DATA().todos), "3. nothing else changed", td);
  const said = await msg(p);
  ok(said.includes("順番を変えました") && !s.menu && !s.sheet && !s.lifted && !s.moved && !s.dragging, "3. 順番を変えました; no menu nor sheet, nothing left lifted or moved aside", { said, s });

  // 4. the order kept, opened again
  await p.reload(); await wait(p, 900);
  ok((await ids(p)) === "a c d b e", "4. after a reload, the same order", await ids(p));

  // 5. e held and moved up above c: e c d b
  f = await finger(p);
  const E = await box(p, "e"), C = await box(p, "c");
  await f.hold(E); await f.move(E, C.y - E.y - 10); await f.up();
  ok((await ids(p)) === "a e c d b", "5. e held and moved up above c: e c d b", await ids(p));

  // 6. c held still and let go: its menu, as the hold gave it before; no sheet, the order as it was
  await f.hold(await box(p, "c"));
  s = await state(p);
  ok(s.lifted === "c" && !s.menu, "6. c held: lifted", s);
  await f.up(500);
  s = await state(p);
  ok(s.menu && s.head.includes("英単語 50語") && !s.sheet && !s.lifted && (await ids(p)) === "a e c d b", "6. let go where it was: its menu, no sheet, the order as it was", s);
  await menuShut(p);

  // 7. a, alone under きょう, held: its menu at once (nothing to move among), not lifted
  await f.hold(await box(p, "a"));
  s = await state(p);
  ok(s.menu && s.head.includes("レポートを出す") && !s.lifted, "7. a, alone under きょう, held: its menu at once, as before", s);
  await f.up(400); await menuShut(p);

  // 8. words looked for: c held, its menu at once; the words taken away, the list as it was
  await look(p, "週末");
  ok((await ids(p)).split(" ").sort().join(" ") === "c d", "8. 週末 looked for: c and d", await ids(p));
  await f.hold(await box(p, "c"));
  s = await state(p);
  ok(s.menu && s.head.includes("英単語 50語") && !s.lifted, "8. while words are looked for, c held: its menu at once, as before", s);
  await f.up(400); await menuShut(p);
  await look(p, "");
  ok((await ids(p)) === "a e c d b", "8. the words taken away: the list as it was", await ids(p));

  // 9. a quick tap: its sheet, as before
  await f.tap(await box(p, "d"));
  s = await state(p);
  ok(s.sheet && !s.menu && !s.lifted, "9. a quick tap on d: its sheet, as before", s);
  await sheetShut(p);

  // 10. できることの一覧: 整理する's 並べ替え 「長押しして上下に動かす」
  await p.click("#todoMore"); await wait(p, 400);
  await p.locator("#todoMenuGroup button", { hasText: "できることの一覧" }).first().click(); await wait(p, 900);
  const guide = await p.evaluate(() => document.getElementById("tdPanelBody")?.innerText || "");
  const at = guide.indexOf("整理する");
  ok(at >= 0 && /\n並べ替え\n長押しして上下に動かす\n/.test(guide) && !/並べ替え\n「その他」/.test(guide), "10. できることの一覧: 並べ替え 「長押しして上下に動かす」", guide.slice(at, at + 160));
  await sheetShut(p);
  ok(clean(p), "10. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 11. a long list: a flick scrolls the page; a row held and moved doesn't, and takes its place
  const q = await device(b);
  await seed(q, LONG(), "todo"); await wait(q, 900);
  const g = await finger(q), y0 = await q.evaluate(() => scrollY);
  await g.flick({ x: 200, y: 600 }, -250);
  const y1 = await q.evaluate(() => scrollY);
  ok(y1 > y0 + 50, "11. a long list: a flick scrolls the page", { y0, y1 });
  const F = await box(q, "f6"), before = (await ids(q)).split(" ");
  await g.hold(F);
  const ys = [];
  for (let k = 1; k <= 6; k++) { await g.t("touchMove", [{ x: F.x, y: F.y - 15 * k }]); await wait(q, 30); ys.push(await q.evaluate(() => scrollY)); }
  await g.up();
  const after = (await ids(q)).split(" ");
  ok(ys.every((y) => y === y1), "11. a row held and moved: the page stays where it was", { y1, ys });
  ok(after.indexOf("f6") < before.indexOf("f6") && J(after.filter((x) => x !== "f6")) === J(before.filter((x) => x !== "f6")), "11. f6 moved up, the others in the order they had", { before, after });
  ok(clean(q), "11. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  // 12. the mouse: held and moved, the same; held still, its click (the sheet); the right button, the menu at once
  const w = await device(b, { hasTouch: false, isMobile: false, viewport: { width: 1200, height: 900 } });
  await seed(w, DATA(), "todo"); await wait(w, 900);
  const Bw = await box(w, "b"), Dw = await box(w, "d");
  await w.mouse.move(Bw.x, Bw.y); await w.mouse.down(); await wait(w, 650);
  s = await state(w);
  ok(s.lifted === "b" && !s.menu, "12. the mouse held down on b: lifted", s);
  await w.mouse.move(Bw.x, Dw.y + 10, { steps: 8 }); await w.mouse.up(); await wait(w, 700);
  s = await state(w);
  ok((await ids(w)) === "a c d b e" && !s.menu && !s.sheet && !s.lifted && !s.moved, "12. moved and let go: c d b e; no menu nor sheet", { ids: await ids(w), s });
  const Cw = await box(w, "c");
  await w.mouse.move(Cw.x, Cw.y); await w.mouse.down(); await wait(w, 650); await w.mouse.up(); await wait(w, 800);
  s = await state(w);
  ok(s.sheet && !s.menu && !s.lifted && (await ids(w)) === "a c d b e", "12. held still and let go: its click, the sheet (no menu); the order as it was", s);
  await sheetShut(w);
  const Cw2 = await box(w, "c");
  await w.mouse.click(Cw2.x, Cw2.y, { button: "right" }); await wait(w, 500);
  s = await state(w);
  ok(s.menu && s.head.includes("英単語 50語") && !s.lifted, "12. the right button: its menu at once", s);
  await menuShut(w);
  ok(clean(w), "12. no page errors, the real notification server never asked", { errs: w.errs, real: w.real });

  // 13. 320 wide: a row lifted, no sideways scroll
  const z = await device(b, { viewport: { width: 320, height: 700 } });
  await seed(z, DATA(), "todo"); await wait(z, 900);
  const h = await finger(z);
  await h.hold(await box(z, "b"));
  s = await state(z);
  const wide = await side(z);
  await h.up(500); await menuShut(z);
  ok(s.lifted === "b" && wide <= 0 && (await side(z)) <= 0, "13. 320 wide: b lifted, no sideways scroll", { s, wide });
  ok(clean(z), "13. no page errors, the real notification server never asked", { errs: z.errs, real: z.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
