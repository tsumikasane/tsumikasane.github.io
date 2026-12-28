// ToDo (the user's call, 2026-12-01): under ラベル in the gear, 「ToDoに付けて色分けできます。カレンダーの予定のラベルとは別です。
// ラベルを消すと、付いていたToDoは「ラベルなし」になります。」 taken out: not there, no gap left (the next head, ページに出すもの
// since いつものセット was taken out at the user's call, 2026-12-03, as far under the labels' card as ラベル's head under the
// lists' card; that card gone with the lists' section in the gear, taken out at the user's call, 2026-12-09: as far as the
// head under ページに出すもの's list now). Kept: the labels' rows (name and colour), ラベルを追加 (a label still added, with a
// colour); ラベル first (リスト gone from the gear, 2026-12-09). No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const GONE = ["ToDoに付けて色分けできます。", "カレンダーの予定のラベルとは別です。", "ラベルを消すと、付いていたToDoは「ラベルなし」になります。"];
const DATA = {
  todoLabels: [{ id: "tl1", name: "大学", color: "blue", createdAt: T0 }, { id: "tl2", name: "バイト", color: "green", createdAt: T0 + 1 }],
  todoLists: [{ id: "l-uni", name: "授業", order: 0, createdAt: T0 }],
  todos: [{ id: "t1", title: "レポートを出す", labels: ["tl1"], createdAt: T0 }],
};
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const g = document.getElementById("todoLabelsGroup"), list = document.getElementById("todoLabelList"), card = list?.closest(".card"), shows = document.getElementById("td9ShowList"); // (the lists' card, measured against before, taken out 2026-12-09)
  const shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const head = card?.previousElementSibling, next = vis(card?.nextElementSibling), refHead = vis(shows?.nextElementSibling);
  return { shown: shown(g), head: head?.textContent || "", rows: [...(list?.querySelectorAll("li") || [])].map((li) => [li.querySelector("input[type=text]")?.value, li.querySelector("select")?.value || null]),
    add: shown(document.getElementById("todoLabelAdd")), text: g?.innerText || "", heads: [...(g?.querySelectorAll("h3.group-head") || [])].map((h) => h.textContent),
    next: next ? `${next.tagName}:${next.textContent.trim().slice(0, 40)}` : null, gap: gap(card, next), ref: { at: refHead ? `${refHead.tagName}:${refHead.textContent.trim()}` : null, gap: gap(shows, refHead) } };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, DATA, "todo"); await p.waitForTimeout(600);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  let s = await look(p);
  ok(s.shown && s.head === "ラベル" && s.rows.map((r) => r[0]).join() === "大学,バイト" && s.rows.every((r) => r[1]) && s.add, "1a. ラベル: its rows (name and colour) and ラベルを追加 still there", { head: s.head, rows: s.rows, add: s.add });
  ok(GONE.every((w) => !s.text.includes(w)), "1b. no 「ToDoに付けて色分けできます。カレンダーの予定のラベルとは別です。ラベルを消すと、…「ラベルなし」になります。」", GONE.filter((w) => s.text.includes(w)));
  // (いつものセット: taken out at the user's call, 2026-12-03, todosetnote: ページに出すもの right under the labels' card now)
  ok(s.next === "H3:ページに出すもの" && /^H3:/.test(s.ref.at || "") && s.gap === s.ref.gap, "1c. ページに出すもの right under the labels' card, as far as the head under ページに出すもの's list (the lists' card taken out, 2026-12-09)", { next: s.next, gap: s.gap, ref: s.ref });
  ok(s.heads[0] === "始める日" && s.heads[1] === "ラベル" && !s.heads.includes("リスト") && !s.heads.includes("いつものセット") && !s.text.includes("「旅行の持ち物」のような決まった何件かを、"), "1d. ラベル first (リスト taken out of the gear, 2026-12-09); no いつものセット (taken out, 2026-12-03)", s.heads);
  await p.locator("#todoLabelList").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/todolabelnote.png" });
  // 2. a label added as before, with a colour
  await p.click("#todoLabelAdd"); await p.waitForTimeout(700);
  const labels = await ls(p, "todoLabels"); s = await look(p);
  ok(labels.length === 3 && labels.every((l) => l.color) && s.rows.length === 3 && GONE.every((w) => !s.text.includes(w)), "2. a label added (with a colour); still no words", { labels: labels.map((l) => [l.name, l.color]), rows: s.rows.length });
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
