// ToDo (the user's call, 2026-12-18: 「22、23、24をお願い」, the pending 修正案 23 and 24, tools/REMOVED.md): きょうのしめくくり (from
// 19:00) and its 「1件ずつ見直す」, with none done yet, say no 「きょう終えたものは、まだありません。」 now; 絞り込み with none fitting says no
// 「「…」に合うToDoはありません。」 now, the list hidden then (as with no ToDo at all). Kept: 「きょうは ○ 件終えました。」 once one is
// done, 残り ○ 件 and its names, 残りをあしたに回す・1件ずつ見直す; 絞り込み with some fitting lists them; taken off, all back. Dark, 320
// wide: the same, no sideways scroll; no errors; the real notification server never asked. (The ToDo here are made up)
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
const card = (p) => p.evaluate(() => { const c = document.getElementById("td7CloseCard"); return { shown: !c.hidden && c.getClientRects().length > 0, text: c.innerText.replace(/\s+/g, "") }; });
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
  // 1–2. きょうのしめくくり, none done yet
  let c = await card(p);
  ok(c.shown && !c.text.includes(GONE1), "1. きょうのしめくくり, none done: no 「きょう終えたものは、まだありません。」", c);
  ok(c.text.includes("残り2件：「例のToDo1」「例のToDo2」") && c.text.includes("残りをあしたに回す") && c.text.includes("1件ずつ見直す"), "2. kept: 残り2件 and their names, 残りをあしたに回す・1件ずつ見直す", c);
  // 3. 1件ずつ見直す: the same
  await p.locator("#td7CloseCard button", { hasText: "1件ずつ見直す" }).click(); await wait(p, 700);
  let lead = flat(await p.evaluate(() => document.querySelector("#tdPanelBody .td-panel-lead")?.innerText));
  ok(lead === "残りの2件を、どうするか決めましょう。", "3. 1件ずつ見直す, none done: no 「きょう終えたものは、まだありません。」, 残りの 2 件 kept", lead);
  await p.click("#sheetDone"); await wait(p, 600);
  // 4–5. one done: 「きょうは 1 件終えました。」 kept, in both
  await p.click('#todoList [data-check="a"]'); await wait(p, 2500);
  c = await card(p);
  ok(c.shown && c.text.startsWith("きょうのしめくくりきょうは1件終えました。残り1件：「例のToDo2」"), "4. one done: 「きょうは 1 件終えました。」 kept on the card", c);
  await p.locator("#td7CloseCard button", { hasText: "1件ずつ見直す" }).click(); await wait(p, 700);
  lead = flat(await p.evaluate(() => document.querySelector("#tdPanelBody .td-panel-lead")?.innerText));
  ok(lead === "きょうは1件終えました。残りの1件を、どうするか決めましょう。", "5. one done: kept in 1件ずつ見直す too", lead);
  await p.click("#sheetDone"); await wait(p, 600);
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
  ok(c.shown && !c.text.includes(GONE1) && c.text.includes("残り2件"), "12. dark, 320 wide: the card the same", c);
  await filter(p, "返事待ちだけ");
  s = await look(p);
  ok(s.hidden && s.empties === 0 && !s.page.includes(GONE2) && !(await side(p)), "13. dark, 320 wide: none fitting, nothing said; no sideways scroll", s);
  ok(p.errs.length === 0 && p.real.length === 0, "14. dark: no errors, the real server never asked", { e: p.errs, r: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
