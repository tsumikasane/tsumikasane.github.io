// ToDo (the user's call, 2026-12-01): under サブタスクの候補 in the gear, 「新しいToDoとToDoの画面の、サブタスクの「候補から選ぶ」に
// 出る候補です。」 taken out: not there, no gap left. Kept: the sets (the eight at first, レポート・課題 first); a new ToDo's
// 候補から選ぶ, one picked, its steps in; 期限のボタン after it. No errors
// (2026-12-28: サブタスクの候補 and 候補から選ぶ themselves taken out at the user's call, IMG_2169, tools/REMOVED.md: those
// words nowhere, 期限のボタン right after ToDoの画面に出す欄's switches, a new ToDo with サブタスクを追加 alone)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-01";
const GONE = "「候補から選ぶ」に出る候補です";
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const list = document.getElementById("td11FieldList"), box = list?.closest("dialog") || document.body;
  let n = list?.nextElementSibling; while (n && (n.hidden || getComputedStyle(n).display === "none")) n = n.nextElementSibling;
  return { fields: !!list, next: n ? n.textContent.trim() : null, ideas: document.querySelectorAll('#td8IdeasHead, #td8IdeasSet, [class*="td8-idea"], [class*="td8-ed"]').length, text: box.innerText };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, {}, "todo"); await p.waitForTimeout(600);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  const s = await look(p);
  ok(s.fields && s.next === "期限のボタン", "1a. 期限のボタン right after ToDoの画面に出す欄's switches", { next: s.next });
  ok(!s.ideas && !s.text.includes(GONE) && !s.text.includes("サブタスクの候補"), "1b. no サブタスクの候補, nor its words", { ideas: s.ideas });
  await closeSheet(p);
  // 2. a new ToDo: no 候補から選ぶ; サブタスクを追加 there
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(800);
  const f = await p.evaluate((GONE) => ({ ideas: document.querySelectorAll('[class*="td8-idea"], [class*="td8-ed"]').length, words: document.body.innerText.includes(GONE) || document.body.innerText.includes("候補から選ぶ"),
    add: [...document.querySelectorAll("#todoSteps button")].filter((x) => x.textContent.trim() === "サブタスクを追加").length }), GONE);
  ok(!f.ideas && !f.words && f.add === 1, "2. a new ToDo: no 候補から選ぶ nor its words, サブタスクを追加 there", f);
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
