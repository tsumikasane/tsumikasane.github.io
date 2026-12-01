// ToDo (the user's call, 2026-12-01): under いつものセット in the gear, 「「旅行の持ち物」のような決まった何件かを、新しいToDoの
// 画面から一度に追加できます。選んだToDoからも作れます。「資料を集める（7日前）」「見直す（前日）」のように書くと、期限の日から
// 逆算して置きます。」 taken out: not there, no gap left (the next head as far under the sets' card as ラベル's under the lists'
// card). Kept: the sets' rows and セットを追加; a set's lines with their （7日前）（前日）; a set added at once from the new ToDo's
// sheet; リスト, ラベル and ページに出すもの as before. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const GONE = ["「旅行の持ち物」のような決まった何件かを、", "新しいToDoの画面から一度に追加できます。", "選んだToDoからも作れます。", "「資料を集める（7日前）」「見直す（前日）」のように書くと、", "期限の日から逆算して置きます。"];
const DATA = {
  todoLists: [{ id: "l-uni", name: "授業", order: 0, createdAt: T0 }],
  settings: [{ id: "todoSets", list: [
    { id: "s1", name: "レポート提出", items: [{ text: "資料を集める", off: 7 }, { text: "見直す", off: 1 }, { text: "提出する" }] },
    { id: "s2", name: "旅行の準備", items: [{ text: "宿を予約" }, { text: "荷物をまとめる" }] },
  ], updatedAt: T0 }],
};
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const g = document.getElementById("todoLabelsGroup"), card = document.getElementById("tdSetRows")?.closest(".card"), lists = document.getElementById("todoListRows")?.closest(".card");
  const shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const head = card?.previousElementSibling, next = vis(card?.nextElementSibling), refHead = vis(lists?.nextElementSibling);
  return { shown: shown(g), head: head?.textContent || "", rows: (document.getElementById("tdSetRows")?.innerText || "").replace(/\s+/g, " ").trim(), add: shown(document.getElementById("tdSetAdd")),
    text: g?.innerText || "", heads: [...(g?.querySelectorAll("h3.group-head") || [])].map((h) => h.textContent),
    next: next ? `${next.tagName}:${next.textContent.trim().slice(0, 40)}` : null, gap: gap(card, next), ref: { at: refHead ? `${refHead.tagName}:${refHead.textContent.trim()}` : null, gap: gap(lists, refHead) } };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, DATA, "todo"); await p.waitForTimeout(600);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  let s = await look(p);
  ok(s.shown && s.head === "いつものセット" && s.rows.includes("レポート提出") && s.rows.includes("旅行の準備") && s.add, "1a. いつものセット: its rows and セットを追加 still there", { head: s.head, rows: s.rows, add: s.add });
  ok(GONE.every((w) => !s.text.includes(w)), "1b. no 「「旅行の持ち物」のような決まった何件かを、…期限の日から逆算して置きます。」", GONE.filter((w) => s.text.includes(w)));
  ok(s.next === "H3:ページに出すもの" && s.ref.at === "H3:ラベル" && s.gap === s.ref.gap, "1c. ページに出すもの right under the sets' card, as far as ラベル under the lists' card", { next: s.next, gap: s.gap, ref: s.ref });
  ok(["リスト", "ラベル", "いつものセット", "ページに出すもの"].every((h) => s.heads.includes(h)), "1d. リスト, ラベル and ページに出すもの as before", s.heads);
  await p.locator("#tdSetRows").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/todosetnote.png" });
  // 2. a set's lines with their days before, as before
  await p.locator("#tdSetRows button", { hasText: "レポート提出" }).first().click(); await p.waitForTimeout(400);
  const ta = await p.inputValue("#tdSetRows textarea").catch(() => null);
  s = await look(p);
  ok(ta === "資料を集める（7日前）\n見直す（前日）\n提出する" && GONE.every((w) => !s.text.includes(w)), "2. a set's lines with （7日前）（前日） as before; still no words", ta);
  await closeSheet(p);
  // 3. a set added at once from the new ToDo's sheet
  await p.click("#todoAdd"); await p.waitForTimeout(800);
  const chips = await p.evaluate(() => [...document.querySelectorAll("#todoSetPick .chip-btn")].map((x) => x.textContent));
  await p.locator("#todoSetPick .chip-btn", { hasText: "旅行の準備" }).click(); await p.waitForTimeout(700);
  const added = (await ls(p, "todos")).map((t) => t.text);
  ok(chips.some((c) => c.startsWith("レポート提出")) && chips.some((c) => c.startsWith("旅行の準備")) && ["宿を予約", "荷物をまとめる"].every((w) => added.includes(w)), "3. a set added at once from the new ToDo's sheet", { chips, added });
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
