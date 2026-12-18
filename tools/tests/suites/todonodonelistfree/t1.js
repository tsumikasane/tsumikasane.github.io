// ToDo (the user's call, 2026-12-17: 保留中の修正案の61・62・63): taken out, each with what it did —
// ⑥① その他's 「やったことを記録」 (it opened the new ToDo, as ＋ does);
// ⑥② a list's しまう: 使っていないリスト・ラベル's しまう on a list's row, and ぜんぶ終えました's 「リストをしまう」;
// ⑥③ 空いている日に入れる: on a row held, and as a left-swipe button (its choice in 左スワイプのボタン).
// Kept: その他's other items (使っていないリスト・ラベル with how many), ＋'s new ToDo; 使っていないリスト・ラベル's rows and a
// label's 削除 (it works); ぜんぶ終えました's words, alone, the list left out; やった時間を足す on a row held; the other swipe
// buttons; the saved values as they were (the swipe's "free" read as なし, a list put away before still put away).
// (2026-12-18: the left-swipe buttons and 左スワイプのボタン taken out altogether at the user's call: 4 finds none)
// No page errors, no real push
process.env.URL0 = process.env.URL0 || "http://localhost:8765/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-17";
const T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const DATA = {
  todoLists: [
    { id: "l1", name: "例のリスト", order: 0, createdAt: T("2026-12-01") },
    { id: "l2", name: "例のリスト2", order: 1, createdAt: T("2026-10-01") },
    { id: "l3", name: "例のリスト3", order: 2, createdAt: T("2026-09-01"), archived: true, archivedAt: T("2026-11-01") },
  ],
  todoLabels: [{ id: "lb1", name: "遊び", color: "blue", createdAt: T("2026-10-01") }],
  todos: [
    { id: "a", text: "例のToDo1", listId: "l1", done: true, doneAt: T("2026-12-10"), createdAt: T("2026-12-02") },
    { id: "b", text: "例のToDo2", listId: "l1", done: true, doneAt: T("2026-12-11"), createdAt: T("2026-12-03") },
    { id: "c", text: "例のToDo3", listId: "l1", done: false, due: DAY, createdAt: T("2026-12-04") },
    { id: "d", text: "例のToDo4", listId: "l2", done: true, doneAt: T("2026-10-02"), createdAt: T("2026-10-01") },
    { id: "e", text: "例のレポート", done: false, due: "2026-12-20", createdAt: T("2026-12-05") },
    { id: "f", text: "例のToDo5", listId: "l3", done: false, createdAt: T("2026-09-02") },
  ],
  settings: [{ id: "td16", swipe: ["d0", "free", "del"], updatedAt: T("2026-12-10") }, { id: "todoListSplit", at: 1, updatedAt: 1 }], // (labels made lists once, as an account has had it)
};
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "null"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const menuItems = (p) => p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim()));
const more = async (p) => { await p.click("#todoMore"); await wait(p, 500); return menuItems(p); };
const menuNo = async (p) => { await p.click("#todoMenuNo"); await wait(p, 400); };
const hold = async (p, id) => { await p.evaluate((id) => document.querySelector(`#todoList [data-check="${id}"]`).closest("li").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), id); await wait(p, 400); };
const closeSheet = async (p) => { await p.evaluate(() => ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden)?.click()); await wait(p, 700); };
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T10:00:00+09:00`), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "todo"); await wait(p, 1000);

  // 1. ⑥① その他: no やったことを記録; 使っていないリスト・ラベル（2） and the others kept; ＋ still opens the new ToDo
  let xs = await more(p);
  ok(xs.length > 1 && !xs.some((x) => x.includes("やったことを記録")), "1. その他: no 「やったことを記録」", xs);
  ok(xs.includes("使っていないリスト・ラベル（2）"), "1. その他: 使っていないリスト・ラベル（2） kept", xs);
  await menuNo(p);
  await p.click("#todoAdd"); await wait(p, 800);
  ok(await p.evaluate(() => !!document.getElementById("todoText") && document.getElementById("todoText").getClientRects().length > 0), "1. ＋: the new ToDo opens");
  await closeSheet(p);

  // 2. ⑥② 使っていないリスト・ラベル: the list's row with no しまう; the label's 削除 kept, and it works
  await more(p);
  await p.locator("#todoMenuGroup button", { hasText: "使っていないリスト・ラベル" }).first().click(); await wait(p, 800);
  const idle = await p.evaluate(() => {
    const body = document.getElementById("tdPanelBody"), rows = [...(body?.querySelectorAll(".td24-idle li") || [])];
    const row = (w) => rows.find((li) => li.innerText.includes(w));
    return { text: (body?.innerText || "").replace(/\s+/g, ""), list: row("例のリスト2")?.querySelectorAll("button").length ?? -1,
      label: [...(row("遊び")?.querySelectorAll("button") || [])].map((x) => x.textContent.trim()), shelve: rows.some((li) => /しまう/.test(li.innerText)) };
  });
  ok(idle.text.includes("例のリスト2") && idle.text.includes("完了1件") && idle.list === 0 && !idle.shelve, "2. 例のリスト2's row: kept, with no しまう", idle);
  ok(idle.label.includes("削除"), "2. 遊び's 削除 kept", idle);
  await p.locator(".td24-idle li", { hasText: "遊び" }).locator("button", { hasText: "削除" }).click(); await wait(p, 600);
  ok(!(await ls(p, "todoLabels")).some((l) => l.id === "lb1") && !(await ls(p, "todoLists")).find((l) => l.id === "l2").archived, "2. 削除: the label gone; 例のリスト2 not put away");
  await closeSheet(p);

  // 3. ⑥③ a row held: no 空いている日に入れる; やった時間を足す kept
  await hold(p, "e");
  xs = await menuItems(p);
  ok(!xs.some((x) => x.includes("空いている日")) && xs.includes("やった時間を足す"), "3. 例のレポート held: no 空いている日に入れる; やった時間を足す kept", xs);
  await menuNo(p);

  // 4. ⑥③ the swipe: no 空いている日 button on a row, nor as a choice (2026-12-18: a row's left-swipe buttons and 左スワイプのボタン
  // taken out altogether at the user's call, tools/REMOVED.md); the saved "free" kept as saved
  const acts = await p.evaluate(() => [...document.querySelectorAll('#todoList [data-check="e"]')].flatMap((c) => [...c.closest("li").querySelectorAll(".swipe-act, .swipe-acts")].map((x) => x.className)));
  ok(!acts.length, "4. 例のレポート: no swipe buttons (no 空いている日)", acts);
  await p.click("#todoSettings"); await wait(p, 900);
  const sw = await p.evaluate(() => ({ sels: [0, 1, 2].filter((i) => document.getElementById(`td16Swipe${i}`)).length, words: !!document.getElementById("td11QuickList")?.closest("dialog")?.innerText.match(/左スワイプのボタン|空いている日/) }));
  ok(!sw.sels && !sw.words, "4. no 左スワイプのボタン (nor 空いている日) in the gear", sw);
  const saved = (await ls(p, "settings")).find((s) => s.id === "td16");
  ok(JSON.stringify(saved?.swipe) === '["d0","free","del"]', "4. the saved choice kept as it was", saved);
  await closeSheet(p);

  // 5. ⑥② the last of 例のリスト done: ぜんぶ終えました, alone, no リストをしまう; the list left out; 例のリスト3 still put away
  await p.click('#todoList [data-check="c"]'); await wait(p, 1600);
  const m = await p.evaluate(() => { const s = document.getElementById("status"); return { text: (s?.innerText || "").replace(/\s+/g, ""), btns: [...(s?.querySelectorAll("button") || [])].filter((x) => x.getClientRects().length > 0).map((x) => x.textContent.trim()) }; });
  ok(m.text.includes("「例のリスト」のToDoを、ぜんぶ終えました！") && !m.text.includes("リストをしまう") && m.btns.length === 0, "5. 例のリスト all done: said, with no button", m);
  const lists = await ls(p, "todoLists");
  ok(!lists.find((l) => l.id === "l1").archived && lists.find((l) => l.id === "l3").archived === true, "5. 例のリスト not put away; 例のリスト3 (put away before) still put away", lists);
  const tabs = await p.evaluate(() => [...document.querySelectorAll("#todoTabs button")].map((x) => x.textContent.trim()));
  ok(tabs.some((t) => t.startsWith("例のリスト")) && !tabs.some((t) => t.startsWith("例のリスト3")), "5. the tabs: 例のリスト there, 例のリスト3 not", tabs);

  ok(!p.errs.length && !p.real.length, "6. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
