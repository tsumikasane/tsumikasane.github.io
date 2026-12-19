// ToDo (the user's call, 2026-12-18: 「22、23、24をお願い」, the pending 修正案 23 and 24, tools/REMOVED.md): きょうのしめくくり (from
// 19:00) and its 「1件ずつ見直す」, with none done yet, say no 「きょう終えたものは、まだありません。」 now; 絞り込み with none fitting says no
// 「「…」に合うToDoはありません。」 now, the list hidden then (as with no ToDo at all). Kept: 「きょうは ○ 件終えました。」 once one is
// done, 残り ○ 件 and its names, 残りをあしたに回す・1件ずつ見直す; 絞り込み with some fitting lists them; taken off, all back. Dark, 320
// wide: the same, no sideways scroll; no errors; the real notification server never asked. (The ToDo here are made up)
// (2026-12-19: きょうのしめくくり taken out, its card and its 1件ずつ見直す, at the user's call 「140は今日の締めくくりのみ削除して」,
// tools/REMOVED.md: 1–5 and 12 now see it not there at 20:00, the ToDos as they were; 絞り込み as before)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-18", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const todo = (id, text, o = {}) => ({ id, text, done: false, createdAt: T0 - 86400e3, ...o });
const DATA = () => ({ todos: [todo("a", "例のToDo1", { due: DAY }), todo("b", "例のToDo2", { due: DAY }), todo("c", "例のToDo3")] });
const GONE1 = "きょう終えたもの", GONE2 = "に合うToDoはありません";
const wait = (p, ms) => p.waitForTimeout(ms);
const flat = (s) => (s || "").replace(/\s+/g, "");
const card = (p) => p.evaluate(() => { const c = document.getElementById("td7CloseCard"); return { there: !!c, acts: [...document.querySelectorAll("#sec-todo button")].some((x) => /残りをあしたに回す|1件ずつ見直す/.test(x.textContent)), page: document.getElementById("sec-todo").innerText.replace(/\s+/g, "") }; });
const look = (p) => p.evaluate(() => {
  const l = document.getElementById("todoList");
  return { hidden: l.hidden || !l.getClientRects().length, rows: [...l.querySelectorAll("li [data-check]")].map((c) => c.dataset.check).sort().join(" "),
    empties: l.querySelectorAll("li.empty").length, page: document.getElementById("sec-todo").innerText.replace(/\s+/g, "") };
});
const side = (p) => p.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth, 0));
const filter = async (p, words) => { await p.click("#td4View"); await wait(p, 500); await p.locator("#tdPanelBody .td4-opt", { hasText: words }).click(); await wait(p, 300); await p.click("#sheetDone"); await wait(p, 600); };
async function device(b, o = {}) {
  const p = await phone(b, new Date(`${DAY}T20:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = []; p.errs = p.errs || [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA(), "todo"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  let p = await device(b);
  // 1–5. きょうのしめくくり (2026-12-19): not there at 20:00 with two left for today, none done or one done
  let c = await card(p);
  ok(!c.there && !c.acts && !c.page.includes("きょうのしめくくり") && !c.page.includes(GONE1), "1. no きょうのしめくくり card, no 残りをあしたに回す・1件ずつ見直す (2026-12-19)", c);
  ok(!(await p.$(".td7-close-row")), "2. no 1件ずつ見直す rows");
  await p.click('#todoList [data-check="a"]'); await wait(p, 2500);
  c = await card(p);
  const xs = await p.evaluate(({ P }) => JSON.parse(localStorage.getItem(P + "todos") || "[]"), { P });
  ok(!c.there && !c.acts, "3. one done: still no card", c);
  ok(xs.find((t) => t.id === "a").done && !xs.find((t) => t.id === "b").done && xs.find((t) => t.id === "b").due === DAY, "4. the ToDos as they were (例のToDo2 still today's)", xs.map((t) => [t.id, t.done, t.due]));
  ok(!(await p.evaluate(() => document.getElementById("sheetTitle")?.textContent === "きょうのしめくくり")), "5. no 1件ずつ見直す sheet");
  // 6–7. 絞り込み with none fitting: nothing said, the list hidden; its bar kept
  await filter(p, "返事待ちだけ");
  let s = await look(p);
  const bar = await p.evaluate(() => { const x = document.getElementById("td4ViewBar"); return !x.hidden && x.innerText.includes("返事待ちだけ"); });
  ok(s.hidden && s.empties === 0 && s.rows === "" && !s.page.includes(GONE2), "6. 返事待ちだけ, none fitting: no 「「返事待ちだけ」に合うToDoはありません。」, the list hidden", s);
  ok(bar, "7. kept: the bar saying 絞り込み：返事待ちだけ");
  // 8. 絞り込み with some fitting: listed as before
  await filter(p, "期限なしだけ");
  s = await look(p);
  ok(!s.hidden && s.rows === "c" && !s.page.includes(GONE2), "8. 期限なしだけ: 例のToDo3 listed as before", s);
  // 9. taken off: all back
  await p.locator("#td4ViewBar button").first().click(); await wait(p, 500);
  s = await look(p);
  ok(!s.hidden && s.rows.includes("b") && s.rows.includes("c") && await p.evaluate(() => document.getElementById("td4ViewBar").hidden), "9. 絞り込み taken off: the list back", s);
  ok(!(await side(p)), "10. no sideways scroll");
  ok(p.errs.length === 0 && p.real.length === 0, "11. no errors, the real server never asked", { e: p.errs, r: p.real });
  await p.context().close();
  // dark, 320 wide
  p = await device(b, { colorScheme: "dark", viewport: { width: 320, height: 640 } });
  c = await card(p);
  ok(!c.there && !c.acts, "12. dark, 320 wide: no card either", c);
  await filter(p, "返事待ちだけ");
  s = await look(p);
  ok(s.hidden && s.empties === 0 && !s.page.includes(GONE2) && !(await side(p)), "13. dark, 320 wide: none fitting, nothing said; no sideways scroll", s);
  ok(p.errs.length === 0 && p.real.length === 0, "14. dark: no errors, the real server never asked", { e: p.errs, r: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
