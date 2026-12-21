// ダイエット's はじめにやること (the user's call, 2026-12-21: 「「基礎代謝などの計算に使います」の文言を削除して」): 身長・年齢・性別
// with nothing under it; the rest as they were (目標体重, 目標の期限, 食事の目安（1日の kcal）, 体重をはじめて記録, 0 / 5, each its
// 決める・記録する). Pressed: the settings at 身長. 320 wide: the same. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const look = (p) => p.evaluate(() => {
  const box = document.getElementById("dt19Setup");
  if (!box || box.hidden) return null;
  return { text: box.innerText.replace(/\s+/g, " ").trim(), rows: [...box.querySelectorAll(".dt19-setup-list > li")].map((li) => ({ w: li.querySelector(".dt19-setup-w").textContent.trim(), small: !!li.querySelector(".dt19-setup-w small"), bt: li.querySelector("button")?.textContent.trim() })) };
});
const ROWS = [["身長・年齢・性別", "決める"], ["目標体重", "決める"], ["目標の期限", "決める"], ["食事の目安（1日の kcal）", "決める"], ["体重をはじめて記録", "記録する"]];
async function device(b, o = {}) {
  const p = await phone(b, new Date("2026-12-21T10:00:00+09:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, {}, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P);
  await p.reload(); await wait(p, 1200);
  return p;
}
(async () => {
  const b = await chromium.launch(), all = [];
  for (const [n, o] of [["1", {}], ["2 (320 wide)", { viewport: { width: 320, height: 700 } }]]) {
    const p = await device(b, o); all.push(p);
    const g = await look(p);
    ok(g && !g.text.includes("基礎代謝などの計算に使います") && !g.rows[0].small && g.rows[0].w === "身長・年齢・性別", `${n}. 身長・年齢・性別: nothing under it`, g);
    ok(g && g.text.startsWith("はじめにやること 0 / 5") && JSON.stringify(g.rows.map((r) => [r.w, r.bt])) === JSON.stringify(ROWS), `${n}. the rest as they were`, g);
  }
  const p = all[0];
  await p.locator('#dt19Setup button[aria-label="身長・年齢・性別へ"]').click(); await wait(p, 700);
  ok(await p.evaluate(() => document.activeElement?.id) === "bodyHeight", "3. pressed: the settings at 身長", await p.evaluate(() => document.activeElement?.id));
  for (const x of all) ok(!x.errs.length && !x.real.length, "no errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
