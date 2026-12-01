// ToDo (the user's call, 2026-12-01): under 左スワイプのボタン in the gear, 「ToDoの行を左にスワイプしたときに出るボタンです。はじめは
// 「きょう・あした」です。」 taken out: not there, its foot hidden (no gap left: 前の晩のまとめ as far under it as 1週間の目標 is
// under 前の晩のまとめ). Kept: 1 つ目〜3 つ目 (きょう・あした・なし at first), put in and kept, a row's buttons as chosen;
// 前の晩のまとめ after it. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01";
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = ["ToDoの行を左にスワイプしたときに出るボタンです。", "はじめは「きょう・あした」です。"];
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const form = document.getElementById("td16SwipeForm"), head = form?.previousElementSibling, f = form?.nextElementSibling;
  const box = form?.closest("dialog") || document.body;
  const vis = (n) => { while (n && (n.hidden || getComputedStyle(n).display === "none")) n = n.nextElementSibling; return n; };
  const next = vis(form?.nextElementSibling), eve = document.getElementById("td20EveOn")?.closest("form"), eveNext = vis(eve?.nextElementSibling);
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const sels = [0, 1, 2].map((i) => document.getElementById(`td16Swipe${i}`)).map((x) => (x ? [x.value, x.selectedOptions[0]?.textContent] : null));
  return { head: head?.textContent || "", labels: [...(form?.querySelectorAll("label.flabel") || [])].map((x) => x.textContent), sels, text: box.innerText,
    foot: f && f.tagName === "P" ? { hidden: f.hidden, shown: getComputedStyle(f).display !== "none", text: f.textContent } : null,
    next: next ? `${next.tagName}:${next.textContent}` : null, gapSwipe: gap(form, next), eveNext: eveNext ? `${eveNext.tagName}:${eveNext.textContent}` : null, gapEve: gap(eve, eveNext) };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { todos: [{ id: "c", text: "レポートを出す", due: DAY, createdAt: T("2026-11-28") }] }, "todo"); await p.waitForTimeout(600);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  let s = await look(p);
  ok(s.head === "左スワイプのボタン" && JSON.stringify(s.labels) === '["1 つ目","2 つ目","3 つ目"]' && JSON.stringify(s.sels) === '[["d0","きょう"],["d1","あした"],["","なし"]]', "1a. 左スワイプのボタン, 1 つ目〜3 つ目 (きょう・あした・なし at first) still there", { ...s, text: undefined });
  ok(GONE.every((w) => !s.text.includes(w)) && s.foot && s.foot.hidden && !s.foot.shown && s.foot.text === "", "1b. no 「ToDoの行を左にスワイプしたときに出るボタンです。はじめは「きょう・あした」です。」, its foot hidden", { foot: s.foot, found: GONE.filter((w) => s.text.includes(w)) });
  ok(s.next === "H3:前の晩のまとめ" && s.eveNext === "H3:1週間の目標" && s.gapSwipe >= 0 && s.gapSwipe === s.gapEve, "1c. 前の晩のまとめ after it, as far under it as 1週間の目標 under 前の晩のまとめ", { next: s.next, gapSwipe: s.gapSwipe, eveNext: s.eveNext, gapEve: s.gapEve });
  await p.locator("#td16SwipeForm").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/todoswipenote.png" });
  // 2. いつかやる・あした・削除: kept, still no words
  await p.selectOption("#td16Swipe0", "some"); await p.waitForTimeout(200);
  await p.selectOption("#td16Swipe2", "del"); await p.waitForTimeout(300);
  const set = (await ls(p, "settings")).find((x) => x.id === "td16");
  s = await look(p);
  ok(JSON.stringify(set?.swipe) === '["some","d1","del"]' && GONE.every((w) => !s.text.includes(w)) && s.foot?.hidden, "2. いつかやる・あした・削除: kept, still no words", { set, foot: s.foot });
  await closeSheet(p);
  // 3. the row's buttons as chosen
  const acts = await p.evaluate(() => [...(document.querySelector('#todoList [data-check="c"]')?.closest("li")?.querySelectorAll(".swipe-acts > button") || [])].map((x) => x.className));
  ok(JSON.stringify(acts) === '["swipe-act td16-act-some","swipe-act td16-act-d1","swipe-act td16-act-del"]', "3. the row's buttons as chosen", acts);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
