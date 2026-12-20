// つみかさね：バックアップと記録の設定の表にして書き出す（CSV） (the user's call, 2026-12-09: 「つみかさねぺーじのバックアップと
// 記録の設定の「Excel・Numbers・Googleスプレッドシートで開けます。読み込みには使えないので、バックアップには上の「記録を書き出す」を
// 使ってください。」の文言を削除して」, the words alone): nothing under the list of kinds (the line not there at all), Claudeに送る
// right under it (日記を1冊に, there before: taken out, 2026-12-16), 24px, as バックアップ under カード's list; the words nowhere (in the sheet, nor on the page). Kept, as before: the
// heading, the span of days and its words, the eight kinds with how many, a kind written out as a table (日記: its CSV, said; a
// kind with none: said so). Dark and 320 wide: the same, nothing out sideways. No errors; the real
// notification server never asked. The records are made up
// 2026-12-19 (the user's call, 「118,119,120をお願い」, tools/REMOVED.md): with no span picked, the span's 「期間を選ぶと、その間の
// 記録だけを書き出します。選ばなければ、ぜんぶです。」 taken out too: its line hidden, no words
// 2026-12-19 (the user's call, 「124、125,127をお願い」, tools/REMOVED.md): 表にして書き出す（CSV） taken out whole, its heading,
// the span of days and the kinds: none of it there, its words nowhere; Claudeに送る right under バックアップ's list, 24px, as
// バックアップ under カード's list; the records (a 日記, a ToDo) kept as they were; nothing written out
const { chromium } = require("playwright");
const fs = require("fs");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-09", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const GONE = ["Excel・Numbers・Googleスプレッドシートで開けます。", "読み込みには使えないので、バックアップには上の「記録を書き出す」を使ってください。",
  "スプレッドシート", "読み込みには使えない"];
// a 日記 of today and a ToDo
const data = () => ({
  journal: [{ id: today, date: today, text: "本を読んだ", createdAt: T(today, "08:00") }],
  todos: [{ id: "t1", text: "レポートを出す", createdAt: T(today, "09:00") }],
});
async function device(b, o = {}) {
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1, acceptDownloads: true, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data(), "tsumi"); await wait(p, 1200);
  return p;
}
const gear = async (p) => {
  await p.click("#recSettings"); await wait(p, 1200);
  await p.evaluate(() => document.getElementById("exportBtn").scrollIntoView({ block: "center" })); await wait(p, 400);
};
const kept = (p) => p.evaluate(() => Object.keys(localStorage).filter((k) => /(journal|todos)$/.test(k)).sort().map((k) => localStorage.getItem(k)).join("|"));
// the sheet: its headings; 表にして書き出す（CSV）'s pieces (none now); what shows right after バックアップ's list and how far,
// against how far バックアップ is under カード's list; the words anywhere (the page as it shows, and the group's words, those
// hidden too); sideways scroll
const look = (p) => p.evaluate((GONE) => {
  const g = document.getElementById("backupGroup"), sh = g.closest("dialog");
  const vis = (e) => { while (e && !e.getClientRects().length) e = e.nextElementSibling; return e; };
  const gap = (a, c) => (a && c ? Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const name = (e) => (e ? e.tagName + ":" + e.textContent.trim() : null);
  const bkh = [...g.querySelectorAll(":scope > h3.group-head")].find((h) => h.textContent.trim() === "バックアップ"), list = bkh?.nextElementSibling;
  const next = list ? vis(list.nextElementSibling) : null, card = document.getElementById("recCardList"), bk = vis(card.nextElementSibling);
  const said = (document.body.innerText + "\n" + g.textContent).replace(/\s+/g, "");
  const lr = next?.getBoundingClientRect(), gr = g.getBoundingClientRect();
  return { open: !!sh?.open && !g.hidden, heads: [...g.querySelectorAll(":scope > h3.group-head")].filter((h) => h.getClientRects().length).map((h) => h.textContent.trim()),
    ids: ["csvList", "rec3From", "rec3To", "rec3RangeClear", "rec3RangeFoot"].filter((id) => document.getElementById(id)),
    span: !!g.querySelector(".rec3-range, .ts-span, [data-csv]"), next: name(next), gap: gap(list, next), ref: gap(card, bk), bk: name(bk),
    inside: !!lr && lr.left >= gr.left - 1 && lr.right <= gr.right + 1,
    words: GONE.filter((w) => said.includes(w.replace(/\s+/g, ""))), side: Math.max(document.documentElement.scrollWidth - innerWidth, sh ? sh.scrollWidth - sh.clientWidth : 0) };
}, GONE);
const SPAN = "期間を選ぶと、その間の記録だけを書き出します。選ばなければ、ぜんぶです。"; // (taken out 2026-12-19)
GONE.push(SPAN, "表にして書き出す", "書き出すのはこの日から", "期間をはずす");
// (日記を1冊に, after the list before: taken out at the user's call, 2026-12-16; 表にして書き出す（CSV）: taken out, 2026-12-19)
const HEADS = J(["カード", "バックアップ", "Claudeに送る", "はじめに", "データの削除"]); // (はじめに, はじめての設定と使い方: put in before データの削除, 2026-12-20)
const good = (s) => !!s && s.open && J(s.heads) === HEADS && !s.ids.length && !s.span && s.next === "H3:Claudeに送る" && s.bk === "H3:バックアップ"
  && s.ref >= 20 && s.ref <= 28 && Math.abs(s.gap - s.ref) <= 1 && s.inside && !s.words.length && s.side <= 0;

(async () => {
  const b = await chromium.launch();

  // ---- 1–2. light, 393 wide
  const p = await device(b);
  const before = await kept(p);
  p.downloads = []; p.on("download", (d) => p.downloads.push(d.suggestedFilename()));
  await gear(p);
  ok(good(await look(p)), "1. no 表にして書き出す（CSV）: no heading, no span of days, no kinds, its words nowhere; Claudeに送る 24px under バックアップ's list, as バックアップ under カード's list", await look(p));
  ok(before.includes("本を読んだ") && before.includes("レポートを出す") && (await kept(p)) === before && !p.downloads.length, "2. the 日記 and the ToDo kept as they were; nothing written out", { downloads: p.downloads });
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });

  // ---- 4. dark: the same
  const d = await device(b, { colorScheme: "dark" });
  await gear(d);
  ok(good(await look(d)), "4. dark: no 表にして書き出す（CSV）, Claudeに送る 24px under バックアップ's list", await look(d));
  ok(!d.errs.length && !d.real.length, "dark: no page errors, the real notification server never asked", { errs: d.errs, real: d.real });

  // ---- 5. 320 wide: the same, nothing out sideways
  const n = await device(b, { viewport: { width: 320, height: 700 } });
  await gear(n);
  ok(good(await look(n)), "5. 320 wide: no 表にして書き出す（CSV）, Claudeに送る 24px under バックアップ's list, nothing out sideways", await look(n));
  ok(!n.errs.length && !n.real.length, "320 wide: no page errors, the real notification server never asked", { errs: n.errs, real: n.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
