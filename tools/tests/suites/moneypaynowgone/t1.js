// 家計簿 and バイト, three taken out at the user's call, 2026-12-19 (「63、64、65をお願い」):
// 63. the 支払い (how it is paid) in a 固定費's form and in 明細を編集: gone, for 支出 and 収入; a 支出 or a 固定費 saved
//     there keeps the way of paying it had; the 明細 still says it; a 固定費 still gives it to what it puts in.
// 64. 今月へ beside the month (まとめ and バイト), another month shown: gone; this month picked on the wheels.
// 65. as a shift goes in, 「次の日の○○（○:○○）まで、家に着いてから ○ です」: no more said; 勤務を記録しました said as before
//     (the plan before it closer than the way there, 「○○（〜○:○○）のあと ○ で、通勤の ○ より短いです」: taken out too at the
//     user's call, 2026-12-19, 「70をお願い」: not said either).
// After a reload too; dark and 320 wide; no errors; the real notification server never asked. (Made-up names, amounts,
// job and plans)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { pickMoneyMonth } = require("../r17/moneymonth");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-19";
const T0 = Date.parse("2026-11-01T09:00:00+09:00");
const X = (id, date, category, amount, memo, extra = {}) => ({ id, date, kind: "out", category, amount, memo, createdAt: T0, ...extra });
const E = (id, title, date, time, endTime) => ({ id, title, date, time, endTime, createdAt: T0 });
const DATA = {
  expenses: [X("x1", "2026-12-05", "交通費", 400, "バス", { method: "qr" }), X("x2", "2026-12-06", "食費", 300, "パン", { method: "card" }), X("n1", "2026-11-20", "食費", 500, "うどん")],
  events: [E("e1", "例の予定A", "2026-12-22", "09:00", "10:00"), E("e2", "例の予定B", "2026-12-23", "15:00", "16:50")],
  settings: [
    { id: "fixed", items: [
      { id: "f1", name: "例のサブスク", kind: "out", category: "通信費", amount: 1000, day: 10, method: "card", since: "2026-12-01" },
      { id: "f2", name: "例の収入", kind: "in", category: "給料", amount: 5000, day: 15, method: "", since: "2026-12-01" }], updatedAt: T0 },
    { id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, cutoff: 0, payday: 25, commute: 30, color: "blue" }], updatedAt: T0 },
  ],
};
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? "", sel);
const part = async (p, x) => { await p.click(`#moneyParts button[data-part="${x}"]`); await wait(p, 500); };
const nav = (p) => p.evaluate(() => { const n = document.getElementById("monthNav"), b = document.getElementById("moneyMonthBtn");
  return { shown: !n.hidden && !!n.getClientRects().length, btn: b?.textContent || null, buttons: [...n.querySelectorAll("button")].map((x) => x.textContent.trim()), text: n.innerText, chips: n.querySelectorAll(".chip-btn").length, wide: document.scrollingElement.scrollWidth }; });
const sheetSays = (p) => p.evaluate(() => ({ method: !!document.getElementById("reMethod"), text: document.getElementById("recForm")?.innerText || "",
  labels: [...document.querySelectorAll("#recForm .flabel")].filter((x) => x.offsetParent).map((x) => x.textContent.trim()) }));
