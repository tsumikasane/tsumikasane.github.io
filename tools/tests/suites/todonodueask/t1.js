// ToDo (the user's call, 2026-12-13: 「「期限なしを整理する（2 件）」機能を削除して」): その他 has no 「期限なしを整理する（○ 件）」
// even with ToDos that have no 期限, and できることの一覧 no 期限なしを整理する row. その他's others stay (かかる時間をまとめて入れる,
// リストの成績), and so does 期限切れを片づける's like (not touched here). The ToDos with no 期限 are kept as they were (no 期限,
// not done). No sideways scroll at 320 wide; no errors; the real notification server never asked. The ToDos are made up
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-13", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const DATA = () => ({
  todos: [
    { id: "a", text: "例のレポート", done: false, due: "", createdAt: T0 },
    { id: "b", text: "単語", done: false, due: "", mins: 30, createdAt: T0 + 1 },
    { id: "c", text: "例の買いもの", done: false, due: "2026-12-15", createdAt: T0 + 2 },
  ],
});
// その他: its items (the menu opened, then closed)
async function menu(p) {
  await p.click("#todoMore"); await wait(p, 400);
  const m = await p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim()));
  await p.keyboard.press("Escape"); await wait(p, 400);
  return m;
}
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
async function device(b, width = 393, o = {}) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width, height: 852 }, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA(), "todo"); await wait(p, 800);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. その他: no 期限なしを整理する with two ToDos of no 期限; かかる時間をまとめて入れる and リストの成績 still
  let m = await menu(p);
  ok(m.length > 0 && !m.some((t) => t.includes("期限なしを整理")), "1. その他: no 期限なしを整理する", m);
  ok(m.some((t) => t.startsWith("かかる時間をまとめて入れる")) && m.includes("リストの成績") && m.includes("できることの一覧"), "1. その他's others kept", m);
  ok(!(await p.evaluate(() => document.getElementById("todoMenu").open)), "1. その他 closed again");

  // 2. できることの一覧: no 期限なしを整理する; 整理する's others there
  await p.click("#todoMore"); await wait(p, 400);
  await p.locator("#todoMenuGroup button", { hasText: "できることの一覧" }).first().click(); await wait(p, 900);
  const guide = await p.evaluate(() => document.getElementById("tdPanelBody")?.textContent || ""); // hidden parts too
  ok(guide.length > 0 && !guide.includes("期限なしを整理") && !guide.includes("1件ずつ期限を付けます"), "2. できることの一覧: no 期限なしを整理する");
  ok(guide.includes("整理する") && guide.includes("かかる時間をまとめて入れる"), "2. its others kept", guide.slice(0, 300));
  for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); }

  // 3. the ToDos as they were (those with no 期限 still none, not done); no errors, the real notification server never asked
  const todos = await ls(p, "todos");
  const ta = todos.find((t) => t.id === "a"), tb = todos.find((t) => t.id === "b"), tc = todos.find((t) => t.id === "c");
  ok(todos.length === 3 && ta && !ta.due && !ta.done && !ta.someday && tb && !tb.due && !tb.done && tc && tc.due === "2026-12-15", "3. the ToDos as they were", todos);
  ok(!p.errs.length && !p.real.length, "3. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 4. 320 wide and dark: その他 without it; no sideways scroll
  const q = await device(b, 320, { colorScheme: "dark" });
  m = await menu(q);
  ok(m.length > 0 && !m.some((t) => t.includes("期限なしを整理")), "4. 320 wide: その他 without 期限なしを整理する", m);
  ok((await side(q)) <= 0 && !q.errs.length && !q.real.length, "4. 320 wide: no sideways scroll, no errors", { side: await side(q), errs: q.errs });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
