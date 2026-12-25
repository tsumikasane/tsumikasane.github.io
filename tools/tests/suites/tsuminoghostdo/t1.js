// つみかさね (the user's call, 2026-12-25, IMG_1813, tools/REMOVED.md): the dashed block of a ToDo not done yet, pressed: its
// 「完了にする」 taken out. Kept: its name, when, 「きょう積めるのは あと ○ こ」, 「ToDoを開く」 (pressed, that ToDo's sheet, still not
// done), ルーティーン's 「ルーティーンを開く」, a done block's words with no 完了にする either. The ToDo checked on ToDo's page: its dashed
// block gone and one more block on the stairs. Light; dark 320 wide: nothing out sideways. No errors; the real notification
// server never asked. The records are made up
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-15", T = (d, hm = "12:00") => Date.parse(`${d}T${hm}:00+09:00`);
const JOURNAL = ["2026-12-14", "2026-12-13", "2026-12-12"].map((d) => ({ id: d, date: d, text: "例の日記", createdAt: T(d, "22:00") }));
const TODOS = [{ id: "t1", text: "例のToDo1", done: false, due: today, createdAt: T("2026-12-10") }];
const ROUTINES = [{ id: "r1", name: "例の項目", createdAt: T("2026-12-01") }];
const wait = (p, ms) => p.waitForTimeout(ms);
const todosOf = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "todos") || "[]"), P);
const look = (p) => p.evaluate(() => {
  const vis = (e) => !!e && !e.hidden && e.getClientRects().length > 0, acts = [...document.querySelectorAll(".tsumi-acts button")].filter(vis), said = document.querySelector(".tsumi-said"), card = said.closest(".card").getBoundingClientRect();
  return { tip: document.getElementById("tsumiTip").textContent.replace(/\s+/g, " ").trim(), acts: acts.map((x) => x.textContent.trim()), left: !!document.getElementById("tsumiGhostDo"),
    inside: acts.every((x) => { const r = x.getBoundingClientRect(); return r.left >= card.left && r.right <= card.right; }), side: document.documentElement.scrollWidth - innerWidth };
});
// the dashed block named by the mouse over it (the stairs' label: 「ToDo きょう積める」, 「ルーティーン きょうのルーティーン」), then pressed
async function pressGhost(p, words = "きょう積める") {
  const box = await p.evaluate(() => { const r = document.getElementById("tsumiCanvas").getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  for (let y = box.h - 6; y > 4; y -= 12) for (let x = 6; x < box.w - 4; x += 12) {
    await p.mouse.move(box.x + x, box.y + y);
    if (await p.evaluate((w) => { const l = document.getElementById("tsumiHover"); return !!l && !l.hidden && l.textContent.includes(w); }, words)) { await p.mouse.click(box.x + x, box.y + y); await wait(p, 600); return true; }
  }
  return false;
}
// ▶ until the words say this
async function goTo(p, words) {
  for (let i = 0; i < 8; i++) {
    if ((await look(p)).tip.includes(words)) return true;
    if (await p.locator("#tsumiNext").getAttribute("aria-disabled") === "true") return false;
    await p.click("#tsumiNext"); await wait(p, 350);
  }
  return false;
}
async function one(b, n, opts) {
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1, ...opts });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { journal: JOURNAL, todos: TODOS, routines: ROUTINES }, "tsumi"); await wait(p, 1200);
  // 1. a done block: its words, no 完了にする
  let s = await look(p);
  ok(!s.left && !s.acts.includes("完了にする"), `${n}: 1. a done block shown: no 「完了にする」`, s);
  // 2. the ToDo's dashed one
  let found = await pressGhost(p); s = await look(p);
  ok(found && s.tip.includes("例のToDo1") && s.tip.includes("期限はきょう") && s.tip.includes("きょう積めるのは あと 2 こ") && s.acts.includes("ToDoを開く") && !s.acts.includes("完了にする") && s.inside && s.side <= 0, `${n}: 2. the ToDo's dashed block: its words and 「ToDoを開く」; no 「完了にする」`, { found, ...s });
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${opts.viewport ? 320 : 393}.png` });
  // 3. ToDoを開く: that ToDo's sheet, nothing done by it
  await p.click("#tsumiOpen"); await wait(p, 800);
  const sheet = await p.evaluate(() => { const d = document.querySelector("dialog[open]"); return !!d && [...d.querySelectorAll("input, textarea")].some((x) => x.value === "例のToDo1"); });
  ok(sheet && (await todosOf(p))[0].done === false, `${n}: 3. 「ToDoを開く」: its sheet, still not done`, { sheet });
  await p.keyboard.press("Escape"); await wait(p, 700);
  // 4. today's ルーティーン
  found = await goTo(p, "まだの 1 項目：例の項目"); s = await look(p);
  ok(found && s.acts.includes("ルーティーンを開く") && !s.acts.includes("完了にする"), `${n}: 4. ルーティーン's dashed block: 「ルーティーンを開く」 as before`, { found, ...s });
  // 5. checked on ToDo's page: its dashed block gone, its block on the stairs
  await p.locator('nav [data-tab="todo"], [data-tab="todo"]').first().click(); await wait(p, 700);
  await p.locator('[data-check="t1"]').first().click(); await wait(p, 900);
  ok((await todosOf(p)).some((t) => t.id === "t1" && t.done === true), `${n}: 5. checked on ToDo's page: done`);
  await p.locator('nav [data-tab="tsumi"], [data-tab="tsumi"]').first().click(); await wait(p, 1600);
  s = await look(p);
  // its block is the one shown now; the dashed one left is ルーティーン's, not the ToDo's
  const now = s.tip; let left = false;
  for (let i = 0; i < 6 && !left; i++) { left = await pressGhost(p, "きょうのルーティーン"); if (!left) await wait(p, 700); } // (the block still dropping in)
  s = await look(p);
  ok(now.includes("例のToDo1") && left && s.tip.includes("まだの 1 項目：例の項目") && s.tip.includes("きょうのルーティーン") && !s.tip.includes("例のToDo1"), `${n}: 5. its block on the stairs; the dashed one left is ルーティーン's`, { now, left, tip: s.tip });
  ok(!p.errs.length && !p.real.length, `${n}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
  await p.context().close();
}
(async () => {
  const b = await chromium.launch();
  await Promise.all([one(b, "light", {}), one(b, "dark 320 wide", { colorScheme: "dark", viewport: { width: 320, height: 700 } })]);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
