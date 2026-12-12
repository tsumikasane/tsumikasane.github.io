// つみかさね：バックアップと記録の設定の日記を1冊に (the user's call, 2026-12-09: 「つみかさねぺーじのバックアップと記録の設定の
// 「日記を書くと、ここから1冊にまとめて書き出せます。」の文言を削除して」, the words alone): with no 日記 (or none in the span picked),
// nothing under the two buttons (the line hidden, no room left), データの削除 right under them, 24px, as バックアップ under カード's
// list; the words nowhere (in the sheet, nor on the page). Kept, as before: with a 日記, 「書いた ○ 日分を、古い日から順に1つの
// テキストファイルにします。」 under the buttons (as far as the span's words under the span), Claudeに送る 24px under it; the two
// buttons (with none: 「書き出す日記がありません」; with one: the book written out, said); the span taken off, the words back.
// Dark and 320 wide: the same, nothing out sideways. No errors; the real notification server never asked. The records are made up
const { chromium } = require("playwright");
const fs = require("fs");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-09", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const GONE = ["日記を書くと、ここから1冊にまとめて書き出せます。", "ここから1冊にまとめて書き出せます"];
// a ToDo, and (with) a 日記 of today
const data = (withJ) => ({
  todos: [{ id: "t1", text: "レポートを出す", createdAt: T(today, "09:00") }],
  ...(withJ ? { journal: [{ id: today, date: today, text: "本を読んだ", createdAt: T(today, "08:00") }] } : {}),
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
const gear = async (p) => {
  await p.click("#recSettings"); await wait(p, 1200);
  await p.evaluate(() => document.getElementById("journalBook").scrollIntoView({ block: "center" })); await wait(p, 400);
};
const toast = (p) => p.evaluate(() => [...document.querySelectorAll(".toast.show")].map((x) => x.innerText.replace(/\s+/g, " ")).join(" / "));
const download = async (p, click) => { const [d] = await Promise.all([p.waitForEvent("download"), click()]); return { name: d.suggestedFilename(), text: fs.readFileSync(await d.path(), "utf8") }; };
// the sheet's 日記を1冊に: its heading, the buttons; the line under them (shown or not, its words, those hidden too); what shows
// after the buttons and how far, against how far バックアップ is under カード's list; with the line, how far it is under the buttons
// (against the span's words under the span) and データの削除 under it; the span's words; the words anywhere (the page as it shows,
// and the group's words, those hidden too); the buttons within the sheet; sideways scroll
const look = (p) => p.evaluate((GONE) => {
  const g = document.getElementById("backupGroup"), sh = g.closest("dialog"), foot = document.getElementById("journalBookFoot");
  const list = document.getElementById("journalBook").closest("ul");
  const vis = (e) => { while (e && !e.getClientRects().length) e = e.nextElementSibling; return e; };
  const gap = (a, c) => (a && c ? Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const name = (e) => (e ? e.tagName + ":" + e.textContent.trim() : null);
  let head = list.previousElementSibling;
  while (head && head.tagName !== "H3") head = head.previousElementSibling;
  const shown = !!foot.getClientRects().length, next = vis(list.nextElementSibling), after = shown ? vis(foot.nextElementSibling) : null;
  const card = document.getElementById("recCardList"), bk = vis(card.nextElementSibling);
  const span = g.querySelector(".rec3-range"), sfoot = document.getElementById("rec3RangeFoot");
  const said = (document.body.innerText + "\n" + g.textContent).replace(/\s+/g, "");
  const lr = list.getBoundingClientRect(), gr = g.getBoundingClientRect();
  return { open: !!sh?.open && !g.hidden, head: head?.textContent.trim() ?? null,
    btns: [...list.querySelectorAll("button")].map((x) => x.innerText.replace(/\s+/g, " ").trim()),
    shown, foot: foot.textContent.trim(), next: name(next), gap: gap(list, next), after: name(after),
    footGap: shown ? gap(list, foot) : null, afterGap: shown ? gap(foot, after) : null, ref: gap(card, bk), refFoot: gap(span, sfoot),
    span: sfoot.innerText.trim(), inside: lr.left >= gr.left - 1 && lr.right <= gr.right + 1,
    words: GONE.filter((w) => said.includes(w.replace(/\s+/g, ""))), side: Math.max(document.documentElement.scrollWidth - innerWidth, sh ? sh.scrollWidth - sh.clientWidth : 0) };
}, GONE);
const BTNS = J(["日記を1冊にまとめて書き出す", "写真も入れて書き出す（ページ）"]);
const BOOK = "書いた 1 日分を、古い日から順に1つのテキストファイルにします。";
// (Claudeに送る, put in between at the user's call, 2026-12-12: what follows the buttons now, データの削除 after it)
const NEXT = "H3:Claudeに送る";
const base = (s) => !!s && s.open && s.head === "日記を1冊に" && J(s.btns) === BTNS && s.ref >= 20 && s.ref <= 28 && s.inside && !s.words.length && s.side <= 0;
// with none: no line, データの削除 right under the buttons, as far as バックアップ under カード's list
const none = (s) => base(s) && !s.shown && s.foot === "" && s.next === NEXT && Math.abs(s.gap - s.ref) <= 1;
// with some: the line as before, as far under the buttons as the span's words under the span; データの削除 under it as above
const some = (s) => base(s) && s.shown && s.foot === BOOK && s.next === "P:" + BOOK && s.after === NEXT
  && s.refFoot >= 4 && s.refFoot <= 12 && Math.abs(s.footGap - s.refFoot) <= 1 && Math.abs(s.afterGap - s.ref) <= 1;

(async () => {
  const b = await chromium.launch();

  // ---- 1–2. no 日記, light, 393 wide
  const p = await device(b, false);
  await gear(p);
  ok(none(await look(p)), "1. no 日記: nothing under the buttons (no 「日記を書くと、…」), Claudeに送る 24px under them, as バックアップ under カード's list; the heading and the two buttons kept", await look(p));
  await p.click("#journalBook"); await wait(p, 400);
  const t1 = await toast(p);
  await p.click("#rec7Book"); await wait(p, 600);
  const t2 = await toast(p);
  ok(t1.includes("書き出す日記がありません") && t2.includes("書き出す日記がありません") && none(await look(p)), "2. both buttons with none: 「書き出す日記がありません」, as before; the sheet as it was", { t1, t2, s: await look(p) });
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });

  // ---- 3–5. a 日記: the line as before; a span with none: no line; the span taken off: back
  const q = await device(b, true);
  await gear(q);
  ok(some(await look(q)), "3. a 日記: 「書いた 1 日分を、…」 under the buttons as before (as far as the span's words under the span), Claudeに送る 24px under it", await look(q));
  const f = await download(q, () => q.click("#journalBook"));
  await wait(q, 300);
  const said = await toast(q);
  ok(f.name === `tsumikasane-nikki-${today}.txt` && f.text.startsWith("つみかさね　日記\n") && f.text.includes("（1 日）") && f.text.includes("\n本を読んだ\n")
    && said.includes(`「tsumikasane-nikki-${today}.txt」を書き出しました`) && some(await look(q)), "3. the book written out, said, as before; the sheet as it was", { name: f.name, text: f.text.slice(0, 120), said });
  await q.fill("#rec3From", "2026-12-01"); await q.fill("#rec3To", "2026-12-05"); await q.dispatchEvent("#rec3To", "change"); await wait(q, 500);
  await q.evaluate(() => document.getElementById("journalBook").scrollIntoView({ block: "center" })); await wait(q, 300);
  const r = await look(q);
  ok(none(r) && r.span.includes("までを書き出します"), "4. a span with no 日記 in it: nothing under the buttons, Claudeに送る 24px under them", r);
  await q.click("#journalBook"); await wait(q, 400);
  ok((await toast(q)).includes("書き出す日記がありません"), "4. the book in that span: 「書き出す日記がありません」, as before", await toast(q));
  await q.click("#rec3RangeClear"); await wait(q, 500);
  await q.evaluate(() => document.getElementById("journalBook").scrollIntoView({ block: "center" })); await wait(q, 300);
  ok(some(await look(q)), "5. the span taken off: 「書いた 1 日分を、…」 back, as before", await look(q));
  ok(!q.errs.length && !q.real.length, "a 日記: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  // ---- 6. dark, no 日記: the same
  const d = await device(b, false, { colorScheme: "dark" });
  await gear(d);
  ok(none(await look(d)), "6. dark, no 日記: nothing under the buttons, Claudeに送る 24px under them", await look(d));
  ok(!d.errs.length && !d.real.length, "dark: no page errors, the real notification server never asked", { errs: d.errs, real: d.real });

  // ---- 7. 320 wide, no 日記: the same, nothing out sideways
  const n = await device(b, false, { viewport: { width: 320, height: 700 } });
  await gear(n);
  ok(none(await look(n)), "7. 320 wide, no 日記: nothing under the buttons, Claudeに送る 24px under them, nothing out sideways", await look(n));
  ok(!n.errs.length && !n.real.length, "320 wide: no page errors, the real notification server never asked", { errs: n.errs, real: n.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
