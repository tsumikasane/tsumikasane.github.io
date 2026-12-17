// ToDo (the user's call, 2026-12-01): under ページに出すもの in the gear, 「オフにしたものは、ToDoのページに出ません。1日の目標は
// 「1日の目標」で決めます。」 taken out: not there, its foot hidden (no gap left: ToDoの画面に出す欄 as far under it as under
// another card). Kept: a switch for each card (all on at first); いつかやるの見直し off, kept, its card not on the page; on, back;
// 1日の目標 in the gear. No errors. (2026-12-17: スワイプの案内's switch taken out at the user's call, tools/REMOVED.md, so
// not among them; いつかやるの見直し's switched in its place)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01";
const GONE = ["オフにしたものは、ToDoのページに出ません。", "1日の目標は「1日の目標」で決めます。"];
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const list = document.getElementById("td9ShowList"), head = list?.previousElementSibling, f = list?.nextElementSibling, box = list?.closest("dialog") || document.body;
  const shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  let ref = null; // (another card with a head right under it)
  for (const x of list?.parentElement?.children || []) {
    if (x === list || !shown(x) || !x.matches("form.add, ul.card, div.card")) continue;
    const n = vis(x.nextElementSibling);
    if (n && n.matches("h3.group-head")) { ref = { at: x.id || x.className, gap: gap(x, n) }; break; }
  }
  const next = vis(list?.nextElementSibling);
  return { head: head?.textContent || "", rows: [...(list?.querySelectorAll("li") || [])].map((li) => [li.querySelector("label")?.textContent, !!li.querySelector("input")?.checked]),
    foot: f && f.tagName === "P" ? { hidden: f.hidden, shown: shown(f), text: f.textContent } : null, heads: [...(box.querySelectorAll("h3.group-head") || [])].map((h) => h.textContent),
    text: box.innerText, next: next ? `${next.tagName}:${next.textContent.trim()}` : null, gap: gap(list, next), ref };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, {}, "todo"); await p.waitForTimeout(600);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  let s = await look(p);
  const names = s.rows.map((r) => r[0]);
  ok(s.head === "ページに出すもの" && ["きょうやる", "今週やる", "いつかやるの見直し"].every((w) => names.includes(w)) && !names.includes("スワイプの案内") && s.rows.every((r) => r[1]), "1a. ページに出すもの, a switch for each card (all on at first) still there", { head: s.head, rows: s.rows });
  ok(GONE.every((w) => !s.text.includes(w)) && s.foot && s.foot.hidden && !s.foot.shown && s.foot.text === "", "1b. no 「オフにしたものは、ToDoのページに出ません。1日の目標は「1日の目標」で決めます。」, its foot hidden", { foot: s.foot, found: GONE.filter((w) => s.text.includes(w)) });
  ok(s.next === "H3:ToDoの画面に出す欄" && s.ref && s.gap === s.ref.gap, "1c. ToDoの画面に出す欄 under it, as far as under another card", { next: s.next, gap: s.gap, ref: s.ref });
  ok(s.heads.includes("1日の目標"), "1d. 1日の目標 still in the gear", s.heads);
  await p.locator("#td9ShowList").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/todoshownote.png" });
  // 2. いつかやるの見直し off: kept, not on the page; on, back
  await p.locator("#td9Show_some").click({ force: true }); await p.waitForTimeout(400);
  const set = (await ls(p, "settings")).find((x) => x.id === "td9Show"), offHint = await p.evaluate(() => document.getElementById("sec-todo").classList.contains("h9-some"));
  await p.locator("#td9Show_some").click({ force: true }); await p.waitForTimeout(400);
  const onHint = await p.evaluate(() => !document.getElementById("sec-todo").classList.contains("h9-some"));
  s = await look(p);
  ok((set?.off || []).includes("some") && offHint && onHint && GONE.every((w) => !s.text.includes(w)), "2. いつかやるの見直し off: kept, not on the page; on: back; still no words", { off: set?.off, offHint, onHint });
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
