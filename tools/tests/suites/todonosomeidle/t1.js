// ToDo (the user's call, 2026-12-18: 保留中の修正案の28・29): taken out, each with what it did —
// 28 いつかやるの見直し's × (この月は出さない: it said 「「いつかやるの見直し」は、この月は出しません」 and kept the card off for
//    the month);
// 29 その他's 使っていないリスト・ラベル（○） and its sheet (the old lists and the labels no ToDo has, a label's 削除 there).
// Kept: the card, its words and 見直す (opening it still marks the month, so the card goes for it); a month saved before read
// as it was; the lists and labels themselves; a label's 削除 in the gear's ラベル; その他's つながりで見る.
// No page errors, no real push
process.env.URL0 = process.env.URL0 || "http://localhost:8765/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-18";
const T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const DATA = {
  todoLists: [{ id: "l1", name: "例のリスト", order: 0, createdAt: T("2026-10-01") }],
  todoLabels: [{ id: "lb1", name: "遊び", color: "blue", createdAt: T("2026-10-01") }],
  todos: [
    { id: "s1", text: "例のToDo1", someday: true, someAt: T("2026-11-10"), createdAt: T("2026-11-01") },
    { id: "s2", text: "例のToDo2", someday: true, someAt: T("2026-11-20"), createdAt: T("2026-11-02") },
    { id: "c", text: "例のToDo3", due: DAY, createdAt: T("2026-12-01") },
    { id: "d", text: "例のToDo6", listId: "l1", done: true, doneAt: T("2026-10-05"), createdAt: T("2026-10-02") },
    { id: "k1", text: "例のToDo4", createdAt: T("2026-12-02") },
    { id: "k2", text: "例のToDo5", after: "k1", createdAt: T("2026-12-03") },
  ],
  td8SomeSeen: "2026-11", // gone over last month (as saved before)
  settings: [{ id: "todoListSplit", at: 1, updatedAt: 1 }],
};
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "null"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const guard = async (p) => {
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
};
const card = (p) => p.evaluate(() => {
  const b = document.getElementById("td8SomeCard");
  if (!b || b.hidden || !b.getClientRects().length) return null;
  const head = b.querySelector(".td-fc-head"), r = b.getBoundingClientRect();
  return { head: head ? [...head.children].map((x) => x.className) : null, title: head?.innerText.trim(), text: b.querySelector(".td-fc-text")?.innerText.trim(),
    btns: [...b.querySelectorAll("button")].map((x) => (x.getAttribute("aria-label") || x.textContent).trim()), x: b.querySelectorAll(".td5-x").length,
    over: b.scrollWidth > b.clientWidth + 1 || [...b.querySelectorAll("*")].some((e) => { const q = e.getBoundingClientRect(); return q.width && (q.right > r.right + 1 || q.left < r.left - 1); }) };
});
const menuItems = (p) => p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim()));
const closeSheet = async (p) => { await p.evaluate(() => ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden)?.click()); await wait(p, 700); };
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T10:00:00+09:00`), { deviceScaleFactor: 1 });
  await guard(p);
  await seed(p, DATA, "todo"); await wait(p, 1000);

  // 1. 28: the card, with no ×; its title, words and 見直す kept
  let c = await card(p);
  ok(!!c && c.title === "いつかやるの見直し" && c.head.length === 2 && c.head[0] === "td8-mark", "1. the card: its mark and title only in the head", c);
  ok(!!c && c.x === 0 && !c.btns.includes("この月は出さない") && JSON.stringify(c.btns) === '["見直す"]', "1. no × (この月は出さない); 見直す alone", c);
  ok(!!c && !!c.text, "1. its words kept", c);

  // 2. 見直す: the sheet; gone over, the card off for the month (saved as 2026-12)
  await p.locator("#td8SomeCard button", { hasText: "見直す" }).click(); await wait(p, 800);
  ok((await p.textContent("#sheetTitle")).trim() === "いつかやる" && (await p.$$(".td8-some-row")).length === 2, "2. 見直す: いつかやる's sheet, both there", await p.textContent("#sheetTitle"));
  await closeSheet(p);
  ok((await ls(p, "td8SomeSeen")) === "2026-12", "2. gone over: the month saved", await ls(p, "td8SomeSeen"));
  await p.reload(); await wait(p, 1200);
  ok((await card(p)) === null, "2. opened again: no card this month");
  await p.evaluate((P) => localStorage.setItem(P + "td8SomeSeen", JSON.stringify("2026-11")), P);
  await p.reload(); await wait(p, 1200);
  ok(!!(await card(p)), "2. a month saved before (2026-11) read as it was: the card again");

  // 3. 29: その他 with no 使っていないリスト・ラベル; つながりで見る kept
  await p.click("#todoMore"); await wait(p, 500);
  const xs = await menuItems(p);
  ok(!xs.some((x) => x.includes("使っていない")), "3. その他: no 使っていないリスト・ラベル", xs);
  ok(xs.includes("つながりで見る（順番のあるToDo）"), "3. その他: つながりで見る kept", xs);
  await p.locator("#todoMenuGroup button", { hasText: "つながりで見る" }).click(); await wait(p, 800);
  const chain = (await p.evaluate(() => document.getElementById("tdPanelBody")?.innerText || "")).replace(/\s+/g, "");
  ok(chain.includes("例のToDo4") && chain.includes("例のToDo5"), "3. つながりで見る opens", chain.slice(0, 80));
  await closeSheet(p);

  // 4. the old list and the label no ToDo has, kept; the label still deleted from the gear's ラベル
  ok((await ls(p, "todoLists")).some((l) => l.id === "l1" && !l.archived) && (await ls(p, "todoLabels")).some((l) => l.id === "lb1"), "4. 例のリスト and 遊び kept");
  await p.click("#todoSettings"); await wait(p, 900);
  const del = p.locator('#todoLabelList li[data-id="lb1"] button.del');
  ok((await del.count()) === 1 && (await del.getAttribute("aria-label")) === "「遊び」を削除", "4. the gear's ラベル: 遊び with 削除");
  await del.click(); await wait(p, 300); await del.click(); await wait(p, 600);
  ok(!(await ls(p, "todoLabels")).some((l) => l.id === "lb1") && (await ls(p, "todoLists")).some((l) => l.id === "l1" && !l.archived), "4. 削除: the label gone, the list kept");
  await closeSheet(p);
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 6. dark, 320 wide: the card, nothing over its edge
  const q = await phone(b, new Date(`${DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, colorScheme: "dark", viewport: { width: 320, height: 700 } });
  await guard(q);
  await seed(q, DATA, "todo"); await wait(q, 1000);
  c = await card(q);
  ok(!!c && !c.over && c.x === 0, "6. dark, 320: the card, nothing over its edge", c);
  ok(!q.errs.length && !q.real.length, "6. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
