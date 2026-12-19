// The user's calls, 2026-12-19 (「58の推定1RM機能を削除して」「59、60、61、62をお願い」, tools/REMOVED.md, 数字は○にしています):
// A. 運動: 「推定1RM（1回だけ挙げられる重さ）」's card (その5 ④) taken out, card and all. Kept: 自己ベスト, 自己ベストの更新 and
//    体重あたりの強さ (its line 「推定1RM ○ kg ÷ 体重 ○ kg」 too), in that order, 体重あたりの強さ straight after 自己ベストの更新;
//    the records as they were; after a reload the same; 320 wide and dark too. 食事's よく食べる row (.ex-often) kept.
// B. 家計簿: 「よく使う」 over the 支出 form taken out (the form straight over the card of the month's totals), the form still
//    putting a 支出 in, the 支出 from before kept. 家計簿の設定: no 「金額を入れると、決めた日に明細に入ります。」 (a 固定費 with
//    no amount) nor 「金額を入れると、まとめに進み具合が出ます。」 (a 貯金の目標 with none), nor a line under their forms; what is
//    typed still saved. まとめ's 「合計」 (「1か月あたり」 till 2026-12-20): 「○ 円・+○ 円」, no 「収入」 (nor 「支出」). After a reload the same; 320 wide and
//    dark too. No errors; the real notification server never asked. (All here made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const errs = [], real = [];
const guard = async (p) => {
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
};
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.context().close(); };

// ---- A. 運動 ----
const DAY = "2026-12-17";
const T = (d, hm = "19:00") => Date.parse(`${d}T${hm}:00+09:00`);
const WO = [];
let n = 0;
for (const d of ["2026-11-04", "2026-11-13", "2026-12-03"]) WO.push({ id: "b" + ++n, date: d, type: "筋トレ", exercise: "ベンチプレス", kg: 30, reps: 10, sets: 3, minutes: 15, createdAt: T(d) });
for (const d of ["2026-12-10", "2026-12-14"]) WO.push({ id: "b" + ++n, date: d, type: "筋トレ", exercise: "ベンチプレス", kg: 35, reps: 8, sets: 3, minutes: 15, createdAt: T(d) });
for (const d of ["2026-11-04", "2026-11-13", "2026-12-03", "2026-12-10", "2026-12-14"]) WO.push({ id: "s" + ++n, date: d, type: "筋トレ", exercise: "スクワット", kg: 40, reps: 10, sets: 3, minutes: 15, createdAt: T(d) });
const WT = ["2026-11-01", "2026-11-10", "2026-11-20", "2026-12-01", "2026-12-10", "2026-12-17"].map((d, i) => ({ id: d, date: d, kg: Math.round((61 - 0.2 * i) * 10) / 10, createdAt: T(d, "07:00") }));
const RM = /1回だけ挙げられる重さ|1〜12回のセットから計算した目安/;
async function deviceA(b, o = {}) {
  const p = await phone(b, at("21:00", DAY), { deviceScaleFactor: 1, ...o });
  await guard(p);
  await seed(p, { settings: [{ id: "kcalGoal", target: 2000, updatedAt: 1 }], workouts: WO, weights: WT }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1500);
  return p;
}
const lookA = (p) => p.evaluate(() => {
  const g = (id) => document.getElementById(id), part = g("part-workout"), best = g("woBestCard"), prs = g("dt8Prs"), rel = g("dt9Rel");
  const shown = (e) => !!e && !e.hidden && e.getClientRects().length > 0, txt = (e) => (shown(e) ? e.innerText.replace(/\s+/g, " ") : null);
  const after = (a, b) => !!a && !!b && !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
  let nx = prs && prs.nextElementSibling; while (nx && (nx.hidden || !nx.getClientRects().length)) nx = nx.nextElementSibling;
  const all = part ? part.innerText : "", relT = rel ? rel.innerText : "";
  return { shown: shown(part), text: all.replace(/\s+/g, " "), rmEl: !!document.querySelector("#dt5RmCard, .dt5-rm"), rmOut: /推定1RM/.test(all.replace(relT, "")),
    best: txt(best), prs: txt(prs), rel: txt(rel), order: after(best, prs) && after(prs, rel), next: nx ? nx.id : null, side: document.documentElement.scrollWidth - innerWidth };
});
async function checkA(p, tag) {
  const s = await lookA(p);
  ok(s.shown && s.text.length > 0 && !s.rmEl && !RM.test(s.text) && !s.rmOut, `A ${tag}: no 推定1RM（1回だけ挙げられる重さ） card, nor its words`, { rmEl: s.rmEl, m: (s.text.match(RM) || [])[0], rmOut: s.rmOut });
  ok(/自己ベスト/.test(s.best || "") && /ベンチプレス/.test(s.best || "") && /スクワット/.test(s.best || ""), `A ${tag}: 自己ベスト kept`, s.best);
  ok(/自己ベストの更新/.test(s.prs || "") && /ベンチプレス/.test(s.prs || ""), `A ${tag}: 自己ベストの更新 kept`, s.prs);
  ok(/体重あたりの強さ/.test(s.rel || "") && /推定1RM [\d.]+ kg ÷ 体重 [\d.]+ kg/.test(s.rel || ""), `A ${tag}: 体重あたりの強さ kept (its 推定1RM ÷ 体重 line too)`, s.rel);
  ok(s.order && s.next === "dt9Rel", `A ${tag}: 自己ベスト, 自己ベストの更新, then straight 体重あたりの強さ`, { order: s.order, next: s.next });
  ok(s.side <= 0, `A ${tag}: no sideways scroll`, s.side);
  const ws = await ls(p, "workouts"), wt = await ls(p, "weights");
  ok(J(ws) === J(WO) && J(wt.map((w) => [w.date, w.kg])) === J(WT.map((w) => [w.date, w.kg])), `A ${tag}: the 運動 and 体重 records as they were`, { ws: ws.length, wt: wt.length });
}

