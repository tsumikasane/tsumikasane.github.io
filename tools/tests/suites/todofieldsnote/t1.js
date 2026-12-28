// ToDo (the user's call, 2026-12-01): under ToDoの画面に出す欄 in the gear, 「オフにした欄は、新しいToDoの画面に出ません。ToDoの画面
// では、何か入っているときだけ出ます。どちらも「ほかの欄も出す」で出せます。」 taken out: not there, its foot hidden (no gap left:
// サブタスクの候補 as far under it as スワイプ is under 期限のボタン). Kept: a switch for each field (all on at first); 繰り返し off,
// kept, not on a new ToDo's form, ほかの欄も出す（1） there and pressed, it is; サブタスクの候補 after it. No errors
// (2026-12-28: サブタスクの候補 and 開始日's switch taken out at the user's calls, IMG_2160 and IMG_2169: 期限のボタン after the switches)
// (2026-12-18: スワイプ and 左スワイプのボタン taken out at the user's call; the no-gap check is now 前の晩のまとめ right after 期限のボタン)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01";
const GONE = ["オフにした欄は、新しいToDoの画面に出ません。", "ToDoの画面では、何か入っているときだけ出ます。", "どちらも「ほかの欄も出す」で出せます。"];
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const list = document.getElementById("td11FieldList"), head = list?.previousElementSibling, f = list?.nextElementSibling, box = list?.closest("dialog") || document.body;
  const vis = (n) => { while (n && (n.hidden || getComputedStyle(n).display === "none")) n = n.nextElementSibling; return n; };
  const next = vis(list?.nextElementSibling), q = document.getElementById("td11QuickList"), qNext = vis(q?.nextElementSibling);
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  return { head: head?.textContent || "", rows: [...(list?.querySelectorAll("li") || [])].map((li) => [li.querySelector("label")?.textContent, !!li.querySelector("input")?.checked]), text: box.innerText,
    foot: f && f.tagName === "P" ? { hidden: f.hidden, shown: getComputedStyle(f).display !== "none", text: f.textContent } : null,
    next: next ? `${next.tagName}:${next.textContent}` : null, gapFields: gap(list, next), qNext: qNext ? `${qNext.tagName}:${qNext.textContent}` : null, gapQuick: gap(q, qNext) };
});
const form = (p) => p.evaluate(() => {
  const x = document.getElementById("todoRepeat"), more = document.getElementById("td11NewMore");
  return { repeat: !!x && x.getClientRects().length > 0, more: more && !more.hidden ? more.innerText.trim() : null };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, {}, "todo"); await p.waitForTimeout(600);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  let s = await look(p);
  const names = s.rows.map((r) => r[0]);
  ok(s.head === "ToDoの画面に出す欄" && names.join() === "予定,繰り返し,リスト,ラベル,サブタスク" && s.rows.every((r) => r[1]), "1a. ToDoの画面に出す欄, a switch for each field (all on at first) still there", { head: s.head, rows: s.rows });
  ok(GONE.every((w) => !s.text.includes(w)) && s.foot && s.foot.hidden && !s.foot.shown && s.foot.text === "", "1b. no 「オフにした欄は、…「ほかの欄も出す」で出せます。」, its foot hidden", { foot: s.foot, found: GONE.filter((w) => s.text.includes(w)) });
  ok(s.next === "H3:期限のボタン" && s.qNext === "H3:前の晩のまとめ" && s.gapFields >= 0 && s.gapFields === s.gapQuick, "1c. 期限のボタン after it (サブタスクの候補 between them, taken out 2026-12-28), as far under it as 前の晩のまとめ under 期限のボタン (スワイプ, there before, taken out 2026-12-18)", { next: s.next, gapFields: s.gapFields, qNext: s.qNext, gapQuick: s.gapQuick });
  await p.locator("#td11FieldList").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/todofieldsnote.png" });
  // 2. 繰り返し off: kept, still no words
  await p.locator("#td11Field_repeat").click({ force: true }); await p.waitForTimeout(300);
  const set = (await ls(p, "settings")).find((x) => x.id === "td11");
  s = await look(p);
  ok(JSON.stringify(set?.off) === '["repeat"]' && GONE.every((w) => !s.text.includes(w)) && s.foot?.hidden, "2. 繰り返し off: kept, still no words", { set, foot: s.foot });
  await closeSheet(p);
  // 3. a new ToDo: no 繰り返し, ほかの欄も出す（1）; pressed, 繰り返し there
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(800);
  const f1 = await form(p);
  await p.locator("#td11NewMore button").click(); await p.waitForTimeout(400);
  const f2 = await form(p);
  ok(!f1.repeat && f1.more === "ほかの欄も出す（1）" && f2.repeat, "3. a new ToDo: 繰り返し not there, ほかの欄も出す（1）; pressed, there", { f1, f2 });
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
