// ToDo (the user's call, 2026-12-13: 「「間に合うかチェック」機能を削除して」): with ToDos due tomorrow that need more than
// the free time till then, その他 has no 「間に合うかチェック」 (ぜんぶ showing or on a list's tab), there is no 「間に合わないかも」
// card over the list, and the gear's ページに出すもの has no 間に合うかチェック switch (the other switches kept). Kept:
// その他's other items (できることの一覧, 「…」をチェックリストにする), the week's 1か月 (its load by かかる時間), a switch
// turned off before (td9Show's risk) and the ToDos as they were. No sideways scroll at 320 wide; no errors; the real
// notification server never asked. The ToDos and list are made up
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-13", NEXT = "2026-12-14", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const DATA = () => ({
  todos: [
    { id: "a", text: "例のレポート", done: false, due: NEXT, mins: 600, createdAt: T0 },
    { id: "b", text: "単語", done: false, due: NEXT, mins: 600, createdAt: T0 + 1 },
    { id: "c", text: "例の目標", done: false, due: NEXT, mins: 600, listId: "l1", createdAt: T0 + 2 },
  ],
  todoLists: [{ id: "l1", name: "ゼミ", createdAt: T0 }],
  settings: [{ id: "td9Show", off: ["risk"], updatedAt: T0 }],
});
async function menu(p) {
  await p.click("#todoMore"); await wait(p, 400);
  const m = await p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim()));
  await p.keyboard.press("Escape"); await wait(p, 400);
  return m;
}
const shut = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const noRisk = (m) => m.length > 0 && !m.some((t) => t.includes("間に合う"));
const page = (p) => p.evaluate(() => document.getElementById("sec-todo")?.innerText || "");
async function device(b, width = 393, o = {}) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width, height: 852 }, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA(), "todo"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. no 間に合わないかも over the list, though tomorrow's ToDos need more than the free time
  ok(!(await p.$("#td5RiskCard")) && !(await page(p)).includes("間に合わないかも"), "1. no 間に合わないかも over the list");
  // with the switch turned on again (td9Show without risk), still none
  await p.evaluate((P) => localStorage.setItem(P + "settings", JSON.stringify([{ id: "td9Show", off: [], updatedAt: Date.now() }])), P);
  await p.reload(); await wait(p, 1200);
  ok(!(await p.$("#td5RiskCard")) && !(await page(p)).includes("間に合わないかも"), "1. none with every card shown either");
  await p.evaluate((P) => localStorage.setItem(P + "settings", JSON.stringify([{ id: "td9Show", off: ["risk"], updatedAt: Date.now() }])), P);
  await p.reload(); await wait(p, 1200);

  // 2. ぜんぶ's その他: no 間に合うかチェック; the others kept
  let m = await menu(p);
  ok(noRisk(m), "2. その他 (ぜんぶ): no 間に合うかチェック", m);
  ok(m.includes("できることの一覧") && m.includes("きょうやるを選ぶ"), "2. その他's others kept", m);

  // 3. a list's tab: none there either; 「ゼミ」をチェックリストにする kept
  await p.click('#todoTabs .td-tab[data-list="l1"]'); await wait(p, 600);
  m = await menu(p);
  ok(noRisk(m) && m.includes("「ゼミ」をチェックリストにする"), "3. ゼミ's その他: no 間に合うかチェック; チェックリストにする kept", m);
  await p.click('#todoTabs .td-tab:not([data-list]):not(.add), #todoTabs [data-list=""]'); await wait(p, 600);

  // 4. the gear's ページに出すもの: no 間に合うかチェック switch; the others kept
  await p.click("#todoSettings"); await wait(p, 900);
  const sw = await p.evaluate(() => [...document.querySelectorAll("#td9ShowList li label")].map((x) => x.textContent.trim()));
  ok(sw.length > 3 && !sw.some((x) => x.includes("間に合う")) && ["きょうやる", "今週やる", "繰り返しの提案"].every((w) => sw.includes(w)), "4. ページに出すもの: no 間に合うかチェック, the others kept", sw);
  ok(!(await p.$("#td9Show_risk")), "4. no switch for it");
  await shut(p);

  // 5. the week's 1か月 kept, the days with ToDos drawn
  await p.click("#todoWeek"); await wait(p, 700);
  await p.locator(".td5-week-seg button", { hasText: "1か月" }).click(); await wait(p, 500);
  ok((await p.$$(".td5-cal-c")).length > 0, "5. 1か月 kept, its days drawn");
  await shut(p);

  // 6. kept: the switch turned off before and the ToDos; no errors, the real notification server never asked
  const st = (await ls(p, "settings")).find((x) => x.id === "td9Show"), todos = await ls(p, "todos");
  ok(st && Array.isArray(st.off) && st.off.includes("risk"), "6. the switch turned off before kept as it was", st);
  ok(todos.length === 3 && todos.every((t) => !t.done && t.mins === 600 && t.due === NEXT), "6. the ToDos as they were", todos);
  ok(!p.errs.length && !p.real.length, "6. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 7. 320 wide and dark: no card, その他 without it, no sideways scroll
  const q = await device(b, 320, { colorScheme: "dark" });
  m = await menu(q);
  ok(noRisk(m) && !(await page(q)).includes("間に合わないかも"), "7. 320 wide: no 間に合うかチェック, no card", m);
  ok((await side(q)) <= 0 && !q.errs.length && !q.real.length, "7. 320 wide: no sideways scroll, no errors", { side: await side(q), errs: q.errs });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
