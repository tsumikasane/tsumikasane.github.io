// 日記 (the user's calls, 2026-12-23): 「変更の履歴」 taken out whole — its button by ひとこと, the list of the versions under the
// field, この版に戻す, and the keeping of a version as the day's is written over — and 「○:○○ に書きはじめ・○:○○ に最後に直しました」 under the
// day's 日記. On a day with versions kept before and times kept: neither shows, no gap left under the card's last row; written on, it is
// saved (保存済み) and no version is kept; 書き足す on a day read again keeps none either. What was kept before stays as it was, shown nowhere,
// but a day's whose 日記 is gone for good, which goes. Kept: the letters' count, ☆ お気に入り, この日の記録を削除, 書く時間帯's card (いちばん
// 多いのは…). 320 wide, dark: no wider than the page. No errors; the real notification server never asked. Made-up 日記
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-23", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`), J = JSON.stringify;
const e = (d, text, hm = "21:00", up = hm) => ({ id: d, date: d, text, createdAt: T(d, hm), updatedAt: T(d, up) });
const HIST = { [DAY]: [{ t: "例の日記の古い文", at: T(DAY, "18:30"), kept: T(DAY, "19:00") }], "2026-12-16": [{ t: "例の日記Bの古い文", at: T("2026-12-16", "21:00"), kept: T("2026-12-16", "21:10") }] };
const DATA = {
  journal: [e(DAY, "例の日記A", "18:30", "20:00"), ...["2026-12-22", "2026-12-20", "2026-12-19", "2026-12-18"].map((d) => e(d, "例の日記")), e("2026-12-16", "例の日記B")],
  jnHist: { ...HIST, "2026-12-01": [{ t: "消えた日の文", at: 1, kept: 1 }] },
};
const GONE = /変更の履歴|の版|この版に戻す|に書きはじめ|に最後に直しました/;
const hist = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("tsumikasane:jnHist") || "null"));
const look = (p) => p.evaluate(() => {
  const card = document.getElementById("jnCard"), vis = [...card.children].filter((x) => x.getClientRects().length), last = vis[vis.length - 1];
  return { text: document.getElementById("sec-journal").innerText, ids: ["jn3HistBtn", "jn3Hist", "jn3Times"].filter((k) => document.getElementById(k)), last: last.innerText.replace(/\s+/g, " ").trim(),
    gap: Math.round(card.getBoundingClientRect().bottom - parseFloat(getComputedStyle(card).paddingBottom) - last.getBoundingClientRect().bottom), side: document.documentElement.scrollWidth - innerWidth };
});
async function device(b, o = {}) {
  const p = await phone(b, at("21:30", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "journal"); await p.waitForTimeout(1100);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  let s = await look(p);
  ok(!s.ids.length && !GONE.test(s.text), "1. no 変更の履歴, no 「○:○○ に書きはじめ・…」 on a day with both kept", [s.ids, (s.text.match(GONE) || [])[0]]);
  ok(/^5 字 ☆ お気に入り この日の記録を削除$/.test(s.last) && Math.abs(s.gap) <= 1, "2. the card ends with the letters' count, ☆ お気に入り and この日の記録を削除, no gap under it", [s.last, s.gap]);
  ok(/いちばん多いのは夜で、よく書きはじめるのは 21時台です/.test(s.text), "3. 書く時間帯's card as before");
  ok(J(await hist(p)) === J(HIST), "4. the versions kept before as they were, but the day's gone for good", await hist(p));
  await p.click("#journalText"); await p.keyboard.press("Control+End"); await p.keyboard.type("の続き"); await p.waitForTimeout(1900);
  const now = await p.evaluate((d) => ({ state: document.getElementById("journalState").textContent, text: JSON.parse(localStorage.getItem("tsumikasane:journal")).find((x) => x.id === d)?.text }), DAY);
  s = await look(p);
  ok(now.state === "保存済み" && now.text === "例の日記Aの続き" && J(await hist(p)) === J(HIST) && !s.ids.length && !GONE.test(s.text), "5. written on: 保存済み, no version kept, nothing of them shown", { now, h: await hist(p) });
  // 読み返す's 1週間前: 書き足す
  const back = p.locator("#jnBack li", { has: p.locator("strong", { hasText: /^1週間前$/ }) });
  await back.locator("button", { hasText: "書き足す" }).click(); await p.waitForTimeout(250);
  await back.locator(".jn4-add-text").fill("例の一言"); await back.locator(".jn4-add-go").click(); await p.waitForTimeout(800);
  const add = await p.evaluate(() => JSON.parse(localStorage.getItem("tsumikasane:journal")).find((x) => x.id === "2026-12-16")?.text);
  ok(add === "例の日記B\n\n（2026/12/23 追記）例の一言" && J(await hist(p)) === J(HIST), "6. 書き足す as before, no version kept", { add, h: await hist(p) });
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  s = await look(q);
  ok(!s.ids.length && !GONE.test(s.text) && s.side <= 0 && Math.abs(s.gap) <= 1, "7. 320 wide, dark: the same, no wider than the page", [s.ids, s.side, s.gap]);
  ok(!q.errs.length && !q.real.length, "no page errors at 320 dark, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
