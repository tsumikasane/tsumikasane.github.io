// つみかさね：バックアップと記録の設定の「日記を1冊に」 taken out whole (the user's call, 2026-12-16: 「22と24消して」, 24 being
// 日記を1冊に：日記を1冊にまとめて書き出す・写真も入れて書き出す（ページ）, tools/REMOVED.md). Before, this suite looked at the words
// under its buttons (taken out at the user's call, 2026-12-09); now the whole of it is gone: no heading, no buttons, no line
// under them, their words nowhere (in the sheet, nor on the page), with a 日記 or with none, a span picked or not; Claudeに送る
// right under 表にして書き出す（CSV）'s list, as far as バックアップ under カード's list (24px); the sheet's headings in their
// order. Kept: the 日記 themselves, and 日記 in 表にして書き出す（CSV） (its count, written out as a table). Dark and 320 wide:
// the same, nothing out sideways. No errors; the real notification server never asked. The records are made up
const { chromium } = require("playwright");
const fs = require("fs");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-16", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const GONE = ["日記を1冊に", "1冊にまとめて書き出す", "写真も入れて書き出す", "ここから1冊にまとめて書き出せます", "古い日から順に1つのテキストファイルにします"];
const HEADS = J(["カード", "バックアップ", "表にして書き出す（CSV）", "Claudeに送る", "データの削除"]);
// a ToDo, and (with) a 日記 of today
const data = (withJ) => ({
  todos: [{ id: "t1", text: "例のレポート", createdAt: T(today, "09:00") }],
  ...(withJ ? { journal: [{ id: today, date: today, text: "例の日記", createdAt: T(today, "08:00") }] } : {}),
});
async function device(b, withJ, o = {}) {
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1, acceptDownloads: true, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data(withJ), "tsumi"); await wait(p, 1200);
  return p;
}
const center = (p) => p.evaluate(() => document.getElementById("csvList").scrollIntoView({ block: "center" }));
const gear = async (p) => { await p.click("#recSettings"); await wait(p, 1200); await center(p); await wait(p, 400); };
// the sheet: its headings that show, in order; what shows right after 表にして書き出す（CSV）'s list and how far, against how far
// バックアップ is under カード's list; the book's ids; the words anywhere (the page as it shows, and the group's words, those hidden
// too); 日記's row in the table list; the list within the sheet; sideways scroll
const look = (p) => p.evaluate((GONE) => {
  const g = document.getElementById("backupGroup"), sh = g.closest("dialog"), csv = document.getElementById("csvList");
  const vis = (e) => { while (e && !e.getClientRects().length) e = e.nextElementSibling; return e; };
  const gap = (a, c) => (a && c ? Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const name = (e) => (e ? e.tagName + ":" + e.textContent.trim() : null);
  const next = vis(csv.nextElementSibling), card = document.getElementById("recCardList"), bk = vis(card.nextElementSibling);
  const said = (document.body.innerText + "\n" + g.textContent).replace(/\s+/g, "");
  const lr = csv.getBoundingClientRect(), gr = g.getBoundingClientRect();
  const jrow = csv.querySelector('[data-csv="journal"]');
  return { open: !!sh?.open && !g.hidden,
    heads: [...g.querySelectorAll("h3")].filter((h) => h.getClientRects().length).map((h) => h.textContent.trim()),
    next: name(next), gap: gap(csv, next), ref: gap(card, bk), bk: name(bk),
    ids: ["journalBook", "rec7Book", "journalBookFoot"].filter((id) => document.getElementById(id)),
    words: GONE.filter((w) => said.includes(w.replace(/\s+/g, ""))),
    jrow: jrow ? jrow.innerText.replace(/\s+/g, " ").trim() : null,
    span: document.getElementById("rec3RangeFoot").innerText.trim(), inside: lr.left >= gr.left - 1 && lr.right <= gr.right + 1,
    side: Math.max(document.documentElement.scrollWidth - innerWidth, sh ? sh.scrollWidth - sh.clientWidth : 0) };
}, GONE);
// 日記を1冊に nowhere; Claudeに送る right under the table list, as far as バックアップ under カード's list
const gone = (s, n) => !!s && s.open && J(s.heads) === HEADS && s.next === "H3:Claudeに送る" && s.bk === "H3:バックアップ"
  && s.ref >= 20 && s.ref <= 28 && Math.abs(s.gap - s.ref) <= 1 && !s.ids.length && !s.words.length
  && s.jrow === `日記 ${n} 件` && s.inside && s.side <= 0;
const toast = (p) => p.evaluate(() => [...document.querySelectorAll(".toast.show")].map((x) => x.innerText.replace(/\s+/g, " ")).join(" / "));

(async () => {
  const b = await chromium.launch();

  // ---- 1. no 日記, light, 393 wide
  const p = await device(b, false);
  await gear(p);
  ok(gone(await look(p), 0), "1. no 日記: no 日記を1冊に (heading, buttons, the line under them), Claudeに送る 24px under the table list, as バックアップ under カード's list", await look(p));
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });

  // ---- 2–4. a 日記: the same; the 日記 kept, and written out as a table; a span picked: the same
  const q = await device(b, true);
  await gear(q);
  ok(gone(await look(q), 1), "2. a 日記: no 日記を1冊に either, Claudeに送る 24px under the table list; 日記's row in the table list (1 件)", await look(q));
  const [d] = await Promise.all([q.waitForEvent("download"), q.click('#csvList [data-csv="journal"]')]);
  const text = fs.readFileSync(await d.path(), "utf8");
  await wait(q, 300);
  const kept = await q.evaluate((P) => localStorage.getItem(P + "journal") || "", P);
  ok(d.suggestedFilename() === `tsumikasane-nikki-${today}.csv` && text.includes("例の日記") && kept.includes("例の日記") && gone(await look(q), 1),
    "3. the 日記 kept, and written out as a table (表にして書き出す（CSV）), as before", { name: d.suggestedFilename(), text: text.slice(0, 80), kept: kept.slice(0, 80), said: await toast(q) });
  await q.fill("#rec3From", "2026-12-01"); await q.fill("#rec3To", "2026-12-05"); await q.dispatchEvent("#rec3To", "change"); await wait(q, 500);
  await center(q); await wait(q, 300);
  const r = await look(q);
  ok(gone(r, 0) && r.span.includes("までを書き出します"), "4. a span with no 日記 in it: the same, no 日記を1冊に, Claudeに送る 24px under the table list", r);
  ok(!q.errs.length && !q.real.length, "a 日記: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  // ---- 5. dark, a 日記: the same
  const k = await device(b, true, { colorScheme: "dark" });
  await gear(k);
  ok(gone(await look(k), 1), "5. dark, a 日記: no 日記を1冊に, Claudeに送る 24px under the table list", await look(k));
  ok(!k.errs.length && !k.real.length, "dark: no page errors, the real notification server never asked", { errs: k.errs, real: k.real });

  // ---- 6. 320 wide, a 日記: the same, nothing out sideways
  const n = await device(b, true, { viewport: { width: 320, height: 700 } });
  await gear(n);
  ok(gone(await look(n), 1), "6. 320 wide, a 日記: no 日記を1冊に, Claudeに送る 24px under the table list, nothing out sideways", await look(n));
  ok(!n.errs.length && !n.real.length, "320 wide: no page errors, the real notification server never asked", { errs: n.errs, real: n.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
