// ToDo (the user's calls, 2026-12-01): 長く手つかずのToDo in the gear, first its words (「期限のないToDoが、追加してからその日数
// たっても残っていたら、自動で「いつかやる」に移します（元に戻せます）。」), then the whole of it taken out: no 長く手つかずのToDo
// (いつかやるへ); with its record at 30 days (kept with the account), an old ToDo with no 期限 stays where it is as ToDo's page is
// open, nothing said; the record left as it was; no gap left (左スワイプのボタン right after スワイプ, as far under it as 前の晩の
// まとめ under 左スワイプのボタン); できることの一覧 without 長く手つかずをいつかやるへ; 一覧の文字の大きさ gone too (2026-12-01:
// todosizenote). No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01";
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = ["長く手つかずのToDo", "いつかやるへ", "追加してからその日数たっても残っていたら", "30日たったら", "一覧の文字の大きさ"];
const flat = (s) => (s ?? "").replace(/[\s   ]+/g, "");
const status = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus")?.textContent || ""].join("｜")).then(flat);
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const swr = document.getElementById("td11SwipeOn")?.closest("ul"), sw = document.getElementById("td16SwipeForm"), box = swr?.closest("dialog") || document.body;
  const vis = (n) => { while (n && (n.hidden || getComputedStyle(n).display === "none")) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const next = vis(swr?.nextElementSibling), swNext = vis(sw?.nextElementSibling);
  return { heads: [...box.querySelectorAll("h3.group-head")].map((h) => h.textContent), sel: !!document.getElementById("td13SomeDays"), text: box.innerText,
    next: next ? `${next.tagName}:${next.textContent}` : null, gapSwr: gap(swr, next), swNext: swNext ? `${swNext.tagName}:${swNext.textContent}` : null, gapSwipe: gap(sw, swNext) };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  // its record at 30 days, as one who had it so left it
  await seed(p, { todos: [{ id: "old", text: "本棚を片づける", createdAt: T("2026-10-20") }, { id: "new", text: "牛乳を買う", createdAt: T("2026-11-28") }], settings: [{ id: "td13", someDays: 30, updatedAt: 1 }] }, "todo");
  // 1. ToDo's page open a while: the old one stays, nothing said
  let st = "";
  for (let i = 0; i < 12; i++) { await p.waitForTimeout(250); st += await status(p); }
  let ts = await ls(p, "todos");
  ok(!ts.find((x) => x.id === "old")?.someday && !ts.find((x) => x.id === "new")?.someday && !st.includes("手つかずのToDo"), "1. its record at 30 days: the old one not moved to いつかやる, nothing said", { old: ts.find((x) => x.id === "old"), st: st.slice(0, 80) });
  // 2. the gear: no 長く手つかずのToDo; 左スワイプのボタン right after スワイプ
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  const s = await look(p);
  ok(!s.sel && !s.heads.includes("長く手つかずのToDo") && GONE.every((w) => !s.text.includes(w)), "2a. no 長く手つかずのToDo (いつかやるへ) in the gear, nor 一覧の文字の大きさ", { sel: s.sel, heads: s.heads, found: GONE.filter((w) => s.text.includes(w)) });
  ok(s.next === "H3:左スワイプのボタン" && s.swNext === "H3:前の晩のまとめ" && s.gapSwr >= 0 && s.gapSwr === s.gapSwipe, "2b. 左スワイプのボタン right after スワイプ, as far under it as 前の晩のまとめ under 左スワイプのボタン", { next: s.next, gapSwr: s.gapSwr, swNext: s.swNext, gapSwipe: s.gapSwipe });
  const set = (await ls(p, "settings")).find((x) => x.id === "td13");
  ok(set?.someDays === 30, "2c. its record left as it was", set);
  await p.locator("#td11SwipeOn").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/todosomenote.png" });
  await closeSheet(p);
  // 3. できることの一覧: no 長く手つかずをいつかやるへ
  await p.click("#todoMore"); await p.waitForTimeout(300);
  await p.locator("#todoMenuGroup button", { hasText: "できることの一覧" }).first().click(); await p.waitForTimeout(800);
  const guide = await p.evaluate(() => document.querySelector("dialog[open]")?.innerText || "");
  ok(guide.includes("リストなしの整理") && !guide.includes("同じ名前") && !guide.includes("長く手つかずをいつかやるへ") && !guide.includes("決めた日数で自動で"), "3. できることの一覧: no 長く手つかずをいつかやるへ");
  await closeSheet(p);
  ts = await ls(p, "todos");
  ok(!ts.find((x) => x.id === "old")?.someday, "4. still not moved after all that", ts.find((x) => x.id === "old"));
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
