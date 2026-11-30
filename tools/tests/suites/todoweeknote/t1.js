// ToDo (the user's call, 2026-11-30): under 1週間の目標 in the gear, 「1週間に終えるToDoの数です（1日の目標と同じ数え方）。「ぜんぶ」
// の上の目標のカードに出ます。」 taken out: not there, its foot hidden (no gap left: サブタスク as far under it as 片手で追加 is
// under サブタスク). Kept: 1週間に (決めない at first), put in and kept, 今週の目標 above ぜんぶ; サブタスク and 片手で追加 after it.
// No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-11-30";
const GONE = ["1週間に終えるToDoの数です", "「ぜんぶ」の上の目標のカードに出ます。"];
const flat = (s) => (s ?? "").replace(/[\s   ]+/g, "");
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const sel = document.getElementById("td21WeekSel"), form = sel?.closest("form"), head = form?.previousElementSibling;
  const box = sel?.closest("dialog") || document.body, f = document.getElementById("td21WeekFoot");
  const vis = (n) => { while (n && (n.hidden || getComputedStyle(n).display === "none")) n = n.nextElementSibling; return n; };
  const next = vis(form?.nextElementSibling), sub = document.getElementById("td23AutoDone")?.closest("form"), subNext = vis(sub?.nextElementSibling);
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  return { sel: !!sel, value: sel?.value, opt: sel?.selectedOptions[0]?.textContent, label: form?.querySelector("label.flabel")?.textContent || "", head: head?.textContent || "", text: box.innerText,
    foot: f ? { hidden: f.hidden, text: f.textContent, shown: getComputedStyle(f).display !== "none" } : null,
    next: next ? `${next.tagName}:${next.textContent}` : null, gapWeek: gap(form, next), subNext: subNext ? `${subNext.tagName}:${subNext.textContent}` : null, gapSub: gap(sub, subNext), fab: !!document.getElementById("td23FabOn") };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, {}, "todo"); await p.waitForTimeout(600);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  const s = await look(p);
  ok(s.sel && s.value === "0" && s.opt === "決めない" && s.label === "1週間に" && s.head === "1週間の目標", "1a. 1週間の目標 and 1週間に (決めない at first) still there", { ...s, text: undefined });
  ok(GONE.every((w) => !s.text.includes(w)) && s.foot && s.foot.hidden && !s.foot.shown && s.foot.text === "", "1b. no 「1週間に終えるToDoの数です（…）。「ぜんぶ」の上の目標のカードに出ます。」, its foot hidden", { foot: s.foot, found: GONE.filter((w) => s.text.includes(w)) });
  ok(s.next === "H3:サブタスク" && s.subNext === "H3:片手で追加" && s.fab && s.gapWeek >= 0 && s.gapWeek === s.gapSub, "1c. サブタスク and 片手で追加 after it, サブタスク as far under it as 片手で追加 under サブタスク", { next: s.next, gapWeek: s.gapWeek, subNext: s.subNext, gapSub: s.gapSub, fab: s.fab });
  await p.locator("#td21WeekSel").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/todoweeknote.png" });
  // 2. 10 件: kept, 今週の目標 above ぜんぶ
  await p.selectOption("#td21WeekSel", "10"); await p.waitForTimeout(400);
  const set = (await ls(p, "settings")).find((x) => x.id === "td21");
  const s2 = await look(p);
  await closeSheet(p);
  const card = flat(await p.evaluate(() => document.getElementById("td21Week")?.innerText ?? ""));
  ok(set?.week === 10 && s2.opt === "10 件" && GONE.every((w) => !s2.text.includes(w)) && s2.foot?.hidden, "2a. 10 件: kept, still no words", { set, opt: s2.opt, foot: s2.foot });
  ok(await p.isVisible("#td21Week") && card.startsWith("今週の目標0/10"), "2b. 今週の目標 0 / 10 above ぜんぶ", card);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
