// つみかさね：バックアップと記録の設定の下, signed in to 同期 (through the tests' own fake, sync1/fake.js, in place of Firebase)
// (the user's call, 2026-12-09: 「…「記録はこの端末と、同期先の Firebase の両方にあります。／この端末で使っている量：…／アプリの
// 版：…」の文言を削除して」, the words alone): nothing where 「記録はこの端末と、同期先の Firebase の両方にあります。」 was (its line
// hidden, no room left), プライバシーポリシー 8px under データの削除's list (as the span's words under the span); no amount, no
// 「アプリの版：…」; the words nowhere. Near full: 「上限に近づいています。…」 alone right under the list, プライバシーポリシー under
// it, 8px apart. Signed out (ログアウト): 「記録はこの端末のブラウザにだけあります。…」 back under the list, as before. No errors;
// neither Firebase nor the real notification server asked.
// 2026-12-19 (the user's call, 「116,117をお願い」): 「記録はこの端末のブラウザにだけあります。…」 taken out too, so signed out it doesn't come
// back: nothing there, プライバシーポリシー 8px under the list, as when signed in
// 2026-12-19 (the user's call, 「118,119,120をお願い」, tools/REMOVED.md): 「上限に近づいています。いっぱいになったら、記録はもっと
// 大きい置き場所に移して保存します。」 taken out too (near full now as not: nothing there, プライバシーポリシー 8px under the list),
// with 「この画面では記録が保存されません。」 (its line, #storeNote, gone) and the span's 「期間を選ぶと、…」 (its line hidden with
// no span picked: the 8px is the policy's own now, no longer measured against it)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const FAKE = require("../sync1/fake");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const GONE = ["記録はこの端末と、同期先の Firebase の両方にあります。", "同期先の Firebase", "この端末で使っている量", "ブラウザの上限はおよそ 5 MB", "アプリの版"];
const LOCAL = "記録はこの端末のブラウザにだけあります。書き出したファイルを iCloud Drive などに置いておけば、消えても読み込んで戻せて、別の端末へも移せます。";
const KEPT = "ブラウザには、記録を消さないよう頼んであります。";
const NEAR = "上限に近づいています。いっぱいになったら、記録はもっと大きい置き場所に移して保存します。";
GONE.push(LOCAL, KEPT, NEAR, "この画面では記録が保存されません。", "期間を選ぶと、その間の記録だけを書き出します。"); // (taken out 2026-12-19)
const POLICY = "P:プライバシーポリシー";
const twice = async (p, sel) => { await p.click(sel); await wait(p, 150); await p.click(sel); };
const gear = async (p) => {
  await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 800);
  await p.click("#recSettings"); await wait(p, 1200);
  await p.evaluate(() => document.getElementById("wipeBtn").scrollIntoView({ block: "center" })); await wait(p, 400);
};
const shut = async (p) => { await p.click("#sheetDone"); await wait(p, 600); };
const pad = (p, on) => p.evaluate(({ k, on }) => { if (on) localStorage.setItem(k, "x".repeat(1700000)); else localStorage.removeItem(k); }, { k: P + "test-pad", on });
// (as t1's)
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
  return { open: !!sh?.open && !g.hidden, signedIn: !!localStorage.getItem("__fake:auth"),
    note: seen(note) ? note.textContent.trim() : null, noteText: note ? note.textContent.trim() : "",
    use: seen(use) ? use.textContent.trim() : null, useText: use.textContent.trim(), due: use.classList.contains("due"),
    ver: !!document.getElementById("appVersion"), href: pol?.querySelector("a")?.getAttribute("href") ?? null,
    seq: [n1, n2, n3].map((e) => name(e || null)), gaps: [gap(list, n1), gap(n1, n2), gap(n2, n3)], spanFoot: seen(sfoot) || (sfoot?.textContent.trim() ?? "") !== "",
    inside: [note, use, pol].filter(seen).every((x) => { const r = x.getBoundingClientRect(); return r.left >= gr.left - 1 && r.right <= gr.right + 1 && x.scrollWidth <= x.clientWidth + 1; }),
    words: GONE.filter((w) => said.includes(w.replace(/\s+/g, ""))),
    side: Math.max(document.documentElement.scrollWidth - innerWidth, sh ? sh.scrollWidth - sh.clientWidth : 0) };
}, GONE);
const base = (s) => !!s && s.open && !s.ver && s.href === "./privacy.html" && !s.spanFoot && s.inside && !s.words.length && s.side <= 0;
const by = (s, g) => g !== null && Math.abs(g - 8) <= 1;
// signed in: nothing where the records were said to be (hidden, empty), プライバシーポリシー 8px under the list
const inNone = (s) => base(s) && s.signedIn && s.note === null && s.noteText === "" && s.use === null && J(s.seq) === J([POLICY, null, null]) && by(s, s.gaps[0]);
// signed in, near full: nothing there either (「上限に近づいています。いっぱいになったら、…」 taken out 2026-12-19), as at 1
const inFull = (s) => inNone(s);
// signed out: still nothing there (「記録はこの端末のブラウザにだけあります。…」 taken out 2026-12-19), プライバシーポリシー 8px under the list
const outPlain = (s) => base(s) && !s.signedIn && s.note === null && s.noteText === "" && s.use === null
  && J(s.seq) === J([POLICY, null, null]) && by(s, s.gaps[0]);

(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("10:00", "2026-12-09"), { deviceScaleFactor: 1 });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(FAKE);
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await p.context().route(/firebase|googleapis|gstatic/, (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, {}, "tsumi"); await wait(p, 1000); // (同期する・読み込む on つみかさね's page since 2026-12-09)

  // 1. signed up (the fake), 記録's 設定: nothing where 「記録はこの端末と、同期先の Firebase の両方にあります。」 was
  await p.click("#emptySync"); await wait(p, 900);
  await p.fill("#syncEmail", "a@example.com"); await p.fill("#syncPassword", "secret1");
  await p.click("#syncSignUp"); await wait(p, 1500);
  await gear(p);
  ok(inNone(await look(p)), "1. signed in: no 「記録はこの端末と、同期先の Firebase の両方にあります。」 (no room left), プライバシーポリシー 8px under データの削除; no amount, no 「アプリの版：…」", await look(p));

  // 2. near full, signed in: nothing there either (taken out 2026-12-19)
  await shut(p); await pad(p, true); await gear(p);
  ok(inFull(await look(p)), "2. signed in, near full: no 「上限に近づいています。…」 either (the line hidden), プライバシーポリシー 8px under the list", await look(p));
  await shut(p); await pad(p, false);

  // 3. ログアウト: still nothing there (「記録はこの端末のブラウザにだけあります。…」 taken out 2026-12-19)
  await p.evaluate(() => document.getElementById("syncBtn").click()); await wait(p, 600);
  await twice(p, "#syncSignOut"); await wait(p, 1200);
  await gear(p);
  ok(outPlain(await look(p)), "3. signed out: still no 「記録はこの端末のブラウザにだけあります。…」, プライバシーポリシー 8px under the list", await look(p));

  ok(!p.errs.length && !p.real.length, "4. no page errors, neither Firebase nor the real notification server asked", { errs: p.errs, real: p.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
