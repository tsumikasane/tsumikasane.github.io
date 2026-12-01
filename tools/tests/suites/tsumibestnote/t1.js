// つみかさね (the user's call, 2026-12-01): under きょうのいちばん in the gear, 「きょう積んだブロックから、いちばんのものを1つ選べ
// ます。もう一度押すと、選ぶのをやめます。」 taken out: not there, no gap left. Kept: today's blocks to pick from; one pressed,
// きょうのいちばん (★), kept; pressed again, not. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01";
const T = (h) => Date.parse(`${DAY}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = ["いちばんのものを1つ選べます", "もう一度押すと、選ぶのをやめます。"];
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const list = document.getElementById("ts9BestToday"), head = list?.previousElementSibling, box = list?.closest("dialog") || document.body;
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
  return { head: head?.textContent || "", rows: [...(list?.querySelectorAll(".ts9-pick") || [])].map((b) => [b.querySelector(".ts9-star")?.textContent, b.querySelector(".hit-head strong")?.textContent, b.getAttribute("aria-pressed")]),
    text: box.innerText, next: next ? `${next.tagName}:${next.className}` : null, gap: gap(list, next), ref };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  const meals = [7, 11].map((h, i) => ({ id: "m" + i, date: DAY, slot: i ? "昼食" : "朝食", text: i ? "うどん" : "パン", createdAt: T(h) }));
  await seed(p, { meals }, "tsumi"); await p.waitForTimeout(1500);
  await p.click("#tsumiSettings"); await p.waitForTimeout(800);
  let s = await look(p);
  ok(s.head === "きょうのいちばん" && s.rows.length >= 1 && s.rows.every((r) => r[0] === "☆" && r[1] === "食事" && r[2] === "false"), "1a. きょうのいちばん and today's blocks to pick from (☆) still there", { head: s.head, rows: s.rows });
  ok(GONE.every((w) => !s.text.includes(w)), "1b. no 「きょう積んだブロックから、いちばんのものを1つ選べます。もう一度押すと、選ぶのをやめます。」", GONE.filter((w) => s.text.includes(w)));
  ok(s.next && s.next.startsWith("H3:group-head") && s.ref && s.gap === s.ref.gap, "1c. the next head under it as far as under another card", { next: s.next, gap: s.gap, ref: s.ref });
  await p.locator("#ts9BestToday").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/tsumibestnote.png" });
  // 2. the first one pressed: きょうのいちばん, kept
  await p.locator("#ts9BestToday .ts9-pick").first().click(); await p.waitForTimeout(400);
  let set = (await ls(p, "settings")).find((x) => x.id === "tsumiDayBest");
  s = await look(p);
  ok(!!set?.days?.[DAY] && s.rows[0][0] === "★" && s.rows[0][2] === "true" && s.rows.slice(1).every((r) => r[2] === "false") && GONE.every((w) => !s.text.includes(w)), "2. pressed: きょうのいちばん (★), kept, still no words", { days: set?.days, rows: s.rows });
  // 3. pressed again: not
  await p.locator("#ts9BestToday .ts9-pick").first().click(); await p.waitForTimeout(400);
  set = (await ls(p, "settings")).find((x) => x.id === "tsumiDayBest");
  s = await look(p);
  ok(!set?.days?.[DAY] && s.rows.every((r) => r[0] === "☆" && r[2] === "false"), "3. pressed again: not picked", { days: set?.days, rows: s.rows });
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
