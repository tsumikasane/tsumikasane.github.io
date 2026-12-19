// つみかさね：バックアップと記録の設定の表にして書き出す（CSV） (the user's call, 2026-12-09: 「つみかさねぺーじのバックアップと
// 記録の設定の「Excel・Numbers・Googleスプレッドシートで開けます。読み込みには使えないので、バックアップには上の「記録を書き出す」を
// 使ってください。」の文言を削除して」, the words alone): nothing under the list of kinds (the line not there at all), Claudeに送る
// right under it (日記を1冊に, there before: taken out, 2026-12-16), 24px, as バックアップ under カード's list; the words nowhere (in the sheet, nor on the page). Kept, as before: the
// heading, the span of days and its words, the eight kinds with how many, a kind written out as a table (日記: its CSV, said; a
// kind with none: said so). Dark and 320 wide: the same, nothing out sideways. No errors; the real
// notification server never asked. The records are made up
// 2026-12-19 (the user's call, 「118,119,120をお願い」, tools/REMOVED.md): with no span picked, the span's 「期間を選ぶと、その間の
// 記録だけを書き出します。選ばなければ、ぜんぶです。」 taken out too: its line hidden, no words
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
  await p.evaluate(() => document.getElementById("csvList").scrollIntoView({ block: "center" })); await wait(p, 400);
};
const toast = (p) => p.evaluate(() => [...document.querySelectorAll(".toast.show")].map((x) => x.innerText.replace(/\s+/g, " ")).join(" / "));
const download = async (p, click) => { const [d] = await Promise.all([p.waitForEvent("download"), click()]); return { name: d.suggestedFilename(), text: fs.readFileSync(await d.path(), "utf8") }; };
// the sheet's 表にして書き出す（CSV）: its heading, the span's words, the kinds; what comes right after the list (hidden too), what
// shows after it and how far, against how far バックアップ is under カード's list; the words anywhere (the page
// as it shows, and the group's words, those hidden too); the list within the sheet; sideways scroll
const look = (p) => p.evaluate((GONE) => {
  const g = document.getElementById("backupGroup"), list = document.getElementById("csvList"), sh = g.closest("dialog");
  const vis = (e) => { while (e && !e.getClientRects().length) e = e.nextElementSibling; return e; };
  const gap = (a, c) => (a && c ? Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const name = (e) => (e ? e.tagName + ":" + e.textContent.trim() : null);
  let head = list.previousElementSibling;
  while (head && head.tagName !== "H3") head = head.previousElementSibling;
  const next = vis(list.nextElementSibling), card = document.getElementById("recCardList"), bk = vis(card.nextElementSibling);
  const said = (document.body.innerText + "\n" + g.textContent).replace(/\s+/g, "");
  const lr = list.getBoundingClientRect(), gr = g.getBoundingClientRect();
  return { open: !!sh?.open && !g.hidden, head: head?.textContent.trim() ?? null, span: document.getElementById("rec3RangeFoot").textContent.trim(), spanShown: !!document.getElementById("rec3RangeFoot").getClientRects().length,
    kinds: [...list.querySelectorAll("button")].map((x) => x.innerText.replace(/\s+/g, " ").trim()),
    raw: name(list.nextElementSibling), next: name(next), gap: gap(list, next), ref: gap(card, bk),
    inside: lr.left >= gr.left - 1 && lr.right <= gr.right + 1,
    words: GONE.filter((w) => said.includes(w.replace(/\s+/g, ""))), side: Math.max(document.documentElement.scrollWidth - innerWidth, sh ? sh.scrollWidth - sh.clientWidth : 0) };
}, GONE);
const KINDS = J(["家計簿 0 件", "からだ 0 件", "勉強 0 件", "運動 0 件", "食事 0 件", "日記 1 件", "ルーティーン 0 件", "ToDo 1 件"]);
const SPAN = "期間を選ぶと、その間の記録だけを書き出します。選ばなければ、ぜんぶです。"; // (taken out 2026-12-19)
GONE.push(SPAN);
// (日記を1冊に, after the list before: taken out at the user's call, 2026-12-16; Claudeに送る after it now)
const BOOKHEAD = "H3:Claudeに送る";
const good = (s) => !!s && s.open && s.head === "表にして書き出す（CSV）" && s.span === "" && !s.spanShown && J(s.kinds) === KINDS && s.raw === BOOKHEAD && s.next === BOOKHEAD
  && s.ref >= 20 && s.ref <= 28 && Math.abs(s.gap - s.ref) <= 1 && s.inside && !s.words.length && s.side <= 0;

(async () => {
  const b = await chromium.launch();

  // ---- 1–3. light, 393 wide
  const p = await device(b);
  await gear(p);
  ok(good(await look(p)), "1. nothing under the list of kinds (no 「Excel・Numbers・…」), Claudeに送る 24px under it, as バックアップ under カード's list; the heading and the kinds kept; no 「期間を選ぶと、…」 under the span (taken out 2026-12-19)", await look(p));
  const f = await download(p, () => p.click('#csvList [data-csv="journal"]'));
  await wait(p, 300);
  const said = await toast(p);
  ok(f.name === `tsumikasane-nikki-${today}.csv` && f.text === `﻿日付,日記\r\n${today},本を読んだ\r\n` && said.includes(`「tsumikasane-nikki-${today}.csv」を書き出しました`),
    "2. 日記 as a table: its CSV, said, as before", { name: f.name, text: f.text, said });
  ok(good(await look(p)), "2. after: the sheet as it was", await look(p));
  await p.click('#csvList [data-csv="money"]'); await wait(p, 500);
  ok((await toast(p)).includes("書き出す記録がありません") && good(await look(p)), "3. 家計簿 with none: said so, as before", await toast(p));
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });

  // ---- 4. dark: the same
  const d = await device(b, { colorScheme: "dark" });
  await gear(d);
  ok(good(await look(d)), "4. dark: nothing under the list, Claudeに送る 24px under it", await look(d));
  ok(!d.errs.length && !d.real.length, "dark: no page errors, the real notification server never asked", { errs: d.errs, real: d.real });

  // ---- 5. 320 wide: the same, nothing out sideways
  const n = await device(b, { viewport: { width: 320, height: 700 } });
  await gear(n);
  ok(good(await look(n)), "5. 320 wide: nothing under the list, Claudeに送る 24px under it, nothing out sideways", await look(n));
  ok(!n.errs.length && !n.real.length, "320 wide: no page errors, the real notification server never asked", { errs: n.errs, real: n.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
