// ルーティーン (the user's call, 2026-12-13: 項目の設定's チャレンジ, taken out with what it did): no チャレンジ row in ⋯; no
// 「7日チャレンジ 6/7」 on a row; no 「…の7日チャレンジを達成しました」 once the 7th day is checked (7日連続 still said); none
// in 項目ごとの記録. An item's ch kept as it was, saved from ⋯ too. 320 wide and dark too; no errors; the real notification
// server never asked.
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-13", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const add = (d, n) => { const x = new Date(d + "T12:00:00+09:00"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
// ストレッチ on a 7日チャレンジ since 12/07, done 12/07〜12/12 (today's check makes 7); 読書, 単語
const CH = { from: "2026-12-07", n: 7 };
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, ch: CH, createdAt: T("2026-10-01") }, { id: "r2", name: "読書", order: 1, createdAt: T("2026-10-01") },
  { id: "r3", name: "単語", order: 2, createdAt: T("2026-10-01") }];
const DAYS = [];
for (let d = "2026-12-07"; d <= "2026-12-12"; d = add(d, 1)) DAYS.push({ id: d, date: d, done: ["r1"], at: { r1: T(d, "07:10") }, updatedAt: T(d, "07:10") });
const wait = (p, ms) => p.waitForTimeout(ms);
const flat = (s) => (s ?? "").replace(/[\s　 ]+/g, "");
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const item = async (p, id) => (await ls(p, "routines")).find((x) => x.id === id);
const rowText = async (p, id) => flat(await p.locator(`#rtList li[data-rt="${id}"]`).innerText());
const toast = (p) => p.evaluate(() => document.getElementById("status")?.innerText || "").then(flat);
const page = (p) => p.evaluate(() => ({ text: document.getElementById("sec-routine")?.innerText || "", bar: !!document.querySelector(".rt3-ch") })).then((x) => ({ ...x, text: flat(x.text) }));
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { routines: ITEMS, routineDays: DAYS }, "routine"); await wait(p, 900);
  return p;
}
const openItem = async (p, id) => { await p.locator(`#rtList li[data-rt="${id}"] .rt-opts`).click(); await wait(p, 600); };
const look = (p) => p.evaluate(() => {
  const f = document.getElementById("recForm");
  return { title: document.getElementById("sheetTitle")?.textContent.trim(), ch: /チャレンジ/.test(f.innerText), sel: !!document.getElementById("rtiCh"),
    wide: document.documentElement.scrollWidth > innerWidth };
});

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  // 1. ストレッチ's row: no 「7日チャレンジ 6/7」; nothing of it on the page (項目ごとの記録 too)
  const r1t = await rowText(p, "r1"), pg = await page(p);
  ok(!r1t.includes("日連続") && !r1t.includes("チャレンジ"), "1. ストレッチ's row: no 「7日チャレンジ 6/7」 (nor 「6日連続」: taken out, 2026-12-13)", r1t);
  ok(!pg.text.includes("チャレンジ") && !pg.bar, "1. no チャレンジ on the page, nor its bar in 項目ごとの記録", pg);
  // 2. ストレッチ checked, its 7th day: 7日連続 said, no 「…の7日チャレンジを達成しました」
  await p.locator('#rtList li[data-rt="r1"] .check').click(); await wait(p, 500);
  const t2 = await toast(p), day = (await ls(p, "routineDays")).find((x) => x.id === today);
  ok(day?.done?.includes("r1") && t2.includes("7日連続") && !t2.includes("チャレンジ"), "2. checked: 7日連続, no チャレンジを達成", { t2, day });
  ok(!(await page(p)).text.includes("チャレンジ") && !(await page(p)).bar, "2. after: no チャレンジ on the page (no 達成 in gold)", await page(p));
  // 3. ⋯ of ストレッチ: no チャレンジ
  await openItem(p, "r1");
  const l3 = await look(p);
  ok(l3.title === "項目の設定" && !l3.ch && !l3.sel, "3. 項目の設定: no チャレンジ", l3);
  // 4. saved from ⋯: ストレッチ's ch kept as it was
  await p.locator("#recSave").click(); await wait(p, 600);
  const r1 = await item(p, "r1");
  ok(r1?.ch?.from === CH.from && r1?.ch?.n === CH.n, "4. saved: the ch kept as it was", r1);
  // 5. after a reload: the same
  await p.reload(); await wait(p, 900);
  const r1r = await rowText(p, "r1");
  ok(!r1r.includes("チャレンジ") && !(await page(p)).text.includes("チャレンジ"), "5. after a reload: no チャレンジ on the row or the page", r1r);
  await openItem(p, "r1");
  const l5 = await look(p);
  ok(!l5.ch && !l5.sel, "5. after a reload: no チャレンジ in ⋯", l5);
  ok(!p.errs.length && !p.real.length, "5. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 6. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  ok(!(await rowText(q, "r1")).includes("チャレンジ"), "6. dark 320: no チャレンジ on the row", await rowText(q, "r1"));
  await openItem(q, "r1");
  const l6 = await look(q);
  ok(!l6.ch && !l6.sel && !l6.wide, "6. dark 320: no チャレンジ in ⋯, no sideways scroll", l6);
  ok(!q.errs.length && !q.real.length, "6. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
