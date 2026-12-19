// つみかさね：バックアップと記録の設定の下 (the user's call, 2026-12-09: 「つみかさねぺーじのバックアップと記録の設定の「記録は
// この端末と、同期先の Firebase の両方にあります。／この端末で使っている量：○ MB 未満（ブラウザの上限はおよそ 5 MB）／アプリの版：
// …」の文言を削除して」, the words alone), not signed in to 同期: under データの削除, 「記録はこの端末のブラウザにだけあります。書き
// 出したファイルを iCloud Drive などに置いておけば、…」 as before, 8px under the list (as the span's words under the span), then
// プライバシーポリシー 8px under it; no 「この端末で使っている量：…（ブラウザの上限はおよそ 5 MB）」 (its line hidden, no room left)
// and no 「アプリの版：…」 (no such line); the words nowhere (in the sheet, nor on the page). Near full (past 60 %): 「上限に近づいて
// います。いっぱいになったら、記録はもっと大きい置き場所に移して保存します。」 alone between the two, 8px apart, as before but for the
// amount; back under it, the line hidden again. Dark and 320 wide: the same, nothing out sideways. No errors; the real
// notification server never asked. The records are made up.
// 2026-12-19 (the user's call, 「116,117をお願い」): 「記録はこの端末のブラウザにだけあります。…」 and 「ブラウザには、記録を消さないよう頼んであります。」
// taken out too: now nothing there (its line hidden, no room left), プライバシーポリシー 8px under the list; near full, the warning
// alone right under the list, プライバシーポリシー 8px under it; those words nowhere either
// 2026-12-19 (the user's call, 「118,119,120をお願い」, tools/REMOVED.md): 「上限に近づいています。いっぱいになったら、記録はもっと
// 大きい置き場所に移して保存します。」 taken out too (near full now as not: nothing there, プライバシーポリシー 8px under the list),
// with 「この画面では記録が保存されません。」 (its line, #storeNote, gone) and the span's 「期間を選ぶと、…」 (its line hidden with
// no span picked: the 8px is the policy's own now, no longer measured against it)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-09", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const GONE = ["記録はこの端末と、同期先の Firebase の両方にあります。", "同期先の Firebase", "この端末で使っている量", "ブラウザの上限はおよそ 5 MB", "アプリの版"];
const LOCAL = "記録はこの端末のブラウザにだけあります。書き出したファイルを iCloud Drive などに置いておけば、消えても読み込んで戻せて、別の端末へも移せます。";
const KEPT = "ブラウザには、記録を消さないよう頼んであります。";
const NEAR = "上限に近づいています。いっぱいになったら、記録はもっと大きい置き場所に移して保存します。";
GONE.push(LOCAL, KEPT, NEAR, "この画面では記録が保存されません。", "期間を選ぶと、その間の記録だけを書き出します。"); // (taken out 2026-12-19)
const POLICY = "P:プライバシーポリシー";
const data = { todos: [{ id: "t1", text: "レポートを出す", createdAt: T(today, "09:00") }] };
async function device(b, o = {}) {
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "tsumi"); await wait(p, 1200);
  return p;
}
// 記録's 設定, at its foot; and closed
const gear = async (p) => {
  await p.click("#recSettings"); await wait(p, 1200);
  await p.evaluate(() => document.getElementById("wipeBtn").scrollIntoView({ block: "center" })); await wait(p, 400);
};
const shut = async (p) => { await p.click("#sheetDone"); await wait(p, 600); };
// past 60 % of the 5 MB (two bytes a character, as the app counts), or back under it
const pad = (p, on) => p.evaluate(({ k, on }) => { if (on) localStorage.setItem(k, "x".repeat(1700000)); else localStorage.removeItem(k); }, { k: P + "test-pad", on });
// the sheet's foot: what shows after データの削除's list, in order, and how far apart (against how far the span's words are
// under the span); where the records are said to be, the amount's line (its words, those hidden too, red or not), a line for
// the app's version at all, the policy's link; the lines within the group, none wider than itself; the words anywhere (the
// page as it shows, and the group's words, those hidden too); sideways scroll
const look = (p) => p.evaluate((GONE) => {
  const g = document.getElementById("backupGroup"), sh = g.closest("dialog"), list = document.getElementById("wipeBtn").closest("ul");
  const note = document.getElementById("storeNote") /* (gone, 2026-12-19) */, use = document.getElementById("usageLine"), pol = g.querySelector(".policy-link");
  const seen = (e) => !!e && !!e.getClientRects().length;
  const vis = (e) => { while (e && !seen(e)) e = e.nextElementSibling; return e; };
  const gap = (a, c) => (a && c ? Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const name = (e) => (e ? e.tagName + ":" + e.textContent.trim() : null);
  const n1 = vis(list.nextElementSibling), n2 = n1 && vis(n1.nextElementSibling), n3 = n2 && vis(n2.nextElementSibling);
  const sfoot = document.getElementById("rec3RangeFoot"); // (the span and its line: taken out with 表にして書き出す（CSV）, 2026-12-19)
  const said = (document.body.innerText + "\n" + g.textContent).replace(/\s+/g, "");
  const gr = g.getBoundingClientRect();
  return { open: !!sh?.open && !g.hidden,
    note: seen(note) ? note.textContent.trim() : null, noteText: note ? note.textContent.trim() : "",
    use: seen(use) ? use.textContent.trim() : null, useText: use.textContent.trim(), due: use.classList.contains("due"),
    ver: !!document.getElementById("appVersion"), href: pol?.querySelector("a")?.getAttribute("href") ?? null,
    seq: [n1, n2, n3].map((e) => name(e || null)), gaps: [gap(list, n1), gap(n1, n2), gap(n2, n3)], spanFoot: seen(sfoot) || (sfoot?.textContent.trim() ?? "") !== "",
    inside: [note, use, pol].filter(seen).every((x) => { const r = x.getBoundingClientRect(); return r.left >= gr.left - 1 && r.right <= gr.right + 1 && x.scrollWidth <= x.clientWidth + 1; }),
    words: GONE.filter((w) => said.includes(w.replace(/\s+/g, ""))),
    side: Math.max(document.documentElement.scrollWidth - innerWidth, sh ? sh.scrollWidth - sh.clientWidth : 0) };
}, GONE);
const base = (s) => !!s && s.open && !s.ver && s.href === "./privacy.html" && !s.spanFoot && s.inside && !s.words.length && s.side <= 0
  && s.note === null && s.noteText === "";
const by = (s, g) => g !== null && Math.abs(g - 8) <= 1;
// not near full: nothing where the records were said to be (since 2026-12-19), プライバシーポリシー 8px under the list; the amount's line hidden
const plain = (s) => base(s) && s.use === null && s.useText === "" && !s.due && J(s.seq) === J([POLICY, null, null]) && by(s, s.gaps[0]);
// near full: nothing there either (「上限に近づいています。いっぱいになったら、…」 taken out 2026-12-19), as not near full
const full = (s) => plain(s);

(async () => {
  const b = await chromium.launch();

  // ---- 1–3. light, 393 wide
  const p = await device(b);
  await gear(p);
  ok(plain(await look(p)), "1. no 「記録はこの端末のブラウザにだけあります。…」 (no room left), プライバシーポリシー 8px under データの削除; no 「この端末で使っている量：…」, no 「アプリの版：…」", await look(p));
  await shut(p); await pad(p, true); await gear(p);
  ok(full(await look(p)), "2. near full: no 「上限に近づいています。いっぱいになったら、…」 either (the line hidden), プライバシーポリシー 8px under the list; no amount", await look(p));
  await shut(p); await pad(p, false); await gear(p);
  ok(plain(await look(p)), "3. back under it: the line hidden again, as at 1", await look(p));
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });

  // ---- 4. dark: the same
  const d = await device(b, { colorScheme: "dark" });
  await gear(d);
  ok(plain(await look(d)), "4. dark: as at 1", await look(d));
  await shut(d); await pad(d, true); await gear(d);
  ok(full(await look(d)), "4. dark, near full: as at 2", await look(d));
  ok(!d.errs.length && !d.real.length, "dark: no page errors, the real notification server never asked", { errs: d.errs, real: d.real });

  // ---- 5. 320 wide: the same, nothing out sideways
  const n = await device(b, { viewport: { width: 320, height: 700 } });
  await gear(n);
  ok(plain(await look(n)), "5. 320 wide: as at 1, nothing out sideways", await look(n));
  await shut(n); await pad(n, true); await gear(n);
  ok(full(await look(n)), "5. 320 wide, near full: as at 2, the line within the sheet, nothing out sideways", await look(n));
  ok(!n.errs.length && !n.real.length, "320 wide: no page errors, the real notification server never asked", { errs: n.errs, real: n.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
