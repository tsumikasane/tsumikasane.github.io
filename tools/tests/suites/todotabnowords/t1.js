// ToDo (the user's call, 2026-12-09: 「自分で設定したTodoのリストの「「…」のToDoはまだありません。」の文言を削除して」, the
// list's name put as 「…」 here): a list's tab with no ToDo in it says nothing: no 「「（その名前）」のToDoは まだありません。」,
// and the list (its white band) hidden, きょうやる right under 見通し・編集・その他; so too for a list just made with the tabs'
// ＋, after a reload, and at 320 wide. Kept: a list's tab with ToDos shows them; one whose ToDos are all done says 「すべて
// 完了しました」 (till 2026-12-17: nothing said now, the list hidden); a search none fit there says 「「…」に合うToDoはありません。」
// (till 2026-12-17, the same); a ToDo added there goes in that list and shows; with one picked for きょうやる, that tab says
// 「ほかのToDoはありません。」 (till 2026-12-17, the same). No sideways scroll at 320 wide; no
// errors; the real notification server never asked
const { chromium } = require("playwright");
const { URL0, P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const GONE = /のToDoはまだありません/;
const DAY = "2026-12-09", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const todo = (id, text, o = {}) => ({ id, text, done: false, createdAt: T0 - 86400e3, ...o });
const DATA = () => ({
  todoLists: [{ id: "l-shop", name: "買い物", createdAt: T0 - 3e6 }, { id: "l-trip", name: "旅行", createdAt: T0 - 2e6 }, { id: "l-hw", name: "課題", createdAt: T0 - 1e6 }],
  settings: [{ id: "todoListSplit", at: T0 - 9e6, updatedAt: T0 - 9e6 }], // (the labels made lists once, long since: not again)
  todos: [todo("a", "洗濯"), todo("b", "切符を買う", { listId: "l-trip" }), todo("c", "宿を予約する", { listId: "l-trip", done: true, doneAt: T0 - 7200e3 }),
    todo("d", "レポートを出す", { listId: "l-hw", done: true, doneAt: T0 - 3600e3 })],
});
// the list (shown, its rows, its words), the page's words, what is shown right after 見通し・編集・その他, and the tab on
const look = (p) => p.evaluate(() => {
  const l = document.getElementById("todoList"), sec = document.getElementById("sec-todo");
  const shown = (x) => !!x && !x.hidden && getComputedStyle(x).display !== "none" && x.getClientRects().length > 0;
  const kids = [...sec.children].filter(shown).map((k) => k.id || k.className), i = kids.indexOf("td-tools");
  return {
    shown: shown(l), rows: [...l.querySelectorAll("li [data-check]")].map((c) => c.dataset.check).sort().join(" "), empties: l.querySelectorAll("li.empty").length,
    words: l.innerText.replace(/\s+/g, ""), page: sec.innerText.replace(/\s+/g, ""), next: i < 0 ? null : kids[i + 1] || "",
    tab: document.querySelector('#todoTabs .td-tab[aria-pressed="true"] .td-tab-name')?.textContent.trim() || "",
  };
});
const none = (s) => !s.shown && s.empties === 0 && s.rows === "" && s.words === "" && !GONE.test(s.page) && s.next === "tdFocusCard";
const tab = async (p, id) => { await p.click(`#todoTabs .td-tab[data-list="${id}"]`); await wait(p, 600); };
const picked = (p, box) => p.evaluate((box) => [...document.querySelectorAll(`#${box} input[type=radio]:checked`)].map((i) => i.nextElementSibling?.textContent.trim()).join(), box);
const close = async (p) => {
  for (let i = 0; i < 5 && (await p.evaluate(() => document.getElementById("daySheet").open || !!document.querySelector("dialog[open]"))); i++) {
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) await p.click("#discardYes"); else await p.keyboard.press("Escape");
    await wait(p, 600);
  }
};
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
async function device(b, width = 393, data = DATA()) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width, height: 852 } });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "todo"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 買い物's tab, no ToDo in it: no words, no white band, きょうやる right under the tools
  await tab(p, "l-shop");
  let s = await look(p);
  ok(s.tab === "買い物" && none(s), "1. 買い物's tab (none in it): no 「「買い物」のToDoは まだありません。」, the list hidden (no white band), きょうやる next", s);

  // 2. 旅行's tab: its ToDo to do, as it was
  await tab(p, "l-trip");
  s = await look(p);
  ok(s.tab === "旅行" && s.shown && s.rows === "b" && s.empties === 0, "2. 旅行's tab: 切符を買う, as it was", s);

  // 3. 課題's tab, its one ToDo done: nothing said (its 「すべて完了しました」 taken out, 2026-12-17)
  await tab(p, "l-hw");
  s = await look(p);
  ok(s.tab === "課題" && !s.shown && s.empties === 0 && !s.page.includes("すべて完了しました"), "3. 課題's tab (all done): nothing said, the list hidden (its 「すべて完了しました」: taken out at the user's call, 2026-12-17, suites/todonofitwords)", s);

  // 4. 買い物's tab, a search none fit: nothing said now (2026-12-17); cleared, nothing again
  await tab(p, "l-shop");
  await p.fill("#todoSearch", "zzz"); await wait(p, 500);
  s = await look(p);
  ok(!s.shown && s.empties === 0 && !s.page.includes("に合うToDoはありません"), "4. 買い物's tab, a search none fit: nothing said, the list hidden (2026-12-17)", s);
  await p.fill("#todoSearch", ""); await wait(p, 500);
  s = await look(p);
  ok(s.tab === "買い物" && none(s), "4. the search cleared: nothing again", s);

  // 5. ＋ on 買い物's tab: the new ToDo in 買い物, shown there (the search left first, as with the keyboard put away: the ＋
  // at the foot is out of the way while a field is typed in)
  await p.evaluate(() => document.activeElement?.blur()); await wait(p, 400);
  await p.click("#td23Fab:visible, #todoAdd:visible"); await wait(p, 800);
  ok((await picked(p, "todoListPick")) === "買い物", "5. ＋: 買い物 picked in the new ToDo", await picked(p, "todoListPick"));
  await p.fill("#todoText", "牛乳を買う"); await p.click("#todoSave"); await wait(p, 900);
  await close(p);
  const milk = (await ls(p, "todos")).filter((t) => t.text === "牛乳を買う");
  s = await look(p);
  ok(milk.length === 1 && milk[0].listId === "l-shop", "5. 牛乳を買う saved in 買い物", milk);
  ok(s.tab === "買い物" && s.shown && s.rows === (milk[0]?.id || "?") && s.empties === 0 && !GONE.test(s.page), "5. 買い物's tab: 牛乳を買う shown", s);

  // 6. a list made with the tabs' ＋: its tab, nothing in it, nothing said
  await p.click("#todoTabs .td-tab.add"); await wait(p, 500);
  await p.fill("#tsTextInput", "サークル"); await p.click("#tsTextSave"); await wait(p, 800);
  s = await look(p);
  ok((await ls(p, "todoLists")).some((l) => l.name === "サークル") && s.tab === "サークル" && none(s), "6. サークル made, its tab on: no words, the list hidden", s);

  // 7. after a reload: the same
  await p.goto(URL0 + "#todo"); await p.reload(); await wait(p, 900);
  s = await look(p);
  if (s.tab !== "サークル") { const id = (await ls(p, "todoLists")).find((l) => l.name === "サークル")?.id; if (id) await tab(p, id); s = await look(p); }
  ok(s.tab === "サークル" && none(s), "7. after a reload, サークル's tab: nothing", s);
  ok(!p.errs.length && !p.real.length, "7. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 8. 320 wide: 買い物's tab with none, nothing there; no sideways scroll
  const z = await device(b, 320);
  await tab(z, "l-shop");
  s = await look(z);
  ok(s.tab === "買い物" && none(s) && (await side(z)) <= 0, "8. 320 wide: 買い物's tab, no words, no white band, no sideways scroll", { s, side: await side(z) });
  ok(!z.errs.length && !z.real.length, "8. no page errors, the real notification server never asked", { errs: z.errs, real: z.real });

  // 9. one picked for きょうやる (洗濯): 買い物's tab says nothing (its 「ほかのToDoはありません。」 taken out, 2026-12-17)
  const k = await device(b, 393, { ...DATA(), todos: DATA().todos.map((x) => (x.id === "a" ? { ...x, today: DAY } : x)) });
  await tab(k, "l-shop");
  s = await look(k);
  ok(s.tab === "買い物" && !s.shown && s.empties === 0 && !s.page.includes("ほかのToDoはありません") && !GONE.test(s.page), "9. one picked for きょうやる: 買い物's tab says nothing, the list hidden (its 「ほかのToDoはありません。」: taken out at the user's call, 2026-12-17)", s);
  ok(!k.errs.length && !k.real.length, "9. no page errors, the real notification server never asked", { errs: k.errs, real: k.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
