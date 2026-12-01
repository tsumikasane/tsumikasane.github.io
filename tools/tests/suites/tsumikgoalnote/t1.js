// つみかさね (the user's call, 2026-12-01): under 種類ごとの週の目標 in the gear, 「月曜日からの1週間に、その種類を積んだ日を数えます。
// 届いたら、つみかさねでお知らせします。」 (the day the week begins on in it) taken out: not there, no gap left. Kept: a goal for
// each kind (目標なし at first) and this week's days; 食事 週 1 日 picked, kept, said, reached (今週 1 日・目標に届きました);
// 30日チャレンジ after it. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01";
const T = (h) => Date.parse(`${DAY}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = ["その種類を積んだ日を数えます", "届いたら、つみかさねでお知らせします。"];
const flat = (s) => (s ?? "").replace(/[\s   ]+/g, "");
const status = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus")?.textContent || ""].join("｜")).then(flat);
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const list = document.getElementById("tsumiKindGoals"), head = list?.previousElementSibling, box = list?.closest("dialog") || document.body;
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
  const rows = [...(list?.querySelectorAll(".ts-kg") || [])].map((li) => ({ kind: li.dataset.kind, text: li.querySelector(".ts-kg-body")?.innerText.replace(/\s+/g, " ").trim(), goal: li.querySelector("select")?.value, ok: li.classList.contains("ok") }));
  return { head: head?.textContent || "", rows, text: box.innerText, next: next ? `${next.tagName}:${next.textContent.trim()}` : null, gap: gap(list, next), ref };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { meals: [{ id: "m0", date: DAY, slot: "朝食", text: "パン", createdAt: T(8) }] }, "tsumi"); await p.waitForTimeout(1500);
  await p.click("#tsumiSettings"); await p.waitForTimeout(800);
  let s = await look(p);
  const meal = s.rows.find((r) => r.kind === "meal");
  ok(s.head === "種類ごとの週の目標" && s.rows.length >= 5 && s.rows.every((r) => r.goal === "0") && meal?.text === "食事 今週 1 日", "1a. 種類ごとの週の目標, a goal for each kind (目標なし at first) and this week's (食事 今週 1 日) still there", { head: s.head, rows: s.rows });
  ok(GONE.every((w) => !s.text.includes(w)), "1b. no 「…曜日からの1週間に、その種類を積んだ日を数えます。届いたら、つみかさねでお知らせします。」", GONE.filter((w) => s.text.includes(w)));
  ok(s.next === "H3:30日チャレンジ" && s.ref && s.gap === s.ref.gap, "1c. 30日チャレンジ under it, as far as under another card", { next: s.next, gap: s.gap, ref: s.ref });
  await p.locator("#tsumiKindGoals").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/tsumikgoalnote.png" });
  // 2. 食事 週 1 日: kept, said, reached; still no words
  await p.selectOption('#tsumiKindGoals .ts-kg[data-kind="meal"] select', "1"); await p.waitForTimeout(500);
  const set = (await ls(p, "settings")).find((x) => x.id === "tsumiKindGoals"), st = await status(p);
  s = await look(p);
  const m2 = s.rows.find((r) => r.kind === "meal");
  ok(set?.goals?.meal === 1 && st.includes("食事の目標を、週1日にしました") && m2?.goal === "1" && m2.ok && m2.text === "食事 今週 1 日・目標に届きました" && GONE.every((w) => !s.text.includes(w)), "2. 食事 週 1 日: kept, said, reached (今週 1 日・目標に届きました), still no words", { set, st, meal: m2 });
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
