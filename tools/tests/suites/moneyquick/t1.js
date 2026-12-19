// 家計簿's ひとことで追加 (the user's call, 2026-11-30: 「家計簿の家計簿ページの「ひとことで追加」機能を削除して」, asked
// twice): its line (ひとことで追加 and 追加) and what it read as under it, taken out. None on 家計簿, nor anywhere on the page;
// the form straight over よく使う (よく使う itself taken out at the user's call, 2026-12-19: the form straight over the card of
// the month's totals now, no よく使う). The form still puts a 支出 in; what ひとことで追加 put in before kept in 明細. The words for a 費目 (MO2_WORDS) kept in the code; カレンダー's 費用, which read them to put it in
// 家計簿 (病院 → 医療費, 電車 → 交通費), taken out at the user's call, 2026-12-04 (tools/REMOVED.md): no 費用 and no
// 家計簿に入れる in those plans opened, nothing put in 家計簿, their 費用 kept; no errors
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-30";
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const X = (id, date, category, amount, memo, kind = "out") => ({ id, date, kind, category, amount, memo, createdAt: T0 });
const DATA = {
  // put in by ひとことで追加 before (ランチ 800+120, 給料 +52000), and one put in twice (よく使う)
  expenses: [X("q1", "2026-11-27", "食費", 920, "ランチ"), X("q2", "2026-11-28", "給与", 52000, "給料", "in"), X("o1", "2026-11-20", "交通費", 400, "バス"), X("o2", "2026-11-25", "交通費", 400, "バス")],
  events: [
    { id: "v1", title: "病院", date: today, time: "15:00", endTime: "16:00", cost: 3000, createdAt: 1 },
    { id: "v2", title: "電車で実家へ", date: today, time: "18:00", endTime: "19:00", cost: 1200, createdAt: 2 },
  ],
};
const openDayOf = async (p, md) => { await p.evaluate((md) => [...document.querySelectorAll(".cal-day")].find((x) => x.getAttribute("aria-label").startsWith(md)).click(), md); await p.waitForTimeout(700); };
const openPlan = async (p, md, title) => { await openDayOf(p, md); await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await p.waitForTimeout(700); };
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await p.waitForTimeout(700); } };
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1 });
  await seed(p, DATA, "money"); await p.waitForTimeout(900);
  // 1. no ひとことで追加: not its line, its 追加, nor what it read as; nowhere on the page
  const gone = await p.evaluate(() => {
    const said = (n) => [...n.attributes].some((a) => a.value.includes("ひとことで追加"));
    return { ids: ["mo2Quick", "mo2QuickText", "mo2QuickSay"].filter((id) => document.getElementById(id)), forms: [...document.querySelectorAll("#moneyBook form")].map((f) => f.id),
      attrs: [...document.querySelectorAll("*")].filter(said).map((n) => n.outerHTML.slice(0, 80)), text: document.body.innerText.includes("ひとことで追加"), cls: document.querySelectorAll(".mo2-quick, .mo2-quick-row, .mo2-quick-say").length };
  });
  ok(!gone.ids.length && !gone.attrs.length && !gone.text && !gone.cls && JSON.stringify(gone.forms) === '["exForm"]', "1. ひとことで追加: gone (its line, 追加, what it read as), 家計簿's one form the 入力", gone);
  // 2. the form straight over the month's totals (よく使う, there till 2026-12-19, taken out: none, バス put in twice not offered)
  const order = await p.evaluate(() => { let nx = document.getElementById("exForm").nextElementSibling; while (nx && nx.nodeType === 1 && (nx.hidden || !nx.getClientRects().length)) nx = nx.nextElementSibling;
    return { next: nx ? nx.id || nx.className : null, often: !!document.getElementById("exOften"), words: /よく使う/.test(document.getElementById("moneyBook").innerText) }; });
  ok(/mo-sum-card/.test(order.next || "") && !order.often && !order.words, "2. straight under the form: the month's totals, no よく使う (taken out 2026-12-19)", order);
  await p.locator("#moneyBook").screenshot({ path: out + "/moneyquick-book.png" }).catch(() => {});
  // 3. (よく使う, one more バス at a press: taken out, 2026-12-19) the バス put in before kept, none more
  let ex = await ls(p, "expenses");
  ok(ex.filter((e) => e.memo === "バス" && e.amount === 400).length === 2 && !ex.some((e) => e.memo === "バス" && e.date === today), "3. the バス put in before kept (2), none added", ex.filter((e) => e.memo === "バス"));
  // 4. the form still puts a 支出 in
  await p.fill("#exMemo", "パン"); await p.fill("#exAmount", "300"); await p.locator('#exTiles button[data-cat="食費"]').click();
  await p.click("#exGo"); await p.waitForTimeout(600);
  ex = await ls(p, "expenses");
  ok(ex.some((e) => e.memo === "パン" && e.amount === 300 && e.category === "食費" && e.kind === "out" && e.date === today), "4. 支出を入力する: パン 300 円 put in", ex.filter((e) => e.memo === "パン"));
  // 5. what ひとことで追加 put in before: kept, in 明細
  const rows = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll("#exList > li[data-ex]")].map((li) => [li.dataset.ex, li.querySelector(".amount")?.textContent])));
  ok(rows.q1 === "920 円" && rows.q2 === "+52,000 円" && ex.some((e) => e.id === "q1") && ex.some((e) => e.id === "q2"), "5. ランチ 920 円 and 給料 +52,000 円 kept in 明細", rows);
  ok(!p.errs.length, "no errors (家計簿)", p.errs);
  // 6. カレンダー's 費用 into 家計簿 (which read the words kept: 病院 → 医療費, 電車 → 交通費): taken out at the user's call,
  // 2026-12-04, tools/REMOVED.md — 病院 and 電車で実家へ opened: no 費用, no 家計簿に入れる; nothing put in 家計簿; their 費用 kept
  await p.goto(p.url().replace(/#.*$/, "") + "#calendar"); await p.reload(); await p.waitForTimeout(1000);
  for (const t of ["病院", "電車で実家へ"]) {
    await openPlan(p, "11月30日", t);
    const seen = await p.evaluate(() => ({ card: !!document.querySelector(".cal6-money, #cal6MoneyCat, [data-k='money-go']"), title: document.getElementById("edTitle")?.value ?? null, text: document.getElementById("daySheet").innerText }));
    ok(!seen.card && seen.title === t && !/費用|家計簿に入れる|3,000円|1,200円/.test(seen.text), `6. ${t} opened: no 費用, no 家計簿に入れる (taken out)`, { card: seen.card, title: seen.title, said: seen.text.match(/.{0,20}(費用|家計簿に入れる|3,000円|1,200円).{0,20}/s)?.[0] });
    await closeSheet(p);
  }
  ex = await ls(p, "expenses");
  const evs = await ls(p, "events");
  ok(!ex.some((e) => e.amount === 3000 || e.amount === 1200) && evs.find((e) => e.id === "v1")?.cost === 3000 && evs.find((e) => e.id === "v2")?.cost === 1200,
    "6. nothing put in 家計簿; their 費用 kept as they were", { ex: ex.filter((e) => e.amount >= 1000), evs });
  ok(!p.errs.length, "no errors (カレンダー)", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