const openRow = (p, memo) => p.evaluate((memo) => [...document.querySelectorAll("#exList li")].find((li) => li.textContent.includes(memo))?.querySelector("[data-edit], .row-link, button")?.click(), memo);
const rowText = (p, memo) => p.evaluate((memo) => [...document.querySelectorAll("#exList li")].find((li) => li.textContent.includes(memo))?.innerText.replace(/\s+/g, " ") || "", memo);
async function device(b, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "money"); await wait(p, 800);
  return p;
}
async function addShift(p, day) {
  await p.click(`#bt6Cal button[data-day="${day}"]`); await wait(p, 300);
  await p.locator("#bt6Cal .bt6-cal-day button", { hasText: "この日に勤務を入れる" }).click(); await wait(p, 500);
  await p.fill("#reStart", "17:00"); await p.fill("#reEnd", "22:00");
  if (await p.$("#reRest")) await p.fill("#reRest", "0");
  await p.click("#recSave"); await wait(p, 500);
  // what was said: on whichever is shown (the page's, or the sheet's while a sheet is open)
  return p.evaluate(() => (document.querySelector("#status.show, #sheetStatus.show") || document.getElementById("status")).innerText.replace(/\s+/g, " ").trim());
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  // ── 63. 明細を編集: no 支払い, for 支出 and 収入; saved, its way of paying kept; the 明細 still says it
  await part(p, "book");
  await openRow(p, "パン"); await wait(p, 500);
  let s = await sheetSays(p);
  ok(s.text && !s.method && !/支払い|指定なし|現金|QR決済|カード/.test(s.text), "63. 明細を編集（支出）：支払いの欄がない", s);
  ok(JSON.stringify(s.labels.slice(0, 4)) === JSON.stringify(["種類", "金額", "費目", "日付"]), "63. 明細を編集：種類・金額・費目・日付", s.labels);
  await p.click('#recForm input[name="reKind"][value="in"] + span, #recForm label:has(input[name="reKind"][value="in"])').catch(() => {}); await wait(p, 200);
  s = await sheetSays(p);
  ok(!s.method && !s.text.includes("支払い"), "63. 収入にしても支払いの欄はない", s);
  await p.click('#recForm input[name="reKind"][value="out"] + span, #recForm label:has(input[name="reKind"][value="out"])').catch(() => {}); await wait(p, 200);
  await p.fill("#reAmount", "350"); await p.click("#recSave"); await wait(p, 600);
  let x2 = (await ls(p, "expenses")).find((x) => x.id === "x2");
  ok(x2 && x2.amount === 350 && x2.kind === "out" && x2.method === "card", "63. 保存しても支払い方法（カード）の記録はそのまま", x2);
  ok((await rowText(p, "パン")).includes("カード") && (await rowText(p, "バス")).includes("QR決済"), "63. 明細には支払い方法が出たまま", [await rowText(p, "パン"), await rowText(p, "バス")]);
  // ── 63. 固定費's form (設定): no 支払い; saved, its way of paying kept; it still gives it to what it puts in
  await p.locator("#moneySettings").click(); await wait(p, 700);
  const fx = await p.evaluate(() => [...document.querySelectorAll(".fixed-edit")].map((box) => ({ id: box.dataset.fixed, method: !!box.querySelector('[data-f="method"]'),
    text: box.innerText, labels: [...box.querySelectorAll(".flabel")].map((x) => x.textContent.trim()) })));
  ok(fx.length === 2 && fx.every((f) => !f.method && !/支払い|指定なし/.test(f.text)), "63. 固定費（支出・収入）：支払いの欄がない", fx);
  ok(fx.every((f) => JSON.stringify(f.labels) === JSON.stringify(["名前", "種類", "金額", "費目", "毎月", "いつから"])), "63. 固定費：名前・種類・金額・費目・毎月・いつから", fx.map((f) => f.labels));
  await p.fill("#fxAmount-f1", "1200"); await p.locator("#fxAmount-f1").dispatchEvent("change"); await wait(p, 1500);
  let f1 = (await ls(p, "settings")).find((x) => x.id === "fixed")?.items?.find((f) => f.id === "f1");
  ok(f1 && f1.amount === 1200 && f1.method === "card", "63. 固定費を直して保存しても支払い方法（カード）はそのまま", f1);
  const fxRec = (await ls(p, "expenses")).find((x) => x.id === "fx-f1-2026-12");
  ok(fxRec && fxRec.method === "card", "63. 固定費が入れた明細にも支払い方法（前と同じ）", fxRec);
  await p.keyboard.press("Escape"); await wait(p, 600);
  // ── 64. まとめ: the month alone, also on another month; back on the wheels
  await p.goto(p.url().split("#")[0] + "#money"); await wait(p, 700);
  await part(p, "stats");
  let n = await nav(p);
  ok(n.shown && n.btn === "2026年12月" && n.buttons.length === 1 && !n.chips, "64. まとめ（今月）：月のボタンだけ", n);
  await pickMoneyMonth(p, "2026-11"); await wait(p, 400);
  n = await nav(p);
  ok(n.btn === "2026年11月" && n.buttons.length === 1 && !n.chips && !n.text.includes("今月へ"), "64. まとめ（11月）：今月へがない", n);
  ok((await txt(p, "#moneyStats")).includes("うどん") || (await txt(p, "#moneyStats")).includes("500"), "64. まとめは11月のもの", (await txt(p, "#moneyStats")).slice(0, 160));
  await part(p, "job");
  n = await nav(p);
  ok(n.shown && n.btn === "2026年11月" && n.buttons.length === 1 && !n.chips && !n.text.includes("今月へ"), "64. バイト（11月）：今月へがない", n);
  ok(!(await p.evaluate(() => document.getElementById("moneyJob").innerText.includes("今月へ"))), "64. バイトのページのどこにも今月へがない");
  await pickMoneyMonth(p, "2026-12"); await wait(p, 400);
  n = await nav(p);
  ok(n.btn === "2026年12月" && n.buttons.length === 1, "64. ドラムロールで今月に戻る", n);
  // ── 65. a shift put in: nothing said (no 次の日の…; 勤務を記録しました taken out 2026-12-19); the plan before it said as before
  let said = await addShift(p, "2026-12-21");
  ok(!/記録しました/.test(said), "65. 勤務を入れる（次の日の朝に予定）：「勤務を記録しました」も出ない（2026-12-19「125の残りをお願い」で消した）", said);
  ok(!/次の日|家に着いてから|例の予定A/.test(said), "65. 「次の日の○○（○:○○）まで、家に着いてから ○ です」がない", said);
  // (the plan before, on another device: the clock stands still in these tests, so a second shift here would be read as
  // the first)
  const q = await device(b);
  await part(q, "job");
  said = await addShift(q, "2026-12-23");
  ok(!/記録しました/.test(said) && !/より短いです|（〜16:50）のあと|次の日|家に着いてから/.test(said), "65. 前の予定のお知らせも出ない（2026-12-19「70をお願い」で消した）：「勤務を記録しました」も出ない", said);
  const sh = [...(await ls(p, "shifts")), ...(await ls(q, "shifts"))].filter((x) => ["2026-12-21", "2026-12-23"].includes(x.date));
  ok(sh.length === 2 && sh.every((x) => x.start === "17:00" && x.end === "22:00"), "65. 勤務は2つとも記録された", sh);
  ok(!q.errs.length && !q.real.length, "65. エラーなし・本物の通知サーバーに聞いていない", [q.errs, q.real]);
  await q.context().close();
  // ── after a reload
  await p.reload(); await wait(p, 900);
  await part(p, "stats");
  n = await nav(p);
  ok(n.buttons.length === 1 && !n.chips, "読み込み直しても：今月へなし", n);
  await part(p, "book"); await openRow(p, "バス"); await wait(p, 500);
  s = await sheetSays(p);
  ok(s.text.includes("金額") && !s.method && !s.text.includes("支払い"), "読み込み直しても：明細を編集に支払いなし", s);
  await p.keyboard.press("Escape"); await wait(p, 500);
  x2 = (await ls(p, "expenses")).filter((x) => ["x1", "x2"].includes(x.id)).map((x) => x.method);
  ok(JSON.stringify(x2) === JSON.stringify(["qr", "card"]), "読み込み直しても：支払い方法の記録はそのまま", x2);
  ok(!p.errs.length && !p.real.length, "エラーなし・本物の通知サーバーに聞いていない", [p.errs, p.real]);
  // ── dark and 320 wide: the month alone on another month, no sideways scroll; the edit sheet with no 支払い
  const w = await device(b, { colorScheme: "dark", viewport: { width: 320, height: 700 } });
  await part(w, "book"); await openRow(w, "パン"); await wait(w, 500);
  s = await sheetSays(w);
  ok(s.text.includes("金額") && !s.method && !s.text.includes("支払い") && (await w.evaluate(() => document.scrollingElement.scrollWidth)) <= 320, "320の幅・ダーク：明細を編集に支払いなし", s);
  await w.keyboard.press("Escape"); await wait(w, 600);
  await part(w, "stats"); await pickMoneyMonth(w, "2026-11"); await wait(w, 400);
  n = await nav(w);
  ok(n.btn === "2026年11月" && n.buttons.length === 1 && !n.chips && n.wide <= 320, "320の幅・ダーク：今月へなし、横にはみ出さない", n);
  ok(!w.errs.length && !w.real.length, "320・ダーク：エラーなし・本物の通知サーバーに聞いていない", [w.errs, w.real]);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