// ---- B. 家計簿 ----
const TODAY = "2026-12-19", T0 = Date.parse("2026-12-01T09:00:00+09:00");
const X = (id, date, category, amount, memo, kind = "out") => ({ id, date, kind, category, amount, memo, createdAt: T0 });
const EX = [X("c1", "2026-12-02", "食費", 300, "コーヒー"), X("c2", "2026-12-09", "食費", 300, "コーヒー"), X("c3", "2026-12-16", "食費", 300, "コーヒー"),
  X("u1", "2026-11-20", "交通費", 400, "バス"), X("u2", "2026-11-27", "交通費", 400, "バス")];
const FIXED = [
  { id: "f1", name: "例のサブスク", kind: "out", category: "通信費", amount: 1000, day: 10, method: "", since: "2026-11-01" },
  { id: "f2", name: "例の固定費", kind: "out", category: "雑費", amount: 0, day: 20, method: "", since: "2026-11-01" },
  { id: "f3", name: "例の収入", kind: "in", category: "その他", amount: 3000, day: 25, method: "", since: "2026-11-01" },
];
const SAVE = [{ id: "s1", name: "例の貯金", target: 0, since: "2026-11", base: 0, until: "" }];
const EMPTY = /金額を入れると/;
async function deviceB(b, o = {}) {
  const p = await phone(b, at("12:00", TODAY), { deviceScaleFactor: 1, ...o });
  await guard(p);
  await seed(p, { expenses: EX, settings: [{ id: "fixed", items: FIXED, updatedAt: T0 }, { id: "savings", items: SAVE, updatedAt: T0 }] }, "money");
  await wait(p, 900);
  return p;
}
const toPart = async (p, k) => { await p.locator(`#moneyParts button[data-part="${k}"]`).click(); await wait(p, 700); };
const lookBook = (p) => p.evaluate(() => {
  const book = document.getElementById("moneyBook"), f = document.getElementById("exForm");
  let nx = f && f.nextElementSibling; while (nx && (nx.hidden || !nx.getClientRects().length)) nx = nx.nextElementSibling;
  return { shown: !!book && !book.hidden && book.getClientRects().length > 0, box: !!document.querySelector("#exOften, #moneyBook .ex-often"), chips: book ? book.querySelectorAll(".chip-btn.often").length : -1,
    words: book ? /よく使う/.test(book.innerText) : true, next: nx ? String(nx.className) : null, side: document.documentElement.scrollWidth - innerWidth };
});
const bookOk = (s) => s.shown && !s.box && s.chips === 0 && !s.words && /mo-sum-card/.test(s.next || "") && s.side <= 0;
const lookSet = (p) => p.evaluate(() => {
  const dlg = document.querySelector("dialog[open]"), t = dlg ? dlg.innerText : "";
  const fx = (id) => document.querySelector(`.fixed-edit[data-fixed="${id}"]`), sv = document.querySelector('.fixed-edit[data-save="s1"]');
  return { open: !!dlg, f2: !!fx("f2"), s1: !!sv, when: document.querySelectorAll(".fixed-when, .save-when").length, words: /金額を入れると/.test(t),
    f2kids: fx("f2") ? [...fx("f2").children].map((e) => e.tagName + "." + e.className) : null, s1kids: sv ? [...sv.children].map((e) => e.tagName + "." + e.className) : null,
    side: document.documentElement.scrollWidth - innerWidth };
});
const setOk = (s) => s.open && s.f2 && s.s1 && s.when === 0 && !s.words && J(s.f2kids) === J(s.s1kids) && s.f2kids.length === 2 && s.side <= 0;
const lookSum = (p) => p.evaluate(() => {
  const ul = document.getElementById("fixedList"), sum = ul && ul.querySelector("li.fixed-sum"), sl = document.getElementById("saveList");
  return { body: sum ? sum.querySelector(".body").textContent.trim() : null, amount: sum ? sum.querySelector(".amount").textContent.replace(/\s+/g, " ").trim() : null,
    row: sum ? sum.innerText.replace(/\s+/g, " ").trim() : "", save: sl ? sl.innerText.replace(/\s+/g, " ").trim() : "", words: /金額を入れると/.test(document.body.innerText),
    side: document.documentElement.scrollWidth - innerWidth };
});
const sumOk = (s, save) => s.body === "合計" && s.amount === "1,000 円・+3,000 円" && !/収入|支出/.test(s.row) && !s.words && s.side <= 0 && s.save.includes("例の貯金") && (!save || s.save.includes(save));
const settingsOf = async (p, id) => ((await ls(p, "settings")).find((s) => s.id === id) || { items: [] }).items;
const mine = (xs) => xs.filter((e) => !e.fixed);

