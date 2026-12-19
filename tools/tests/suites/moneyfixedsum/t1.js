// 家計簿 (the user's call, 2026-12-14: 「「支出」の文言を表示する機能を削除して」, 数字は○にしています):
// まとめ's 毎月の固定費, its 「合計」 line (「1か月あたり」 till the user's call, 2026-12-20) shows only the amount (「○ 円」),
// no 「支出 ○ 円」.
// Kept: each 固定費's line (its name, 毎月○日, amount); the 収入's amount when there is a 固定費 of 収入 (its 「収入」 word taken
// off at the user's call, 2026-12-19, the amount then with a + as the 収入 rows: 「○ 円・+○ 円」, and 「+○ 円」 alone); the saved 固定費; one line, no sideways scroll; 320 wide and dark too; no errors; the real notification
// server never asked.
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-14", T0 = Date.parse("2026-12-01T09:00:00+09:00");
const OUT = [
  { id: "f1", name: "例のサブスク", kind: "out", category: "通信費", amount: 1000, day: 10, method: "", since: "2026-11-01" },
  { id: "f2", name: "例の固定費", kind: "out", category: "雑費", amount: 500, day: 20, method: "", since: "2026-11-01" },
];
const IN = { id: "f3", name: "例の収入", kind: "in", category: "その他", amount: 3000, day: 25, method: "", since: "2026-11-01" };
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, items, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [{ id: "fixed", items, updatedAt: T0 }] }, "money");
  await wait(p, 900);
  await p.locator('#moneyParts button[data-part="stats"]').click(); await wait(p, 700);
  return p;
}
const look = (p) => p.evaluate(() => {
  const ul = document.getElementById("fixedList"), sum = ul && ul.querySelector("li.fixed-sum");
  if (!sum) return { sum: false };
  const body = sum.querySelector(".body"), amt = sum.querySelector(".amount"), r1 = body.getBoundingClientRect(), r2 = amt.getBoundingClientRect();
  const lh = parseFloat(getComputedStyle(amt).lineHeight) || parseFloat(getComputedStyle(amt).fontSize) * 1.6;
  return { sum: true, body: body.textContent.trim(), amount: amt.textContent.replace(/\s+/g, " ").trim(), row: sum.innerText.replace(/\s+/g, " ").trim(),
    rows: [...ul.querySelectorAll("li:not(.fixed-sum)")].map((li) => li.innerText.replace(/\s+/g, " ").trim()),
    oneLine: r2.height < lh * 1.5 && Math.abs((r1.top + r1.bottom) / 2 - (r2.top + r2.bottom) / 2) < 6, inside: r2.right <= sum.getBoundingClientRect().right + 1,
    wide: document.documentElement.scrollWidth > innerWidth };
});
const saved = (p) => p.evaluate((P) => ((JSON.parse(localStorage.getItem(P + "settings") || "[]")).find((s) => s.id === "fixed") || { items: [] }).items, P);

(async () => {
  const b = await chromium.launch();
  // 1. 支出 only: 「合計」 (「1か月あたり」 till 2026-12-20) and 「1,500 円」, no 「支出」, no 「1か月あたり」
  let p = await device(b, OUT);
  const a1 = await look(p);
  ok(a1.sum && a1.body === "合計" && a1.amount === "1,500 円" && !/支出/.test(a1.row), "1. 「合計 1,500 円」, no 「支出」 or 「1か月あたり」", a1);
  // 2. each 固定費's line kept
  ok(a1.rows.length === 2 && a1.rows[0].includes("例のサブスク") && a1.rows[0].includes("毎月10日") && a1.rows[0].includes("1,000 円")
    && a1.rows[1].includes("例の固定費") && a1.rows[1].includes("500 円"), "2. each 固定費's line kept", a1.rows);
  // 3. one line, the amount on the right, no sideways scroll
  ok(a1.oneLine && a1.inside && !a1.wide, "3. one line, no sideways scroll", a1);
  // 4. the saved 固定費 kept, after a reload too
  const s4 = await saved(p);
  ok(s4.length === 2 && s4[0].amount === 1000 && s4[1].amount === 500 && s4[0].name === "例のサブスク", "4. the saved 固定費 kept", s4);
  await p.reload(); await wait(p, 900);
  await p.locator('#moneyParts button[data-part="stats"]').click(); await wait(p, 700);
  const a4 = await look(p);
  ok(a4.amount === "1,500 円" && !/支出/.test(a4.row), "4. after a reload: 「1,500 円」, no 「支出」", a4);
  ok(!p.errs.length && !p.real.length, "1–4. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. with a 固定費 of 収入: 「1,500 円・+3,000 円」 (its 「収入」: taken off, 2026-12-19)
  p = await device(b, [...OUT, IN]);
  const a5 = await look(p);
  ok(a5.amount === "1,500 円・+3,000 円" && !/支出|収入/.test(a5.row) && a5.rows.some((r) => r.includes("例の収入") && r.includes("+3,000 円")), "5. with 収入: 「1,500 円・+3,000 円」, no 「収入」", a5);
  ok(a5.oneLine && !a5.wide, "5. one line, no sideways scroll", a5);
  ok(!p.errs.length && !p.real.length, "5. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 6. 収入 only: 「+3,000 円」
  p = await device(b, [IN]);
  const a6 = await look(p);
  ok(a6.amount === "+3,000 円" && !/支出|収入/.test(a6.row), "6. 収入 only: 「+3,000 円」, no 「収入」", a6);
  ok(!p.errs.length && !p.real.length, "6. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 7. 320 wide and dark: the same, one line, no sideways scroll
  p = await device(b, [...OUT, IN], { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  const a7 = await look(p), dark = await p.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches);
  ok(dark && a7.amount === "1,500 円・+3,000 円" && !/支出|収入/.test(a7.row) && a7.inside && !a7.wide, "7. 320 wide and dark: 「1,500 円・+3,000 円」, no sideways scroll", a7);
  ok(!p.errs.length && !p.real.length, "7. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
