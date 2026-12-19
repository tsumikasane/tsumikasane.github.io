// つみかさね：バックアップと記録の設定 (the user's call, 2026-12-19: 「118,119,120をお願い」, the words alone, tools/REMOVED.md).
// 118: where nothing can be kept, no 「この画面では記録が保存されません。」 under データの削除's list (its line gone), プライバシー
// ポリシー right under the list, 8px. 119: near full (past 60 %), no 「上限に近づいています。いっぱいになったら、記録はもっと大きい置き
// 場所に移して保存します。」 (and no 「入りきらない○○は、もっと大きい置き場所に移して保存しています。」); kept: with no bigger
// storage (IndexedDB), near full, 「上限に近づいています。いまのうちに記録を書き出しておいてください。」 in red, 8px under the list,
// プライバシーポリシー 8px under it. 120: no span picked, no 「期間を選ぶと、その間の記録だけを書き出します。選ばなければ、ぜんぶ
// です。」 (its line hidden), the kinds' list right under the span, 16px, as Claudeに送る's kinds under its form; kept: a span
// picked, 「○から いままでを書き出します（ToDoは完了した日で）。」 under it with 期間をはずす, and after 期間をはずす the line hidden
// again. The words nowhere (in the sheet, nor on the page). Dark and 320 wide: the same, nothing out sideways. No errors; the
// real notification server never asked. The records are made up
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-19", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const NOSAVE = "この画面では記録が保存されません。";
const NEAR = "上限に近づいています。いっぱいになったら、記録はもっと大きい置き場所に移して保存します。";
const MOVED = "もっと大きい置き場所に移して保存しています。";
const SPAN = "期間を選ぶと、その間の記録だけを書き出します。選ばなければ、ぜんぶです。";
const GONE = [NOSAVE, NEAR, MOVED, SPAN, "もっと大きい置き場所", "選ばなければ、ぜんぶです"];
const WARN = "上限に近づいています。いまのうちに記録を書き出しておいてください。";
const data = () => ({
  journal: [{ id: today, date: today, text: "本を読んだ", createdAt: T(today, "08:00") }],
  todos: [{ id: "t1", text: "レポートを出す", createdAt: T(today, "09:00") }],
});
// o.noIdb: no IndexedDB (the bigger storage); o.noStore: nothing can be kept (localStorage refuses every write)
async function device(b, o = {}) {
  const { noIdb, noStore, ...opts } = o;
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1, ...opts });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  if (noIdb) await p.context().addInitScript(() => { Object.defineProperty(window, "indexedDB", { value: undefined, configurable: true }); });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data(), "tsumi"); await wait(p, 1200);
  if (noStore) {
    await p.evaluate(() => localStorage.clear());
    await p.context().addInitScript(() => { Storage.prototype.setItem = function () { throw new DOMException("full", "QuotaExceededError"); }; });
    await p.reload(); await wait(p, 1500);
  }
  return p;
}
const gear = async (p) => {
  await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 800);
  await p.click("#recSettings"); await wait(p, 1200);
  await p.evaluate(() => document.getElementById("csvList").scrollIntoView({ block: "center" })); await wait(p, 400);
};
const shut = async (p) => { await p.click("#sheetDone"); await wait(p, 600); };
// past 60 % of the 5 MB (two bytes a character, as the app counts), or back under it
const pad = (p, on) => p.evaluate(({ k, on }) => { if (on) localStorage.setItem(k, "x".repeat(1700000)); else localStorage.removeItem(k); }, { k: P + "test-pad", on });
// the sheet: the span's line (shown, its words, those hidden too), 期間をはずす, the span to the kinds' list against Claudeに送る's
// form to its kinds; after データの削除's list, what shows in order and how far apart; the amount's line (shown, words, red);
// the words anywhere (the page as it shows, and the group's words, those hidden too); the lines within the group; sideways
const look = (p) => p.evaluate((GONE) => {
  const g = document.getElementById("backupGroup"), sh = g.closest("dialog"), list = document.getElementById("wipeBtn").closest("ul");
  const seen = (e) => !!e && !!e.getClientRects().length;
  const vis = (e) => { while (e && !seen(e)) e = e.nextElementSibling; return e; };
  const gap = (a, c) => (a && c ? Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const name = (e) => (e ? e.tagName + ":" + e.textContent.trim() : null);
  const n1 = vis(list.nextElementSibling), n2 = n1 && vis(n1.nextElementSibling), n3 = n2 && vis(n2.nextElementSibling);
  const span = g.querySelector(".rec3-range"), sfoot = document.getElementById("rec3RangeFoot"), clear = document.getElementById("rec3RangeClear");
  const use = document.getElementById("usageLine"), said = (document.body.innerText + "\n" + g.textContent).replace(/\s+/g, "");
  const gr = g.getBoundingClientRect();
  return { open: !!sh?.open && !g.hidden,
    spanShown: seen(sfoot), spanText: sfoot.textContent.trim(), clear: seen(clear), afterSpan: name(vis(span.nextElementSibling)),
    spanGap: gap(span, document.getElementById("csvList")), ref: gap(document.getElementById("aiForm"), document.getElementById("aiKinds")),
    seq: [n1, n2, n3].map((e) => name(e || null)), gaps: [gap(list, n1), gap(n1, n2), gap(n2, n3)],
    use: seen(use) ? use.textContent.trim() : null, useText: use.textContent.trim(), due: use.classList.contains("due"),
    storeNote: !!document.getElementById("storeNote"),
    inside: [...g.querySelectorAll(".group-foot")].filter(seen).every((x) => { const r = x.getBoundingClientRect(); return r.left >= gr.left - 1 && r.right <= gr.right + 1 && x.scrollWidth <= x.clientWidth + 1; }),
    words: GONE.filter((w) => said.includes(w.replace(/\s+/g, ""))),
    side: Math.max(document.documentElement.scrollWidth - innerWidth, sh ? sh.scrollWidth - sh.clientWidth : 0) };
}, GONE);
const POLICY = "P:プライバシーポリシー";
// no span picked: no line under it, the kinds 16px under it (as Claudeに送る's kinds under its form); after データの削除's list
// プライバシーポリシー alone, 8px; no amount's line; the words nowhere
const plain = (s) => !!s && s.open && !s.spanShown && s.spanText === "" && !s.clear && s.afterSpan.startsWith("UL:")
  && s.ref >= 12 && s.ref <= 20 && s.spanGap === s.ref
  && J(s.seq) === J([POLICY, null, null]) && s.gaps[0] === 8 && s.use === null && s.useText === "" && !s.due && !s.storeNote
  && s.inside && !s.words.length && s.side <= 0;
// kept: no bigger storage, near full: the red warning 8px under the list, プライバシーポリシー 8px under it
const warned = (s) => !!s && s.open && !s.spanShown && s.spanGap === s.ref && J(s.seq) === J(["P:" + WARN, POLICY, null])
  && s.gaps[0] === 8 && s.gaps[1] === 8 && s.use === WARN && s.due && !s.storeNote && s.inside && !s.words.length && s.side <= 0;

(async () => {
  const b = await chromium.launch();

  // ---- 1–4. light, 393 wide
  const p = await device(b);
  await gear(p);
  ok(plain(await look(p)), "1. no 「期間を選ぶと、…」 (its line hidden), the kinds 16px under the span; プライバシーポリシー 8px under データの削除's list; no 「この画面では…」 line", await look(p));
  // a span picked: its words and 期間をはずす, as before
  await p.evaluate(() => { const i = document.getElementById("rec3From"); i.value = "2026-12-01"; i.dispatchEvent(new Event("change", { bubbles: true })); }); await wait(p, 500);
  let s = await look(p);
  ok(s.spanShown && s.spanText === "12月1日（火）からいままでを書き出します（ToDoは完了した日で）。" && s.clear && s.afterSpan.startsWith("P:12月1日") && !s.words.length,
    "2. a span picked: 「12月1日（火）からいままでを書き出します（ToDoは完了した日で）。」 under it and 期間をはずす, as before", s);
  await p.click("#rec3RangeClear"); await wait(p, 500);
  ok(plain(await look(p)), "3. 期間をはずす: the line hidden again, the kinds 16px under the span", await look(p));
  await shut(p); await pad(p, true); await gear(p);
  ok(plain(await look(p)), "4. near full: no 「上限に近づいています。いっぱいになったら、…」 (the line hidden), プライバシーポリシー 8px under the list", await look(p));
  await shut(p); await pad(p, false);
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });

  // ---- 5. no bigger storage, near full: the red warning kept
  const q = await device(b, { noIdb: true });
  await pad(q, true); await gear(q);
  ok(warned(await look(q)), "5. no IndexedDB, near full: 「上限に近づいています。いまのうちに記録を書き出しておいてください。」 in red, kept, 8px under the list, プライバシーポリシー 8px under it", await look(q));
  await shut(q); await pad(q, false); await gear(q);
  ok(plain(await look(q)), "5. back under it: the line hidden again", await look(q));
  ok(!q.errs.length && !q.real.length, "no IndexedDB: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  // ---- 6. nothing can be kept: no 「この画面では記録が保存されません。」
  const r = await device(b, { noStore: true });
  await gear(r);
  s = await look(r);
  ok(s && s.open && J(s.seq) === J([POLICY, null, null]) && s.gaps[0] === 8 && !s.storeNote && !s.words.length && s.inside && s.side <= 0,
    "6. nothing can be kept: no 「この画面では記録が保存されません。」, プライバシーポリシー 8px under データの削除's list", s);
  ok(!r.real.length, "nothing kept: the real notification server never asked", { real: r.real });

  // ---- 7. dark: the same
  const d = await device(b, { colorScheme: "dark" });
  await gear(d);
  ok(plain(await look(d)), "7. dark: as at 1", await look(d));
  await shut(d); await pad(d, true); await gear(d);
  ok(plain(await look(d)), "7. dark, near full: as at 4", await look(d));
  ok(!d.errs.length && !d.real.length, "dark: no page errors, the real notification server never asked", { errs: d.errs, real: d.real });

  // ---- 8. 320 wide: the same, nothing out sideways
  const n = await device(b, { viewport: { width: 320, height: 700 } });
  await gear(n);
  ok(plain(await look(n)), "8. 320 wide: as at 1, nothing out sideways", await look(n));
  await n.evaluate(() => { const i = document.getElementById("rec3From"); i.value = "2026-12-01"; i.dispatchEvent(new Event("change", { bubbles: true })); }); await wait(n, 500);
  s = await look(n);
  ok(s.spanShown && s.clear && s.inside && s.side <= 0, "8. 320 wide, a span picked: its words inside, nothing out sideways", s);
  ok(!n.errs.length && !n.real.length, "320 wide: no page errors, the real notification server never asked", { errs: n.errs, real: n.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