(async () => {
  const b = await chromium.launch();

  // A1. 393 light: no 推定1RM card; 自己ベスト, 自己ベストの更新, 体重あたりの強さ kept, in order; the records as they were
  let p = await deviceA(b);
  await checkA(p, "393");
  // 食事's よく食べる・きのうと同じ・いつもの keep their row (.ex-often, the same as 家計簿's よく使う had)
  const row = await p.evaluate(() => { for (const sh of document.styleSheets) for (const r of sh.cssRules) if (r.selectorText === ".ex-often") return r.style.display + "/" + r.style.flexWrap; return null; });
  ok(row === "flex/wrap", "A 393: 食事's よく食べる row (.ex-often) kept", row);
  // A2. after a reload: the same
  await p.reload(); await wait(p, 1500);
  await checkA(p, "393 (reload)");
  await done(p);
  // A3. 320 wide, dark: the same
  p = await deviceA(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  await checkA(p, "320 dark");
  await done(p);

  // B1. 家計簿: no よく使う, the form straight over the month's totals
  p = await deviceB(b);
  const b1 = await lookBook(p);
  ok(bookOk(b1), "B1. no よく使う (its box, buttons, words); the form straight over the month's totals", b1);
  // B2. 支出を入力する still puts a 支出 in; the 支出 from before kept; still no よく使う
  await p.fill("#exMemo", "パン"); await p.fill("#exAmount", "250"); await p.locator('#exTiles button[data-cat="食費"]').click();
  await p.click("#exGo"); await wait(p, 900);
  const ex2 = mine(await ls(p, "expenses")), add = ex2.filter((e) => e.memo === "パン");
  ok(add.length === 1 && add[0].amount === 250 && add[0].date === TODAY && add[0].category === "食費" && J(ex2.filter((e) => e.memo !== "パン")) === J(EX), "B2. 支出を入力する puts パン 250 in; the 支出 from before kept", { add, n: ex2.length });
  ok(bookOk(await lookBook(p)), "B2. still no よく使う", await lookBook(p));

  // B3. 設定: no 「金額を入れると、…」 (固定費 with no amount, 貯金の目標 with none), no line under the forms
  await p.click("#moneySettings"); await wait(p, 700);
  const s3 = await lookSet(p);
  ok(setOk(s3), "B3. 設定: no 「金額を入れると、決めた日に明細に入ります。」 nor 「金額を入れると、まとめに進み具合が出ます。」, no line under the forms", s3);
  // B4. what is typed still saved: 貯金の目標 50,000; 固定費 500 then cleared
  await p.fill('[data-save="s1"] [data-f="target"]', "50000"); await wait(p, 1000);
  const sv4 = await settingsOf(p, "savings");
  ok(sv4.length === 1 && sv4[0].target === 50000 && sv4[0].name === "例の貯金", "B4. 貯金の目標 50,000 saved", sv4);
  await p.fill('[data-fixed="f2"] [data-f="amount"]', "500"); await wait(p, 1000);
  const fx4 = (await settingsOf(p, "fixed")).find((f) => f.id === "f2");
  await p.fill('[data-fixed="f2"] [data-f="amount"]', ""); await wait(p, 1000);
  const fx4b = (await settingsOf(p, "fixed")).find((f) => f.id === "f2");
  ok(fx4 && fx4.amount === 500 && fx4b && fx4b.amount === 0, "B4. 固定費 500 saved, then cleared (0) saved", { fx4, fx4b });
  ok(setOk(await lookSet(p)), "B4. still no 「金額を入れると、…」, no line", await lookSet(p));
  await p.locator("#sheetDone").click(); await wait(p, 800);

  // B5. まとめ: 「合計 1,000 円・+3,000 円」 (「1か月あたり」 till 2026-12-20), no 「収入」; the 貯金の目標 there
  await toPart(p, "stats");
  const s5 = await lookSum(p);
  ok(sumOk(s5, "50,000 円"), "B5. まとめ: 「合計 1,000 円・+3,000 円」, no 「収入」; 貯金の目標 / 50,000 円", s5);

  // B6. after a reload: the same, and the 支出 kept
  await p.reload(); await wait(p, 1200);
  await toPart(p, "stats");
  const s6 = await lookSum(p);
  ok(sumOk(s6, "50,000 円"), "B6. after a reload: まとめ the same", s6);
  await toPart(p, "book");
  ok(bookOk(await lookBook(p)), "B6. after a reload: no よく使う", await lookBook(p));
  await p.click("#moneySettings"); await wait(p, 700);
  ok(setOk(await lookSet(p)) && (await p.inputValue('[data-save="s1"] [data-f="target"]')) === "50000", "B6. after a reload: 設定 no 「金額を入れると、…」, 50,000 kept", await lookSet(p));
  await p.locator("#sheetDone").click(); await wait(p, 600);
  const ex6 = mine(await ls(p, "expenses"));
  ok(ex6.length === EX.length + 1 && J(ex6.filter((e) => e.memo !== "パン")) === J(EX), "B6. the 支出 kept", ex6.length);
  await done(p);

  // B7. 320 wide, dark: the same, no sideways scroll
  p = await deviceB(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  const dark = await p.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches);
  ok(dark && bookOk(await lookBook(p)), "B7. 320 wide, dark: no よく使う, no sideways scroll", await lookBook(p));
  await p.click("#moneySettings"); await wait(p, 700);
  ok(setOk(await lookSet(p)), "B7. 320 wide, dark: 設定 no 「金額を入れると、…」, no sideways scroll", await lookSet(p));
  await p.locator("#sheetDone").click(); await wait(p, 600);
  await toPart(p, "stats");
  ok(sumOk(await lookSum(p)), "B7. 320 wide, dark: 「1,000 円・+3,000 円」, no 「収入」, no sideways scroll", await lookSum(p));
  await done(p);

  ok(!errs.length && !real.length, "no errors; the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
