// ToDo (the user's call, 2026-12-01): under サブタスクの候補 in the gear, 「新しいToDoとToDoの画面の、サブタスクの「候補から選ぶ」に
// 出る候補です。」 taken out: not there, no gap left. Kept: the sets (the eight at first, レポート・課題 first); a new ToDo's
// 候補から選ぶ, one picked, its steps in; 期限のボタン after it. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-01";
const GONE = "「候補から選ぶ」に出る候補です";
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const set = document.getElementById("td8IdeasSet"), head = document.getElementById("td8IdeasHead"), box = set?.closest("dialog") || document.body;
  const shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  let ref = null; // (another card with a head right under it)
  for (const x of set?.parentElement?.children || []) {
    if (x === set || !shown(x) || !x.matches("form.add, ul.card, div.card")) continue;
    const n = vis(x.nextElementSibling);
    if (n && n.matches("h3.group-head")) { ref = { at: x.id || x.className, gap: gap(x, n) }; break; }
  }
  const next = vis(set?.nextElementSibling);
  return { head: head?.textContent || "", sets: [...(set?.querySelectorAll(".td8-ed-title, .td8-idea-title, input") || [])].map((x) => x.value ?? x.textContent).filter(Boolean).slice(0, 3), text: box.innerText,
    next: next ? `${next.tagName}:${next.textContent.trim()}` : null, gap: gap(set, next), ref };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, {}, "todo"); await p.waitForTimeout(600);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  let s = await look(p);
  ok(s.head === "サブタスクの候補" && s.text.includes("レポート・課題"), "1a. サブタスクの候補 and its sets (レポート・課題…) still there", { head: s.head, sets: s.sets });
  ok(!s.text.includes(GONE), "1b. no 「新しいToDoとToDoの画面の、サブタスクの「候補から選ぶ」に出る候補です。」");
  ok(s.next === "H3:期限のボタン" && s.gap >= 0 && s.ref && s.gap === s.ref.gap, "1c. 期限のボタン under it, as far as under another card", { next: s.next, gap: s.gap, ref: s.ref });
  await p.locator("#td8IdeasSet").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/todoideasnote.png" });
  await closeSheet(p);
  // 2. a new ToDo: 候補から選ぶ, レポート・課題 picked, its steps in
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(800);
  await p.click("#todoForm .td8-ideas-btn"); await p.waitForTimeout(400);
  const picks = await p.evaluate(() => [...document.querySelectorAll("#todoForm .td8-idea-set summary")].map((x) => x.textContent));
  const set = p.locator("#todoForm .td8-idea-set", { hasText: "レポート・課題" }).first();
  await set.locator("summary").click(); await p.waitForTimeout(300); // (opened, to pick from)
  await set.locator(".td8-idea-go").click(); await p.waitForTimeout(400);
  const steps = await p.evaluate(() => [...document.querySelectorAll("#todoSteps .td-step-name")].map((x) => x.value).filter(Boolean));
  ok(picks.some((x) => x.includes("レポート・課題")) && steps.length >= 2, "2. a new ToDo: 候補から選ぶ, レポート・課題 picked, its steps in", { picks, steps });
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
