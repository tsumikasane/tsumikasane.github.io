// 家計簿 (the user's call, 2026-12-12: 「「毎月○日に支出 ○ 円（次は ○月○日（○））」この文言を削除して」, 数字は○にしています):
// 家計簿の設定's 毎月の固定費 with an amount shows no 「毎月○日に支出 ○ 円（次は ○月○日（○））」 under its form, the line hidden,
// and no gap: the form, then 「…」を削除, spaced as in a 固定費 whose line is shown (the line, then 「…」を削除).
// Kept: the 固定費's fields and saved values; it put in the 明細 on its day; after a reload too. 320 wide and dark too;
// no errors; the real notification server never asked. (With no amount, 「金額を入れると、決めた日に明細に入ります。」, kept
// here at first: taken out at the user's call, 2026-12-19, tools/REMOVED.md, with the line under the form: none now, an
// amount cleared or not, and no gap, the form then 「…」を削除 alike in both)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const FIXED = [
  { id: "f1", name: "例のサブスク", kind: "out", category: "通信費", amount: 1000, day: 10, method: "", since: "2026-11-01" },
  { id: "f2", name: "例の固定費", kind: "out", category: "雑費", amount: 0, day: 20, method: "", since: "2026-11-01" },
];
const WORDS = /に支出|次は/, EMPTY = "金額を入れると、決めた日に明細に入ります。";
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const fixed = async (p, id) => ((await ls(p, "settings")).find((s) => s.id === "fixed") || { items: [] }).items.find((f) => f.id === id);
async function device(b, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [{ id: "fixed", items: FIXED, updatedAt: T0 }] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "money"), P); await p.reload(); await wait(p, 900);
  return p;
}
const look = (p, id) => p.evaluate(({ id, src, emp }) => {
  const dlg = document.querySelector("dialog[open]"), box = document.querySelector(`.fixed-edit[data-fixed="${id}"]`);
  if (!box) return { open: !!dlg, box: false };
  const form = box.querySelector("form"), line = box.querySelector(".fixed-when"), tools = box.querySelector(".label-tools");
  const gap = (a, b) => a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null;
  return { open: !!dlg, box: true, words: !!dlg && new RegExp(src).test(dlg.innerText), empty: !!dlg && dlg.innerText.includes(emp), el: !!line, hidden: !line || line.hidden, line: line ? line.textContent.replace(/\s+/g, " ").trim() : null,
    kept: ["name", "kind", "amount", "category", "day", "since"].every((f) => box.querySelector(`[data-f="${f}"]`)), gap: gap(line && !line.hidden ? line : form, tools),
    wide: document.documentElement.scrollWidth > innerWidth };
}, { id, src: WORDS.source, emp: EMPTY });

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  await p.click("#moneySettings"); await wait(p, 600);

  // 1. with an amount: no 「毎月10日に支出 1,000 円（次は 12月10日（木））」, the line hidden; the fields kept
  const a1 = await look(p, "f1"), b1 = await look(p, "f2");
  ok(a1.open && a1.box && !a1.words && !a1.el && a1.line === null, "1. no 「毎月10日に支出 1,000 円（次は …）」; no line under the form", a1);
  ok(a1.kept && (await p.inputValue('[data-fixed="f1"] [data-f="amount"]')) === "1000" && (await p.inputValue('[data-fixed="f1"] [data-f="day"]')) === "10" && (await p.inputValue('[data-fixed="f1"] [data-f="name"]')) === "例のサブスク", "1. the fields kept (名前・金額・毎月)");
  // 2. no gap: the form, then 「…」を削除, spaced alike in the 固定費 with an amount and the one with none
  ok(b1.box && a1.gap !== null && b1.gap !== null && Math.abs(a1.gap - b1.gap) <= 1 && a1.gap <= 24, "2. no gap: the form then 「…」を削除, alike in both", { a1, b1 });
  // 3. with no amount: no 「金額を入れると、決めた日に明細に入ります。」 (taken out 2026-12-19), no line
  ok(!b1.el && b1.line === null && !b1.empty && !a1.empty, "3. with no amount: no 「金額を入れると、…」, no line (taken out 2026-12-19)", b1);
  // 4. its amount cleared: still no 「金額を入れると、…」, and saved; filled again: no words, no gap
  await p.fill('[data-fixed="f1"] [data-f="amount"]', ""); await wait(p, 900);
  const a4 = await look(p, "f1"), v4 = await fixed(p, "f1");
  ok(!a4.el && !a4.empty && !a4.words, "4. amount cleared: no 「金額を入れると、…」", a4);
  ok(v4 && v4.amount === 0, "4. saved", v4);
  await p.fill('[data-fixed="f1"] [data-f="amount"]', "1200"); await wait(p, 900);
  const a5 = await look(p, "f1"), b5 = await look(p, "f2"), v5 = await fixed(p, "f1");
  ok(!a5.el && !a5.words && !a5.empty && Math.abs(a5.gap - b5.gap) <= 1 && v5 && v5.amount === 1200, "4. filled again (1,200): no line, no words, no gap; saved", { a5, v5 });
  // 5. closed: it is in the 明細 on its day (11/10, put in as the app opened, 1,000), once; after a reload, the same
  await p.locator("#sheetDone").click(); await wait(p, 800);
  const ex = (await ls(p, "expenses")).filter((e) => e.fixed === "f1");
  ok(ex.length === 1 && ex[0].date === "2026-11-10" && ex[0].amount === 1000 && ex[0].memo === "例のサブスク", "5. in the 明細 on 11/10, once", ex);
  await p.reload(); await wait(p, 900);
  await p.click("#moneySettings"); await wait(p, 600);
  const r5 = await look(p, "f1");
  ok(!r5.el && !r5.words && !r5.empty && (await p.inputValue('[data-fixed="f1"] [data-f="amount"]')) === "1200", "5. after a reload: no line, no words, 1,200 kept", r5);
  ok(!p.errs.length && !p.real.length, "5. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 6. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await q.click("#moneySettings"); await wait(q, 600);
  const a6 = await look(q, "f1"), b6 = await look(q, "f2");
  ok(a6.open && !a6.words && !a6.el && !b6.el && !b6.empty && Math.abs(a6.gap - b6.gap) <= 1 && !a6.wide, "6. 320 wide, dark: no words, no 「金額を入れると、…」, no gap, no sideways scroll", { a6, b6 });
  ok(!q.errs.length && !q.real.length, "6. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
