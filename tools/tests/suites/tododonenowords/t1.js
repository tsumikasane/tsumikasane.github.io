// ToDo (the user's call, 2026-12-09: 「Todoの「完了したToDoは、まだありません。」の文言を削除して」): 完了 (the bar at the
// foot) with none done yet says nothing: no 「完了したToDoは、まだありません。」, and the list (its white band) hidden, nothing
// under 見通し・編集・その他; again so once the one done is put back to do, and after a reload. Kept: one done shows in 完了
// as before; the like words (a search none fit there: till 2026-12-17, nothing said now; きょうのしめくくり's 「きょう終えたものは、まだありません。」: till 2026-12-18, gone now; 完了の
// ふりかえり's 「今週完了したToDoは、まだありません。」). No sideways scroll at 320 wide; no errors; the real notification
// server never asked
const { chromium } = require("playwright");
const { URL0, P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const GONE = "完了したToDoは、まだありません";
const DAY = "2026-12-09", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const todo = (id, text, o = {}) => ({ id, text, done: false, createdAt: T0 - 86400e3, ...o });
const DATA = () => ({
  todos: [todo("a", "レポートを出す", { due: DAY }), todo("b", "洗濯", { listId: "l1" }), todo("c", "英単語 50語")],
  todoLists: [{ id: "l1", name: "買い物", createdAt: T0 }],
});
// the list (shown, its rows, its words), the page's words, and what is shown last on it
const look = (p) => p.evaluate(() => {
  const l = document.getElementById("todoList"), sec = document.getElementById("sec-todo");
  const shown = (x) => !!x && !x.hidden && getComputedStyle(x).display !== "none" && x.getClientRects().length > 0;
  const kids = [...sec.children].filter(shown);
  return {
    shown: shown(l), rows: [...l.querySelectorAll("li [data-check]")].map((c) => c.dataset.check).sort().join(" "), empties: l.querySelectorAll("li.empty").length,
    words: l.innerText.replace(/\s+/g, ""), page: sec.innerText.replace(/\s+/g, ""), last: kids.length ? kids[kids.length - 1].className : null,
  };
});
const part = async (p, k) => { await p.click(`#todoParts [data-part="${k}"]`); await wait(p, 600); };
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
async function device(b, width = 393) {
  const p = await phone(b, new Date(`${DAY}T21:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width, height: 852 } });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA(), "todo"); await wait(p, 900);
  return p;
}
const none = (s) => !s.shown && s.empties === 0 && s.rows === "" && !s.page.includes(GONE) && s.last === "td-tools";
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 完了 with none done: no words, no white band, nothing under the tools
  await part(p, "done");
  let s = await look(p);
  ok(none(s), "1. 完了 with none done: no 「完了したToDoは、まだありません。」, the list hidden (no white band), 見通し・編集・その他 last", s);

  // 2. a search none fit there: nothing said now (its 「「…」に合うToDoはありません。」: taken out at the user's call, 2026-12-17,
  // suites/todonofitwords), the list hidden; cleared, nothing again
  await p.fill("#todoSearch", "zzz"); await wait(p, 500);
  s = await look(p);
  ok(!s.shown && s.empties === 0 && !s.page.includes("に合うToDoはありません"), "2. 完了, a search none fit: nothing said, the list hidden (2026-12-17)", s);
  await p.fill("#todoSearch", ""); await wait(p, 500);
  s = await look(p);
  ok(none(s), "2. the search cleared: nothing again", s);

  // 3. すべて as it was: its rows; きょうのしめくくり's 「きょう終えたものは、まだありません。」 taken out at the user's call, 2026-12-18
  await part(p, "open");
  s = await look(p);
  ok(s.shown && s.rows === "a b c" && !s.page.includes("きょう終えたもの"), "3. すべて: the three; no 「きょう終えたものは、まだありません。」 (2026-12-18)", s);

  // 4. one done: in 完了 as before, no words
  await p.click('#todoList [data-check="a"]'); await wait(p, 2500);
  ok((await ls(p, "todos")).find((t) => t.id === "a")?.done === true, "4. レポートを出す done (saved)");
  await part(p, "done");
  s = await look(p);
  ok(s.shown && s.rows === "a" && s.empties === 0 && !s.page.includes(GONE), "4. 完了: レポートを出す there, as before", s);

  // 5. put back to do from 完了: none done again, nothing there (and after a reload)
  await p.click('#todoList [data-check="a"]'); await wait(p, 2500);
  ok((await ls(p, "todos")).find((t) => t.id === "a")?.done === false, "5. レポートを出す to do again (saved)");
  s = await look(p);
  ok(none(s), "5. 完了 with none done again: no words, no white band", s);
  await p.goto(URL0 + "#todo"); await p.reload(); await wait(p, 900);
  await part(p, "done");
  s = await look(p);
  ok(none(s), "5. after a reload: the same", s);

  // 6. (完了のふりかえり (その他), its 「今週完了したToDoは、まだありません。」 with it: taken out at the user's call,
  // 2026-12-17, tools/REMOVED.md): not in その他
  await p.click("#todoMore"); await wait(p, 400);
  const mi6 = await p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent));
  ok(mi6.length > 0 && !mi6.includes("完了のふりかえり") && !(await p.$("#tdRevBody")), "6. (taken out) no 完了のふりかえり in その他", mi6);
  await p.click("#todoMenuNo"); await wait(p, 500);
  ok(!p.errs.length && !p.real.length, "6. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 7. 320 wide: 完了 with none, nothing there; no sideways scroll
  const z = await device(b, 320);
  await part(z, "done");
  s = await look(z);
  ok(none(s) && (await side(z)) <= 0, "7. 320 wide: 完了 with none, no words, no white band, no sideways scroll", { s, side: await side(z) });
  ok(!z.errs.length && !z.real.length, "7. no page errors, the real notification server never asked", { errs: z.errs, real: z.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
