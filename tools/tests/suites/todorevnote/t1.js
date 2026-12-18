// ToDo (the user's calls, 2026-12-01): 週のふりかえり in the gear, first its words, then the whole of it taken out (its お知らせ,
// 曜日 and 時刻): not in the gear; with its record on (kept with the account), no 週のふりかえり in the list sent to the
// notification server (one of the test's own here); the record left as it was; no gap left (左スワイプのボタン right after
// スワイプ (長く手つかずのToDo, there before, taken out too, 2026-12-01: todosomenote), as far under it as 前の晩のまとめ under
// 左スワイプのボタン). Kept: その他's 週のふりかえり (without 「決めた曜日
// と時刻にお知らせすることもできます」), できることの一覧's 週のふりかえり (without 「「編集」でお知らせも」). No errors
// (2026-12-13: できることの一覧 taken out at the user's call, tools/REMOVED.md: its checks here are gone)
// (2026-12-18: スワイプ and 左スワイプのボタン taken out at the user's call; the no-gap check is now 前の晩のまとめ right after 期限のボタン)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01"; // (a Tuesday)
const GONE = ["週のふりかえりのお知らせ", "1週間を順番に見直せます", "決めた曜日と時刻にお知らせ", "「編集」でお知らせも"];
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const some = document.getElementById("td11SwipeOn")?.closest("ul"), sw = document.getElementById("td16SwipeForm"), box = some?.closest("dialog") || document.body;
  const vis = (n) => { while (n && (n.hidden || getComputedStyle(n).display === "none")) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const next = vis(some?.nextElementSibling), swNext = vis(sw?.nextElementSibling);
  return { heads: [...box.querySelectorAll("h3.group-head")].map((h) => h.textContent), els: ["td14RevOn", "td14RevForm", "td14RevWd", "td14RevAt"].filter((id) => document.getElementById(id)), text: box.innerText,
    next: next ? `${next.tagName}:${next.textContent}` : null, gapSome: gap(some, next), swNext: swNext ? `${swNext.tagName}:${swNext.textContent}` : null, gapSwipe: gap(sw, swNext) };
});
// 期限のボタン's card to the next heading, and 前の晩のまとめ's block to the next (スワイプ and 左スワイプのボタン, between them before,
// taken out at the user's call, 2026-12-18: todoswipenote, todoswiperightnote)
const gapq = (p) => p.evaluate(() => {
  const quick = document.getElementById("td11QuickList"), box = quick?.closest("dialog") || document.body;
  const shown = (n) => !n.hidden && getComputedStyle(n).display !== "none";
  const gapTo = (a) => {
    let last = a, n = a?.nextElementSibling;
    while (n && !n.matches("h3.group-head")) { if (shown(n)) last = n; n = n.nextElementSibling; }
    return n && a ? { next: n.textContent, gap: Math.round(n.getBoundingClientRect().top - last.getBoundingClientRect().bottom) } : null;
  };
  const eve = [...box.querySelectorAll("h3.group-head")].find((h) => h.textContent === "前の晩のまとめ");
  return { q: gapTo(quick), e: gapTo(eve?.nextElementSibling) };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  // this device getting notifications, the server one of the test's own: what is sent to it, kept
  const sent = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} });
  await p.context().route("https://push.example.test/**", (x) => { try { const d = JSON.parse(x.request().postData() || "null"); if (d && Array.isArray(d.alarms)) sent.push(d.alarms); } catch {} x.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  // its record on (火曜日 21:00, tonight), as one who had it on left it
  await seed(p, { todos: [{ id: "t1", text: "レポートを出す", due: "2026-12-03", time: "10:00", remind: true, createdAt: 1 }], settings: [{ id: "td14", review: { on: true, wd: 2, at: "21:00" }, updatedAt: 1 }] }, "todo");
  await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  // (back to the app, as from another one: what it sends then)
  await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  for (let i = 0; i < 32 && !sent.length; i++) await p.waitForTimeout(250);
  const rev = sent.flat().filter((a) => a && (a.title === "週のふりかえり" || String(a.tag || "").startsWith("td-review:")));
  ok(sent.length > 0 && !rev.length, "1. its record on: the list sent has no 週のふりかえり", { sends: sent.length, alarms: sent.flat().map((a) => a.title).slice(0, 6), rev: rev.length });
  // 2. the gear: no 週のふりかえり; 左スワイプのボタン right after スワイプ
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  const s = await look(p);
  ok(!s.els.length && !s.heads.includes("週のふりかえり") && GONE.every((w) => !s.text.includes(w)), "2a. no 週のふりかえり (お知らせ, 曜日, 時刻) in the gear", { els: s.els, heads: s.heads, found: GONE.filter((w) => s.text.includes(w)) });
  { const g = await gapq(p);
  ok(g.q?.next === "前の晩のまとめ" && g.e?.next === "1週間の目標" && g.q.gap > 0 && g.q.gap === g.e.gap, "2b. 前の晩のまとめ right after 期限のボタン (スワイプ and 左スワイプのボタン taken out 2026-12-18), as far under it as 1週間の目標 under 前の晩のまとめ", g); }
  const set = (await ls(p, "settings")).find((x) => x.id === "td14");
  ok(set?.review?.on === true && set.review.wd === 2 && set.review.at === "21:00", "2c. its record left as it was", set);
  await p.locator("#td11QuickList").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/todorevnote.png" });
  await closeSheet(p);
  // 3. その他's 週のふりかえり as before, without its お知らせ's words
  await p.click("#todoMore"); await p.waitForTimeout(300);
  await p.locator("#todoMenuGroup button", { hasText: "週のふりかえり" }).first().click(); await p.waitForTimeout(800);
  const panel = await p.evaluate(() => ({ title: document.getElementById("sheetTitle")?.textContent, steps: document.querySelectorAll(".td14-rev > li").length, text: document.getElementById("tdPanelBody")?.innerText || "" }));
  ok(panel.title === "週のふりかえり" && panel.steps > 0 && !panel.text.includes("決めた曜日と時刻にお知らせ"), "3. その他's 週のふりかえり opens, without 「決めた曜日と時刻にお知らせすることもできます」", { title: panel.title, steps: panel.steps });
  await closeSheet(p);
  // 4. (できることの一覧: taken out at the user's call, 2026-12-13, tools/REMOVED.md)
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
