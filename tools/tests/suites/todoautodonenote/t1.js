// ToDo (the user's call, 2026-11-30): under サブタスク in the gear, 「最後のサブタスクにチェックを付けたら、ToDoも完了にします。」
// taken out: not there. Kept: ぜんぶ終えたら完了 (off at first) and what it does, the last サブタスク checked on the list then
// finishing its ToDo too; できることの一覧's サブタスクをぜんぶ終えたら完了. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-11-30";
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = "最後のサブタスクにチェックを付けたら、ToDoも完了にします。";
const flat = (s) => (s ?? "").replace(/[\s   ]+/g, "");
const status = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus")?.textContent || ""].join("｜")).then(flat);
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const on = document.getElementById("td23AutoDone"), form = on?.closest("form"), head = form?.previousElementSibling, next = form?.nextElementSibling;
  const box = on?.closest("dialog") || document.body;
  let sec = ""; // (サブタスク, from its head to the next one)
  for (let n = head; n; n = n.nextElementSibling) { if (n !== head && n.matches("h3.group-head")) break; sec += n.innerText + "\n"; }
  return { on: !!on, checked: !!on?.checked, label: form?.querySelector("label.flabel")?.textContent || "", head: head?.textContent || "", sec, text: box.innerText,
    next: next ? `${next.tagName}.${next.className}:${next.textContent}` : null, gap: next ? Math.round(next.getBoundingClientRect().top - form.getBoundingClientRect().bottom) : null };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { todos: [{ id: "b", text: "英単語を覚える", due: DAY, steps: [{ id: "s1", text: "単語帳 1章", done: true }, { id: "s2", text: "単語帳 2章" }], createdAt: T("2026-11-20") }] }, "todo");
  await p.waitForTimeout(600);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  const s = await look(p);
  ok(s.on && !s.checked && s.label === "ぜんぶ終えたら完了" && s.head === "サブタスク", "1a. サブタスク and ぜんぶ終えたら完了 (off at first) still there", { ...s, text: undefined });
  ok(!s.text.includes(GONE) && !s.sec.includes("最後のサブタスク"), "1b. no 「最後のサブタスクにチェックを付けたら、ToDoも完了にします。」", s.sec);
  ok(s.next && s.next.startsWith("H3.group-head") && s.next.endsWith("片手で追加") && s.gap >= 0, "1c. 片手で追加 next, not over or into it", { next: s.next, gap: s.gap });
  await p.locator("#td23AutoDone").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/todoautodonenote.png" });
  // 2. on: kept
  await p.locator("#td23AutoDone").check(); await p.waitForTimeout(400);
  const set = (await ls(p, "settings")).find((x) => x.id === "td23");
  await closeSheet(p);
  ok(set?.autoDone === true, "2. on: kept", set);
  // 3. on: the last サブタスク checked on the list, the ToDo done too
  await p.locator("#todoList button[aria-label^='サブタスク、']").first().click(); await p.waitForTimeout(500);
  await p.locator("#todoList .td-step", { hasText: "単語帳 2章" }).first().click(); await p.waitForTimeout(1200);
  const t = (await ls(p, "todos")).find((x) => x.id === "b");
  ok(t?.done === true && t.steps.every((x) => x.done) && (await status(p)).includes("サブタスクがぜんぶ終わったので、「英単語を覚える」も完了にしました"), "3. the last サブタスク checked: the ToDo done too, said", { done: t?.done, steps: t?.steps, st: await status(p) });
  await p.waitForTimeout(6500); // (the message gone)
  // 4. できることの一覧's サブタスクをぜんぶ終えたら完了, kept
  await p.click("#todoMore"); await p.waitForTimeout(300);
  await p.locator("#todoMenuGroup button", { hasText: "できることの一覧" }).first().click(); await p.waitForTimeout(800);
  const g = await p.evaluate(() => document.getElementById("tdPanelBody")?.innerText || "");
  ok(g.includes("サブタスクをぜんぶ終えたら完了"), "4. できることの一覧: サブタスクをぜんぶ終えたら完了 still there", g.slice(0, 200));
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
