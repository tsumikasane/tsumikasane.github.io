// ToDo (the user's call, 2026-12-18: 「30、31、32をお願い」, the pending proposals 30–32, tools/REMOVED.md): taken out, the
// whole of each —
// 30 人ごとのToDo's 「次に会う ○・○○ ○:○○」 by each name, and 行に出すものを選ぶ's 「いっしょにやる人・会う日」;
// 31 きょうのしめくくり's 1件ずつ見直す: a row's やめる;
// 32 a done one's menu: もう一度やる (with its きょう・あした・期限なしで).
// Kept: 人ごとのToDo and its headings 「○○（n件）」; the other switches of 行に出すもの; a row's あした・週末・期限なし; one
// cancelled before shown as cancelled (やめた); a done one's やった時間を足す, the done one as it was and no new one; the plans.
// Dark, 320 wide: nothing over the sheet's edge. No page errors, no real push
process.env.URL0 = process.env.URL0 || "http://localhost:8765/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-18";
const T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const DATA = {
  todos: [
    { id: "f", text: "例のToDo1", from: "例の友だち", due: DAY, createdAt: T("2026-12-10") },
    { id: "o", text: "例のToDo2", due: "2026-12-16", createdAt: T("2026-12-11") },
    { id: "g", text: "例のToDo3", due: DAY, createdAt: T("2026-12-12") },
    { id: "d", text: "例のToDo4", done: true, doneAt: T(DAY, "08:00"), due: DAY, createdAt: T("2026-12-13") },
    { id: "x", text: "例のToDo5", done: true, cancelled: true, doneAt: T(DAY, "07:00"), due: DAY, createdAt: T("2026-12-14") },
  ],
  events: [{ id: "e1", title: "例の友だちと例の予定A", date: "2026-12-20", time: "12:00", endTime: "13:00", createdAt: 1 }],
};
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "null"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const guard = async (p) => {
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
};
const menuItems = (p) => p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim()));
const more = async (p, name) => { await p.click("#todoMore"); await wait(p, 400); await p.locator("#todoMenuGroup button", { hasText: name }).first().click(); await wait(p, 900); };
const title = (p) => p.evaluate(() => document.getElementById("sheetTitle").textContent.trim());
const body = (p) => p.evaluate(() => (document.getElementById("tdPanelBody")?.innerText || "").replace(/\s+/g, ""));
const closeSheet = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
const hold = async (p, id) => { await p.evaluate((id) => document.querySelector(`#todoList [data-check="${id}"]`).closest("li").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), id); await wait(p, 500); };
const row = (p, id) => p.evaluate((id) => document.querySelector(`#todoList [data-check="${id}"]`)?.closest("li")?.innerText.replace(/\s+/g, "") ?? null, id);
const rows7 = (p) => p.evaluate(() => [...document.querySelectorAll("#tdPanelBody .td7-close-row")].map((r) => ({ t: r.innerText.replace(/\s+/g, " ").trim(), b: [...r.querySelectorAll("button")].map((x) => x.textContent.trim()) })));
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T20:00:00+09:00`), { deviceScaleFactor: 1 });
  await guard(p);
  await seed(p, DATA, "todo"); await wait(p, 1000);

  // 1. 30: 人ごとのToDo: 例の友だち（1件）, with no 「次に会う」 (the plan with them in the name is there)
  await more(p, "人ごとのToDo");
  let t = await body(p);
  ok((await title(p)) === "人ごとのToDo" && t.includes("例の友だち（1件）") && t.includes("例のToDo1"), "1. 人ごとのToDo: 例の友だち（1件） and its ToDo kept", t.slice(0, 200));
  ok(!t.includes("次に会う") && !(await p.$("#tdPanelBody .td20-meet-head, #tdPanelBody .td20-who")), "1. no 「次に会う」 by the name", t.slice(0, 200));
  await closeSheet(p);
  ok((await ls(p, "events")).length === 1, "1. the plan kept");

  // 2. 30: 行に出すものを選ぶ: no 「いっしょにやる人・会う日」; the others kept
  await more(p, "行に出すものを選ぶ");
  const sw = await p.evaluate(() => [...document.querySelectorAll(".td23-rows input")].map((x) => ({ id: x.id, name: (x.closest("label") || x.parentElement).innerText.trim() })));
  ok((await title(p)) === "行に出すもの" && sw.length >= 10, "2. 行に出すもの: its switches", sw.length);
  ok(!sw.some((x) => x.id === "td23Row-who" || x.name.includes("いっしょにやる人") || x.name.includes("会う日")), "2. no 「いっしょにやる人・会う日」", sw.map((x) => x.name));
  ok(sw.some((x) => x.id === "td23Row-mins"), "2. the others kept (e.g. td23Row-mins)", sw.map((x) => x.id));
  await closeSheet(p);

  // 3. 31: きょうのしめくくり (20:00): 1件ずつ見直す: no やめる on any row; あした・週末・期限なし kept
  ok(await p.isVisible("#td7CloseCard"), "3. the evening's card");
  await p.locator("#td7CloseCard button", { hasText: "1件ずつ見直す" }).click(); await wait(p, 800);
  let rs = await rows7(p);
  ok((await title(p)) === "きょうのしめくくり" && rs.length === 3, "3. one by one: three rows", rs);
  ok(rs.every((r) => !r.b.includes("やめる")) && !(await p.$('.td7-close-row button[aria-label$="をやめる"]')), "3. no やめる on the rows", rs.map((r) => r.b));
  ok(rs.every((r) => r.b.includes("あした") && r.b.includes("週末") && r.b.includes("期限なし")), "3. あした・週末・期限なし kept", rs.map((r) => r.b));
  await p.locator('.td7-close-row button[aria-label="「例のToDo3」をあした"]').click(); await wait(p, 600);
  ok((await ls(p, "todos")).find((x) => x.id === "g").due === "2026-12-19" && (await rows7(p)).length === 2, "3. あした still moves it (and out of the rest)");
  ok((await ls(p, "todos")).filter((x) => x.cancelled).map((x) => x.id).join() === "x", "3. nothing cancelled from here");
  await closeSheet(p);

  // 4. 32: a done one's menu: no もう一度やる; やった時間を足す kept; no new one
  await p.click('#todoParts [data-part="done"]'); await wait(p, 600);
  await p.evaluate(() => [...document.querySelectorAll("#todoList .more-done button")][0]?.click()); await wait(p, 400);
  await hold(p, "d");
  const m = await menuItems(p);
  ok(m.length > 0 && !m.includes("もう一度やる"), "4. a done one's menu: no もう一度やる", m);
  ok(m.includes("やった時間を足す"), "4. やった時間を足す kept", m);
  await p.click("#todoMenuNo"); await wait(p, 400);
  const all = await ls(p, "todos");
  ok(all.length === 5 && all.filter((x) => x.text === "例のToDo4").length === 1 && all.find((x) => x.id === "d").done === true, "4. the done one as it was; no new one", all.map((x) => x.id));

  // 5. one cancelled before: still cancelled, shown as やめた
  const rx = await row(p, "x");
  ok(rx && rx.includes("やめた") && (await ls(p, "todos")).find((x) => x.id === "x").cancelled === true, "5. one cancelled before: shown as やめた", rx);
  ok(!p.errs.length && !p.real.length, "1–5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 6. dark, 320 wide: きょうのしめくくり's one by one, nothing over the edge
  const q = await phone(b, new Date(`${DAY}T20:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  await guard(q);
  await seed(q, DATA, "todo"); await wait(q, 1000);
  await q.locator("#td7CloseCard button", { hasText: "1件ずつ見直す" }).click(); await wait(q, 800);
  const over = await q.evaluate(() => {
    const s = document.getElementById("tdPanelBody"), r = s.getBoundingClientRect();
    return [...s.querySelectorAll(".td7-close-row, .td7-close-row *")].filter((e) => { const x = e.getBoundingClientRect(); return x.width && (x.right > r.right + 1 || x.left < r.left - 1); }).length + (document.documentElement.scrollWidth > innerWidth ? 100 : 0);
  });
  ok((await rows7(q)).length === 3 && over === 0, "6. dark 320: three rows, nothing over the edge", over);
  ok(!q.errs.length && !q.real.length, "6. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
