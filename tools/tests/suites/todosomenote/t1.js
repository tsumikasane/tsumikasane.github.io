// ToDo (the user's call, 2026-12-01): under 長く手つかずのToDo in the gear, 「期限のないToDoが、追加してからその日数たっても残って
// いたら、自動で「いつかやる」に移します（元に戻せます）。」 taken out: not there, its foot hidden (no gap left: 左スワイプのボタン
// as far under it as 前の晩のまとめ is under 左スワイプのボタン). Kept: いつかやるへ (移さない at first), put in and kept, and what it
// does (a ToDo with no 期限 left that long moved to いつかやる, said); 一覧の文字の大きさ (its words, then the whole of it, taken
// out too, 2026-12-01: todosizenote);
// 左スワイプのボタン after it (週のふりかえり, there before, taken out at the user's call, 2026-12-01: todorevnote). No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01";
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = ["追加してからその日数たっても残っていたら", "自動で「いつかやる」に移します（元に戻せます）。"];
const flat = (s) => (s ?? "").replace(/[\s   ]+/g, "");
const status = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus")?.textContent || ""].join("｜")).then(flat);
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const sel = document.getElementById("td13SomeDays"), form = sel?.closest("form"), head = form?.previousElementSibling, f = form?.nextElementSibling;
  const box = sel?.closest("dialog") || document.body;
  const vis = (n) => { while (n && (n.hidden || getComputedStyle(n).display === "none")) n = n.nextElementSibling; return n; };
  const next = vis(form?.nextElementSibling), sw = document.getElementById("td16SwipeForm"), swNext = vis(sw?.nextElementSibling);
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  return { sel: !!sel, value: sel?.value, opt: sel?.selectedOptions[0]?.textContent, label: form?.querySelector("label.flabel")?.textContent || "", head: head?.textContent || "", text: box.innerText,
    foot: f && f.tagName === "P" ? { hidden: f.hidden, shown: getComputedStyle(f).display !== "none", text: f.textContent } : null,
    next: next ? `${next.tagName}:${next.textContent}` : null, gapSome: gap(form, next), swNext: swNext ? `${swNext.tagName}:${swNext.textContent}` : null, gapSwipe: gap(sw, swNext) };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { todos: [{ id: "old", text: "本棚を片づける", createdAt: T("2026-10-20") }, { id: "new", text: "牛乳を買う", createdAt: T("2026-11-28") }] }, "todo");
  await p.waitForTimeout(600);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  let s = await look(p);
  ok(s.sel && s.value === "0" && s.opt === "移さない" && s.label === "いつかやるへ" && s.head === "長く手つかずのToDo", "1a. 長く手つかずのToDo and いつかやるへ (移さない at first) still there", { ...s, text: undefined });
  ok(GONE.every((w) => !s.text.includes(w)) && s.foot && s.foot.hidden && !s.foot.shown && s.foot.text === "", "1b. no 「期限のないToDoが、…自動で「いつかやる」に移します（元に戻せます）。」, its foot hidden", { foot: s.foot, found: GONE.filter((w) => s.text.includes(w)) });
  ok(s.next === "H3:左スワイプのボタン" && s.swNext === "H3:前の晩のまとめ" && s.gapSome >= 0 && s.gapSome === s.gapSwipe, "1c. 左スワイプのボタン after it (週のふりかえり, there before, taken out 2026-12-01), as far under it as 前の晩のまとめ under 左スワイプのボタン", { next: s.next, gapSome: s.gapSome, swNext: s.swNext, gapSwipe: s.gapSwipe });
  ok(!s.text.includes("一覧の文字の大きさ") && !s.text.includes("ToDoの一覧の文字と行の大きさです。"), "1d. 一覧の文字の大きさ gone (its words, then the whole of it, the user's calls of 2026-12-01)");
  await p.locator("#td13SomeDays").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/todosomenote.png" });
  // 2. 30日たったら: kept, still no words
  await p.selectOption("#td13SomeDays", "30"); await p.waitForTimeout(300);
  const set = (await ls(p, "settings")).find((x) => x.id === "td13");
  s = await look(p);
  ok(set?.someDays === 30 && s.opt === "30日たったら" && GONE.every((w) => !s.text.includes(w)) && s.foot?.hidden, "2. 30日たったら: kept, still no words", { set, opt: s.opt, foot: s.foot });
  await closeSheet(p);
  // 3. what it does, once the list is back: the one with no 期限 left 42 days moved to いつかやる (said), the new one not
  let st = "";
  for (let i = 0; i < 20 && !st.includes("いつかやる"); i++) { await p.waitForTimeout(250); st = await status(p); }
  const ts = await ls(p, "todos"), o = ts.find((x) => x.id === "old"), n = ts.find((x) => x.id === "new");
  ok(o?.someday === true && !n?.someday && st.includes("30日以上手つかずのToDoを1件、「いつかやる」に移しました"), "3. 30 days on: the one left 42 days to いつかやる, said; the new one not", { old: o, new: n, st });
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
