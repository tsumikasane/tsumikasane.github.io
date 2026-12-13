// ルーティーン (the user's call, 2026-12-13: 項目の設定's きっかけ, taken out with what it did): no きっかけ row in ⋯ (チャレンジ
// kept); no 「〇〇のあとに」 on a row; no 「次は「…」」 once the other is checked; 1つずつ進める in the list's order (not the
// other first). An item's after kept as it was, saved from ⋯ too. 320 wide and dark too; no errors; the real notification
// server never asked.
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-13", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
// ストレッチ after 読書 (its きっかけ, set before)
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, after: "r2", createdAt: T("2026-10-01") }, { id: "r2", name: "読書", order: 1, createdAt: T("2026-10-01") },
  { id: "r3", name: "単語", order: 2, createdAt: T("2026-10-01") }];
const wait = (p, ms) => p.waitForTimeout(ms);
const flat = (s) => (s ?? "").replace(/[\s　 ]+/g, "");
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const item = async (p, id) => (await ls(p, "routines")).find((x) => x.id === id);
const rowText = async (p, id) => flat(await p.locator(`#rtList li[data-rt="${id}"]`).innerText());
const toast = (p) => p.evaluate(() => document.getElementById("status")?.innerText || "").then(flat);
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { routines: ITEMS }, "routine"); await wait(p, 900);
  return p;
}
const openItem = async (p, id) => { await p.locator(`#rtList li[data-rt="${id}"] .rt-opts`).click(); await wait(p, 600); };
const look = (p) => p.evaluate(() => {
  const f = document.getElementById("recForm");
  return { title: document.getElementById("sheetTitle")?.textContent.trim(), cue: /きっかけ|のあとに/.test(f.innerText), sel: !!document.getElementById("rtiAfter"),
    ch: !!document.getElementById("rtiCh") && f.innerText.includes("チャレンジ"), wide: document.documentElement.scrollWidth > innerWidth };
});

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  // 1. 1つずつ進める: ストレッチ first, as listed (読書 is not put before it)
  await p.locator("#rtFoot button", { hasText: "1つずつ進める" }).click(); await wait(p, 400);
  const first = flat(await p.locator("#rt2StepName").innerText());
  ok(first === "ストレッチ", "1. 1つずつ進める: ストレッチ first, as listed", first);
  await p.locator("#rt2Step .ask-keep").click(); await wait(p, 400);
  // 2. ストレッチ's row: no 「読書のあとに」
  const r1t = await rowText(p, "r1");
  ok((await p.locator('#rtList li[data-rt="r1"]').count()) === 1 && !r1t.includes("のあとに"), "2. ストレッチ's row: no 「読書のあとに」", r1t);
  // 3. 読書 checked: no 「次は「ストレッチ」」
  await p.locator('#rtList li[data-rt="r2"] .check').click(); await wait(p, 500);
  const day = (await ls(p, "routineDays")).find((x) => x.id === today);
  ok(day?.done?.includes("r2") && !(await toast(p)).includes("次は"), "3. 読書 checked: no 「次は「ストレッチ」」", { day, t: await toast(p) });
  // 4. ⋯ of ストレッチ: no きっかけ, チャレンジ kept
  await openItem(p, "r1");
  const l4 = await look(p);
  ok(l4.title === "項目の設定" && !l4.cue && !l4.sel && l4.ch, "4. 項目の設定: no きっかけ; チャレンジ kept", l4);
  // 5. saved from ⋯ (a チャレンジ set): ストレッチ's after kept as it was
  await p.selectOption("#rtiCh", "7"); await p.locator("#recSave").click(); await wait(p, 600);
  const r1 = await item(p, "r1");
  ok(r1?.after === "r2" && r1?.ch?.n === 7, "5. saved: チャレンジ 7日, the after kept as it was", r1);
  // 6. after a reload: the same
  await p.reload(); await wait(p, 900);
  const r1r = await rowText(p, "r1");
  ok(!r1r.includes("のあとに") && r1r.includes("7日チャレンジ"), "6. after a reload: no 「のあとに」, 7日チャレンジ on the row", r1r);
  await openItem(p, "r1");
  const l6 = await look(p);
  ok(!l6.cue && !l6.sel && l6.ch, "6. after a reload: no きっかけ in ⋯", l6);
  ok(!p.errs.length && !p.real.length, "6. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 7. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  ok(!(await rowText(q, "r1")).includes("のあとに"), "7. dark 320: no 「のあとに」 on the row", await rowText(q, "r1"));
  await openItem(q, "r1");
  const l7 = await look(q);
  ok(!l7.cue && !l7.sel && l7.ch && !l7.wide, "7. dark 320: no きっかけ in ⋯, no sideways scroll", l7);
  ok(!q.errs.length && !q.real.length, "7. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
